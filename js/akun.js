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
export async function loginGoogle(balik = location.href.split('#')[0]) {
  if (!CFG.googleClientId) return loginAlih(balik);
  try { await muatGsi(); } catch { return loginAlih(balik); }
  const [raw, hash] = await buatNonce();
  const m = modal(`<h3>Login pakai Google</h3><p class="mute">Sekali login, foto sepuasnya. Tetap gratis.</p><div id="gBtn" style="display:flex;justify-content:center;min-height:44px;margin:18px 0 6px"></div><p class="small mute" id="gMsg" style="text-align:center;margin:0" aria-live="polite"></p><div class="row jc" style="margin-top:14px"><button class="btn sm" data-close>Nanti aja</button></div>`);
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
      location.reload();
    },
  });
  google.accounts.id.renderButton(m.box.querySelector('#gBtn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'id', width: 280 });
}

export async function keluar() { const sb = await supa(); await sb.auth.signOut(); localStorage.removeItem('kb_login'); }
export async function sinkron(sesi = false) {
  const u = await pengguna(); if (!u) return null;
  const sb = await supa();
  sb.rpc('kb_cust_sinkron', { p_perangkat: perangkat(), p_sesi: sesi }).then(() => {}, () => {});
  return u;
}
export const namaPengguna = (u) => u?.user_metadata?.full_name || u?.user_metadata?.name || u?.email || '';
