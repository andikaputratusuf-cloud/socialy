// Kamera, editor cerita/postingan (musik, lirik, teks, filter, bisukan video).
import { db, api, add } from './store.js';
import { $, icon, esc, toast, modal, kill, shrink, fcls, safeUrl, FILTERS } from './ui.js';
import { pickSong, trimSong, clean, attr, label, lyricBox, sound } from './music.js';

export function openCamera(mode, me, done) {
  const el = document.createElement('div'); el.className = 'full camera';
  el.innerHTML = `<div class="view"><video autoplay playsinline muted></video><p class="hint">Membuka kamera...</p>
      <button class="round tl" data-c="x" aria-label="Tutup">${icon('x')}</button><div class="rec" hidden></div></div>
    <button class="shutter" aria-label="Ketuk untuk foto, tahan untuk video"></button>
    <footer><label class="round" aria-label="Buka galeri">${icon('image')}<input type="file" hidden></label>
      <div class="modes"><button data-mode="post">POSTINGAN</button><button data-mode="story">CERITA</button><button data-mode="reel">REEL</button></div>
      <button class="round" data-c="flip" aria-label="Balik kamera">${icon('flip')}</button></footer>`;
  document.body.append(el);
  const video = $('video', el), shutter = $('.shutter', el), hint = $('.hint', el);
  let stream, facing = 'environment', rec, hold, limit, closed = false;
  const stopStream = () => stream?.getTracks().forEach(t => t.stop());
  el._cleanup = () => { closed = true; clearTimeout(hold); clearTimeout(limit); if (rec?.state === 'recording') { rec.onstop = null; rec.stop(); } stopStream(); el.remove(); };
  const setMode = m => {
    mode = m; el.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    const gallery = $('input', el); gallery.accept = m === 'reel' ? 'video/*' : 'image/*,video/*'; gallery.multiple = m === 'post';
  };
  const start = async () => {
    stopStream();
    try {
      // rasio 4:3 = seluruh sensor kamera. Meminta 9:16 membuat banyak HP memotong gambar (terlihat nge-zoom)
      const v = { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } };
      const s = await navigator.mediaDevices.getUserMedia({ video: v, audio: true }).catch(() => navigator.mediaDevices.getUserMedia({ video: v }));
      if (closed) return s.getTracks().forEach(t => t.stop());
      stream = s; video.srcObject = s; hint.textContent = '';
      video.style.transform = facing === 'user' ? 'scaleX(-1)' : '';
      const track = s.getVideoTracks()[0], zoom = track.getCapabilities?.().zoom;
      if (zoom) track.applyConstraints({ advanced: [{ zoom: zoom.min }] }).catch(() => {});
    } catch { hint.textContent = 'Kamera tidak bisa dibuka. Pilih dari galeri di kiri bawah.'; }
  };
  const next = files => { kill(el); openEditor(files, mode, me, done); };
  const photo = () => {
    if (!video.videoWidth) return toast('Kamera belum siap.');
    const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
    const ctx = c.getContext('2d');
    if (facing === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }   // sama seperti pratinjau
    ctx.drawImage(video, 0, 0);
    c.toBlob(b => next([new File([b], 'foto.jpg', { type: 'image/jpeg' })]), 'image/jpeg', .9);
  };
  const record = () => {
    hold = null;
    if (!stream || !window.MediaRecorder) return toast('Perekaman video tidak didukung.');
    const chunks = [];
    rec = new MediaRecorder(stream, { videoBitsPerSecond: 3_000_000 });
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = () => { const type = (rec.mimeType || 'video/webm').split(';')[0]; next([new File(chunks, 'video', { type })]); };
    rec.start(); shutter.classList.add('on'); $('.rec', el).hidden = false;
    limit = setTimeout(() => rec.state === 'recording' && rec.stop(), 30000);
  };
  // Reel: ketuk untuk mulai/berhenti. Lainnya: ketuk = foto, tahan = video
  shutter.onpointerdown = e => { if (mode === 'reel') return; shutter.setPointerCapture(e.pointerId); hold = setTimeout(record, 400); };
  shutter.onpointerup = () => { if (mode === 'reel') return; if (hold) { clearTimeout(hold); hold = null; photo(); } else if (rec?.state === 'recording') rec.stop(); };
  shutter.onclick = e => { if (mode === 'reel') return rec?.state === 'recording' ? rec.stop() : record(); if (e.detail === 0) photo(); };
  $('input', el).onchange = e => {
    const files = [...e.target.files].slice(0, mode === 'post' ? 10 : 1);
    if (!files.length) return;
    if (mode === 'reel' && !files[0].type.startsWith('video')) return toast('Reel harus berupa video.');
    next(files);
  };
  el.onclick = e => {
    const a = e.target.closest('[data-c]')?.dataset.c, md = e.target.closest('[data-mode]')?.dataset.mode;
    if (a === 'x') kill(el);
    if (a === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; start(); }
    if (md) setMode(md);
  };
  setMode(mode); start();
}

export function openEditor(files, mode, me, done) {
  if (mode === 'story') files = files.slice(0, 1);
  const items = files.map(f => ({ file: f, type: f.type.startsWith('video') ? 'video' : 'image', url: URL.createObjectURL(f) }));
  const type = items.some(i => i.type === 'video') ? 'video' : 'image';
  let music = null, filter = '', muted = false, overlay = '', sending = false;
  const el = document.createElement('div'); el.className = 'full editor';
  const owner = db.profiles.find(p => p.id === me);
  const avatar = safeUrl(owner?.avatar) ? `<span class="ava" style="--s:22px"><img src="${safeUrl(owner.avatar)}" alt=""></span>` : '';
  const picture = (i, extra = '') => i.type === 'video'
    ? `<video class="${fcls(filter)}" src="${i.url}" autoplay loop playsinline ${muted ? 'muted' : ''} ${extra}></video>`
    : `<img class="${fcls(filter)}" src="${i.url}" alt="Pratinjau">`;
  el.innerHTML = `<div class="stage"></div>
    <button class="round tl" data-e="x" aria-label="Kembali">${icon('back')}</button>
    <div class="tools">
      ${mode === 'story' ? '<button class="round" data-e="text" aria-label="Tambah teks"><b>Aa</b></button>' : ''}
      <button class="round" data-e="music" aria-label="Tambah musik">${icon('music')}</button>
      <button class="round" data-e="filter" aria-label="Filter">${icon('spark')}</button>
      ${type === 'video' ? '<button class="round" data-e="mute" aria-label="Suara video"></button>' : ''}
    </div>
    <div class="filters" hidden>${FILTERS.map(f => `<button data-f="${f}">${f || 'asli'}</button>`).join('')}</div>
    <div class="compose">${mode === 'story'
      ? `<input class="cap" maxlength="200" placeholder="Tambahkan keterangan...">
         <div class="share-row"><button class="pill" data-e="mine">${avatar}Cerita Anda</button><button class="pill" data-e="closefriends"><span class="star-dot">${icon('star', true)}</span>Teman Dekat</button><button class="go-btn" data-e="more" aria-label="Opsi bagikan">${icon('chevron')}</button></div>`
      : `<button class="send-btn" data-e="next">Berikutnya ${icon('arrow')}</button>`}</div>`;
  document.body.append(el);
  const stage = $('.stage', el), cap = $('.cap', el);
  const draw = () => {
    stage.innerHTML = `<div class="track">${items.map(i => `<div class="slide">${picture(i)}</div>`).join('')}</div>
      ${overlay ? `<div class="overlay-text">${esc(overlay)}</div>` : ''}${lyricBox(music)}${music ? `<button class="chip" data-e="trim">${label(music)}</button>` : ''}`;
    if (music) { stage.dataset.music = JSON.stringify(music); stage.setAttribute('data-force', ''); } else { delete stage.dataset.music; stage.removeAttribute('data-force'); }
    const mb = $('[data-e=mute]', el); if (mb) mb.innerHTML = icon(muted ? 'mute' : 'sound');
  };
  el._cleanup = () => { items.forEach(i => URL.revokeObjectURL(i.url)); el.remove(); };
  const edit = async song => {
    stage.removeAttribute('data-force'); delete stage.dataset.music; stage.querySelectorAll('video').forEach(v => v.pause());
    const r = await trimSong(song, type, picture(items[0], 'muted'));
    if (!el.isConnected) return;
    if (r === 'remove') music = null; else if (r) music = clean(r, type);
    draw();
  };
  if (cap) cap.oninput = () => { overlay = cap.value; draw(); };

  const upload = async () => {
    const out = [];
    for (const i of items) { const { blob, type } = await shrink(i.file, mode === 'story' ? 1920 : 1080); out.push({ url: await api.upload(blob), type }); }
    return out;
  };
  const storyRow = m => ({ user_id: me, media: m.url, type: m.type, filter, music, video_muted: muted, overlay: overlay.trim() });
  const finish = msg => { [...document.querySelectorAll('.full.details')].forEach(kill); kill(el); sound.muted = !music; toast(msg); done(mode === 'story' ? 'story' : 'post'); };
  const send = async (btn, work) => {
    if (sending) return;
    sending = true; const label = btn.innerHTML; btn.disabled = true; btn.textContent = 'Mengunggah...';
    try { finish(await work()); }
    catch (x) { console.error(x); toast(x.name === 'QuotaExceededError' ? 'Penyimpanan browser penuh.' : x.message); btn.disabled = false; btn.innerHTML = label; }
    finally { sending = false; }
  };
  const shareStory = (btn, close, highlight) => send(btn, async () => {
    const [m] = await upload();
    await add('stories', { ...storyRow(m), ...(close ? { close_only: true } : {}) });
    if (highlight && !close) await add('highlights', { ...storyRow(m), title: highlight });
    return close ? 'Dibagikan ke Teman Dekat' : 'Cerita dibagikan';
  });
  function shareSheet() {
    let close = false;
    const m = modal(`<i class="grab"></i><h3>Bagikan</h3>
      <button class="set-row on" data-to="mine">${avatar}<span class="grow">Cerita Anda</span><i class="radio"></i></button>
      <button class="set-row" data-to="close"><span class="star-dot">${icon('star', true)}</span><span class="grow">Teman Dekat</span><i class="radio"></i></button>
      <input maxlength="20" placeholder="Simpan juga ke sorotan (opsional)"><button class="btn primary" data-go>Bagikan</button>`, 'bottom');
    m.addEventListener('click', e => {
      const t = e.target.closest('[data-to]'), go = e.target.closest('[data-go]');
      if (t) { close = t.dataset.to === 'close'; m.querySelectorAll('[data-to]').forEach(b => b.classList.toggle('on', b === t)); $('input', m).hidden = close; }
      if (go) { const name = $('input', m).value.trim(); shareStory(go, close, name).then(() => { if (!el.isConnected) kill(m); }); }
    });
  }
  function details() {
    el.querySelectorAll('video').forEach(v => v.pause());
    const reel = items.length === 1 && items[0].type === 'video';
    const d = document.createElement('div'); d.className = 'full details';
    const places = [...new Set(db.posts.map(p => p.location).filter(Boolean))].slice(0, 6);
    d.innerHTML = `<div class="inner"><header><button data-d="back" aria-label="Kembali">${icon('back')}</button>${reel ? 'Reel baru' : 'Postingan baru'}</header>
      <div class="thumb-big">${picture(items[0], 'muted')}</div>
      <textarea maxlength="2200" placeholder="Tulis keterangan dan tambahkan tagar..."></textarea>
      <div class="tagbar"><button data-d="#"># Tagar</button><button data-d="@">@ Tandai orang</button></div><div class="suggest"></div>
      <label class="set-row">${icon('pin')}<input class="loc grow" maxlength="80" placeholder="Tambahkan lokasi"></label>
      <div class="locs">${places.map(p => `<button data-loc="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <button class="set-row" data-d="also">${icon('plus')}<span class="grow">Bagikan juga ke Cerita Anda</span><i class="switch"></i></button>
      <footer><button data-d="share">Bagikan</button></footer></div>`;
    document.body.append(d);
    const text = $('textarea', d), list = $('.suggest', d);
    d.querySelector('video')?.pause();
    const suggest = () => {
      const m = text.value.slice(0, text.selectionStart).match(/([#@])([\p{L}\p{N}_.]*)$/u);
      if (!m) return list.innerHTML = '';
      const q = m[2].toLowerCase(), count = new Map();
      if (m[1] === '#') db.posts.forEach(p => (p.caption.match(/#[\p{L}\p{N}_]+/gu) || []).forEach(t => count.set(t.slice(1).toLowerCase(), (count.get(t.slice(1).toLowerCase()) || 0) + 1)));
      else db.profiles.filter(u => u.id !== me).forEach(u => count.set(u.username, 0));
      list.innerHTML = [...count].filter(([k]) => k.startsWith(q) && k !== q).slice(0, 6).map(([k, n]) => `<button data-pick="${esc(k)}">${m[1]}${esc(k)}${n ? `<small>${n} postingan</small>` : ''}</button>`).join('');
    };
    text.oninput = suggest;
    d.onclick = e => {
      const a = e.target.closest('[data-d]')?.dataset.d, pick = e.target.closest('[data-pick]')?.dataset.pick, loc = e.target.closest('[data-loc]')?.dataset.loc;
      if (loc) $('.loc', d).value = loc;
      if (pick) { const at = text.selectionStart; text.value = text.value.slice(0, at).replace(/([#@])[\p{L}\p{N}_.]*$/u, `$1${pick} `) + text.value.slice(at); list.innerHTML = ''; text.focus(); }
      if (a === '#' || a === '@') { text.value = (text.value && !/\s$/.test(text.value) ? text.value + ' ' : text.value) + a; text.focus(); text.setSelectionRange(text.value.length, text.value.length); suggest(); }
      if (a === 'back') kill(d);
      if (a === 'also') e.target.closest('button').classList.toggle('on');
      if (a === 'share') {
        const also = $('[data-d=also]', d).classList.contains('on');
        send(e.target.closest('button'), async () => {
          const out = await upload();
          await add('posts', { user_id: me, media: out, filter, music, video_muted: muted, caption: text.value.trim(), location: $('.loc', d).value.trim() });
          if (also) await add('stories', storyRow(out[0]));
          return reel ? 'Reel dibagikan' : 'Postingan dibagikan';
        });
      }
    };
  }
  el.onclick = async e => {
    const a = e.target.closest('[data-e]')?.dataset.e, f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; draw(); }
    if (a === 'x') kill(el);
    if (a === 'text') cap.focus();
    if (a === 'filter') $('.filters', el).hidden = !$('.filters', el).hidden;
    if (a === 'mute') { muted = !muted; draw(); toast(muted ? 'Suara video dimatikan' : 'Suara video dinyalakan'); }
    if (a === 'music') { if (music) return edit(music); const song = await pickSong(); if (song && el.isConnected) edit({ ...song, len: 0 }); }
    if (a === 'trim') edit(music);
    if (a === 'mine') shareStory(e.target.closest('button'), false);
    if (a === 'closefriends') {
      if (!db.close_friends.some(c => c.user_id === me)) return toast('Tambahkan Teman Dekat dulu di Pengaturan.');
      shareStory(e.target.closest('button'), true);
    }
    if (a === 'more') shareSheet();
    if (a === 'next') details();
  };
  draw();
}
