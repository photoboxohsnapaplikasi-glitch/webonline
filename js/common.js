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
    if (blob && navigator.canShare) { const f = new File([blob], name || 'ohsnap-photobox.png', { type: blob.type }); if (navigator.canShare({ files: [f] })) return await navigator.share({ title, text, files: [f] }); }
    if (navigator.share && url) return await navigator.share({ title, text, url });
  } catch (e) { if (e.name === 'AbortError') return; }
  if (url) return copyText(url);
  if (blob) download(blob, name || 'ohsnap-photobox.png');
}
export function shareSheet(url, text) {
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  const m = modal(`<h3>Bagikan</h3><p class="mute small">${esc(text)}</p><input class="inp" readonly value="${esc(url)}"><div class="row jc" style="margin-top:14px">
  <a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${t}%20${u}">WhatsApp</a><a class="btn sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=${u}&text=${t}">Telegram</a><a class="btn sm" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${t}&url=${u}">X</a>
  <button class="btn sm pri" id="cp">Salin link</button></div><div class="center" style="margin-top:14px"><button class="btn sm flat" data-close>Tutup</button></div>`);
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
const NAV = [['bilik.html', 'Foto'], ['gaya.html', 'Frame'], ['karya.html', 'Pojok Seru'], ['cerita.html', 'Tips'], ['hubungi.html', 'Kontak']];
const LOGO = '<a class="logo" href="index.html"><span>Long Distance <i>Photobox</i></span><small>by Oh Snap</small></a>';
export function shell() {
  const here = location.pathname.split('/').pop() || 'index.html';
  const h = $('#hdr');
  if (h) {
    h.outerHTML = `<header class="hdr"><div class="wrap">${LOGO}
<nav class="nav" id="nav">${NAV.map(([u, t]) => `<a href="${u}" class="${u === here ? 'on' : ''}">${t}</a>`).join('')}</nav>
<div class="row"><a class="btn pri sm cta" href="bilik.html">Gas foto</a><a class="sq" href="profil.html" title="Akun" aria-label="Akun">👤</a><button class="sq burger" id="bg" aria-label="Menu">☰</button></div></div></header>`;
    $('#bg').onclick = () => $('#nav').classList.toggle('open');
  }
  const f = $('#ftr');
  if (f) f.outerHTML = `<footer class="ftr"><div class="wrap">
<div class="topf"><div>${LOGO}<p>${CFG.tagline}</p></div><a class="btn pri" href="bilik.html">Gas foto</a></div>
<div class="cols">
<div><h4>Photobox</h4><a href="bilik.html">Mulai foto</a><a href="gaya.html">Koleksi frame</a><a href="frame.html">Frame punyamu</a><a href="cetak.html">Cetak di booth</a></div>
<div><h4>Pojok Seru</h4><a href="karya-kota.html">Kota Mini</a><a href="rakit-bareng.html">Susun Bareng</a><a href="kaset.html">Pesan Suara</a><a href="surat.html">Surat Digital</a><a href="radio.html">Suara Acak</a></div>
<div><h4>Bantuan</h4><a href="index.html#alur">Cara mainnya</a><a href="cerita.html">Tips &amp; panduan</a><a href="tentang.html">Tentang kami</a><a href="hubungi.html">Kontak</a><a href="profil.html">Akun &amp; galeri</a></div>
</div><div class="btm"><span>© ${new Date().getFullYear()} ${CFG.brand}</span><span><a href="privasi.html">Privasi</a><a href="ketentuan.html">Syarat pakai</a><a href="pedoman.html">Aturan komunitas</a></span></div></div></footer>`;
}
export function flowHeader(step, back = 'index.html') {
  const s = ['Mode', 'Ritme', 'Frame', 'Foto', 'Edit', 'Cetak'];
  return `<header class="flow"><a class="sq" href="${back}" aria-label="Kembali">←</a><div class="prog" aria-label="Langkah ${step} dari 6"><div class="pl"><b>${s[step - 1]}</b><span>Langkah ${step} dari 6</span></div><div class="pb">${s.map((t, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join('')}</div></div><a class="sq" href="profil.html" aria-label="Akun">👤</a></header>`;
}
shell();
