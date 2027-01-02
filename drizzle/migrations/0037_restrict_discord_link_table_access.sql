ALTER TABLE public."link-account" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."link-account" FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public."link-account" TO service_role;