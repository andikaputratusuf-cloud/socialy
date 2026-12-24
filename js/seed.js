// Data contoh untuk mode demo (gambar digambar otomatis, tanpa file luar).
const art = (a, b, label, w = 1080, h = 1080) => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 100 ${100 * h / w}"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="72" cy="30" r="14" fill="#fff" opacity=".75"/><path d="M0 ${100*h/w} V70 Q25 45 50 68 T100 60 V${100*h/w}Z" fill="#000" opacity=".22"/><text x="50" y="14" text-anchor="middle" font-family="sans-serif" font-size="6" font-weight="700" fill="#fff">${label}</text></svg>`);
export function seed(db) {
  const ago = h => new Date(Date.now() - h * 36e5).toISOString();
  const users = [
    ['nadia.r','Nadia Rahma','Fotografi & kopi ☕','#f97794','#623aa2'],
    ['bimo_','Bimo Pratama','Naik gunung tiap akhir pekan 🏔️','#0ea5a4','#1e3a8a'],
    ['sari.kitchen','Dapur Sari','Resep rumahan 🍜','#fbbf24','#e11d48'],
    ['raka.design','Raka','Desainer antarmuka ✨','#38bdf8','#6366f1']
  ].map(([username, full_name, bio, a, b], i) => ({ id: 'u' + i, demo: true, username, full_name, bio, website: '', avatar: art(a, b, '', 200, 200), created_at: ago(900), a, b }));
  db.profiles.push(...users);
  const captions = ['Sore yang tenang #senja #jakarta','Puncak pertama bulan ini! #gunung','Mie goreng ala rumah #resep','Eksperimen warna baru #desain'];
  for (let i = 0; i < 12; i++) {
    const u = users[i % 4];
    db.posts.push({ id: 'p' + i, user_id: u.id, caption: captions[i % 4], location: ['Jakarta','Bandung','Yogyakarta','Bali'][i % 4], filter: '',
      media: [{ url: art(u.a, u.b, 'Socialy ' + (i + 1)), type: 'image' }, ...(i % 3 === 0 ? [{ url: art(u.b, u.a, 'Slide 2'), type: 'image' }] : [])], created_at: ago(2 + i * 7) });
    users.filter((_, k) => k !== i % 4 && (k + i) % 2 === 0).forEach(x => db.likes.push({ post_id: 'p' + i, user_id: x.id, created_at: ago(1) }));
  }
  [0, 1, 2].forEach(i => db.posts.push({ id: 'r' + i, user_id: 'u' + i, caption: 'Reel pertamaku #reels', location: '', filter: '', media: [{ url: `assets/reel${i + 1}.mp4`, type: 'video' }], created_at: ago(5 + i * 9) }));
  users.forEach((u, i) => db.stories.push({ id: 's' + i, user_id: u.id, media: art(u.b, u.a, 'Story ' + u.username, 1080, 1920), type: 'image', created_at: ago(i + 1) }));
  db.comments.push({ id: 'c1', post_id: 'p0', user_id: 'u1', text: 'Keren banget! 🔥', parent_id: null, created_at: ago(1) });
}
