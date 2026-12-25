// Lapisan data: satu antarmuka, dua mesin (demo lokal & Supabase).
const TABLES = ['profiles','posts','likes','comments','comment_likes','saves','follows','stories','story_views','messages','notifications','notes','highlights','reposts','close_friends'];
export const db = Object.fromEntries(TABLES.map(t => [t, []]));
const cfg = window.SOCIALY_CONFIG || {};
export const isDemo = !(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
export const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const match = (row, q) => Object.entries(q).every(([k, v]) => row[k] === v);
const NO_ID = ['likes','comment_likes','saves','follows','story_views','notes','reposts','close_friends'];

const setMe = (id, remember) => { (remember ? localStorage : sessionStorage).setItem('socialy_me', id); };

/* ---------- MODE DEMO (IndexedDB) ---------- */
let idb;
const openIDB = () => new Promise((ok, no) => {
  const r = indexedDB.open('socialy', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const kv = (mode, fn) => new Promise((ok, no) => {
  const tx = idb.transaction('kv', mode), req = fn(tx.objectStore('kv'));
  tx.oncomplete = () => ok(req.result); tx.onerror = tx.onabort = () => no(tx.error);
});
const persist = () => kv('readwrite', s => s.put(JSON.parse(JSON.stringify(db)), 'db'));
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

const demo = {
  async init() {
    idb = await openIDB();
    await this.reload();
    if (!db.profiles.length) { (await import('./seed.js')).seed(db); await persist(); }
    return sessionStorage.getItem('socialy_me') || localStorage.getItem('socialy_me');
  },
  async reload() { const d = await kv('readonly', s => s.get('db')); if (d) TABLES.forEach(t => db[t] = d[t] || []); },
  async signUp({ email, password, username, full_name, remember }) {
    if (db.profiles.some(p => p.email === email)) throw new Error('Email sudah terdaftar.');
    if (db.profiles.some(p => p.username === username)) throw new Error('Username sudah dipakai.');
    const p = { id: uid(), email, pass: await hash(password), username, full_name, bio: '', website: '', avatar: '', created_at: now() };
    db.profiles.push(p);
    db.follows.push(...db.profiles.filter(x => x.demo).map(x => ({ follower_id: p.id, following_id: x.id, created_at: now() })));
    await persist(); setMe(p.id, remember); return p.id;
  },
  async signIn({ email, password, remember }) {
    const h = await hash(password);
    const p = db.profiles.find(x => (x.email === email || x.username === email) && x.pass === h);
    if (!p) throw new Error('Email/username atau kata sandi salah.');
    setMe(p.id, remember); return p.id;
  },
  async guest() {
    let p = db.profiles.find(x => x.username === 'tamu');
    if (!p) return this.signUp({ email: 'tamu@demo.local', password: uid(), username: 'tamu', full_name: 'Akun Tamu' });
    setMe(p.id, true); return p.id;
  },
  async signOut() { localStorage.removeItem('socialy_me'); sessionStorage.removeItem('socialy_me'); },
  async insert(t, row) { db[t].push(row); await persist(); },
  async update(t, q, patch) { db[t].filter(r => match(r, q)).forEach(r => Object.assign(r, patch)); await persist(); },
  async remove(t, q) {
    db[t] = db[t].filter(r => !match(r, q));
    if (t === 'posts') ['likes','comments','saves','reposts','notifications'].forEach(x => db[x] = db[x].filter(r => r.post_id !== q.id));
    if (t === 'comments') db.comments = db.comments.filter(r => r.parent_id !== q.id);
    await persist();
  },
  upload(blob) {
    return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); });
  },
  subscribe(cb) { window.addEventListener('focus', async () => { await this.reload(); cb(); }); }
};

/* ---------- MODE SUPABASE ---------- */
let sb, me = null;
const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const supa = {
  async init() {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
    // "Ingat saya": sesi disimpan permanen atau hanya selama tab terbuka
    const storage = {
      getItem: k => sessionStorage.getItem(k) ?? localStorage.getItem(k),
      setItem: (k, v) => (localStorage.getItem('socialy_remember') === '0' ? sessionStorage : localStorage).setItem(k, v),
      removeItem: k => { sessionStorage.removeItem(k); localStorage.removeItem(k); }
    };
    sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { storage, flowType: 'pkce' } });
    sb.auth.onAuthStateChange(e => { if (e === 'PASSWORD_RECOVERY') setTimeout(() => dispatchEvent(new Event('socialy:recovery')), 1500); });
    const { data } = await sb.auth.getSession();
    me = data.session?.user.id || null;
    if (me) await this.reload();
    return me;
  },
  async reload() {
    await Promise.all(TABLES.map(async t => {
      let q = sb.from(t).select('*');
      if (t !== 'follows') q = q.order('created_at', { ascending: false });
      const res = await q.limit(1000);
      // tabel baru yang SQL-nya belum dijalankan tidak boleh membuat aplikasi macet
      db[t] = t === 'close_friends' && res.error ? [] : check(res);
    }));
  },
  async signUp({ email, password, username, full_name, remember, captchaToken }) {
    localStorage.setItem('socialy_remember', remember ? '1' : '0');
    const { data: d, error } = await sb.auth.signUp({ email, password, options: { captchaToken, data: { username, full_name } } });
    if (error) throw new Error(error.message.includes('Database error') ? 'Username sudah dipakai.' : error.message);
    if (!d.session) throw new Error('Akun dibuat. Cek email untuk konfirmasi, lalu masuk.');
    me = d.user.id; await this.reload(); return me;
  },
  async signIn({ email, password, remember, captchaToken }) {
    localStorage.setItem('socialy_remember', remember ? '1' : '0');
    me = check(await sb.auth.signInWithPassword({ email, password, options: { captchaToken } })).user.id;
    await this.reload(); return me;
  },
  async google() { check(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })); },
  async forgot(email, captchaToken) { check(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin, captchaToken })); },
  async newPassword(password) { check(await sb.auth.updateUser({ password })); },
  async signOut() { await sb.auth.signOut(); me = null; TABLES.forEach(t => db[t] = []); },
  async insert(t, row) { check(await sb.from(t).insert(row)); db[t].push(row); },
  async update(t, q, patch) { check(await sb.from(t).update(patch).match(q)); db[t].filter(r => match(r, q)).forEach(r => Object.assign(r, patch)); },
  async remove(t, q) { check(await sb.from(t).delete().match(q)); db[t] = db[t].filter(r => !match(r, q)); },
  async upload(blob) {
    if (cfg.USE_CLOUDINARY) {
      try { return await cloudinary(blob, (await sb.auth.getSession()).data.session.access_token); }
      catch (e) { console.warn(e); dispatchEvent(new CustomEvent('socialy:cloudfail', { detail: e.message })); }
    }
    const ext = (blob.type.split('/')[1] || 'bin').split(';')[0].replace('quicktime', 'mov');
    const path = `${me}/${uid()}.${ext}`;
    check(await sb.storage.from('media').upload(path, blob, { contentType: blob.type }));
    return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
  },
  subscribe(cb) {
    let timer;
    sb.channel('socialy').on('postgres_changes', { event: '*', schema: 'public' }, () => {
      clearTimeout(timer); timer = setTimeout(async () => { if (me) { await this.reload(); cb(); } }, 600);
    }).subscribe();
  }
};

/* ---------- CLOUDINARY (upload bertanda tangan lewat /api/sign) ---------- */
async function cloudinary(blob, token) {
  const r = await fetch('/api/sign', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) {
    const info = await r.json().catch(() => ({}));
    throw new Error(info.error || (r.status === 404 ? 'File api/sign.js belum ada di Vercel' : 'Server menjawab ' + r.status));
  }
  const { url, fields } = await r.json();
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => form.append(k, v));
  form.append('file', blob);
  const res = await fetch(url, { method: 'POST', body: form });
  const d = await res.json();
  if (!res.ok) throw new Error(d.error?.message || 'Unggahan Cloudinary gagal.');
  return d.secure_url.replace('/upload/', '/upload/q_auto/');
}

export const api = isDemo ? demo : supa;
export const add = async (t, row) => {
  const full = { ...(NO_ID.includes(t) ? {} : { id: uid() }), created_at: now(), ...row };
  await api.insert(t, full); return full;
};
