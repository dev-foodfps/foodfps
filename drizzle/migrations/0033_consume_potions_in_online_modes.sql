DO $migration$ DECLARE definition text; BEGIN
SELECT pg_get_functiondef('public.potion_action(text,text)'::regprocedure) INTO definition;
IF position('mode=''potions''' in definition)=0 THEN RAISE EXCEPTION 'Expected potion consume restriction not found'; END IF;
definition:=replace(definition,'mode=''potions''','mode NOT IN (''lobby'',''offline'')');
definition:=replace(definition,'Join Potions mode to drink a potion','Join an online match to drink a potion');
EXECUTE definition;
END $migration$;
REVOKE ALL ON FUNCTION public.potion_action(text,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.potion_action(text,text) TO authenticated;