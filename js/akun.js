// Login customer pakai Google (Supabase Auth). supabase-js baru dimuat saat dibutuhkan.
import { supa } from './rt.js';
import { perangkat } from './frameku.js';
import { CFG } from './config.js';
import { modal, esc, toast } from './common.js';
import { ic } from './ikon.js';

export const pernahLogin = () => localStorage.getItem('kb_login') === '1';
export async function pengguna() {
  const sb = await supa();
  const { data } = await sb.auth.getSession();
  const u = data.session?.user || null;
  if (u) localStorage.setItem('kb_login', '1'); else localStorage.removeItem('kb_login');
  return u;
}
async function loginAlih(balik) {
  const sb = await supa();
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: balik, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
}

const muatGsi = () => window.google?.accounts?.id ? Promise.resolve() : new Promise((ok, gagal) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = gagal;
  document.head.append(s);
});

async function buatNonce() {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return [raw, [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')];
}

// Tombol resmi Google di ldp.ohsnap.id, jadi Google menampilkan "lanjutkan ke ldp.ohsnap.id".
// Default habis login langsung ke dashboard (/profil). tetap: true = jangan pindah halaman (dipakai di halaman kamera biar foto nggak hilang). Resolve true kalau berhasil login.
export async function loginGoogle(balik = location.origin + (window.LDP?.lang === 'en' ? '/en' : '') + '/profil', { tetap = false, pesan = '', judul = '' } = {}) {
  if (!CFG.googleClientId) return loginAlih(balik);
  try { await muatGsi(); } catch { return loginAlih(balik); }
  let beres = false, lepas; const hasil = new Promise((r) => { lepas = r; });
  const [raw, hash] = await buatNonce();
  const m = modal(`<div class="lgn"><div class="lgn-art" aria-hidden="true"><div class="lgn-fr"><div class="lgn-av"><i class="p"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet"><circle cx="50" cy="40" r="15"/><path d="M19 100v-18c0-12 9-20 20-20h22c11 0 20 8 20 20v18z"/></svg></i><i class="b"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet"><circle cx="50" cy="40" r="15"/><path d="M19 100v-18c0-12 9-20 20-20h22c11 0 20 8 20 20v18z"/></svg></i></div><span>long distance photobox</span></div></div>
<div class="lgn-bd"><h3 id="lgnH">${esc(judul || 'Masuk dulu, biar fotomu aman')}</h3><p class="mute small">${esc(pesan || 'Sekali klik pakai akun Google. Gratis, nggak perlu bikin password.')}</p>
<ul class="lgn-ul"><li>${ic('check')}Foto sepuasnya, nggak dibatesin jatah per HP</li><li>${ic('check')}Galeri cloud + QR, bisa dibuka dari HP mana aja</li><li>${ic('check')}Paket Premium & Eksklusif nempel di akunmu</li></ul>
<div id="gBtn" class="lgn-g"></div><p class="small lgn-msg" id="gMsg" aria-live="polite"></p>
<div class="lgn-ft"><span>Kami cuma pakai nama & email. <a href="privasi">Privasi</a></span><button class="btn sm flat" data-close>Nanti aja</button></div></div></div>`);
  m.box.classList.add('box-lgn'); m.box.setAttribute('aria-labelledby', 'lgnH');
  google.accounts.id.initialize({
    client_id: CFG.googleClientId, nonce: hash, use_fedcm_for_prompt: true, itp_support: true, context: 'signin',
    callback: async (r) => {
      const msg = m.box.querySelector('#gMsg');
      msg.textContent = 'Lagi masuk…';
      const sb = await supa();
      const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: r.credential, nonce: raw });
      if (error) { msg.textContent = 'Login gagal. Coba lagi, ya.'; return; }
      localStorage.setItem('kb_login', '1');
      await sb.rpc('kb_cust_sinkron', { p_perangkat: perangkat(), p_sesi: false }).then(() => {}, () => {});
      if (!tetap) { location.href = balik; return; }
      beres = true; m.close(); lepas(true);
    },
  });
  const obs = new MutationObserver(() => { if (!m.ov.isConnected) { obs.disconnect(); if (!beres) lepas(false); } }); obs.observe(document.body, { childList: true });
  google.accounts.id.renderButton(m.box.querySelector('#gBtn'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'id', width: Math.min(300, m.box.querySelector('#gBtn').clientWidth || 300) });
  return hasil;
}

export async function keluar() { const sb = await supa(); await sb.auth.signOut(); localStorage.removeItem('kb_login'); }
export async function sinkron(sesi = false) {
  const u = await pengguna(); if (!u) return null;
  const sb = await supa();
  sb.rpc('kb_cust_sinkron', { p_perangkat: perangkat(), p_sesi: sesi }).then(() => {}, () => {});
  return u;
}
// Dipanggil di halaman Pilih frame: cek jatah sebelum sesi mulai. false = sesi diblok (modal sudah tampil).
export async function gerbangSesi() {
  const [{ SESI, muatSesi, jatahHabis }, fk] = await Promise.all([import('./sesi.js'), import('./frameku.js')]);
  await muatSesi();
  let u = null; try { u = await pengguna(); } catch {}
  if (u) { sinkron(); return gerbangProfil(fk); }
  try { if (await fk.akses()) return true; } catch {}
  if (!jatahHabis()) return true;
  const d = modal(`<h3>Jatah tanpa login udah ${SESI.batas}x</h3><p class="mute">Mau lanjut foto? Login pakai Google dulu. Gratis, dan habis itu foto sepuasnya.</p><div class="row jc"><a class="btn" href="./">Ke beranda</a><button class="btn pri" id="jLog">Login pakai Google</button></div>`, { closable: false });
  d.box.querySelector('#jLog').onclick = () => loginGoogle(undefined, { judul: 'Lanjut foto? Masuk dulu', pesan: `Jatah tanpa login (${SESI.batas}x) udah kepakai. Login gratis, habis itu foto sepuasnya.` }).catch(() => {});
  return false;
}
// Setelah SESI_PROFIL kali sesi foto, akun wajib lengkapi profil sebelum foto lagi.
export const SESI_PROFIL = 3;
export const profilLengkap = (p) => ['nama', 'hp', 'kota', 'lahir'].every((k) => String(p?.[k] || '').trim());
async function gerbangProfil(fk) {
  let st = null; try { st = await fk.statusAkun(); } catch { return true; }
  const p = st?.profil; if (!p || (+p.sesi || 0) < SESI_PROFIL || profilLengkap(p)) return true;
  return new Promise((ok) => {
    const d = modal(`<h3>Lengkapi profil dulu, yuk</h3><p class="mute small" style="margin:4px 0 10px">Kamu udah ${+p.sesi}x sesi foto. Biar bisa lanjut foto, isi data dirimu sekali aja. Nggak sampai semenit, kok.</p>
<form id="gpF" class="col" style="gap:2px"><label class="f" for="gpN">Nama</label><input class="inp" id="gpN" required maxlength="80" autocomplete="name" value="${esc(p.nama || '')}">
<label class="f" for="gpH">Nomor HP / WhatsApp</label><input class="inp" id="gpH" required inputmode="tel" maxlength="16" placeholder="08xxxxxxxxxx" autocomplete="tel" value="${esc(p.hp || '')}">
<label class="f" for="gpK">Kota</label><input class="inp" id="gpK" required maxlength="60" placeholder="mis. Cilacap" autocomplete="address-level2" value="${esc(p.kota || '')}">
<label class="f" for="gpL">Tanggal lahir</label><input class="inp" id="gpL" type="date" required value="${esc(p.lahir || '')}">
<button class="btn pri blk" style="margin-top:14px">Simpan &amp; lanjut foto</button></form><div class="row jc" style="margin-top:6px"><a class="btn sm flat" href="./">Nanti aja, ke beranda</a></div>`, { closable: false });
    const f = d.box.querySelector('#gpF');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const v = (id) => d.box.querySelector(id).value.trim();
      const q = { nama: v('#gpN'), hp: v('#gpH'), kota: v('#gpK'), lahir: v('#gpL'), ig: p.ig || '' };
      if (q.hp.replace(/\D/g, '').length < 9) return toast('Nomor HP-nya kurang lengkap');
      const b = f.querySelector('button'); b.disabled = true;
      try {
        const sb = await supa(); const { data, error } = await sb.rpc('kb_profil_simpan', { p: q }); if (error || !data) throw 0;
        localStorage.kb_nama = q.nama.split(' ')[0].slice(0, 24);
        const l = JSON.parse(localStorage.getItem('kb_pembeli') || '{}'); localStorage.setItem('kb_pembeli', JSON.stringify({ ...l, nama: q.nama, hp: q.hp }));
        d.close(); toast('Profil kesimpen. Gas foto!'); ok(true);
      } catch { b.disabled = false; toast('Gagal nyimpen, coba lagi'); }
    };
  });
}
export const namaPengguna = (u) => u?.user_metadata?.full_name || u?.user_metadata?.name || u?.email || '';
