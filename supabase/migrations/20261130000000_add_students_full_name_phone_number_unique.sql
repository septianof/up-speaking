-- Jalankan query ini sebelum migrasi untuk memastikan tidak ada data duplikat.
-- Jangan menghapus data secara otomatis bila query mengembalikan baris.
--
-- SELECT
--   full_name,
--   phone_number,
--   COUNT(*) AS duplicate_count
-- FROM public.students
-- GROUP BY full_name, phone_number
-- HAVING COUNT(*) > 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'students_full_name_phone_number_key'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_full_name_phone_number_key
      UNIQUE (full_name, phone_number);
  END IF;
END $$;
