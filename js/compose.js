// Kamera, editor cerita/postingan (musik, lirik, teks, filter, bisukan video).
import { api, add } from './store.js';
import { $, icon, esc, toast, kill, shrink, fcls, FILTERS } from './ui.js';
import { pickSong, trimSong, clean, attr, label, lyricBox, sound } from './music.js';

export function openCamera(mode, me, done) {
  const el = document.createElement('div'); el.className = 'full camera';
  el.innerHTML = `<div class="view"><video autoplay playsinline muted></video><p class="hint">Membuka kamera...</p>
      <button class="round tl" data-c="x" aria-label="Tutup">${icon('x')}</button><div class="rec" hidden></div></div>
    <button class="shutter" aria-label="Ketuk untuk foto, tahan untuk video"></button>
    <footer><label class="round" aria-label="Buka galeri">${icon('image')}<input type="file" accept="image/*,video/*" ${mode === 'post' ? 'multiple' : ''} hidden></label>
      <div class="modes"><button data-mode="post">POSTINGAN</button><button data-mode="story">CERITA</button></div>
      <button class="round" data-c="flip" aria-label="Balik kamera">${icon('flip')}</button></footer>`;
  document.body.append(el);
  const video = $('video', el), shutter = $('.shutter', el), hint = $('.hint', el);
  let stream, facing = 'environment', rec, hold, limit, closed = false;
  const stopStream = () => stream?.getTracks().forEach(t => t.stop());
  el._cleanup = () => { closed = true; clearTimeout(hold); clearTimeout(limit); if (rec?.state === 'recording') { rec.onstop = null; rec.stop(); } stopStream(); el.remove(); };
  const setMode = m => { mode = m; el.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m)); };
  const start = async () => {
    stopStream();
    try {
      const v = { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1920 } };
      const s = await navigator.mediaDevices.getUserMedia({ video: v, audio: true }).catch(() => navigator.mediaDevices.getUserMedia({ video: v }));
      if (closed) return s.getTracks().forEach(t => t.stop());
      stream = s; video.srcObject = s; hint.textContent = '';
    } catch { hint.textContent = 'Kamera tidak bisa dibuka. Pilih dari galeri di kiri bawah.'; }
  };
  const next = files => { kill(el); openEditor(files, mode, me, done); };
  const photo = () => {
    if (!video.videoWidth) return toast('Kamera belum siap.');
    const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
    c.getContext('2d').drawImage(video, 0, 0);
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
  shutter.onpointerdown = e => { shutter.setPointerCapture(e.pointerId); hold = setTimeout(record, 400); };
  shutter.onpointerup = () => { if (hold) { clearTimeout(hold); hold = null; photo(); } else if (rec?.state === 'recording') rec.stop(); };
  shutter.onclick = e => { if (e.detail === 0) photo(); };
  $('input', el).onchange = e => e.target.files.length && next([...e.target.files].slice(0, mode === 'post' ? 10 : 1));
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
    <div class="compose"><input class="cap" maxlength="${mode === 'story' ? 200 : 2200}" placeholder="${mode === 'story' ? 'Teks di cerita (opsional)' : 'Tambahkan keterangan...'}">
      ${mode === 'post' ? '<input class="loc" maxlength="80" placeholder="Tambahkan lokasi">' : ''}
      <button class="send-btn" data-e="share">${mode === 'story' ? 'Cerita Anda' : 'Bagikan'} ${icon('arrow')}</button></div>`;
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
  cap.oninput = () => { if (mode === 'story') { overlay = cap.value; draw(); } };
  el.onclick = async e => {
    const a = e.target.closest('[data-e]')?.dataset.e, f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; draw(); }
    if (a === 'x') kill(el);
    if (a === 'text') cap.focus();
    if (a === 'filter') $('.filters', el).hidden = !$('.filters', el).hidden;
    if (a === 'mute') { muted = !muted; draw(); toast(muted ? 'Suara video dimatikan' : 'Suara video dinyalakan'); }
    if (a === 'music') { if (music) return edit(music); const song = await pickSong(); if (song && el.isConnected) edit({ ...song, len: 0 }); }
    if (a === 'trim') edit(music);
    if (a === 'share' && !sending) {
      sending = true; const btn = e.target.closest('button'); btn.disabled = true; btn.textContent = 'Mengunggah...';
      try {
        const out = [];
        for (const i of items) { const { blob, type } = await shrink(i.file, mode === 'story' ? 1920 : 1080); out.push({ url: await api.upload(blob), type }); }
        if (mode === 'story') await add('stories', { user_id: me, media: out[0].url, type: out[0].type, filter, music, video_muted: muted, overlay: overlay.trim() });
        else await add('posts', { user_id: me, media: out, filter, music, video_muted: muted, caption: cap.value.trim(), location: $('.loc', el).value.trim() });
        kill(el); sound.muted = !music; toast(mode === 'story' ? 'Cerita dibagikan' : 'Postingan dibagikan'); done(mode);
      } catch (x) {
        console.error(x); toast(x.name === 'QuotaExceededError' ? 'Penyimpanan browser penuh.' : x.message); btn.disabled = false; btn.textContent = 'Coba lagi'; sending = false;
      }
    }
  };
  draw();
}
