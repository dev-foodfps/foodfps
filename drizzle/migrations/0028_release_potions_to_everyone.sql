CREATE OR REPLACE FUNCTION public.can_try_potions()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$ SELECT auth.uid() IS NOT NULL; $function$;