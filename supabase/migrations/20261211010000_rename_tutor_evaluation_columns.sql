BEGIN;

ALTER TABLE public.placement_evaluations
  RENAME COLUMN tutor_id TO academic_id;

ALTER TABLE public.placement_evaluations
  RENAME COLUMN tutor_notes TO academic_notes;

ALTER TABLE public.placement_evaluations
  RENAME CONSTRAINT placement_evaluations_tutor_id_fkey
  TO placement_evaluations_academic_id_fkey;

COMMIT;
