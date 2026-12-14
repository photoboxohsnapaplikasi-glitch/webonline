// Login customer pakai Google (Supabase Auth). supabase-js baru dimuat saat dibutuhkan.
import { supa } from './rt.js';
import { perangkat } from './frameku.js';

export const pernahLogin = () => localStorage.getItem('kb_login') === '1';
export async function pengguna() {
  const sb = await supa();
  const { data } = await sb.auth.getSession();
  const u = data.session?.user || null;
  if (u) localStorage.setItem('kb_login', '1'); else localStorage.removeItem('kb_login');
  return u;
}
export async function loginGoogle(balik = location.href.split('#')[0]) {
  const sb = await supa();
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: balik, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
}
export async function keluar() { const sb = await supa(); await sb.auth.signOut(); localStorage.removeItem('kb_login'); }
export async function sinkron(sesi = false) {
  const u = await pengguna(); if (!u) return null;
  const sb = await supa();
  sb.rpc('kb_cust_sinkron', { p_perangkat: perangkat(), p_sesi: sesi }).then(() => {}, () => {});
  return u;
}
export const namaPengguna = (u) => u?.user_metadata?.full_name || u?.user_metadata?.name || u?.email || '';
