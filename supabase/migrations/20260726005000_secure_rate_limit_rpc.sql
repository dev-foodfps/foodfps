CREATE OR REPLACE FUNCTION public.check_rate_limit_and_ban(_user_id uuid, _action_type text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  request_count integer;
BEGIN
  IF auth.uid() IS NULL OR _user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Rate limit checks may only be recorded for the authenticated caller'
      USING ERRCODE = '42501';
  END IF;
  IF _action_type IS NULL OR length(btrim(_action_type)) = 0 OR length(_action_type) > 100 THEN
    RAISE EXCEPTION 'Invalid rate limit action'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.rate_limit_log (user_id, action_type)
  VALUES (auth.uid(), btrim(_action_type));

  SELECT COUNT(*) INTO request_count
  FROM public.rate_limit_log
  WHERE user_id = auth.uid()
    AND created_at > now() - interval '10 seconds';

  RETURN request_count < 100;
END;
$$;

REVOKE ALL ON FUNCTION public.check_rate_limit_and_ban(uuid, text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.check_rate_limit_and_ban(uuid, text) TO authenticated;
