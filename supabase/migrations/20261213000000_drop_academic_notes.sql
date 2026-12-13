BEGIN;

ALTER TABLE public.placement_evaluations
  DROP COLUMN IF EXISTS academic_notes;

COMMIT;
