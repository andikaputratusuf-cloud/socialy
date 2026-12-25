// Fungsi Vercel: memberi tanda tangan unggah Cloudinary hanya untuk pengguna yang sudah masuk.
// Variabel Vercel: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, SUPABASE_URL, SUPABASE_ANON_KEY
const crypto = require('crypto');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  // buang spasi / tanda kutip yang sering ikut tertempel
  const env = n => String(process.env[n] || '').trim().replace(/^["']|["',]+$/g, '');
  const names = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'SUPABASE_URL', 'SUPABASE_ANON_KEY'];
  const missing = names.filter(n => !env(n));
  if (missing.length) return res.status(500).json({ error: 'Variabel belum ada di Vercel: ' + missing.join(', ') });
  const [cloud, key, secret, rawUrl, SUPABASE_ANON_KEY] = names.map(env);
  const SUPABASE_URL = rawUrl.replace(/\/(rest\/v1)?\/?$/, '');
  const auth = req.headers.authorization || '';
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: auth } });
  if (!u.ok) return res.status(401).json({ error: 'SUPABASE_URL atau SUPABASE_ANON_KEY di Vercel salah' });
  const { id } = await u.json();
  const params = { allowed_formats: 'jpg,png,webp,gif,mp4,webm,mov', folder: `socialy/${id}`, timestamp: Math.floor(Date.now() / 1000) };
  const toSign = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&');
  const signature = crypto.createHash('sha1').update(toSign + secret).digest('hex');
  res.status(200).json({ url: `https://api.cloudinary.com/v1_1/${cloud}/auto/upload`, fields: { ...params, api_key: key, signature } });
};
