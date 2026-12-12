# Kebutuhan dan Status Sistem Placement Test

Dokumen ini mencatat keputusan stakeholder terbaru. Jika ada uraian rancangan lama yang belum diperbarui di PRD, Technical Spec, UI/UX Design Brief, Task Breakdown, atau Test Report, gunakan keputusan di sini sebagai acuan sampai dokumen terkait diselaraskan.

**Status:** baseline 140 soal dan 13 gambar telah diimpor dan diverifikasi pada project Supabase uji. Pada 2 Desember 2026, stakeholder menetapkan daftar level terbaru dan durasi tes 30 menit. Pada 11 Desember 2026, stakeholder menetapkan bahwa evaluasi dan pengelolaan bank soal dilakukan oleh Akademik untuk semua jenjang.

## Jenjang dan role

- Target level siswa dan soal: `SD`, `SMP`, `SMA`, `UMUM`.
- Role staf: `ADMIN` dan `ACADEMIC` (ditampilkan sebagai **Akademik**).
- Akademik dapat melihat dan mengevaluasi siswa dari semua jenjang. Pemeriksaan akses dilakukan di API server. Evaluasi hanya boleh disimpan oleh Akademik; Admin tidak mengevaluasi.
- Admin mengelola akun Akademik. Akun Akademik tidak memiliki jenjang penugasan.
- Soal tidak dipakai bersama lintas jenjang. Bank soal mengambil seluruh soal aktif jenjang siswa.

## Level penempatan

Level disimpan di `placement_levels` (`id`, `target_level`, `level_name`, `sort_order`) dan dipilih sesuai jenjang siswa. `placement_evaluations.level_id` adalah FK ke tabel tersebut. Level diisi sebagai data awal, tanpa halaman pengelolaan level. Deskripsi level tidak digunakan.

| Jenjang | Level (urut terendah ke tertinggi) |
| --- | --- |
| SD | New Star, novice, elementary, talented, super, intersection |
| SMP | Beginners, interchange, competent |
| SMA | Rookie, Movers, Flyers, Grammar, Speaking, Academic Speaking (Advance) |
| UMUM | Basic Speaking, Academic Speaking (ESP) |

## Soal dan gambar

- SD membutuhkan total 40 soal, termasuk 13 soal bergambar. SMP dan SMA masing-masing 30 soal; UMUM 40 soal. Semua pilihan ganda dengan pilihan jawaban berupa teks.
- `questions.image_url` opsional untuk semua jenjang. Gambar soal disimpan di bucket publik Supabase Storage `question-images`.
- Admin dan Akademik dapat mengelola bank soal semua jenjang dan mengunggah gambar berformat JPG, PNG, atau WebP dengan ukuran maksimal 2 MB. Dataset awal saat ini hanya memiliki 13 soal bergambar untuk SD.
- Dataset awal sudah dimasukkan menggunakan `scripts/reset-test-baseline.mjs`: 140 soal (SD 40, SMP 30, SMA 30, UMUM 40) dan 13 gambar (SD). Skrip dapat dipakai ulang untuk mereset database uji ke baseline; skrip hanya mengambil data yang dipakai aplikasi dan tidak mengimpor `skill`, `indicator`, atau `level` dari CSV.
- Saat reset baseline dijalankan, data QA siswa/staf/tes dihapus; satu akun Admin dan 17 level penempatan dipertahankan. Lihat [panduan impor dan reset](DATASET_IMPORT.md).

## Waktu dan penyelesaian

- Durasi tes yang dapat diatur melalui `TEST_DURATION_MINUTES` adalah **30 menit untuk semua jenjang** (ditetapkan stakeholder pada 2 Desember 2026).
- `test_sessions.expires_at` diset ketika sesi dibuat: `started_at + durasi`.
- Timer UI menghitung mundur; waktu terus berjalan saat siswa meninggalkan halaman.
- Server memeriksa kedaluwarsa pada penyimpanan jawaban dan pengumpulan. Jawaban sinkronisasi offline diterima sampai `OFFLINE_SYNC_GRACE_SECONDS`, sementara **120 detik adalah usulan sementara**.
- Setelah waktu dan toleransi lewat, sistem menghitung skor dari jawaban tersimpan; soal kosong dinilai salah; status menjadi `COMPLETED`.
- Siswa yang kembali melalui verifikasi identitas setelah waktu habis akan menyelesaikan sesi secara lazy saat akses, tanpa job terjadwal, lalu diarahkan ke hasil.

## Reset sesi dan migrasi

Soft reset Admin mempertahankan alur saat ini: sesi lama ditandai `RESET`; sesi baru dibuat saat siswa memulai tes kembali. Migrasi role Akademik mengganti role tutor lama menjadi `ACADEMIC` tanpa menghapus soal atau mengubah level penempatan. Migrasi hanya diterapkan setelah identitas database tujuan dipastikan.

## Konfigurasi dan tindak lanjut

Salin `TEST_DURATION_MINUTES=30` dan `OFFLINE_SYNC_GRACE_SECONDS=120` dari `.env.example` ke konfigurasi server. Pastikan konfigurasi server deployment juga memakai durasi 30 menit setelah rilis. Terapkan migrasi role setelah identitas database tujuan dikonfirmasi. Jangan gunakan `supabase/seed.sql` untuk membuat data siswa, staf Akademik, atau soal dummy.
