# Reset dan Impor Dataset Placement Test

Gunakan skrip berikut untuk mengembalikan database uji ke baseline placement test. Skrip mengambil hanya data yang dipakai aplikasi dari CSV di `docs/dataset`: teks soal, jenjang, opsi jawaban, kunci, dan gambar. Kolom `skill`, `indicator`, `level`, dan metadata lain tidak diimpor.

Baseline awal telah diterapkan dan diverifikasi pada project uji pada 1 Desember 2026. Jalankan skrip lagi hanya jika ingin membuang data QA setelah itu dan mengembalikan database ke baseline.

## Isi baseline

- SD: 40 soal
- SMP: 30 soal
- SMA: 30 soal
- UMUM: 40 soal (diambil dari file `placement_test_general.csv`)
- 13 gambar dari `assets/images`, diunggah ke bucket publik `question-images`

## Persiapan

1. Pastikan `.env.local` mengarah ke database uji yang benar dan memuat `SUPABASE_SERVICE_ROLE_KEY`.
2. Pastikan Supabase CLI sudah login dan project `prmltbhkrvdjdfzhwcxv` terhubung. Project ref ini dikunci di skrip sebagai pengaman database uji.
3. Tutup sementara proses uji yang sedang menggunakan database.

## Jalankan

Periksa rencana tanpa mengubah data:

```bash
node scripts/reset-test-baseline.mjs
```

Jika ringkasannya sudah benar, jalankan reset dan impor:

```bash
node scripts/reset-test-baseline.mjs --apply --project-ref=prmltbhkrvdjdfzhwcxv
```

Setiap kali mode `--apply` dijalankan, skrip akan:

1. Mengosongkan data siswa, sesi, respons, evaluasi, soal, opsi, dan akun Auth non-Admin.
2. Mempertahankan satu akun Admin dan isi `placement_levels`.
3. Mengunggah atau memperbarui 13 gambar sumber.
4. Memasukkan kembali 140 soal dan opsi jawaban.
5. Menghapus file lain di bucket `question-images` yang bukan bagian dari dataset baseline.

Reset ini destruktif terhadap data uji tersebut dan akun tutor. Gunakan hanya setelah memastikan project dan `.env.local` menunjuk database uji. Skrip memeriksa jumlah Admin sebelum menghapus akun dan membatalkan transaksi bila jumlahnya bukan tepat satu. CSV dan aset sumber tidak diubah.

Skrip dapat dijalankan berulang kali untuk memulihkan baseline yang sama setelah QA. Migrasi skema tidak dijalankan oleh skrip ini.
