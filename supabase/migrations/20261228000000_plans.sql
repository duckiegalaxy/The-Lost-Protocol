-- Free and Premium plans. Administrators can use everything, and choose which learners have Premium
-- from the admin dashboard (Plans tab). Only administrators can change a plan, same as role and admin flags.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free';
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('free', 'premium', 'classroom', 'institute'));

CREATE OR REPLACE FUNCTION public.guard_profile_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Server side writes (service role, SQL editor) have no auth.uid() and are allowed.
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.plan IS DISTINCT FROM 'free' THEN
      RAISE EXCEPTION 'Not allowed: only an administrator can give a paid plan.';
    END IF;
  ELSIF NEW.plan IS DISTINCT FROM OLD.plan THEN
    RAISE EXCEPTION 'Not allowed: only an administrator can change a plan.';
  END IF;
  RETURN NEW;
END
$function$;

DROP TRIGGER IF EXISTS profiles_plan_guard ON public.profiles;
CREATE TRIGGER profiles_plan_guard BEFORE INSERT OR UPDATE OF plan ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_plan();

CREATE OR REPLACE FUNCTION public.admin_set_plan(target uuid, new_plan text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an administrator can change plans.';
  END IF;
  IF new_plan NOT IN ('free', 'premium', 'classroom', 'institute') THEN
    RAISE EXCEPTION 'Unknown plan.';
  END IF;
  UPDATE public.profiles SET plan = new_plan WHERE id = target;
END
$function$;

REVOKE ALL ON FUNCTION public.admin_set_plan(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_plan(uuid, text) TO authenticated;
