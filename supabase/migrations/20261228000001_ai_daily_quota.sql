-- Daily RoboUnison allowance per learner: 20 questions on Free, 50 on paid plans, teachers and administrators.
-- Only the edge function (service role) can read or change these counts.
CREATE TABLE IF NOT EXISTS public.ai_usage (
  key text NOT NULL,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  used integer NOT NULL DEFAULT 0,
  PRIMARY KEY (key, day)
);
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

-- Counts one question for this key today. Returns false when the day's limit is already used up.
CREATE OR REPLACE FUNCTION public.ai_take(p_key text, p_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  today date := (now() AT TIME ZONE 'utc')::date;
  n integer;
BEGIN
  INSERT INTO public.ai_usage (key, day, used) VALUES (p_key, today, 1)
  ON CONFLICT (key, day) DO UPDATE SET used = public.ai_usage.used + 1
    WHERE public.ai_usage.used < p_limit
  RETURNING used INTO n;
  RETURN n IS NOT NULL;
END
$function$;

REVOKE ALL ON FUNCTION public.ai_take(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_take(text, integer) TO service_role;
