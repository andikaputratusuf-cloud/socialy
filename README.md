# Socialy

Media sosial bertema **Liquid Glass**. HTML, CSS, dan JavaScript murni: tanpa proses build.

**Fitur:** musik + lirik, pemutar mini, kamera, editor cerita, posting ulang, bisukan video, splash animasi, Catatan, Sorotan, tab Untuk Anda/Mengikuti, daftar/masuk, feed, cerita 24 jam, unggah banyak foto/video + filter, suka (ketuk dua kali), komentar & balasan, simpan, bagikan, Reels, Jelajahi, cari, tagar, mention, ikuti, profil, pesan, notifikasi, mode gelap, tampilan HP & desktop.

## 1. Unggah ke GitHub
1. Ekstrak `socialy.zip`.
2. Buat repository baru di https://github.com/new
3. Klik **uploading an existing file**, seret **isi** folder `socialy` (termasuk folder `css`, `js`, `assets`, `supabase`), lalu **Commit changes**. Gunakan komputer agar struktur folder ikut terunggah.

## 2. Jalankan di Vercel
1. https://vercel.com/new, masuk dengan GitHub.
2. **Import** repository tadi.
3. Framework Preset: **Other**. Build Command kosong. Klik **Deploy**.

Tanpa pengaturan lain, situs berjalan dalam **mode demo** (data hanya di browser masing-masing).

## 3. Jadikan online sungguhan (Supabase)
1. Buat proyek di https://supabase.com
2. **SQL Editor**: tempel seluruh isi `supabase/schema.sql`, klik **Run**.
3. **Authentication > Sign In / Providers > Email**: untuk uji coba, matikan *Confirm email*. Untuk publik, biarkan aktif dan isi **Site URL** dengan alamat Vercel Anda.
4. Salin **Project URL** dan **anon / publishable key** ke `js/config.js`, lalu commit. Vercel otomatis deploy ulang.

Jangan pernah memasukkan `service_role` / secret key.

## 4. Cloudinary (opsional, untuk foto & video)
Butuh Supabase aktif (langkah 3).
1. Daftar di https://cloudinary.com, catat **Cloud name**, **API key**, **API secret**.
2. Vercel > proyek > **Settings > Environment Variables**, tambahkan: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
3. Set `USE_CLOUDINARY: true` di `js/config.js`, commit, lalu **Redeploy**.

API secret hanya di Vercel, jangan pernah di GitHub. Menghapus postingan belum menghapus berkasnya di Cloudinary.

## 5. Cloudflare
**Turnstile (anti-bot di halaman masuk):**
1. https://dash.cloudflare.com > **Turnstile** > buat widget, masukkan domain Vercel Anda.
2. **Site key** ke `TURNSTILE_SITE_KEY` di `js/config.js`.
3. **Secret key** ke Supabase > Authentication > Attack Protection > CAPTCHA (pilih Turnstile).

**Domain sendiri (opsional):** tambahkan domain di Vercel > Domains, lalu buat record DNS yang diminta di Cloudflare dengan status **DNS only** (awan abu-abu).

## 6. Masuk dengan Google (opsional)
Aktifkan provider Google di Supabase > Authentication, isi Site URL, lalu set `GOOGLE_LOGIN: true`.

## 7. Musik
Tidak perlu pengaturan. Di Vercel, folder `api/music` otomatis memasang `ytmusic-api` (dari `package.json`) untuk mencari lagu di YouTube Music. Lirik dari LRCLIB. Lagu diputar lewat pemutar YouTube.
- Foto: klip maksimal 15 detik. Video: maksimal 30 detik. Musik dan lirik boleh tidak dipakai.
- Musik tidak jalan di `python3 -m http.server`; pakai `vercel dev` untuk mencoba di lokal.

**Penting:** `ytmusic-api` bukan API resmi dan bisa berhenti kapan saja. Aturan YouTube mewajibkan pemutarnya terlihat, sedangkan di sini disembunyikan (seperti Sonara). Lagu juga tetap milik pemegang hak cipta. Cocok untuk proyek pribadi/belajar; untuk layanan publik gunakan musik berlisensi.

Sudah pernah menjalankan SQL versi lama di Supabase? Jalankan `supabase/update-v3.sql` (dan `update-v2.sql` lebih dulu bila belum).

## Batasan
- Belum ada: panggilan video/suara, siaran langsung, akun privat, blokir & lapor, verifikasi, notifikasi push.
- Data dimuat maksimal 1000 baris per tabel: cukup untuk komunitas kecil, perlu paginasi jika ramai.
- Berkas media di bucket bersifat publik bagi siapa pun yang punya tautannya.
- Jika dibuka untuk umum, tambahkan fitur lapor/blokir dan moderasi.

## Jalankan lokal
`python3 -m http.server 3000` lalu buka http://localhost:3000
