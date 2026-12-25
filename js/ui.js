// Ikon, util tampilan, modal, dan pengolahan media.
const P = {
  music:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  play:'<path d="M7 4v16l13-8z"/>', pause:'<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>', skip:'<path d="M5 5v14l10-7zM17 5h2v14h-2z"/>',
  repost:'<path d="M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>', check:'<path d="m4 12 6 6L20 6"/>', arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  tagged:'<rect x="3" y="4" width="18" height="17" rx="4"/><circle cx="12" cy="11" r="3"/><path d="M7 21c1-4 9-4 10 0M9 4l3-2 3 2"/>',
  link:'<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  mute:'<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>', spark:'<path d="M10 4l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM18 3v4M16 5h4M18 16v4M16 18h4"/>',
  flip:'<path d="M4 11a8 8 0 0 1 14-5l2 2V3M20 13a8 8 0 0 1-14 5l-2-2v5"/>',
  chevron:'<path d="m9 5 7 7-7 7"/>', star:'<path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>',
  clock:'<path d="M3 12a9 9 0 1 0 3-6.700L3 8M3 3v5h5M12 7v5l4 2"/>', activity:'<rect x="3" y="3" width="18" height="18" rx="6"/><path d="M6 13h3l2-5 3 9 2-4h2"/>',
  bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.5"/>', pin:'<path d="M12 21s7-6 7-11.500a7 7 0 0 0-14 0C5 15 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7"/>',
  at:'<circle cx="12" cy="12" r="4"/><path d="M16 12v1.500a2.500 2.500 0 0 0 5 0V12a9 9 0 1 0-4 7.500"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  eye:'<path d="M2 12s3.500-6 10-6 10 6 10 6-3.500 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>',
  home:'<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  explore:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  reels:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3 8.5h18M8 3l3 5.5M14 3l3 5.5M10 12v5l5-2.5z"/>',
  send:'<path d="M21 3 3 10.5l7 3 3 7z M10 13.5 21 3"/>',
  heart:'<path d="M12 20S3 14.5 3 8.6C3 5.8 5.1 4 7.5 4c2 0 3.6 1.2 4.5 3 .9-1.8 2.500-3 4.500-3C18.900 4 21 5.800 21 8.600 21 14.500 12 20 12 20z"/>',
  plus:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M12 8v8M8 12h8"/>',
  comment:'<path d="M21 11.5a8.500 8.500 0 0 1-12.600 7.400L3 21l2-5.200A8.500 8.500 0 1 1 21 11.500z"/>',
  save:'<path d="M6 3h12v18l-6-5-6 5z"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  grid:'<path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/>',
  x:'<path d="M5 5l14 14M19 5 5 19"/>', back:'<path d="m15 4-8 8 8 8"/>', next:'<path d="m9 4 8 8-8 8"/>',
  moon:'<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>',
  out:'<path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/>',
  sound:'<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'
};
export const icon = (n, fill = false) => `<svg class="ic" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
export const $ = (s, el = document) => el.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
export const rich = s => esc(s).replace(/(^|\s)#([\p{L}\p{N}_]+)/gu, '$1<a href="#/tag/$2">#$2</a>').replace(/(^|\s)@([a-z0-9._]+)/g, '$1<a href="#/u/$2">@$2</a>');
export const ago = d => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'baru saja' : s < 3600 ? (s/60|0) + ' mnt' : s < 86400 ? (s/3600|0) + ' jam' : s < 604800 ? (s/86400|0) + ' hr' : (s/604800|0) + ' mgg'; };
export const FILTERS = ['', 'warm', 'cool', 'mono', 'fade', 'vivid', 'sepia'];
export const fcls = f => FILTERS.includes(f) && f ? 'f-' + f : '';
export const safeUrl = u => /^(https:\/\/|data:(image|video|audio)\/|assets\/|blob:)/.test(u || '') ? esc(u) : '';

export function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast glass'; t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 3200);
}
export const badge = u => u?.verified ? '<svg class="verified" viewBox="0 0 24 24" role="img" aria-label="Terverifikasi"><path fill="#8b5cf6" d="m12 1 2.600 2.100 3.300-.3.900 3.200 2.900 1.700-1.200 3.100 1.200 3.100-2.900 1.700-.9 3.200-3.300-.3L12 23l-2.600-2.100-3.300.3-.9-3.200-2.900-1.700 1.200-3.100-1.200-3.100L5.200 8.400l.9-3.200 3.300.3z"/><path d="m7.800 12.200 2.900 2.900 5.600-5.900" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '';
export const fmt = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
export const kill = el => { if (el._cleanup) el._cleanup(); else el.remove(); };
export function modal(html, cls = '', onClose) {
  const m = document.createElement('div'); m.className = 'overlay';
  m.innerHTML = `<div class="modal glass ${cls}" role="dialog" aria-modal="true">${html}</div><button class="close" aria-label="Tutup">${icon('x')}</button>`;
  m._cleanup = () => { if (!m.isConnected) return; m.remove(); onClose?.(); };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('.close,a[href]')) m._cleanup(); });
  document.body.append(m); return m;
}
export const closeModals = () => [...document.querySelectorAll('.overlay,.viewer,.full')].reverse().forEach(kill);
export const menu = items => {
  const m = modal(items.map((x, i) => `<button class="row-btn ${x.danger ? 'danger' : ''}" data-i="${i}">${esc(x.label)}</button>`).join(''), 'sheet');
  m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { kill(m); items[b.dataset.i].run(); } });
};
export async function shrink(file, max = 1080) {
  if (file.type.startsWith('video/')) {
    if (file.size > 25e6) throw new Error('Video maksimal 25 MB.');
    return { blob: file, type: 'video' };
  }
  const img = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return { blob: await new Promise(r => c.toBlob(r, 'image/jpeg', .85)), type: 'image' };
}
