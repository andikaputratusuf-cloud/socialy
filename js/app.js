import { db, api, add, isDemo } from './store.js';
import { $, icon, badge, esc, rich, ago, fcls, safeUrl, toast, modal, kill, closeModals, menu, shrink } from './ui.js';
import { splash, busy, renderAuth, authActs, captchaToken, resetCaptcha } from './auth.js';
import { sound, clean, attr, label, lyricBox, pickSong, songBrowser, playSong } from './music.js';
import { openCamera } from './compose.js';
import { settingsFeature, isMuted, toggleMuted, applyLite } from './settings.js';

const app = $('#app');
let ME = null, feedCount = 8, dmTab = 'main', lastHash = null;

/* ---------- pembantu data ---------- */
const user = id => db.profiles.find(p => p.id === id) || { id, username: 'pengguna', full_name: '', avatar: '' };
const byNew = (a, b) => b.created_at.localeCompare(a.created_at);
const rows = (t, post_id) => db[t].filter(r => r.post_id === post_id);
const has = (t, id) => db[t].some(r => r.post_id === id && r.user_id === ME);
const follows = (a, b) => db.follows.some(f => f.follower_id === a && f.following_id === b);
const isReel = p => p.media.length === 1 && p.media[0].type === 'video';
const kind = p => p.media.some(m => m.type === 'video') ? 'video' : 'image';
const musicOf = (p, type = kind(p)) => clean(p.music, type);
const canSee = s => !s.close_only || s.user_id === ME || db.close_friends.some(c => c.user_id === s.user_id && c.friend_id === ME);
const activeStories = () => db.stories.filter(s => Date.now() - new Date(s.created_at) < 864e5 && canSee(s) && !isMuted(s.user_id)).sort((a, b) => a.created_at.localeCompare(b.created_at));
const seen = id => db.story_views.some(v => v.story_id === id && v.user_id === ME);
const unreadDM = () => db.messages.filter(m => m.to_id === ME && !m.read).length;
const unreadN = () => db.notifications.filter(n => n.user_id === ME && !n.read).length;
const short = n => n < 1000 ? n : n < 1e6 ? (n / 1000).toFixed(1).replace('.0', '') + ' rb' : (n / 1e6).toFixed(1).replace('.0', '') + ' jt';

const ava = (u, size = 36, ring = '') => `<span class="ava ${ring}" style="--s:${size}px">${safeUrl(u.avatar) ? `<img src="${safeUrl(u.avatar)}" alt="">` : `<b>${esc(u.username[0]?.toUpperCase())}</b>`}</span>`;
const ulink = u => `<a class="uname" href="#/u/${encodeURIComponent(u.username)}">${esc(u.username)}${badge(u)}</a>`;
const followBtn = (id, cls = '') => id === ME ? '' : `<button class="btn ${cls} ${follows(ME, id) ? '' : 'primary'}" data-act="follow" data-id="${esc(id)}">${follows(ME, id) ? 'Mengikuti' : 'Ikuti'}</button>`;
const userRow = (u, right = followBtn(u.id), sub = u.full_name) => `<div class="urow">${ava(u, 52)}<div class="grow">${ulink(u)}<small>${esc(sub)}</small></div>${right}</div>`;
const media = (m, p, extra = '') => m.type === 'video'
  ? `<video class="${fcls(p.filter)}" src="${safeUrl(m.url)}" loop playsinline muted preload="metadata" ${p.video_muted ? 'data-vmute' : ''} ${extra}></video>`
  : `<img class="${fcls(p.filter)}" src="${safeUrl(m.url)}" alt="${esc(p.caption || 'Postingan')}" loading="lazy">`;
const head = (left, title, right = '') => `<header class="phead"><div>${left}</div><h1>${title}</h1><div>${right}</div></header>`;
const back = `<button data-act="back" aria-label="Kembali">${icon('back')}</button>`;
const plus = `<button data-act="create" aria-label="Buat">${icon('plus')}</button>`;
const bell = () => `<a href="#/notif" class="dotted" aria-label="Notifikasi">${icon('heart')}${unreadN() ? '<i></i>' : ''}</a>`;
const soundBtn = () => `<button class="snd" data-act="mute" aria-label="Suara">${icon(sound.muted ? 'mute' : 'sound')}</button>`;

async function notify(user_id, type, post_id = null) {
  if (user_id !== ME) await add('notifications', { user_id, actor_id: ME, type, post_id, read: false });
}

/* ---------- aksi postingan ---------- */
async function toggle(table, q, on) {
  if (db[table].some(r => Object.entries(q).every(([k, v]) => r[k] === v))) { await api.remove(table, q); return false; }
  await add(table, q); await on?.(); return true;
}
const BTN = { like: ['likes', 'heart'], repost: ['reposts', 'repost'], save: ['saves', 'save'] };
const actBtn = (p, a, count = false) => { const [t, ic] = BTN[a], on = has(t, p.id);
  return `<button data-act="${a}" data-btn="${a}:${p.id}" data-id="${p.id}" class="${on ? 'on' : ''}" aria-label="${{ like: 'Suka', repost: 'Posting ulang', save: 'Simpan' }[a]}">${icon(ic, on && a !== 'repost')}${count ? `<span>${short(rows(t, p.id).length)}</span>` : ''}</button>`; };
function refresh(a, id) {
  const p = db.posts.find(x => x.id === id);
  document.querySelectorAll(`[data-btn="${a}:${id}"]`).forEach(b => { b.outerHTML = actBtn(p, a, !!b.querySelector('span')); });
}
async function react(a, id, onlyOn = false) {
  const [table] = BTN[a];
  if (onlyOn && has(table, id)) return;
  const p = db.posts.find(x => x.id === id);
  await toggle(table, { post_id: id, user_id: ME }, () => a === 'like' && notify(p.user_id, 'like', id));
  refresh(a, id);
}
const commentBtn = p => `<button data-act="comments" data-id="${p.id}" aria-label="Komentar">${icon('comment')}<span>${short(rows('comments', p.id).length)}</span></button>`;
const shareBtn = p => `<button data-act="share" data-id="${p.id}" aria-label="Bagikan">${icon('send')}</button>`;

function postCard(p) {
  const u = user(p.user_id), m = musicOf(p), n = rows('likes', p.id).length, cs = rows('comments', p.id).length;
  return `<article class="post">
    <div class="media" data-dbl="${p.id}" ${attr(m)}>
      <div class="track">${p.media.map(x => `<div class="slide">${media(x, p, 'data-auto')}</div>`).join('')}</div>
      <header>${ava(u, 36)}<div class="grow">${ulink(u)}${m ? label(m) : `<small>${esc(p.location || ago(p.created_at))}</small>`}</div>
        <button data-act="postmenu" data-id="${p.id}" aria-label="Opsi">${icon('more')}</button></header>
      ${lyricBox(m)}
      ${p.media.length > 1 ? `<button class="arrow l" data-act="slide" data-d="-1" aria-label="Sebelumnya">${icon('back')}</button><button class="arrow r" data-act="slide" data-d="1" aria-label="Berikutnya">${icon('next')}</button><div class="dots">${p.media.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
      ${m || kind(p) === 'video' ? soundBtn() : ''}
    </div>
    <div class="actions">${actBtn(p, 'like', true)}${commentBtn(p)}${actBtn(p, 'repost', true)}${shareBtn(p)}<span class="grow"></span>${actBtn(p, 'save')}</div>
    <div class="body">${n ? `<button class="strong" data-act="likers" data-id="${p.id}">${n} suka</button>` : ''}
      ${p.caption ? `<p>${ulink(u)} ${rich(p.caption)}</p>` : ''}
      ${cs ? `<button class="muted" data-act="comments" data-id="${p.id}">Lihat semua ${cs} komentar</button>` : ''}
      <small>${ago(p.created_at)}</small></div></article>`;
}

/* ---------- komentar (lembar bawah) ---------- */
function commentList(pid) {
  const all = rows('comments', pid).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const one = (c, child) => { const u = user(c.user_id), ls = db.comment_likes.filter(l => l.comment_id === c.id), on = ls.some(l => l.user_id === ME);
    return `<div class="comment ${child ? 'child' : ''}">${ava(u, child ? 28 : 40)}<div class="grow"><p>${ulink(u)} <small class="inline">${ago(c.created_at)}</small></p><p>${rich(c.text)}</p><small>
      <button data-act="reply" data-id="${child ? c.parent_id : c.id}" data-name="${esc(u.username)}">Balas</button>${c.user_id === ME ? `<button data-act="delcomment" data-id="${c.id}" data-post="${pid}">Hapus</button>` : ''}</small></div>
      <button data-act="clike" data-id="${c.id}" data-post="${pid}" class="mini ${on ? 'on' : ''}" aria-label="Suka komentar">${icon('heart', on)}<span>${ls.length || ''}</span></button></div>`; };
  return all.filter(c => !c.parent_id).map(c => one(c) + all.filter(r => r.parent_id === c.id).map(r => one(r, true)).join('')).join('') || '<p class="empty">Belum ada komentar.<br>Mulai percakapan.</p>';
}
function openComments(id) {
  const p = db.posts.find(x => x.id === id); if (!p) return;
  const u = user(p.user_id);
  modal(`<i class="grab"></i><div class="scroll">${p.caption ? `<div class="comment first">${ava(u, 40, 'ring')}<div class="grow"><p>${ulink(u)} <small class="inline">${ago(p.created_at)}</small></p><p>${rich(p.caption)}</p></div></div>` : ''}<div data-clist="${id}">${commentList(id)}</div></div>
    <div class="emojis">${['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'].map(x => `<button data-act="emoji">${x}</button>`).join('')}</div>
    <form class="cform" data-form="comment" data-id="${id}">${ava(user(ME), 40)}<input name="text" placeholder="Bergabung dengan percakapan..." maxlength="500" autocomplete="off" required><button class="link">Kirim</button></form>`, 'bottom tall');
}
const redrawComments = pid => document.querySelectorAll(`[data-clist="${pid}"]`).forEach(e => e.innerHTML = commentList(pid));

/* ---------- catatan & sorotan ---------- */
const noteOf = id => db.notes.find(n => n.user_id === id && Date.now() - new Date(n.created_at) < 864e5);
const seenMark = m => m && m.from_id === ME && m.read ? '<small class="seen">Dilihat</small>' : '';
function noteRow() {
  const ids = [ME, ...db.follows.filter(f => f.follower_id === ME).map(f => f.following_id).filter(noteOf)];
  return `<div class="notes">${ids.map(id => { const n = noteOf(id), u = user(id), inner = `<span class="bubble">${n ? esc(n.text) : 'Catatan...'}</span>${ava(u, 68)}<small>${id === ME ? 'Catatan Anda' : esc(u.username)}</small>`;
    return id === ME ? `<button class="note" data-act="note">${inner}</button>` : `<a class="note" href="#/dm/${id}">${inner}</a>`; }).join('')}</div>`;
}
function editNote() {
  const m = modal(`<h3>Catatan baru</h3><form><input maxlength="60" placeholder="Bagikan yang Anda pikirkan..." value="${esc(noteOf(ME)?.text || '')}"><button class="btn primary">Bagikan</button></form><small>Hilang setelah 24 jam. Kosongkan untuk menghapus.</small>`);
  $('form', m).onsubmit = e => { e.preventDefault(); const text = $('input', m).value.trim(); run(async () => {
    await api.remove('notes', { user_id: ME }); if (text) await add('notes', { user_id: ME, text }); kill(m); await render(true); }); };
}
function highlightRow(id) {
  const titles = [...new Set(db.highlights.filter(h => h.user_id === id).map(h => h.title))];
  return titles.length ? `<div class="highlights">${titles.map(t => { const h = db.highlights.find(x => x.user_id === id && x.title === t);
    return `<button data-act="highlight" data-id="${h.id}"><span class="hl">${h.type === 'video' ? `<video src="${safeUrl(h.media)}" muted></video>` : `<img src="${safeUrl(h.media)}" alt="">`}</span><small>${esc(t)}</small></button>`; }).join('')}</div>` : '';
}
function openHighlight(id) {
  const first = db.highlights.find(h => h.id === id);
  viewStories(db.highlights.filter(h => h.user_id === first.user_id && h.title === first.title).sort((a, b) => a.created_at.localeCompare(b.created_at)), 0, true);
}
function addHighlight(s) {
  const m = modal('<h3>Simpan ke sorotan</h3><form><input maxlength="20" required placeholder="Nama sorotan, mis. Liburan"><button class="btn primary">Simpan</button></form>');
  $('form', m).onsubmit = e => { e.preventDefault(); run(async () => {
    await add('highlights', { user_id: ME, title: $('input', m).value.trim(), media: s.media, type: s.type, music: s.music || null, video_muted: !!s.video_muted, filter: s.filter || '', overlay: s.overlay || '' });
    kill(m); toast('Ditambahkan ke sorotan'); await render(true); }); };
}

/* ---------- cerita ---------- */
function openStory(uidStart) {
  const all = activeStories(), owners = [...new Set([uidStart, ...all.map(s => s.user_id).filter(i => i !== ME)])];
  const queue = owners.flatMap(o => all.filter(s => s.user_id === o));
  viewStories(queue, Math.max(0, queue.findIndex(s => s.user_id === uidStart && !seen(s.id))));
}
function viewStories(queue, startAt, highlight = false) {
  if (!queue.length) return;
  let i = startAt, timer;
  const v = document.createElement('div'); v.className = 'viewer'; document.body.append(v);
  v._cleanup = () => { clearTimeout(timer); v.remove(); };
  const close = () => { kill(v); render(true); };
  const show = n => {
    clearTimeout(timer); v.classList.remove('paused'); if (n >= queue.length) return close(); i = Math.max(0, n);
    const s = queue[i], u = user(s.user_id), group = queue.filter(x => x.user_id === s.user_id), m = clean(s.music, s.type);
    const dur = s.type === 'video' ? 30 : m ? m.len : 5;
    v.innerHTML = `<div class="frame" ${attr(m)} ${m ? 'data-force' : ''}>${s.type === 'video' ? `<video class="${fcls(s.filter)}" src="${safeUrl(s.media)}" autoplay playsinline ${s.video_muted ? 'muted' : ''}></video>` : `<img class="${fcls(s.filter)}" src="${safeUrl(s.media)}" alt="Cerita">`}
      ${s.overlay ? `<div class="overlay-text">${esc(s.overlay)}</div>` : ''}${lyricBox(m)}
      <div class="bars">${group.map(x => `<i class="${x === s ? 'run' : queue.indexOf(x) < i ? 'done' : ''}"><b></b></i>`).join('')}</div>
      <header>${ava(u, 34)}<div class="grow"><b>${esc(u.username)}</b>${badge(u)} <small class="inline">${highlight ? esc(s.title) : ago(s.created_at)}</small>${s.close_only ? ' <span class="cf">★</span>' : ''}${m ? label(m) : ''}</div>
        ${s.user_id === ME ? (highlight ? '<button data-s="unhl">Keluarkan</button>' : `${s.close_only ? '' : '<button data-s="hl">Sorot</button>'}<button data-s="del">Hapus</button><small>${db.story_views.filter(x => x.story_id === s.id && x.user_id !== ME).length} dilihat</small>`) : ''}<button data-s="x" aria-label="Tutup">${icon('x')}</button></header>
      <button class="zone l" data-s="prev" aria-label="Sebelumnya"></button><button class="zone r" data-s="next" aria-label="Berikutnya"></button>
      ${s.user_id !== ME && !highlight ? `<form class="reply"><input placeholder="Balas ${esc(u.username)}..." maxlength="500"><button type="button" data-s="love" aria-label="Kirim hati">${icon('heart')}</button></form>` : ''}</div>`;
    const bar = $('.bars .run b', v);
    const begin = seconds => { bar.style.animationDuration = seconds + 's'; bar.parentElement.classList.add('go'); clearTimeout(timer); timer = setTimeout(() => show(i + 1), seconds * 1000); };
    const vid = $('.frame video', v);
    if (vid) { vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); }); vid.onloadedmetadata = () => begin(Number.isFinite(vid.duration) ? Math.min(vid.duration, 30) : 15); }
    begin(dur);
    if (!highlight && !seen(s.id)) add('story_views', { story_id: s.id, user_id: ME }).catch(() => {});
    const f = $('form', v), input = f && $('input', f);
    if (f) { input.onfocus = () => { clearTimeout(timer); v.classList.add('paused'); }; f.onsubmit = e => { e.preventDefault(); const t = input.value.trim(); if (t) run(async () => { await add('messages', { from_id: ME, to_id: s.user_id, text: 'Membalas cerita: ' + t, media: '', post_id: null, read: false }); toast('Terkirim'); show(i + 1); }); }; }
  };
  v.onclick = e => { const a = e.target.closest('[data-s]')?.dataset.s; if (!a) return; run(async () => {
    const s = queue[i];
    if (a === 'x') close();
    else if (a === 'next') show(i + 1);
    else if (a === 'prev') show(i - 1);
    else if (a === 'hl') { close(); addHighlight(s); }
    else if (a === 'love') { await add('messages', { from_id: ME, to_id: s.user_id, text: '❤️ menyukai cerita Anda', media: '', post_id: null, read: false }); toast('Terkirim'); }
    else { await api.remove(a === 'unhl' ? 'highlights' : 'stories', { id: s.id }); close(); }
  }); };
  show(i);
}

/* ---------- halaman ---------- */
function storyBar() {
  const st = activeStories();
  const ids = [...new Set(st.map(s => s.user_id))].filter(id => id !== ME && (follows(ME, id) || isDemo));
  const unseen = id => st.some(s => s.user_id === id && !seen(s.id));
  ids.sort((a, b) => unseen(b) - unseen(a));
  const me = user(ME), mine = st.some(s => s.user_id === ME);
  return `<div class="stories"><div class="story"><button data-act="${mine ? 'story' : 'addstory'}" data-id="${ME}">${ava(me, 84, mine ? (unseen(ME) ? 'ring' : 'ring seen') : '')}</button><button class="badge-plus" data-act="addstory" aria-label="Tambah cerita">+</button><span>Cerita Anda</span></div>
    ${ids.map(id => `<div class="story"><button data-act="story" data-id="${id}">${ava(user(id), 84, unseen(id) ? (st.some(s => s.user_id === id && s.close_only) ? 'ring close-ring' : 'ring') : 'ring seen')}</button><span>${esc(user(id).username)}</span></div>`).join('')}</div>`;
}
const tile = p => `<a class="tile" href="#/p/${p.id}">${media(p.media[0], p)}${isReel(p) ? `<em>${icon('play', true)}</em>` : p.media.length > 1 ? `<em>${icon('grid')}</em>` : ''}<span>${icon('heart', true)} ${short(rows('likes', p.id).length)}</span></a>`;
const grid = (list, empty = 'Belum ada postingan.') => list.length ? `<div class="grid">${list.map(tile).join('')}</div>` : `<p class="empty">${empty}</p>`;
const suggestions = (n = 5) => db.profiles.filter(u => u.id !== ME && !follows(ME, u.id)).slice(0, n);

function profileSong(u, mine) {
  const s = clean(u.song);
  if (s) return `<div class="songpill"><button data-act="profilesong" data-id="${u.id}">${icon('play')} <b>${esc(s.title)}</b> <span>${esc(s.artist)}</span></button>${mine ? '<button data-act="setsong" aria-label="Ganti lagu">Ganti</button>' : ''}</div>`;
  return mine ? '<div class="songpill"><button data-act="setsong">+ Tambahkan lagu</button></div>' : '';
}

const pages = {
  home() {
    const list = db.posts.filter(p => !isMuted(p.user_id)).sort(byNew), sugg = suggestions();
    return `${head(plus, '<a class="logo" href="#/">Socialy</a>', `<a href="#/music" aria-label="Musik">${icon('music')}</a>${bell()}`)}
      <div class="home"><section class="feed">${storyBar()}${list.slice(0, feedCount).map(postCard).join('') || '<p class="empty">Buat postingan pertama Anda.</p>'}
      ${list.length > feedCount ? '<button class="btn" data-act="more">Muat lebih banyak</button>' : '<p class="empty">✓ Anda sudah melihat semuanya</p>'}</section>
      <aside>${userRow(user(ME), '<button class="link" data-act="logout">Keluar</button>')}<h4>Disarankan untuk Anda</h4>${sugg.map(u => userRow(u)).join('') || '<small>Tidak ada saran.</small>'}</aside></div>`;
  },
  p(id) {
    const p = db.posts.find(x => x.id === id);
    return `${head(back, 'Postingan')}<section class="feed">${p ? postCard(p) : '<p class="empty">Postingan tidak ditemukan.</p>'}</section>`;
  },
  search() {
    return `<div class="page"><div class="findbar"><a class="bar" href="#/find">${icon('search')} Cari</a><a href="#/u/${encodeURIComponent(user(ME).username)}/saved" aria-label="Tersimpan">${icon('save')}</a></div>
      ${grid([...db.posts].filter(p => p.user_id !== ME).sort((a, b) => rows('likes', b.id).length - rows('likes', a.id).length || byNew(a, b)))}</div>`;
  },
  find() {
    return `<div class="page narrow"><div class="findbar">${back}<label class="bar">${icon('search')}<input id="q" placeholder="Cari akun atau #tagar" autocomplete="off"></label></div><div id="results">${db.profiles.filter(u => u.id !== ME).map(u => userRow(u, '')).join('')}</div></div>`;
  },
  music() {
    return `${head(back, 'Musik')}<div class="page narrow"><div class="browser" id="library"></div></div>`;
  },
  tag(t) {
    const re = new RegExp(`#${t.replace(/[^\p{L}\p{N}_]/gu, '')}(?![\\p{L}\\p{N}_])`, 'iu');
    return `${head(back, '#' + esc(t))}<div class="page">${grid(db.posts.filter(p => re.test(p.caption || '')).sort(byNew))}</div>`;
  },
  reels(tab) {
    const friends = tab === 'friends';
    const list = db.posts.filter(p => isReel(p) && !isMuted(p.user_id) && (!friends || follows(ME, p.user_id))).sort(byNew);
    const faces = db.follows.filter(f => f.follower_id === ME).slice(0, 3).map(f => ava(user(f.following_id), 24)).join('');
    return `<header class="reelhead">${plus}<a class="${friends ? '' : 'on'}" href="#/reels">Reels</a><a class="${friends ? 'on' : ''}" href="#/reels/friends">Teman <span class="faces">${faces}</span></a></header>
      <div class="reels">${list.map(p => { const u = user(p.user_id), m = musicOf(p);
      return `<section class="reel"><div class="media" data-dbl="${p.id}" ${attr(m)}>${media(p.media[0], p, 'data-auto data-tap')}${lyricBox(m)}</div>
      <div class="rinfo"><div class="who">${ava(u, 40)} ${ulink(u)} ${followBtn(u.id, 'outline')}</div><p class="clamp" data-act="expand">${rich(p.caption)}</p>${m ? label(m) : ''}</div>
      <div class="rside">${actBtn(p, 'like', true)}${commentBtn(p)}${actBtn(p, 'repost', true)}${shareBtn(p)}${actBtn(p, 'save', true)}${soundBtn()}${m ? `<img class="disc" src="${safeUrl(m.thumb)}" alt="${esc(m.title)}">` : ''}</div></section>`; }).join('') || `<p class="empty">${friends ? 'Belum ada reels dari teman.' : 'Belum ada reels. Unggah satu video.'}</p>`}</div>`;
  },
  u(name, tab = 'posts') {
    const u = db.profiles.find(p => p.username === name); if (!u) return `${head(back, 'Profil')}<p class="empty">Akun tidak ditemukan.</p>`;
    const mine = u.id === ME, posts = db.posts.filter(p => p.user_id === u.id).sort(byNew);
    const mention = new RegExp(`@${u.username.replace(/\./g, '\\.')}(?![a-z0-9._])`, 'i');
    const list = { posts: () => posts, reels: () => posts.filter(isReel), reposts: () => db.posts.filter(p => db.reposts.some(r => r.post_id === p.id && r.user_id === u.id)),
      tagged: () => db.posts.filter(p => mention.test(p.caption || '')), saved: () => mine ? db.posts.filter(p => has('saves', p.id)) : [] };
    const story = activeStories().some(s => s.user_id === u.id), note = noteOf(u.id);
    const stat = (n, l, act) => `<button ${act ? `data-act="${act}" data-id="${u.id}"` : ''}><b>${short(n)}</b><span>${l}</span></button>`;
    return `${mine ? head(plus, `<a href="#/settings">${esc(u.username)}${badge(u)}</a>`, `<a href="#/settings" aria-label="Pengaturan">${icon('menu')}</a>`) : head(back, esc(u.username) + badge(u))}
      <div class="page profile"><div class="ptop"><div class="pava">${mine || note ? `<button class="bubble" data-act="${mine ? 'note' : 'none'}">${note ? esc(note.text) : 'Catatan...'}</button>` : ''}<button data-act="${story ? 'story' : mine ? 'addstory' : 'none'}" data-id="${u.id}">${ava(u, 86, story ? 'ring' : '')}</button>${mine ? '<button class="badge-plus" data-act="addstory" aria-label="Tambah cerita">+</button>' : ''}</div>
        <div class="grow"><b>${esc(u.full_name || u.username)}</b> <small class="inline">${esc(u.pronouns || '')}</small><div class="stats">${stat(posts.length, 'postingan')}${stat(db.follows.filter(f => f.following_id === u.id).length, 'pengikut', 'followers')}${stat(db.follows.filter(f => f.follower_id === u.id).length, 'mengikuti', 'following')}</div></div></div>
      <div class="bio">${u.category ? `<small>${esc(u.category)}</small>` : ''}<p>${rich(u.bio)}</p>${/^https:\/\//.test(u.website || '') ? `<a class="site" href="${esc(u.website)}" target="_blank" rel="noopener nofollow">${icon('link')} ${esc(u.website.slice(8))}</a>` : ''}${profileSong(u, mine)}</div>
      <div class="pbtns">${mine ? `<a class="btn" href="#/edit">Edit profil</a><button class="btn" data-act="shareprofile" data-id="${u.id}">Bagikan profil</button>` : `${followBtn(u.id)}<a class="btn" href="#/dm/${u.id}">Kirim pesan</a>`}</div>
      ${highlightRow(u.id)}
      <nav class="tabs">${[['posts', 'grid', 'Postingan'], ['reels', 'reels', 'Reels'], ['reposts', 'repost', 'Posting ulang'], ['tagged', 'tagged', 'Ditandai']].map(([k, i, l]) => `<a class="${tab === k ? 'on' : ''}" href="#/u/${encodeURIComponent(u.username)}/${k}" aria-label="${l}">${icon(i)}</a>`).join('')}</nav>
      ${tab === 'saved' ? '<h4 class="sect">Tersimpan</h4>' : ''}${grid((list[tab] || list.posts)())}</div>`;
  },
  dm(other) {
    const mine = db.messages.filter(m => m.from_id === ME || m.to_id === ME).sort((a, b) => a.created_at.localeCompare(b.created_at));
    const talked = [...mine].reverse().map(m => m.from_id === ME ? m.to_id : m.from_id);
    // Permintaan: pesan dari orang yang tidak Anda ikuti dan belum pernah Anda balas
    const isRequest = id => !follows(ME, id) && !mine.some(m => m.from_id === ME && m.to_id === id);
    const peers = [...new Set(talked)].filter(id => isRequest(id) === (dmTab === 'request'));
    const row = id => { const u = user(id), last = [...mine].reverse().find(m => m.from_id === id || m.to_id === id), un = mine.some(m => m.from_id === id && m.to_id === ME && !m.read);
      return `<a class="urow ${id === other ? 'on' : ''}" href="#/dm/${id}">${ava(u, 56)}<div class="grow"><b class="uname">${esc(u.username)}${badge(u)}</b><small class="${un ? 'bold' : ''}">${esc((last.from_id === ME ? 'Anda: ' : '') + (last.text || (last.post_id ? 'Membagikan postingan' : 'Mengirim foto'))) + ' • ' + ago(last.created_at)}</small></div>${un ? '<i class="udot"></i>' : ''}</a>`; };
    const list = peers.map(row).join('') || `<div class="empty"><span class="bigic">${icon('send')}</span><h3>${dmTab === 'request' ? 'Tidak ada permintaan' : 'Mulai percakapan'}</h3><p>Kirim foto atau bagikan reel ke teman.</p><button class="btn primary wide" data-act="newdm">Kirim pesan</button></div>`;
    const sugg = suggestions(3);
    let chat = `<div class="empty"><span class="bigic">${icon('send')}</span><h3>Pesan Anda</h3><p>Pilih teman untuk mulai mengobrol.</p></div>`;
    if (other) { const u = user(other), msgs = mine.filter(m => m.from_id === other || m.to_id === other);
      chat = `<header class="urow"><a class="backbtn" href="#/dm" aria-label="Kembali">${icon('back')}</a>${ava(u)}<div class="grow">${ulink(u)}<small>${esc(u.full_name)}</small></div></header><div class="msgs">${msgs.map(m => {
        const p = m.post_id && db.posts.find(x => x.id === m.post_id);
        return `<div class="msg ${m.from_id === ME ? 'me' : ''}">${p ? `<a class="shared" href="#/p/${p.id}">${media(p.media[0], p)}<small>${esc(user(p.user_id).username)}</small></a>` : ''}${safeUrl(m.media) ? `<img src="${safeUrl(m.media)}" alt="Foto">` : ''}${m.text ? `<span>${rich(m.text)}</span>` : ''}</div>`; }).join('')}${seenMark(msgs.at(-1))}</div>
      <form class="send glass" data-form="dm" data-id="${other}"><label aria-label="Kirim foto">${icon('image')}<input type="file" accept="image/*" data-change="dmfile" data-id="${other}" hidden></label><input name="text" placeholder="Kirim pesan..." maxlength="1000" autocomplete="off" required><button class="link">Kirim</button></form>`; }
    return `<div class="dm ${other ? 'open' : ''}"><div class="dmlist">${head(back, esc(user(ME).username), `<button data-act="newdm" aria-label="Pesan baru">${icon('plus')}</button>`)}
      <a class="bar" href="#/find">${icon('search')} Cari</a>${noteRow()}
      <div class="chips">${[['main', 'Utama'], ['request', 'Permintaan']].map(([k, l]) => `<button class="${dmTab === k ? 'on' : ''}" data-act="dmtab" data-id="${k}">${l}</button>`).join('')}</div>
      ${list}${sugg.length ? `<h4 class="sect">Akun untuk diikuti</h4>${sugg.map(u => userRow(u, followBtn(u.id), 'Saran untuk Anda')).join('')}` : ''}</div><div class="chat">${chat}</div></div>`;
  },
  notif() {
    const text = { like: 'menyukai postingan Anda.', comment: 'mengomentari postingan Anda.', follow: 'mulai mengikuti Anda.', reply: 'membalas komentar Anda.' };
    const list = db.notifications.filter(n => n.user_id === ME).sort(byNew);
    const item = n => { const u = user(n.actor_id), p = db.posts.find(x => x.id === n.post_id);
      return `<div class="urow ${n.read ? '' : 'fresh'}">${ava(u, 52)}<div class="grow"><p>${ulink(u)} ${text[n.type] || ''} <small class="inline">${ago(n.created_at)}</small></p>${n.type !== 'follow' ? `<a class="small-link" href="#/dm/${u.id}">Kirim pesan</a>` : ''}</div>${p ? `<a class="thumb" href="#/p/${p.id}">${media(p.media[0], p)}</a>` : n.type === 'follow' ? followBtn(u.id) : ''}</div>`; };
    const age = n => (Date.now() - new Date(n.created_at)) / 864e5;
    const groups = [['Unggulan', n => !n.read], ['Hari ini', n => n.read && age(n) < 1], ['7 hari terakhir', n => n.read && age(n) >= 1 && age(n) < 7], ['Sebelumnya', n => n.read && age(n) >= 7]];
    const sugg = suggestions(3);
    return `${head(back, 'Notifikasi')}<div class="page narrow">${groups.map(([title, fn]) => { const g = list.filter(fn); return g.length ? `<h4 class="sect">${title}</h4>${g.map(item).join('')}` : ''; }).join('')}
      <div class="done"><span class="bigic">${icon('check')}</span><p>${list.length ? 'Anda sudah mengikuti semua kabar terbaru' : 'Belum ada notifikasi.'}</p></div>
      ${sugg.length ? `<h4 class="sect">Disarankan untuk Anda</h4>${sugg.map(u => userRow(u, followBtn(u.id), 'Mungkin Anda kenal')).join('')}` : ''}</div>`;
  }
};
pages.explore = pages.search;

/* ---------- kerangka & router ---------- */
function navHtml(route) {
  const me = user(ME);
  const item = (r, ic, text, badge = 0, cls = '') => `<a href="#/${r}" class="nav ${route === r ? 'on' : ''} ${cls}" aria-label="${text}">${icon(ic, route === r && ['home', 'send'].includes(ic))}<span>${text}</span>${badge ? `<i>${badge}</i>` : ''}</a>`;
  return `<nav class="side-nav glass"><a class="logo" href="#/">Socialy</a>
    ${item('', 'home', 'Beranda')}${item('reels', 'reels', 'Reels')}${item('dm', 'send', 'Pesan', unreadDM())}${item('search', 'search', 'Cari')}
    ${item('music', 'music', 'Musik', 0, 'desk')}${item('notif', 'heart', 'Notifikasi', unreadN(), 'desk')}
    <button class="nav desk" data-act="create">${icon('plus')}<span>Buat</span></button>
    <a href="#/u/${encodeURIComponent(me.username)}" class="nav ${route === 'u' ? 'on' : ''}" aria-label="Profil">${ava(me, 28)}<span>Profil</span></a>
    <button class="nav desk bottom" data-act="theme">${icon('moon')}<span>Ganti tema</span></button></nav>`;
}
async function render(keepScroll = false) {
  if (!ME) return renderAuth();
  const [route = '', a, b] = location.hash.slice(2).split('/').map(decodeURIComponent);
  const y = scrollY;
  if (route === 'notif') { const un = db.notifications.filter(n => n.user_id === ME && !n.read); if (un.length) setTimeout(() => un.forEach(n => api.update('notifications', { id: n.id }, { read: true })), 1500); }
  if (route === 'dm' && a) for (const m of db.messages.filter(m => m.from_id === a && m.to_id === ME && !m.read)) await api.update('messages', { id: m.id }, { read: true });
  const name = pages[route] ? route : 'home';
  const fresh = lastHash !== location.hash; lastHash = location.hash;
  app.innerHTML = navHtml(route) + `<main class="r-${name} ${fresh ? 'enter' : ''}">${pages[name](a, b)}</main>`;
  scrollTo(0, keepScroll ? y : 0);
  const m = $('.msgs'); if (m) m.scrollTop = 1e9;
  if (name === 'music') songBrowser($('#library'), playSong);
  settings.mount(name);
  autoplay();
}
let observer;
function autoplay() {
  observer?.disconnect();
  observer = new IntersectionObserver(es => es.forEach(e => { const v = e.target; if (e.isIntersecting) { v.muted = sound.muted || v.hasAttribute('data-vmute'); v.play().catch(() => {}); } else v.pause(); }), { threshold: .6 });
  document.querySelectorAll('video[data-auto]').forEach(v => observer.observe(v));
}
const enter = work => busy(async () => { ME = await work(); history.replaceState(null, '', '#/'); await render(); });

/* ---------- buat, edit, bagikan ---------- */
const create = mode => openCamera(mode, ME, async m => { if (m !== 'story' && location.hash !== '#/') location.hash = '#/'; else await render(); });
function createMenu() {
  const m = modal(`<i class="grab"></i><h3>Buat</h3>${[['reel', 'reels', 'Reel'], ['post', 'grid', 'Posting'], ['story', 'plus', 'Cerita'], ['highlight', 'heart', 'Sorotan']].map(([k, i, l]) => `<button class="set-row" data-make="${k}">${icon(i)}<span class="grow">${l}</span></button>`).join('')}`, 'bottom');
  m.addEventListener('click', e => { const k = e.target.closest('[data-make]')?.dataset.make; if (!k) return; kill(m); if (k === 'highlight') { location.hash = '#/archive'; toast('Buka cerita di arsip, lalu ketuk Sorot.'); } else create(k); });
}
function editCaption(p) {
  const m = modal(`<h3>Edit keterangan</h3><form><textarea maxlength="2200">${esc(p.caption)}</textarea><button class="btn primary">Simpan</button></form>`);
  $('form', m).onsubmit = e => { e.preventDefault(); run(async () => { await api.update('posts', { id: p.id }, { caption: $('textarea', m).value.trim() }); kill(m); await render(true); }); };
}
const copy = hash => navigator.clipboard.writeText(`${location.origin}${location.pathname}${hash}`).then(() => toast('Tautan disalin'), () => toast('Gagal menyalin'));
function share(id) {
  const m = modal(`<i class="grab"></i><h3>Bagikan</h3><button class="row-btn" data-copy>Salin tautan</button>${db.profiles.filter(u => u.id !== ME).map(u => userRow(u, `<button class="btn primary" data-to="${u.id}">Kirim</button>`)).join('')}`, 'bottom');
  m.addEventListener('click', e => { const t = e.target.closest('[data-to]');
    if (e.target.closest('[data-copy]')) copy(`#/p/${id}`);
    if (t) run(async () => { t.disabled = true; await add('messages', { from_id: ME, to_id: t.dataset.to, text: '', media: '', post_id: id, read: false }); t.textContent = 'Terkirim'; }); });
}

/* ---------- event ---------- */
const run = fn => Promise.resolve().then(fn).catch(e => { console.error(e); toast(e.name === 'QuotaExceededError' ? 'Penyimpanan browser penuh.' : e.message || 'Terjadi kesalahan.'); });
const people = (title, ids) => modal(`<i class="grab"></i><h3>${title}</h3>${ids.map(i => userRow(user(i))).join('') || '<p class="empty">Belum ada.</p>'}`, 'bottom');
const acts = {
  like: id => react('like', id), repost: id => react('repost', id), save: id => react('save', id),
  comments: openComments, share,
  likers: id => people('Disukai oleh', rows('likes', id).map(l => l.user_id)),
  followers: id => people('Pengikut', db.follows.filter(f => f.following_id === id).map(f => f.follower_id)),
  following: id => people('Mengikuti', db.follows.filter(f => f.follower_id === id).map(f => f.following_id)),
  follow: async (id, el) => { el.disabled = true; const on = await toggle('follows', { follower_id: ME, following_id: id }, () => notify(id, 'follow'));
    document.querySelectorAll(`[data-act=follow][data-id="${id}"]`).forEach(b => { b.disabled = false; b.textContent = on ? 'Mengikuti' : 'Ikuti'; b.classList.toggle('primary', !on); }); },
  slide: (_, el) => { const t = $('.track', el.closest('.media')); t.scrollBy({ left: el.dataset.d * t.clientWidth, behavior: 'smooth' }); },
  postmenu: id => { const p = db.posts.find(x => x.id === id); menu([
    { label: 'Buka postingan', run: () => { location.hash = '#/p/' + id; } }, { label: 'Bagikan', run: () => share(id) },
    ...(p.user_id !== ME ? [{ label: isMuted(p.user_id) ? 'Bunyikan akun ini' : 'Senyapkan akun ini', run: () => { toggleMuted(p.user_id); render(true); toast('Diperbarui'); } }] : []),
    ...(p.user_id === ME ? [{ label: 'Edit keterangan', run: () => editCaption(p) },
      { label: 'Hapus postingan', danger: true, run: () => run(async () => { await api.remove('posts', { id }); await render(true); toast('Postingan dihapus'); }) }] : [])]); },
  reply: (id, el) => { const f = el.closest('.modal').querySelector('form'); f.dataset.parent = id; f.text.value = `@${el.dataset.name} `; f.text.focus(); },
  emoji: (_, el) => { const f = el.closest('.modal').querySelector('form'); f.text.value += el.textContent; f.text.focus(); },
  clike: async (id, el) => { await toggle('comment_likes', { comment_id: id, user_id: ME }); redrawComments(el.dataset.post); },
  delcomment: async (id, el) => { await api.remove('comments', { id }); db.comments = db.comments.filter(c => c.parent_id !== id); redrawComments(el.dataset.post); },
  story: openStory, addstory: () => create('story'), create: createMenu, none: () => {},
  archived: id => viewStories([db.stories.find(s => s.id === id)], 0),
  back: () => history.length > 1 ? history.back() : (location.hash = '#/'),
  expand: (_, el) => el.classList.toggle('clamp'),
  more: () => { feedCount += 8; render(true); },
  mute: () => { sound.muted = !sound.muted; document.querySelectorAll('video[data-auto]').forEach(v => v.muted = sound.muted || v.hasAttribute('data-vmute'));
    document.querySelectorAll('.snd').forEach(b => b.innerHTML = icon(sound.muted ? 'mute' : 'sound')); },
  theme: () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('socialy_theme', t); },
  logout: () => run(async () => { await api.signOut(); closeModals(); ME = null; location.hash = '#/'; renderAuth(); }),
  shareprofile: id => copy(`#/u/${encodeURIComponent(user(id).username)}`),
  profilesong: id => { const s = clean(user(id).song); if (s) playSong(s); },
  setsong: async () => { const song = await pickSong(); if (!song) return; await api.update('profiles', { id: ME }, { song: clean(song) }); await render(true); },
  ...authActs,
  guest: () => enter(() => api.guest()),
  dmtab: id => { dmTab = id; render(true); },
  note: editNote, highlight: openHighlight
};
const settings = settingsFeature({ me: () => ME, user, ava, ulink, userRow, head, back, grid, media, render, run, followBtn, logout: () => acts.logout() });
Object.assign(pages, settings.pages);
Object.assign(acts, settings.acts);
addEventListener('socialy:cloudfail', e => setTimeout(() => toast(`Cloudinary gagal: ${e.detail}. File disimpan di Supabase.`), 3200));
applyLite();
acts.newdm = () => { modal(`<i class="grab"></i><h3>Pesan baru</h3>${db.profiles.filter(u => u.id !== ME).map(u => userRow(u, `<a class="btn primary" href="#/dm/${u.id}">Obrolan</a>`)).join('') || '<p class="empty">Belum ada pengguna lain.</p>'}`, 'bottom'); };
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el) return void run(() => acts[el.dataset.act](el.dataset.id, el));
  const v = e.target.closest('video[data-tap]'); if (v) v.paused ? v.play() : v.pause();
});
document.addEventListener('dblclick', e => {
  const m = e.target.closest('[data-dbl]'); if (!m || e.target.closest('button')) return;
  const h = document.createElement('div'); h.className = 'burst'; h.innerHTML = icon('heart', true); m.append(h); setTimeout(() => h.remove(), 900);
  run(() => react('like', m.dataset.dbl, true));
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault();
  const kind = f.dataset.form, data = Object.fromEntries(new FormData(f)), btn = $('button.btn, button.link', f);
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  run(async () => {
    if (kind === 'login' || kind === 'signup') {
      const input = { ...data, email: data.email.trim().toLowerCase(), remember: !!data.remember, captchaToken: captchaToken() };
      try { await enter(() => kind === 'login' ? api.signIn(input) : api.signUp(input)); } finally { resetCaptcha(); }
    }
    const text = data.text?.trim();
    if (kind === 'comment' && text) {
      const id = f.dataset.id, parent = f.dataset.parent || null, p = db.posts.find(x => x.id === id);
      await add('comments', { post_id: id, user_id: ME, text, parent_id: parent });
      const to = parent && db.comments.find(c => c.id === parent)?.user_id;
      if (to) await notify(to, 'reply', id);
      if (to !== p.user_id) await notify(p.user_id, 'comment', id);
      f.reset(); delete f.dataset.parent; redrawComments(id);
    }
    if (kind === 'dm' && text) { await add('messages', { from_id: ME, to_id: f.dataset.id, text, media: '', post_id: null, read: false }); await render(true); $('.send input[name=text]')?.focus(); }
  }).finally(() => { if (btn) btn.disabled = false; });
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change=dmfile]'); if (!el?.files[0]) return;
  run(async () => { const { blob } = await shrink(el.files[0]); await add('messages', { from_id: ME, to_id: el.dataset.id, text: '', media: await api.upload(blob), post_id: null, read: false }); await render(true); });
});
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return; const q = e.target.value.trim().toLowerCase();
  $('#results').innerHTML = q.startsWith('#') && q.length > 1 ? `<a class="row-btn" href="#/tag/${encodeURIComponent(q.slice(1))}">Lihat ${esc(q)}</a>`
    : db.profiles.filter(u => u.id !== ME && (u.username + ' ' + u.full_name).toLowerCase().includes(q)).map(u => userRow(u, '')).join('') || '<p class="empty">Tidak ditemukan.</p>';
});
document.addEventListener('scroll', e => { const t = e.target; if (t.classList?.contains('track')) { const i = Math.round(t.scrollLeft / t.clientWidth); t.parentElement.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i)); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const top = [...document.querySelectorAll('.overlay,.viewer,.full')].at(-1); if (top) kill(top); } });
addEventListener('hashchange', () => { closeModals(); run(() => render()); });

/* ---------- mulai ---------- */
// Distorsi kaca cair hanya didukung mesin Chromium; browser lain memakai kaca bening biasa
if (navigator.userAgentData?.brands.some(b => b.brand === 'Chromium')) document.documentElement.classList.add('liquid');
document.documentElement.dataset.theme = localStorage.getItem('socialy_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const intro = splash();
run(async () => {
  ME = await api.init();
  if (ME && !db.profiles.some(p => p.id === ME)) ME = null;
  await render();
  await intro;
  api.subscribe(() => { const typing = document.activeElement?.matches('input,textarea'); if (ME && !typing && !$('.overlay,.viewer,.full')) render(true); });
});
