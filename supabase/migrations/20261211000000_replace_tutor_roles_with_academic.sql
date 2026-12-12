BEGIN;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

UPDATE public.profiles
SET role = 'ACADEMIC'
WHERE role IN ('TUTOR_SD', 'TUTOR_SMP', 'TUTOR_SMA', 'TUTOR_UMUM');

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('ADMIN', 'ACADEMIC'));

COMMIT;
