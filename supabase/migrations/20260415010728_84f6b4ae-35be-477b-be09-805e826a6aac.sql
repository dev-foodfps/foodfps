
CREATE TABLE public.recovery_questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.recovery_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own recovery question"
ON public.recovery_questions FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own recovery question"
ON public.recovery_questions FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own recovery question"
ON public.recovery_questions FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all recovery questions"
ON public.recovery_questions FOR SELECT
USING (has_any_role(auth.uid(), ARRAY['admin'::app_role, 'owner'::app_role]));

CREATE TRIGGER update_recovery_questions_updated_at
BEFORE UPDATE ON public.recovery_questions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();
