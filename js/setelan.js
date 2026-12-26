// Setelan usaha dari dasbor admin (cabang, harga cetak, sosmed, WA). Nilai di config.js jadi cadangan.
import { CFG } from './config.js';
import { setelanPublik } from './frameku.js';

let janji;
export function terapkan(s = {}) {
  if (Array.isArray(s.cabang) && s.cabang.length) CFG.cabang = s.cabang;
  if (+s.hargaCetak > 0) CFG.hargaCetak = +s.hargaCetak;
  CFG.biayaAdmin = s.biayaAdmin ?? 0;
  if (Array.isArray(s.contoh)) CFG.contoh = s.contoh;
  if (s.sesi && typeof s.sesi === 'object') CFG.sesi = s.sesi;
  if (s.iklan && typeof s.iklan === 'object') CFG.iklan = s.iklan;
  CFG.doku = !!s.doku; CFG.loginGoogle = !!s.loginGoogle; CFG.hargaPremium = +s.hargaPremium || 0; CFG.hargaCustom = +s.hargaCustom || 0;
  for (const k of ['ukuranCetak', 'instagram', 'tiktok', 'wa', 'email', 'harga', 'unduhHash', 'qris']) if (s[k]) CFG[k] = String(s[k]);
  return CFG;
}
export function muatSetelan() {
  if (!janji) janji = (async () => {
    let s = null;
    try { const c = JSON.parse(sessionStorage.getItem('kb_set') || 'null'); if (c && Date.now() - c.t < 300000) s = c.d; } catch {}
    if (!s) { try { s = await setelanPublik(); sessionStorage.setItem('kb_set', JSON.stringify({ t: Date.now(), d: s })); } catch { s = {}; } }
    return terapkan(s || {});
  })();
  return janji;
}
export const lupakanSetelan = () => { sessionStorage.removeItem('kb_set'); janji = null; };
export const namaCabang = (c) => (typeof c === 'string' ? c : `${c.kode} · ${c.nama}`);
export async function hashUnduh(k) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kb-unduh:' + String(k).trim().toUpperCase()));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
