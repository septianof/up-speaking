-- Four-level placement test schema.
-- This migration intentionally clears all test data and tutor accounts, as the
-- existing records are approved dummy data. The ADMIN profile/auth user stays.

BEGIN;

TRUNCATE TABLE
  public.placement_evaluations,
  public.test_responses,
  public.test_sessions,
  public.question_options,
  public.questions,
  public.students
CASCADE;

DELETE FROM auth.users AS auth_user
WHERE NOT EXISTS (
  SELECT 1
  FROM public.profiles AS profile
  WHERE profile.id = auth_user.id
    AND profile.role = 'ADMIN'
);

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('ADMIN', 'TUTOR_SD', 'TUTOR_SMP', 'TUTOR_SMA', 'TUTOR_UMUM'));

ALTER TABLE public.students
  DROP CONSTRAINT IF EXISTS students_target_level_check;
ALTER TABLE public.students
  ADD CONSTRAINT students_target_level_check
  CHECK (target_level IN ('SD', 'SMP', 'SMA', 'UMUM'));

ALTER TABLE public.questions
  DROP CONSTRAINT IF EXISTS questions_target_level_check;
ALTER TABLE public.questions
  ADD CONSTRAINT questions_target_level_check
  CHECK (target_level IN ('SD', 'SMP', 'SMA', 'UMUM'));

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS image_url TEXT;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('question-images', 'question-images', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

ALTER TABLE public.test_sessions
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE public.test_sessions
  ALTER COLUMN expires_at SET NOT NULL;

CREATE TABLE public.placement_levels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  target_level VARCHAR(30) NOT NULL
    CHECK (target_level IN ('SD', 'SMP', 'SMA', 'UMUM')),
  level_name VARCHAR(80) NOT NULL,
  sort_order INTEGER NOT NULL,
  CONSTRAINT uq_placement_levels_target_name UNIQUE (target_level, level_name),
  CONSTRAINT uq_placement_levels_target_order UNIQUE (target_level, sort_order)
);

ALTER TABLE public.placement_levels ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.placement_evaluations
  DROP CONSTRAINT IF EXISTS placement_evaluations_assigned_level_check;
ALTER TABLE public.placement_evaluations
  DROP COLUMN assigned_level,
  ADD COLUMN level_id UUID;

INSERT INTO public.placement_levels (target_level, level_name, sort_order)
VALUES
  ('SD', 'novice', 1),
  ('SD', 'elementary', 2),
  ('SD', 'talented', 3),
  ('SD', 'super', 4),
  ('SD', 'intersection', 5),
  ('SMP', 'beginners', 1),
  ('SMP', 'interchange', 2),
  ('SMP', 'competent', 3),
  ('SMA', 'Rookie', 1),
  ('SMA', 'Movers', 2),
  ('SMA', 'Flyers', 3),
  ('UMUM', 'Beginner', 1),
  ('UMUM', 'Elementary', 2),
  ('UMUM', 'Intermediate', 3),
  ('UMUM', 'Upper-Intermediate', 4),
  ('UMUM', 'Advanced', 5),
  ('UMUM', 'Proficiency', 6);

ALTER TABLE public.placement_evaluations
  ALTER COLUMN level_id SET NOT NULL,
  ADD CONSTRAINT placement_evaluations_level_id_fkey
    FOREIGN KEY (level_id) REFERENCES public.placement_levels(id) ON DELETE RESTRICT;

CREATE INDEX idx_placement_levels_target_order
  ON public.placement_levels(target_level, sort_order);

COMMIT;
