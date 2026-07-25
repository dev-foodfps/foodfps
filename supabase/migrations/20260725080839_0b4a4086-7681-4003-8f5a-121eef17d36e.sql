CREATE OR REPLACE FUNCTION public.record_alt_detection(
  _primary_user_id uuid,
  _primary_username text,
  _alt_user_id uuid,
  _alt_username text,
  _method text,
  _details jsonb DEFAULT '{}'::jsonb
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _exists boolean;
  _owner record;
  _detail_lines text;
BEGIN
  IF _primary_user_id IS NULL OR _alt_user_id IS NULL OR _primary_user_id = _alt_user_id THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.deleted_accounts
    WHERE original_user_id IN (_primary_user_id, _alt_user_id)
  ) THEN
    RETURN false;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.alt_detections
    WHERE (primary_user_id = _primary_user_id AND alt_user_id = _alt_user_id)
       OR (primary_user_id = _alt_user_id AND alt_user_id = _primary_user_id)
  ) INTO _exists;

  IF _exists THEN
    RETURN false;
  END IF;

  INSERT INTO public.alt_detections (
    primary_user_id, alt_user_id, primary_username, alt_username, detection_method, detection_details
  ) VALUES (
    _primary_user_id, _alt_user_id, _primary_username, _alt_username, _method, COALESCE(_details, '{}'::jsonb)
  );

  _detail_lines := '';
  IF _details IS NOT NULL THEN
    SELECT string_agg('• ' || k || ': ' || v, E'\n')
      INTO _detail_lines
      FROM jsonb_each_text(_details);
  END IF;

  FOR _owner IN
    SELECT ur.user_id, p.username
    FROM public.user_roles ur
    JOIN public.profiles p ON p.user_id = ur.user_id
    WHERE ur.role = 'owner'
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.messages
      WHERE to_user_id = _owner.user_id
        AND subject = '[Alt Account Detected]'
        AND content LIKE '%' || _primary_username || '%'
        AND content LIKE '%' || _alt_username || '%'
    ) THEN
      INSERT INTO public.messages (
        from_user_id, from_username, to_user_id, to_username, subject, content, is_appeal
      ) VALUES (
        _alt_user_id,
        'Alt Detection System',
        _owner.user_id,
        _owner.username,
        '[Alt Account Detected]',
        'Possible alt account detected:' || E'\n\n' ||
          '• Account 1: ' || _primary_username || E'\n' ||
          '• Account 2: ' || _alt_username || E'\n' ||
          '• Method: ' || _method || E'\n' ||
          COALESCE(_detail_lines, '') || E'\n\n' ||
          'Review in Owner Panel → Alt Detections.',
        false
      );
    END IF;
  END LOOP;

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_alt_detection(uuid, text, uuid, text, text, jsonb) TO authenticated;