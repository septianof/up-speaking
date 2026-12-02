-- Apply the stakeholder-approved placement levels.
-- Existing QA students, sessions, responses, evaluations, and tutor accounts
-- are disposable; preserve the Admin account and the imported question bank.

BEGIN;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.profiles WHERE role = 'ADMIN') <> 1 THEN
    RAISE EXCEPTION 'Migration dibatalkan: database harus memiliki tepat satu akun ADMIN.';
  END IF;
END $$;

TRUNCATE TABLE
  public.placement_evaluations,
  public.test_responses,
  public.test_sessions,
  public.students;

DELETE FROM auth.users AS auth_user
WHERE NOT EXISTS (
  SELECT 1
  FROM public.profiles AS profile
  WHERE profile.id = auth_user.id
    AND profile.role = 'ADMIN'
);

DELETE FROM public.placement_levels;

INSERT INTO public.placement_levels (target_level, level_name, sort_order)
VALUES
  ('SD', 'New Star', 1),
  ('SD', 'novice', 2),
  ('SD', 'elementary', 3),
  ('SD', 'talented', 4),
  ('SD', 'super', 5),
  ('SD', 'intersection', 6),
  ('SMP', 'Beginners', 1),
  ('SMP', 'interchange', 2),
  ('SMP', 'competent', 3),
  ('SMA', 'Rookie', 1),
  ('SMA', 'Movers', 2),
  ('SMA', 'Flyers', 3),
  ('SMA', 'Grammar', 4),
  ('SMA', 'Speaking', 5),
  ('SMA', 'Academic Speaking (Advance)', 6),
  ('UMUM', 'Basic Speaking', 1),
  ('UMUM', 'Academic Speaking (ESP)', 2);

COMMIT;
