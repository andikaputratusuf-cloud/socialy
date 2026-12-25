// Isi dua nilai ini dari Supabase (Project Settings > API) agar akun & postingan
// tersimpan online dan bisa dipakai banyak orang. Kosong = MODE DEMO.
// Pakai "anon" / "publishable" key saja. JANGAN pernah service_role / secret key.
window.SOCIALY_CONFIG = {
  SUPABASE_URL: "https://wpcxesuxdedzfgwppypb.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_uDMdYpaEgoGZZI3-45g1TA_jZhDY5sM",

  // true = foto & video disimpan di Cloudinary (butuh variabel di Vercel, lihat README)
  USE_CLOUDINARY: true,
  // Site key Cloudflare Turnstile (anti-bot). Kosong = nonaktif.
  TURNSTILE_SITE_KEY: "0x4AAAAAAHAqOjzGe9-q6AkF",
  // true = tampilkan "Masuk dengan Google" (aktifkan dulu provider Google di Supabase)
  GOOGLE_LOGIN: false
};
