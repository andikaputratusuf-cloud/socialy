// Isi dua nilai ini dari Supabase (Project Settings > API) agar akun & postingan
// tersimpan online dan bisa dipakai banyak orang. Kosong = MODE DEMO.
// Pakai "anon" / "publishable" key saja. JANGAN pernah service_role / secret key.
window.SOCIALY_CONFIG = {
  SUPABASE_URL: "",
  SUPABASE_ANON_KEY: "",

  // true = foto & video disimpan di Cloudinary (butuh variabel di Vercel, lihat README)
  USE_CLOUDINARY: false,
  // Site key Cloudflare Turnstile (anti-bot). Kosong = nonaktif.
  TURNSTILE_SITE_KEY: "",
  // true = tampilkan "Masuk dengan Google" (aktifkan dulu provider Google di Supabase)
  GOOGLE_LOGIN: false
};
