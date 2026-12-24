// Musik: pencarian, satu pemutar YouTube bersama, lirik, pemilih & pemotong lagu, pemutar mini.
import { $, icon, esc, safeUrl, toast, modal, kill, fmt } from './ui.js';

export const sound = { muted: true };
export const LIMIT = { image: 15, video: 30 };

/* ---------- data ---------- */
export async function search(q) {
  const r = await fetch('api/music/search?q=' + encodeURIComponent(q)).catch(() => null);
  if (!r?.ok) throw new Error('Layanan musik belum aktif. Ia berjalan setelah situs di-deploy ke Vercel.');
  return (await r.json()).results.filter(valid);
}
const cache = new Map();
export function lyrics(m) {
  if (!cache.has(m.id)) cache.set(m.id, fetch(`api/music/lyrics?title=${encodeURIComponent(m.title)}&artist=${encodeURIComponent(m.artist)}&duration=${m.dur || 0}`)
    .then(r => r.ok ? r.json() : { lines: [] }).then(d => d.lines || []).catch(() => { cache.delete(m.id); return []; }));
  return cache.get(m.id);
}
const valid = m => m && /^[\w-]{11}$/.test(m.id);
export function clean(m, type = 'video') {
  if (!valid(m)) return null;
  const len = Math.min(Math.max(Number(m.len) || LIMIT[type], 3), LIMIT[type]);
  return { id: m.id, title: String(m.title).slice(0, 120), artist: String(m.artist || '').slice(0, 80), thumb: m.thumb, dur: Number(m.dur) || 0, start: Math.max(Number(m.start) || 0, 0), len, style: [0, 1, 2, 3].includes(m.style) ? m.style : 0 };
}
export const attr = m => m ? `data-music="${esc(JSON.stringify(m))}"` : '';
export const label = m => `<span class="mline">${icon('music')}<span>${esc(m.artist)} · ${esc(m.title)}</span></span>`;
export const lyricBox = m => m?.style ? `<div class="lyric s${m.style}" data-lyric="${esc(JSON.stringify(m))}"></div>` : '';

/* ---------- pemutar YouTube ---------- */
let player, ready, want = null, listen = null;
function ensure() {
  return ready ||= new Promise((ok, no) => {
    const host = document.createElement('div'); host.id = 'yt'; host.innerHTML = '<div></div>'; document.body.append(host);
    const make = () => { player = new window.YT.Player(host.firstChild, { width: 200, height: 200, playerVars: { playsinline: 1, controls: 0 },
      events: { onReady: () => ok(), onStateChange: e => { if (e.data === 0 && listen) step(1); else if (e.data === 0 && want) player.seekTo(want.start, true); bar(); },
        onError: () => toast('Lagu ini tidak bisa diputar di luar YouTube.') } }); };
    if (window.YT?.Player) return make();
    window.onYouTubeIframeAPIReady = make;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ready = null; host.remove(); no(); }; document.head.append(s);
  });
}
function load(m, start) {
  ensure().then(() => { player.loadVideoById({ videoId: m.id, startSeconds: start }); }).catch(() => toast('Pemutar musik gagal dimuat.'));
}
const now = () => player?.getCurrentTime?.() || 0;
const playing = () => player?.getPlayerState?.() === 1;

function playClip(m) {
  if (want?.id === m.id && want.start === m.start && want.len === m.len) return;
  want = m; load(m, m.start);
}
function stopClip() { if (!want) return; want = null; player?.pauseVideo?.(); }

/* ---------- mode mendengarkan ---------- */
export function playSong(track, queue = [track]) {
  want = null; listen = { queue, i: Math.max(queue.findIndex(t => t.id === track.id), 0), paused: false };
  load(listen.queue[listen.i], 0); bar();
}
function step(d) { if (!listen) return; listen.i = (listen.i + d + listen.queue.length) % listen.queue.length; listen.paused = false; load(listen.queue[listen.i], 0); bar(); }
export function toggleListen() { if (!listen) return; listen.paused = !listen.paused; listen.paused ? player?.pauseVideo?.() : player?.playVideo?.(); bar(); }
export function stopAll() { listen = null; want = null; player?.stopVideo?.(); bar(); }
export const current = () => listen?.queue[listen.i];

function bar() {
  let b = $('#mini');
  const t = current();
  if (!t) return b?.remove();
  if (!b) {
    b = document.createElement('div'); b.id = 'mini'; b.className = 'glass'; document.body.append(b);
    b.onclick = e => { const a = e.target.closest('button')?.dataset.m;
      if (a === 'toggle') toggleListen(); else if (a === 'next') step(1); else if (a === 'x') stopAll(); else nowPlaying(); };
  }
  const key = t.id + listen.paused;
  if (b.dataset.key === key) return;
  b.dataset.key = key;
  b.innerHTML = `<img src="${safeUrl(t.thumb)}" alt=""><div class="grow"><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></div>
    <button data-m="toggle" aria-label="Putar atau jeda">${icon(listen.paused ? 'play' : 'pause', true)}</button><button data-m="next" aria-label="Berikutnya">${icon('skip', true)}</button><button data-m="x" aria-label="Tutup pemutar">${icon('x')}</button>`;
}
function nowPlaying() {
  let shown = '';
  const m = modal('<div class="np"></div>', 'bottom');
  const draw = async () => {
    const t = current(); if (!t || !m.isConnected) return clearInterval(timer);
    if (shown !== t.id) {
      shown = t.id;
      $('.np', m).innerHTML = `<img class="cover" src="${safeUrl(t.thumb)}" alt=""><h3>${esc(t.title)}</h3><small>${esc(t.artist)}</small><input type="range" min="0" max="${t.dur || 300}" value="0" aria-label="Posisi lagu"><div class="lines"><p class="muted">Memuat lirik...</p></div>`;
      $('input', m).onchange = e => player?.seekTo?.(Number(e.target.value), true);
      const lines = await lyrics(t);
      if (shown === t.id && m.isConnected) $('.lines', m).innerHTML = lines.map(l => `<p data-t="${l.t}">${esc(l.text)}</p>`).join('') || '<p class="muted">Lirik tidak tersedia.</p>';
      return;
    }
    const pos = now(); $('input', m).value = pos;
    const on = [...m.querySelectorAll('[data-t]')].filter(p => Number(p.dataset.t) <= pos + .2).at(-1);
    if (on && !on.classList.contains('on')) { m.querySelector('.lines .on')?.classList.remove('on'); on.classList.add('on'); const box = on.parentElement; box.scrollTo({ top: on.offsetTop - box.offsetTop - 60, behavior: 'smooth' }); }
  };
  const timer = setInterval(draw, 300); draw();
}

/* ---------- detak: menentukan klip mana yang berbunyi + memperbarui lirik ---------- */
const clock = new WeakMap();
function visible(el) {
  const r = el.getBoundingClientRect(), mid = r.top + r.height / 2;
  return r.width > 0 && mid > 0 && mid < innerHeight;
}
setInterval(() => {
  if (document.hidden) return;
  const layer = [...document.querySelectorAll('.overlay,.viewer,.full')].at(-1) || document.getElementById('app');
  const els = [...(layer.matches('[data-music]') ? [layer] : []), ...layer.querySelectorAll('[data-music]')].filter(visible);
  // pilih yang paling dekat ke tengah layar
  els.sort((a, b) => Math.abs(a.getBoundingClientRect().top + a.clientHeight / 2 - innerHeight / 2) - Math.abs(b.getBoundingClientRect().top + b.clientHeight / 2 - innerHeight / 2));
  const el = els[0], force = el?.hasAttribute('data-force');
  if (el && (force || (!sound.muted && (!listen || listen.paused)))) {
    if (force && listen && !listen.paused) toggleListen();
    try { const m = JSON.parse(el.dataset.music); if (valid(m)) playClip(m); } catch { /* data rusak diabaikan */ }
  } else stopClip();
  if (want && playing() && now() >= want.start + want.len) player.seekTo(want.start, true);

  document.querySelectorAll('[data-lyric]').forEach(async box => {
    const m = JSON.parse(box.dataset.lyric);
    if (!clock.has(box)) clock.set(box, Date.now());
    const lines = await lyrics(m);
    const pos = want?.id === m.id && want.start === m.start && playing() ? now() : m.start + ((Date.now() - clock.get(box)) / 1000) % m.len;
    const text = lines.filter(l => l.t <= pos + .2).at(-1)?.text || '';
    if (box.textContent !== text) box.textContent = text;
  });
}, 250);

/* ---------- daftar lagu (dipakai halaman Musik & pemilih) ---------- */
export const TABS = [['foryou', 'Untuk Anda', 'lagu indonesia hits'], ['trend', 'Sedang tren', 'lagu viral terbaru'], ['saved', 'Tersimpan', '']];
const savedSongs = () => { try { return JSON.parse(localStorage.getItem('socialy_songs')) || []; } catch { return []; } };
export function songBrowser(root, onPick) {
  let tab = 'foryou', list = [], seq = 0, timer;
  root.innerHTML = `<label class="bar">${icon('search')}<input placeholder="Cari..." aria-label="Cari lagu"></label>
    <div class="chips">${TABS.map(([k, l]) => `<button type="button" data-tab="${k}">${l}</button>`).join('')}</div><div class="songs"></div>`;
  const box = $('.songs', root), input = $('input', root);
  const draw = () => box.innerHTML = list.map((t, i) => `<div class="song ${current()?.id === t.id ? 'on' : ''}"><button type="button" data-i="${i}"><img src="${safeUrl(t.thumb)}" alt="" loading="lazy"><span class="grow"><b>${esc(t.title)}</b><small>${esc(t.artist)}${t.dur ? ' • ' + fmt(t.dur) : ''}</small></span></button>
    <button type="button" data-save="${i}" aria-label="Simpan lagu">${icon('save', savedSongs().some(s => s.id === t.id))}</button></div>`).join('') || '<p class="empty">Belum ada lagu.</p>';
  const fetchList = async () => {
    const q = input.value.trim(), id = ++seq;
    root.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', !q && b.dataset.tab === tab));
    if (!q && tab === 'saved') { list = savedSongs(); return draw(); }
    box.innerHTML = '<p class="empty">Mencari...</p>';
    try { const r = await search(q || TABS.find(t => t[0] === tab)[2]); if (id === seq) { list = r; draw(); } }
    catch (e) { if (id === seq) box.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
  };
  input.oninput = () => { clearTimeout(timer); timer = setTimeout(fetchList, 450); };
  root.onclick = e => {
    const t = e.target.closest('[data-tab]'), p = e.target.closest('[data-i]'), s = e.target.closest('[data-save]');
    if (t) { tab = t.dataset.tab; input.value = ''; fetchList(); }
    if (p) { onPick(list[p.dataset.i], list); draw(); }
    if (s) { const song = list[s.dataset.save], all = savedSongs(); localStorage.setItem('socialy_songs', JSON.stringify(all.some(x => x.id === song.id) ? all.filter(x => x.id !== song.id) : [song, ...all].slice(0, 100))); draw(); }
  };
  fetchList();
}

/** Lembar pemilih lagu. Mengembalikan lagu terpilih atau null. */
export function pickSong() {
  return new Promise(done => {
    let chosen = null, result = null;
    const m = modal('<i class="grab"></i><div class="browser"></div><div class="preview" hidden></div>', 'bottom tall', () => done(result));
    const foot = $('.preview', m);
    songBrowser($('.browser', m), t => {
      chosen = t; foot.hidden = false; m.setAttribute('data-force', '');
      m.dataset.music = JSON.stringify(clean({ ...t, start: 0, len: 30 }));
      foot.innerHTML = `<img src="${safeUrl(t.thumb)}" alt=""><span class="grow"><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></span><button type="button" data-p="pause" aria-label="Jeda">${icon('pause', true)}</button><button type="button" data-p="go" class="go" aria-label="Pakai lagu ini">${icon('arrow')}</button>`;
    });
    foot.onclick = e => {
      const a = e.target.closest('[data-p]')?.dataset.p;
      if (a === 'pause') { if (m.dataset.music) { delete m.dataset.music; m.removeAttribute('data-force'); e.target.closest('button').innerHTML = icon('play', true); } else { m.dataset.music = JSON.stringify(clean({ ...chosen, start: 0, len: 30 })); m.setAttribute('data-force', ''); e.target.closest('button').innerHTML = icon('pause', true); } }
      if (a === 'go') { result = chosen; kill(m); }
    };
  });
}

/** Layar potong lagu + gaya lirik. Mengembalikan objek musik, 'remove', atau null (batal). */
export function trimSong(song, type, preview) {
  return new Promise(done => {
    let result = null, lines = [], on = true;
    const lengths = type === 'video' ? [10, 20, 30] : [5, 10, 15];
    const s = clean({ ...song, len: song.len || LIMIT[type] }, type);
    const max = () => Math.max((s.dur || 240) - s.len, 0);
    const el = document.createElement('div'); el.className = 'full trim';
    el.innerHTML = `<header><button data-t="cancel">Batal</button><span class="grow"></span><img src="${safeUrl(s.thumb)}" alt="${esc(s.title)}"><button data-t="remove">Hapus musik</button><span class="grow"></span><button data-t="ok" aria-label="Selesai">${icon('check')}</button></header>
      <div class="stage">${preview}<div class="roll"></div></div>
      <div class="styles">${[0, 1, 2, 3].map(n => `<button data-style="${n}" aria-label="${n ? 'Gaya lirik ' + n : 'Tanpa lirik'}">${n ? `<span class="lyric s${n}">Aa</span>` : '⊘'}</button>`).join('')}</div>
      <div class="bubble-t"></div>
      <div class="seek"><button class="len" data-t="len" aria-label="Durasi klip"></button><input type="range" min="0" step="1" aria-label="Mulai lagu dari"><button data-t="play" aria-label="Putar atau berhenti">${icon('pause', true)}</button></div>
      <div class="wave" aria-hidden="true">${Array.from({ length: 60 }, (_, i) => `<i style="height:${30 + (i * 37 % 70)}%"></i>`).join('')}</div>`;
    document.body.append(el);
    const range = $('input', el), roll = $('.roll', el);
    const apply = () => {
      s.start = Math.min(s.start, max()); range.max = max(); range.value = s.start;
      $('.len', el).textContent = s.len; $('.bubble-t', el).textContent = `${fmt(s.start)} – ${fmt(s.start + s.len)}`;
      if (on) { el.dataset.music = JSON.stringify(s); el.setAttribute('data-force', ''); } else { delete el.dataset.music; el.removeAttribute('data-force'); }
      el.querySelectorAll('[data-style]').forEach(b => b.classList.toggle('on', Number(b.dataset.style) === s.style));
      const near = lines.filter(l => l.t >= s.start - 6 && l.t <= s.start + s.len + 6);
      roll.className = `roll s${s.style}`;
      roll.innerHTML = !s.style ? '<p class="on">Hanya Musik</p>' : near.map(l => `<p data-at="${l.t}">${esc(l.text)}</p>`).join('') || '<p class="on">Lirik tidak tersedia</p>';
    };
    const timer = setInterval(() => {
      if (!el.isConnected) return clearInterval(timer);
      if (!s.style) return;
      const pos = playing() && want?.id === s.id ? now() : s.start;
      const cur = [...roll.querySelectorAll('[data-at]')].filter(p => Number(p.dataset.at) <= pos + .2).at(-1);
      roll.querySelectorAll('[data-at]').forEach(p => p.classList.toggle('on', p === cur));
      if (cur) roll.scrollTo({ top: cur.offsetTop - roll.clientHeight / 2, behavior: 'smooth' });
    }, 300);
    const close = () => { clearInterval(timer); el.remove(); done(result); };
    el._cleanup = close;
    range.oninput = () => { s.start = Number(range.value); $('.bubble-t', el).textContent = `${fmt(s.start)} – ${fmt(s.start + s.len)}`; };
    range.onchange = apply;
    el.onclick = e => {
      const a = e.target.closest('[data-t]')?.dataset.t, st = e.target.closest('[data-style]');
      if (st) { s.style = Number(st.dataset.style); apply(); }
      if (a === 'len') { s.len = lengths[(lengths.indexOf(s.len) + 1) % lengths.length]; apply(); }
      if (a === 'play') { on = !on; $('[data-t=play]', el).innerHTML = icon(on ? 'pause' : 'play', true); apply(); }
      if (a === 'ok') { result = s; close(); }
      if (a === 'remove') { result = 'remove'; close(); }
      if (a === 'cancel') close();
    };
    apply(); lyrics(s).then(l => { lines = l; apply(); });
  });
}
