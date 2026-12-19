// Login customer pakai Google (Supabase Auth). supabase-js baru dimuat saat dibutuhkan.
import { supa } from './rt.js';
import { perangkat } from './frameku.js';
import { CFG } from './config.js';
import { modal } from './common.js';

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
// tetap: true = jangan reload (dipakai di halaman kamera biar foto nggak hilang). Resolve true kalau berhasil login.
export async function loginGoogle(balik = location.href.split('#')[0], { tetap = false, pesan = '' } = {}) {
  if (!CFG.googleClientId) return loginAlih(balik);
  try { await muatGsi(); } catch { return loginAlih(balik); }
  let beres = false, lepas; const hasil = new Promise((r) => { lepas = r; });
  const [raw, hash] = await buatNonce();
  const m = modal(`<h3>Login pakai Google</h3><p class="mute">${pesan || 'Login gratis: jatah foto bulanan plus Premium gratis tiap bulan.'}</p><div id="gBtn" style="display:flex;justify-content:center;min-height:44px;margin:18px 0 6px"></div><p class="small mute" id="gMsg" style="text-align:center;margin:0" aria-live="polite"></p><div class="row jc" style="margin-top:14px"><button class="btn sm" data-close>Nanti aja</button></div>`);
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
      if (!tetap) return location.reload();
      beres = true; m.close(); lepas(true);
    },
  });
  const obs = new MutationObserver(() => { if (!m.ov.isConnected) { obs.disconnect(); if (!beres) lepas(false); } }); obs.observe(document.body, { childList: true });
  google.accounts.id.renderButton(m.box.querySelector('#gBtn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'id', width: 280 });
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
  try { if (await fk.akses()) return true; } catch {}
  let u = null; try { u = await pengguna(); } catch {}
  if (!u) {
    if (!jatahHabis()) return true;
    const d = modal(`<h3>Jatah tanpa login udah ${SESI.batas}x</h3><p class="mute">Lanjut foto? Login pakai Google dulu. Gratis, dapet jatah ${SESI.kuotaStandar ? SESI.kuotaStandar + 'x foto per bulan' : 'foto tanpa batas'} plus Premium gratis ${SESI.kuotaPremium}x.</p><div class="row jc"><a class="btn" href="./">Ke beranda</a><button class="btn pri" id="jLog">Login pakai Google</button></div>`, { closable: false });
    d.box.querySelector('#jLog').onclick = () => loginGoogle().catch(() => {});
    return false;
  }
  sinkron();
  let st = null; try { st = await fk.kuotaStatus(); } catch { return true; }
  if (!st || st.langganan || !st.standar?.batas || st.standar.pakai < st.standar.batas) return true;
  const ok = await fk.tawarLangganan(st.premium, `Jatah foto bulan ini udah ${st.standar.batas}x`, 'Jatahmu reset tanggal 1 bulan depan. Mau lanjut sekarang? Langganan Premium, foto tanpa batas.');
  if (ok) return true;
  modal(`<h3>Sampai jumpa bulan depan</h3><p class="mute">Jatah foto ${st.standar.batas}x bulan ini udah kepakai semua. Reset tanggal 1, ya.</p><div class="row jc"><a class="btn pri" href="./">Ke beranda</a></div>`, { closable: false });
  return false;
}
export const namaPengguna = (u) => u?.user_metadata?.full_name || u?.user_metadata?.name || u?.email || '';
