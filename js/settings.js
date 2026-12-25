// Pengaturan, edit profil, arsip, aktivitas, teman dekat, disenyapkan, mode ringan.
import { db, api, add, isDemo } from './store.js';
import { $, icon, badge, esc, ago, safeUrl, toast, modal, kill, shrink } from './ui.js';
import { pickSong, clean } from './music.js';

const read = () => { try { return JSON.parse(localStorage.getItem('socialy_muted')) || []; } catch { return []; } };
export const isMuted = id => read().includes(id);
export const toggleMuted = id => { const l = read(); localStorage.setItem('socialy_muted', JSON.stringify(l.includes(id) ? l.filter(x => x !== id) : [...l, id])); };
// Mode ringan otomatis aktif di HP dengan memori kecil, bisa diubah di Pengaturan
const lite = () => { const v = localStorage.getItem('socialy_lite'); return v ? v === '1' : (navigator.deviceMemory || 8) <= 3; };
export const applyLite = () => document.documentElement.classList.toggle('lite', lite());

export function settingsFeature(c) {
  const row = (ic, label, attrs, right = icon('chevron'), href) => {
    const inner = `${icon(ic)}<span class="grow">${label}</span>${right}`;
    return href ? `<a class="set-row" href="${href}">${inner}</a>` : `<button class="set-row" ${attrs}>${inner}</button>`;
  };
  const group = (title, html) => `<div class="set-group"><h4 class="sect">${title}</h4>${html}</div>`;
  const page = (title, body) => `${c.head(c.back, title)}<div class="page narrow">${body}</div>`;

  const pages = {
    settings() {
      const me = c.me(), close = db.close_friends.filter(x => x.user_id === me).length, dark = document.documentElement.dataset.theme === 'dark';
      return page('Pengaturan dan aktivitas',
        group('Akun Anda', row('user', 'Edit profil', '', icon('chevron'), '#/edit') + (isDemo ? '' : row('lock', 'Ganti kata sandi', 'data-act="password"'))) +
        group('Bagaimana Anda menggunakan Socialy', row('save', 'Tersimpan', '', icon('chevron'), `#/u/${encodeURIComponent(c.user(me).username)}/saved`) + row('clock', 'Arsip cerita', '', icon('chevron'), '#/archive') + row('activity', 'Aktivitas Anda', '', icon('chevron'), '#/activity') + row('heart', 'Notifikasi', '', icon('chevron'), '#/notif') + row('music', 'Musik', '', icon('chevron'), '#/music')) +
        group('Siapa yang bisa melihat konten Anda', row('star', 'Teman Dekat', '', `<small>${close}</small>${icon('chevron')}`, '#/closefriends')) +
        group('Apa yang Anda lihat', row('mute', 'Disenyapkan', '', `<small>${read().length}</small>${icon('chevron')}`, '#/muted')) +
        group('Aplikasi dan media', row('moon', 'Tema gelap', 'data-act="swtheme"', `<i class="switch ${dark ? 'on' : ''}"></i>`) + row('bolt', 'Mode ringan (HP lama)', 'data-act="lite"', `<i class="switch ${lite() ? 'on' : ''}"></i>`)) +
        group('Info', row('info', 'Tentang Socialy', 'data-act="about"')) +
        group('Login', '<button class="set-row danger" data-act="logout">Keluar</button>'));
    },
    edit() {
      const u = c.user(c.me()), song = clean(u.song);
      const box = (label, control) => `<label class="field-box"><span>${label}</span>${control}</label>`;
      return page('Edit profil', `<form id="editform">
        <label class="avatar-edit">${c.ava(u, 92)}<span>Edit foto</span><input type="file" name="avatar" accept="image/*" hidden></label>
        ${box('Nama', `<input name="full_name" value="${esc(u.full_name)}" maxlength="60">`)}
        ${box('Nama pengguna', `<input name="username" value="${esc(u.username)}" pattern="[a-z0-9._]{3,30}" required>`)}
        ${box('Kata ganti', `<input name="pronouns" value="${esc(u.pronouns || '')}" maxlength="20">`)}
        ${box('Bio', `<textarea name="bio" maxlength="150" rows="2">${esc(u.bio)}</textarea>`)}
        ${box('Tautan', `<input name="website" type="url" value="${esc(u.website)}" placeholder="https://">`)}
        ${box('Kategori', `<select name="category">${['', 'Editor', 'Developer', 'Kreator digital', 'Fotografer', 'Musisi', 'Gamer', 'Pelajar'].map(k => `<option value="${k}" ${k === (u.category || '') ? 'selected' : ''}>${k || 'Tidak ada'}</option>`).join('')}</select>`)}
        <button type="button" class="set-row" data-act="editsong">${icon('music')}<span class="grow">Musik profil</span><small>${song ? esc(song.title) : 'Tambahkan'}</small>${icon('chevron')}</button>
        <div class="pad16"><button class="btn primary">Simpan</button></div></form>`);
    },
    archive() {
      const list = db.stories.filter(s => s.user_id === c.me()).sort((a, b) => b.created_at.localeCompare(a.created_at));
      return page('Arsip cerita', list.length ? `<div class="grid">${list.map(s => `<button class="tile" data-act="archived" data-id="${s.id}">${s.type === 'video' ? `<video src="${safeUrl(s.media)}" muted preload="metadata"></video>` : `<img src="${safeUrl(s.media)}" alt="">`}<span>${ago(s.created_at)}${s.close_only ? ' ★' : ''}</span></button>`).join('')}</div>` : '<p class="empty">Belum ada cerita.</p>');
    },
    activity() {
      const me = c.me(), mine = t => new Set(db[t].filter(r => r.user_id === me).map(r => r.post_id));
      const block = (title, ids) => `<h4 class="sect">${title} (${ids.size})</h4>${c.grid(db.posts.filter(p => ids.has(p.id)), 'Belum ada.')}`;
      return page('Aktivitas Anda', block('Disukai', mine('likes')) + block('Dikomentari', mine('comments')) + block('Diposting ulang', mine('reposts')));
    },
    closefriends() {
      const me = c.me(), has = id => db.close_friends.some(x => x.user_id === me && x.friend_id === id);
      return page('Teman Dekat', `<p class="empty">Hanya mereka yang bisa melihat cerita Teman Dekat Anda.</p>${db.profiles.filter(u => u.id !== me).map(u => c.userRow(u, `<button class="btn ${has(u.id) ? '' : 'primary'}" data-act="close" data-id="${u.id}">${has(u.id) ? 'Hapus' : 'Tambah'}</button>`)).join('') || '<p class="empty">Belum ada pengguna lain.</p>'}`);
    },
    muted() {
      return page('Disenyapkan', read().map(id => c.userRow(c.user(id), `<button class="btn" data-act="unmuteuser" data-id="${id}">Bunyikan</button>`)).join('') || '<p class="empty">Tidak ada akun yang disenyapkan. Gunakan menu ⋯ di postingan.</p>');
    }
  };

  const acts = {
    swtheme: () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('socialy_theme', t); c.render(true); },
    lite: () => { localStorage.setItem('socialy_lite', lite() ? '0' : '1'); applyLite(); c.render(true); },
    about: () => modal('<h3>Socialy</h3><p class="empty">Bagikan momen, dekatkan cerita.</p>'),
    unmuteuser: id => { toggleMuted(id); c.render(true); },
    close: async id => {
      const q = { user_id: c.me(), friend_id: id };
      if (db.close_friends.some(x => x.user_id === q.user_id && x.friend_id === id)) await api.remove('close_friends', q); else await add('close_friends', q);
      await c.render(true);
    },
    editsong: async () => { const s = await pickSong(); if (!s) return; await api.update('profiles', { id: c.me() }, { song: clean(s) }); await c.render(true); },
    password: () => {
      const m = modal('<h3>Ganti kata sandi</h3><form><input type="password" minlength="6" required placeholder="Kata sandi baru" autocomplete="new-password"><button class="btn primary">Simpan</button></form>');
      $('form', m).onsubmit = e => { e.preventDefault(); c.run(async () => { await api.newPassword($('input', m).value); kill(m); toast('Kata sandi diperbarui'); }); };
    }
  };

  function mount(name) {
    const form = $('#editform'); if (name !== 'edit' || !form) return;
    $('[name=avatar]', form).onchange = e => { const f = e.target.files[0]; if (f) $('.avatar-edit span:last-of-type', form).textContent = 'Foto dipilih: ' + f.name; };
    form.onsubmit = e => { e.preventDefault(); const data = new FormData(form), btn = $('.btn', form); btn.disabled = true; c.run(async () => {
      const me = c.me(), patch = {};
      for (const k of ['full_name', 'username', 'pronouns', 'bio', 'website', 'category']) {
        const v = data.get(k).trim();
        if (v !== (c.user(me)[k] || '')) patch[k] = v;   // hanya kirim yang berubah
      }
      if (patch.username && db.profiles.some(p => p.id !== me && p.username === patch.username)) throw new Error('Username sudah dipakai.');
      const file = data.get('avatar'); if (file?.size) patch.avatar = await api.upload((await shrink(file, 320)).blob);
      if (Object.keys(patch).length) await api.update('profiles', { id: me }, patch);
      toast('Profil disimpan'); location.hash = '#/u/' + encodeURIComponent(c.user(me).username);
    }).finally(() => btn.disabled = false); };
  }
  return { pages, acts, mount };
}
