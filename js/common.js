import { CFG } from './config.js';
export { CFG };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const qs = (k) => new URLSearchParams(location.search).get(k);
export const uid = (n = 10) => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => a[x % a.length]).join(''); };
export const fmtDate = (d = new Date()) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

let toastEl, toastT;
export function toast(msg, ms = 2600) {
  toastEl?.remove(); clearTimeout(toastT);
  toastEl = el(`<div class="toast" role="status">${esc(msg)}</div>`); document.body.append(toastEl);
  toastT = setTimeout(() => toastEl?.remove(), ms);
}
export function modal(html, { closable = true } = {}) {
  const ov = el(`<div class="ov"><div class="box" role="dialog" aria-modal="true">${html}</div></div>`);
  const close = () => ov.remove();
  if (closable) ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  ov.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.body.append(ov); return { ov, close, box: ov.firstElementChild };
}
export const confirmBox = (title, text, yes = 'Ya', no = 'Batal') => new Promise((res) => {
  const m = modal(`<h3>${esc(title)}</h3><p class="mute">${esc(text)}</p><div class="row jc"><button class="btn sm" id="n">${esc(no)}</button><button class="btn sm red" id="y">${esc(yes)}</button></div>`, { closable: false });
  $('#y', m.box).onclick = () => { m.close(); res(true); }; $('#n', m.box).onclick = () => { m.close(); res(false); };
});
export async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Tersalin'); } catch { prompt('Salin teks ini:', t); } }
export function download(blobOrUrl, name) {
  const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
  const a = el(`<a download="${esc(name)}"></a>`); a.href = url; document.body.append(a); a.click(); a.remove();
}
export async function share({ title, text, url, blob, name }) {
  try {
    if (blob && navigator.canShare) { const f = new File([blob], name || 'kilasbooth.png', { type: blob.type }); if (navigator.canShare({ files: [f] })) return await navigator.share({ title, text, files: [f] }); }
    if (navigator.share && url) return await navigator.share({ title, text, url });
  } catch (e) { if (e.name === 'AbortError') return; }
  if (url) return copyText(url);
  if (blob) download(blob, name || 'kilasbooth.png');
}
export function shareSheet(url, text) {
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  const m = modal(`<h3>Bagikan</h3><p class="mute small">${esc(text)}</p><input class="inp" readonly value="${esc(url)}"><div class="row jc" style="margin-top:14px">
  <a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${t}%20${u}">WhatsApp</a><a class="btn sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=${u}&text=${t}">Telegram</a><a class="btn sm" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${t}&url=${u}">X</a>
  <button class="btn sm pri" id="cp">Salin tautan</button></div><div class="center" style="margin-top:14px"><button class="btn sm flat" data-close>Tutup</button></div>`);
  $('#cp', m.box).onclick = () => copyText(url);
}
export const canvasBlob = (c, type = 'image/png', q) => new Promise((r) => c.toBlob(r, type, q));
export const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
export const fileToDataURL = (f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
export const pageUrl = (p) => new URL(p, location.href).href;

/* ---------- galeri lokal (IndexedDB) ---------- */
function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open('kilasbooth', 1); r.onupgradeneeded = () => r.result.createObjectStore('strips', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
const tx = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('strips', mode); const q = fn(t.objectStore('strips')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };
export const gallery = {
  add: (blob, meta = {}) => tx('readwrite', (s) => s.put({ id: Date.now() + '-' + uid(4), at: Date.now(), blob, ...meta })),
  all: async () => ((await tx('readonly', (s) => s.getAll())) || []).sort((a, b) => b.at - a.at),
  del: (id) => tx('readwrite', (s) => s.delete(id)),
  clear: () => tx('readwrite', (s) => s.clear()),
};

/* ---------- kerangka halaman ---------- */
const NAV = [['bilik.html', 'Bilik'], ['karya.html', 'Ruang Karya'], ['index.html#cara', 'Cara Pakai'], ['cerita.html', 'Cerita'], ['hubungi.html', 'Hubungi']];
export function shell() {
  const here = location.pathname.split('/').pop() || 'index.html';
  const h = $('#hdr');
  if (h) {
    h.outerHTML = `<div class="strip-top">Baru: <a href="karya-kota.html">Jelajah Kota</a> — keliling kota 3D dan foto bareng.</div>
<header class="hdr"><div class="wrap"><a class="logo" href="index.html">Kilas<i>Booth</i></a>
<nav class="nav" id="nav">${NAV.map(([u, t]) => `<a href="${u}" class="${u === here ? 'on' : ''}">${t}</a>`).join('')}</nav>
<div class="row"><a class="btn dark sm cta" href="bilik.html">📸 Masuk Bilik</a><a class="sq" href="profil.html" title="Profil" aria-label="Profil">👤</a><button class="sq burger" id="bg" aria-label="Menu">☰</button></div></div></header>`;
    $('#bg').onclick = () => $('#nav').classList.toggle('open');
  }
  const f = $('#ftr');
  if (f) f.outerHTML = `<footer class="ftr"><div class="wrap"><div class="cols">
<div><a class="logo" href="index.html">Kilas<i>Booth</i></a><p style="opacity:.8">${CFG.tagline}</p><a class="btn yel sm" style="display:inline-flex;color:#161b33" href="bilik.html">Mulai jepret →</a></div>
<div><h4>Produk</h4><a href="bilik.html">Bilik</a><a href="gaya.html">Gaya Strip</a><a href="karya.html">Ruang Karya</a><a href="index.html#cara">Cara Pakai</a></div>
<div><h4>Umum</h4><a href="tentang.html">Tentang</a><a href="hubungi.html">Hubungi</a><a href="cerita.html">Cerita</a><a href="profil.html">Profil</a><a href="frame.html">Frame Sendiri</a></div>
<div><h4>Panduan</h4><a href="cerita.html?a=ukuran-strip">Ukuran Strip</a><a href="cerita.html?a=ide-pose">Ide Pose</a><a href="cerita.html?a=cetak-strip">Cara Cetak Strip</a><a href="cerita.html?a=kamera-bermasalah">Kamera Bermasalah</a></div>
<div><h4>Legal</h4><a href="privasi.html">Kebijakan Privasi</a><a href="ketentuan.html">Ketentuan Layanan</a><a href="pedoman.html">Pedoman Komunitas</a></div>
</div><div class="btm">© ${new Date().getFullYear()} ${CFG.brand}. Hak cipta dilindungi.</div></div></footer>`;
}
export function flowHeader(step, back = 'index.html') {
  const s = ['Bilik', 'Gaya', 'Jepret & Simpan'];
  return `<header class="flow"><a class="sq" href="${back}" aria-label="Kembali">←</a><nav class="steps" aria-label="Langkah">${s.map((t, i) => `${i ? '<i></i>' : ''}<span class="${i + 1 === step ? 'on' : ''}">0${i + 1} <b>${t}</b></span>`).join('')}</nav><a class="sq" href="profil.html" aria-label="Profil">👤</a></header>`;
}
shell();
