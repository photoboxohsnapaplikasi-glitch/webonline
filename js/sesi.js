// Pengaturan sesi foto dari backend (timer, background, warna, efek, stiker). Bawaan di kode jadi cadangan.
import { CFG } from './config.js';
import { muatSetelan } from './setelan.js';
import { FILTERS, COLORS, STICKERS, drawCover } from './frames.js';
import { BACKDROPS } from './latar.js';

const salin = (o) => JSON.parse(JSON.stringify(o));
const BD = new Map(BACKDROPS.map((b) => [b.id, b.f]));
export const BAWAAN = {
  timerAktif: false, menit: 7, hitung: [3, 5, 7, 10], hitungAwal: 7, batas: 0, kuotaStandar: 10, kuotaPremium: 2,
  efek: salin(FILTERS),
  latar: BACKDROPS.map(({ id, name }) => ({ id, name })),
  warna: [...COLORS],
  stiker: Object.entries(STICKERS).map(([nama, isi]) => ({ nama, isi, gambar: [] })),
};
export const SESI = salin(BAWAAN);
export const fBawaan = (id) => BD.get(id);

const gbr = new Map();
export function muatGambar(url) {
  if (!gbr.has(url)) gbr.set(url, new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = url; }));
  return gbr.get(url);
}
const ganti = (arr, isi) => arr.splice(0, arr.length, ...isi);
export function terapkanSesi(s = {}) {
  SESI.timerAktif = s.timerAktif === true;
  if (+s.menit >= 0 && s.menit !== '' && s.menit != null) SESI.menit = +s.menit;
  if (s.batas != null && s.batas !== '' && +s.batas >= 0) SESI.batas = Math.round(+s.batas);
  if (Array.isArray(s.hitung) && s.hitung.length) { SESI.hitung = s.hitung.map(Number).filter((n) => n > 0 && n <= 30).sort((a, b) => a - b); }
  SESI.hitungAwal = SESI.hitung.includes(+s.hitungAwal) ? +s.hitungAwal : (SESI.hitung.includes(7) ? 7 : SESI.hitung[0]);
  if (Array.isArray(s.efek)) {
    const l = s.efek.filter((f) => f && !f.off && f.id).map(({ id, name, css, tint, vig, grain }) => ({ id, name, css: css || 'none', ...(tint ? { tint } : {}), ...(vig ? { vig } : {}), ...(grain ? { grain } : {}) }));
    if (!l.some((f) => f.id === 'none')) l.unshift({ id: 'none', name: 'Asli', css: 'none' });
    ganti(FILTERS, l);
  }
  if (Array.isArray(s.latar)) {
    const l = s.latar.filter((b) => b && !b.off && (b.url || BD.has(b.id) || b.id === 'none' || b.id === 'blur')).map((b) => (b.url
      ? { id: b.id, name: b.name, paket: b.paket || 'free', url: b.url, f: (c, W, H) => { const im = gbr.get(b.url)?.img; if (im) drawCover(c, im, 0, 0, W, H); else { c.fillStyle = '#f6d9e3'; c.fillRect(0, 0, W, H); } } }
      : { id: b.id, name: b.name, paket: b.paket || 'free', f: BD.get(b.id) }));
    if (!l.some((b) => b.id === 'none')) l.unshift({ id: 'none', name: 'Tanpa' });
    ganti(BACKDROPS, l);
  }
  if (Array.isArray(s.warna) && s.warna.length) ganti(COLORS, s.warna.filter((c) => /^#[0-9a-f]{6}$/i.test(c)));
  if (Array.isArray(s.stiker)) {
    SESI.stiker = s.stiker.filter((g) => g && (g.isi || g.gambar?.length)).map((g) => ({ nama: String(g.nama || 'Stiker'), isi: String(g.isi || ''), gambar: (g.gambar || []).filter(Boolean) }));
    for (const k of Object.keys(STICKERS)) delete STICKERS[k];
    for (const g of SESI.stiker) if (g.isi) STICKERS[g.nama] = g.isi;
  }
  return SESI;
}
let janji;
export const muatSesi = () => (janji ||= muatSetelan().then(() => terapkanSesi(CFG.sesi || {})).catch(() => SESI));
// Latar foto upload harus sudah termuat sebelum dipakai (kanvasnya di-cache).
export async function siapLatar(id) {
  const b = BACKDROPS.find((x) => x.id === id); if (!b?.url) return;
  const p = muatGambar(b.url); const im = await p; p.img = im;
}

/* ---------- timer sesi: dari pilih frame sampai sesi foto kelar ---------- */
const K = 'kb_t0';
export const mulaiSesi = (paksa = false) => { if (paksa || !sessionStorage.getItem(K)) sessionStorage.setItem(K, String(Date.now())); };
export const resetSesi = () => sessionStorage.removeItem(K);
const KJ = 'kb_jatah';
export const jatahTerpakai = () => +localStorage.getItem(KJ) || 0;
export const pakaiJatah = () => localStorage.setItem(KJ, String(jatahTerpakai() + 1));
export const jatahHabis = () => SESI.batas > 0 && jatahTerpakai() >= SESI.batas;
export const sisaSesi = () => { const t0 = +sessionStorage.getItem(K); return t0 && SESI.timerAktif && SESI.menit > 0 ? t0 + SESI.menit * 60000 - Date.now() : null; };
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
export function pasangTimer(onHabis) {
  let el = document.getElementById('tmr'), habis = false, id = 0;
  const tick = () => {
    const ms = sisaSesi();
    if (ms == null) { el?.classList.add('hide'); return; }
    if (!el) { el = document.createElement('div'); el.id = 'tmr'; el.className = 'tmr'; el.setAttribute('role', 'timer'); el.setAttribute('aria-live', 'off'); document.body.append(el); }
    el.classList.remove('hide'); el.classList.toggle('hampir', ms <= 60000); document.body.classList.add('ada-tmr');
    el.innerHTML = `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg><span>Sisa waktu</span><b>${mmss(ms)}</b>`;
    if (ms <= 0 && !habis) { habis = true; clearInterval(id); onHabis?.(); }
  };
  tick(); id = setInterval(tick, 1000);
  return { stop: () => { clearInterval(id); el?.classList.add('hide'); document.body.classList.remove('ada-tmr'); }, ulang: () => { habis = false; clearInterval(id); tick(); id = setInterval(tick, 1000); } };
}
