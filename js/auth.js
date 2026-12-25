// Splash, halaman masuk, dan animasi "sedang masuk".
import { api, isDemo } from './store.js';
import { $, icon, toast, modal } from './ui.js';
const cfg = window.SOCIALY_CONFIG || {};
const wait = ms => new Promise(r => setTimeout(r, ms));
const orbit = () => `<div class="orbit"><div class="core glass"><b>S</b></div><svg viewBox="0 0 120 120" class="ring-dash"><circle cx="60" cy="60" r="52"/></svg><span class="sat a">${icon('send', true)}</span><span class="sat b">${icon('heart', true)}</span></div>`;

export async function splash() {
  if (sessionStorage.getItem('socialy_splash')) return;
  sessionStorage.setItem('socialy_splash', '1');
  const s = document.createElement('div'); s.className = 'splash';
  s.innerHTML = `${orbit()}<h1 class="logo">Socialy</h1><p>Bagikan momen, dekatkan cerita</p>`;
  document.body.append(s);
  await wait(2400); s.classList.add('out'); setTimeout(() => s.remove(), 600);
}
export async function busy(work, title = 'Sedang masuk', sub = 'Menyiapkan feed Anda') {
  const s = document.createElement('div'); s.className = 'busy'; s.setAttribute('role', 'status');
  s.innerHTML = `${orbit()}<b>${title}</b><small>${sub}</small>`;
  document.body.append(s);
  try { const [r] = await Promise.all([work(), wait(1500)]); return r; } finally { s.remove(); }
}

const art = `<svg class="art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <rect width="400" height="300" class="sky"/>
  <path class="hill2" d="M0 235 90 150l60 55 70-90 90 110 40-35 50 45v65H0z"/>
  <path class="hill1" d="M0 258q90-45 190-12t210-8v62H0z"/>
  <g class="float f1"><rect x="34" y="62" width="76" height="90" rx="12" class="card-bg"/><rect x="41" y="69" width="62" height="60" rx="8" fill="#ff8a9b"/><circle cx="86" cy="86" r="9" fill="#ffe08a"/><path d="M41 129l20-28 16 18 9-9 17 19z" fill="#6a5cff"/><path d="M45 140h34" class="ln"/></g>
  <g class="float f2"><rect x="292" y="44" width="72" height="84" rx="12" class="card-bg"/><rect x="299" y="51" width="58" height="56" rx="8" fill="#5ac8fa"/><path d="M299 107l22-30 18 20 6-6 12 16z" fill="#12b5a5"/><path d="M303 118h30" class="ln"/></g>
  <g class="float f3"><rect x="262" y="150" width="62" height="34" rx="17" class="card-bg"/><path d="M281 176s-10-6-10-12c0-6 8-7 10-2 2-5 10-4 10 2 0 6-10 12-10 12z" fill="#ff2d55"/><text x="297" y="172" class="num">99+</text></g>
  <g><path d="M168 300q0-78 37-78t37 78z" fill="#4f5dff"/><circle cx="205" cy="196" r="25" fill="#f2b99b"/><path d="M178 198q-4-36 29-35 30 2 26 37-9-18-18-21-12 14-37 19z" fill="#2b2250"/><path d="M181 260q20 20 43-6" stroke="#f2b99b" stroke-width="11" fill="none" stroke-linecap="round"/><rect x="216" y="226" width="23" height="38" rx="6" fill="#14151a" transform="rotate(14 227 245)"/></g>
  <g class="plane"><path d="M0 8 30 0 18 26l-5-11z" fill="#6a5cff"/></g></svg>`;

let captcha = '', widget;
function mountCaptcha() {
  captcha = '';
  if (isDemo || !cfg.TURNSTILE_SITE_KEY) return;
  const draw = () => { const el = $('#captcha-box'); if (el) widget = window.turnstile.render(el, { sitekey: cfg.TURNSTILE_SITE_KEY, size: 'flexible', callback: t => captcha = t, 'expired-callback': () => captcha = '' }); };
  if (window.turnstile?.render) return draw();
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = draw; document.head.append(s);
}
export function captchaToken() {
  if (isDemo || !cfg.TURNSTILE_SITE_KEY) return undefined;
  if (!captcha) throw new Error('Selesaikan verifikasi Cloudflare dulu.');
  return captcha;
}
export function resetCaptcha() { captcha = ''; if (widget !== undefined && window.turnstile) window.turnstile.reset(widget); }

export function renderAuth(signup = false) {
  const field = (ic, attrs, eye = '') => `<label class="field">${icon(ic)}<input ${attrs}>${eye}</label>`;
  $('#app').innerHTML = `<div class="auth"><div class="hero">${art}</div>
  <div class="sheet-auth"><i class="grab"></i><h1>${signup ? 'Buat akun <span class="logo">Socialy</span>' : 'Masuk ke <span class="logo">Socialy</span>'}</h1>
    <form data-form="${signup ? 'signup' : 'login'}">
      ${signup ? field('user', 'name="full_name" placeholder="Nama lengkap" required maxlength="60"') + field('at', 'name="username" placeholder="Username" required pattern="[a-z0-9._]{3,30}" title="3-30 karakter: huruf kecil, angka, titik, garis bawah"') : ''}
      ${field('mail', `name="email" ${signup || !isDemo ? 'type="email" placeholder="Email"' : 'placeholder="Email atau username"'} required autocomplete="username"`)}
      ${field('lock', `name="password" type="password" placeholder="Kata sandi" required minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}"`, `<button type="button" data-act="eye" aria-label="Lihat kata sandi">${icon('eye')}</button>`)}
      <div class="opts"><label><input type="checkbox" name="remember" checked> Ingat saya</label>${signup ? '' : '<button type="button" class="link" data-act="forgot">Lupa kata sandi?</button>'}</div>
      <div id="captcha-box"></div>
      <button class="btn primary big">${signup ? 'Daftar' : 'Masuk'}</button></form>
    <div class="or"><span>atau</span></div>
    <div class="alt">${isDemo || cfg.GOOGLE_LOGIN ? '<button class="btn" data-act="google"><b class="g">G</b> Google</button>' : ''}${isDemo ? '<button class="btn" data-act="guest">Tamu</button>' : ''}</div>
    <p>${signup ? 'Sudah punya akun?' : 'Belum punya akun?'} <button class="link" data-act="auth" data-id="${signup ? 'login' : 'signup'}">${signup ? 'Masuk' : 'Buat akun'}</button></p>
    ${isDemo ? '<small>Mode demo: data hanya tersimpan di browser ini. Jangan pakai kata sandi asli.</small>' : ''}</div></div>`;
  mountCaptcha();
}

export const authActs = {
  auth: id => renderAuth(id === 'signup'),
  eye: (_, el) => { const i = el.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; },
  google: () => isDemo ? toast('Masuk dengan Google aktif setelah Supabase disiapkan.') : api.google(),
  forgot: async () => {
    if (isDemo) return toast('Reset kata sandi butuh mode online (Supabase).');
    const email = $('[name=email]').value.trim();
    if (!email) return toast('Isi email Anda dulu.');
    try { await api.forgot(email, captchaToken()); toast('Jika email terdaftar, tautan reset sudah dikirim.'); } finally { resetCaptcha(); }
  }
};
addEventListener('socialy:recovery', () => {
  const m = modal('<h3>Kata sandi baru</h3><form><input type="password" minlength="6" required placeholder="Minimal 6 karakter" autocomplete="new-password"><button class="btn primary">Simpan</button></form>', 'form');
  $('form', m).onsubmit = async e => { e.preventDefault(); try { await api.newPassword($('input', m).value); m.remove(); toast('Kata sandi diperbarui'); } catch (x) { toast(x.message); } };
});
