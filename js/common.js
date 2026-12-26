import { CFG } from './config.js';
import { gerak, taburKonfeti } from './motion-ui.js';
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
export function toast(msg, ms = 2600, {sukses = false, konfeti = false} = {}) {
  toastEl?.remove(); clearTimeout(toastT);
  const check = sukses ? '<span class="toast-check" aria-hidden="true">✓</span>' : '';
  const pesan = el(`<div class="toast" role="status">${check}${esc(msg)}</div>`);
  toastEl = pesan;
  document.body.append(pesan);
  gerak(pesan, [{opacity: 0, translate: '0 10px', scale: '.97'}, {opacity: 1, translate: '0', scale: '1'}], 220);
  if (sukses) gerak(pesan.firstElementChild, [{scale: '.6'}, {scale: '1.12'}, {scale: '1'}], 270);
  if (konfeti) taburKonfeti(pesan);
  toastT = setTimeout(() => {
    const keluar = gerak(pesan, [{opacity: 1, translate: '0'}, {opacity: 0, translate: '0 7px'}], 140);
    if (keluar) keluar.finished.then(() => pesan.remove(), () => pesan.remove());
    else pesan.remove();
  }, ms);
}
const dialogStack = [];
const dialogControls = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';

document.addEventListener('keydown', (event) => {
  const current = dialogStack.at(-1);
  if (!current || event.defaultPrevented) return;
  const { box, close, closable } = current;
  if (event.key === 'Escape' && closable) {
    event.preventDefault();
    close();
    return;
  }
  if (event.key !== 'Tab') return;
  const controls = $$(dialogControls, box).filter(node =>
    node.tabIndex >= 0 && !node.matches(':disabled') &&
    node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden'
  );
  const first = controls[0];
  const last = controls.at(-1);
  const active = document.activeElement;
  if (!first || !controls.includes(active) || (event.shiftKey ? active === first : active === last)) {
    event.preventDefault();
    (event.shiftKey ? last || box : first || box).focus({ preventScroll: true });
  }
});

export function modal(html, { closable = true } = {}) {
  const opener = document.activeElement;
  const ov = el(`<div class="ov"><div class="box" role="dialog" aria-modal="true" tabindex="-1">${html}</div></div>`);
  const box = ov.firstElementChild;
  const title = $('h1,h2,h3,h4', box)?.textContent?.trim();
  box.setAttribute('aria-label', title || 'Dialog');
  const dialog = { box, close, closable };

  function close() {
    const index = dialogStack.indexOf(dialog);
    if (index < 0) return;
    const wasTop = index === dialogStack.length - 1;
    dialogStack.splice(index, 1);
    ov.remove();
    if (!wasTop) return;

    const next = dialogStack.at(-1)?.box;
    if (opener?.isConnected && (!next || next.contains(opener))) opener.focus({ preventScroll: true });
    else next?.focus({ preventScroll: true });
  }

  if (closable) ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  ov.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  dialogStack.push(dialog);
  document.body.append(ov);
  box.focus({ preventScroll: true });
  return { ov, close, box };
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
// Simpanan sementara antarhalaman (mis. foto cetak resolusi penuh), terlalu besar untuk sessionStorage.
export const sementara = {
  set: (k, blob) => tx('readwrite', (s) => s.put({ id: 'tmp:' + k, at: 0, tmp: true, blob })),
  get: async (k) => (await tx('readonly', (s) => s.get('tmp:' + k)))?.blob || null,
  del: (k) => tx('readwrite', (s) => s.delete('tmp:' + k)),
};
export const gallery = {
  add: (blob, meta = {}) => tx('readwrite', (s) => s.put({ id: Date.now() + '-' + uid(4), at: Date.now(), blob, ...meta })),
  all: async () => ((await tx('readonly', (s) => s.getAll())) || []).filter((x) => !x.tmp).sort((a, b) => b.at - a.at),
  del: (id) => tx('readwrite', (s) => s.delete(id)),
  clear: () => tx('readwrite', (store) => {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (!cursor.value.tmp) cursor.delete();
      cursor.continue();
    };
  }),
};

/* ---------- kerangka halaman ---------- */
const NAV = [['bilik', 'Foto'], ['gaya', 'Frame'], ['paket', 'Paket'], ['karya', 'Pojok Seru'], ['cerita', 'Tips'], ['hubungi', 'Kontak']];
const LOGO = '<a class="logo" href="./"><span>Long Distance <i>Photobox</i></span><small>by Oh Snap</small></a>';
function langHTML() {
  const L = window.LDP, en = L?.lang === 'en';
  if (!L) return '';
  return `<div class="lang notranslate" translate="no" role="group" aria-label="Language / Bahasa"><a data-lang="id" lang="id" hreflang="id" href="${L.alt('id')}" class="${en ? '' : 'on'}"${en ? '' : ' aria-current="true"'} title="Bahasa Indonesia">ID</a><a data-lang="en" lang="en" hreflang="en" href="${L.alt('en')}" class="${en ? 'on' : ''}"${en ? ' aria-current="true"' : ''} title="English">EN</a></div>`;
}
function hdrHTML(flow = false) {
  const here = location.pathname.split('/').pop() || './';
  return `<header class="hdr"><div class="wrap">${LOGO}
<nav class="nav" id="nav">${NAV.map(([u, t]) => `<a href="${u}" class="${u === here || (flow && u === 'bilik') ? 'on' : ''}"${u === here ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
<div class="row">${flow ? '' : '<a class="btn pri sm cta" href="bilik">Gas foto</a>'}${langHTML()}<a class="sq akun" href="profil" title="Akun" aria-label="Akun"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></a><button class="sq burger" id="bg" aria-label="Menu" aria-expanded="false" aria-controls="nav"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div></div></header>`;
}
let navSiap = false;
function pasangNav() {
  if (navSiap) return; navSiap = true;
  const ringkas = matchMedia('(max-width:860px)');
  const setNav = (o) => {
    const nav = $('.hdr #nav'), bg = $('#bg');
    if (!nav || !bg) return;
    nav.classList.toggle('open', o);
    nav.inert = ringkas.matches && !o;
    bg.setAttribute('aria-expanded', String(o));
  };
  document.addEventListener('click', (e) => {
    const nav = $('.hdr #nav');
    if (e.target.closest?.('#bg')) setNav(!nav?.classList.contains('open'));
    else if (nav?.classList.contains('open') && !nav.contains(e.target)) setNav(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#nav')?.classList.contains('open')) { setNav(false); $('#bg')?.focus(); } });
  ringkas.addEventListener('change', () => setNav(false));
  setNav(false);
  const bayanganHeader = () => $('.hdr')?.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', bayanganHeader, {passive: true});
  addEventListener('pageshow', bayanganHeader);
  bayanganHeader();
}
export function shell() {
  document.documentElement.classList.add('js');
  setTimeout(pasangAkun);
  const main = $('main');
  if (main && !main.id) main.id = 'main';
  if (main && !$('.skip')) document.body.insertAdjacentHTML('afterbegin', '<a class="skip" href="#main">Langsung ke isi</a>');
  const h = $('#hdr');
  if (h) h.outerHTML = hdrHTML();
  pasangNav();
  const f = $('#ftr');
  if (f) f.outerHTML = `<footer class="ftr"><div class="wrap">
<div class="topf"><div>${LOGO}<p>${CFG.tagline}</p><div class="soc"><a href="https://instagram.com/${CFG.instagram}" target="_blank" rel="noopener" aria-label="Instagram @${CFG.instagram}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5v.01"/></svg></a><a href="https://www.tiktok.com/@${CFG.tiktok}" target="_blank" rel="noopener" aria-label="TikTok @${CFG.tiktok}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.6 2.3 4.3 5 4.5"/></svg></a><a href="https://wa.me/${CFG.wa}" target="_blank" rel="noopener" aria-label="WhatsApp Oh Snap"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 20.5l1.4-4.2A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 8.8c0 2.8 3 6 6 6l1-1.6-2-1-1 .8c-.9-.4-1.8-1.3-2.2-2.2l.8-1-1-2z"/></svg></a></div></div><a class="btn pri" href="bilik">Gas foto</a></div>
<div class="cols">
<div><h4>Photobox</h4><a href="bilik">Mulai foto</a><a href="photobooth-online">Photobooth online</a><a href="gaya">Koleksi frame</a><a href="frame">Custom frame</a><a href="paket">Paket &amp; harga</a><a href="cetak">Cetak di booth</a></div>
<div><h4>Pojok Seru</h4><a href="karya-kota">Kota Mini</a><a href="rakit-bareng">Susun Bareng</a><a href="kaset">Pesan Suara</a><a href="surat">Surat Digital</a><a href="radio">Suara Acak</a></div>
<div><h4>Cabang</h4><a href="photobox-cilacap">Cilacap</a><a href="photobox-majenang">Majenang</a><a href="photobox-pekalongan">Pekalongan</a><a href="photobox-pemalang">Pemalang</a><a href="photobox-kediri">Kediri</a></div>
<div><h4>Bantuan</h4><a href=".#alur">Cara mainnya</a><a href="cerita">Tips &amp; panduan</a><a href="tentang">Tentang kami</a><a href="hubungi">Kontak</a><a href="profil">Dashboard akun</a></div>
</div><div class="btm"><span>© ${new Date().getFullYear()} ${CFG.brand}</span><span><a href="privasi">Privasi</a><a href="ketentuan">Syarat pakai</a><a href="pedoman">Aturan komunitas</a></span></div><div class="mark" aria-hidden="true">Long Distance <span>Photobox</span></div></div></footer>`;
  const selector = 'main section, main article, main .card, main .shd, main .reel, main .seo, .ftr .topf, .ftr .cols, .ftr .btm, [data-rv=""]';
  const seen = new WeakSet();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set();
  let frame = 0;
  const update = () => {
    frame = 0;
    if (reduced.matches) return;
    const center = innerHeight / 2;
    for (const element of active) {
      const rect = element.getBoundingClientRect();
      const previous = parseFloat(element.style.getPropertyValue('--scroll-depth')) || 0;
      const naturalCenter = rect.top + rect.height / 2 - previous;
      const distance = Math.max(-1, Math.min(1, (naturalCenter - center) / (center + rect.height / 2)));
      const depth = element.matches('.shd,.seo') ? 22 : element.matches('section,article') ? 16 : 19;
      element.style.setProperty('--scroll-depth', `${Math.round(distance * depth * 10) / 10}px`);
    }
  };
  const schedule = () => { if (!frame && !reduced.matches) frame = requestAnimationFrame(update); };
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) active.add(entry.target);
      else { active.delete(entry.target); entry.target.style.removeProperty('--scroll-depth'); }
      schedule();
    }), { rootMargin: '10% 0px 10% 0px' }) : null;
  const register = (element) => {
    if (seen.has(element) || element.parentElement?.closest('[data-scroll-depth]')) return;
    if (element.matches('section,article') && element.querySelector('[data-rv=""]')) return;
    seen.add(element);
    element.setAttribute('data-scroll-depth', '');
    if (io) io.observe(element); else active.add(element);
  };
  const scan = (node) => {
    if (!(node instanceof Element)) return;
    if (node.matches(selector)) register(node);
    node.querySelectorAll(selector).forEach(register);
  };
  scan(document.body);
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', schedule, {passive: true});
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      active.forEach(element => element.style.removeProperty('--scroll-depth'));
    } else schedule();
  });
  schedule();
  if ('MutationObserver' in window) {
    const changes = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach(scan));
      schedule();
    });
    document.querySelectorAll('main,.ftr').forEach((root) => changes.observe(root, {childList: true, subtree: true}));
  }
}
const GICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="flex:none;background:#fff;border-radius:50%;padding:2px;box-sizing:content-box"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>';
const loginKlik = async (e) => { e.preventDefault(); try { await (await import('./akun.js')).loginGoogle(); } catch { location.href = 'profil'; } };
async function menuAkun(a, u, n) {
  const ada = $('#akm'); if (ada) { ada.remove(); a.setAttribute('aria-expanded', 'false'); return; }
  const { ic } = await import('./ikon.js');
  const m = el(`<div class="akm" id="akm" role="menu" aria-label="Menu akun"><a class="akh" href="profil" role="menuitem"><b>${esc(n)}</b><small>${esc(u.email || '')}</small><span>Buka dashboard</span></a>
<a role="menuitem" href="profil#status">${ic('gem')}<span>Status langganan</span><em id="akP" class="hide"></em></a><a role="menuitem" href="profil#profil">${ic('user')}<span>Profil</span></a><a role="menuitem" href="profil#masukan">${ic('mail')}<span>Masukan</span></a>
<button type="button" role="menuitem" class="out" id="akOut">${ic('logout')}<span>Keluar</span></button></div>`);
  document.body.append(m);
  const r = a.getBoundingClientRect();
  m.style.top = Math.round(r.bottom + 8) + 'px'; m.style.right = Math.max(8, Math.round(innerWidth - r.right)) + 'px';
  a.setAttribute('aria-expanded', 'true');
  const tutup = () => { m.remove(); a.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', luar, true); removeEventListener('keydown', esk); removeEventListener('resize', tutup); };
  const luar = (e) => { if (!m.contains(e.target) && !a.contains(e.target)) tutup(); };
  const esk = (e) => { if (e.key === 'Escape') { tutup(); a.focus(); } };
  document.addEventListener('pointerdown', luar, true); addEventListener('keydown', esk); addEventListener('resize', tutup);
  m.querySelectorAll('a').forEach((x) => x.addEventListener('click', tutup));
  m.querySelector('a[href="profil#status"]')?.focus({ preventScroll: true });
  m.querySelector('#akOut').onclick = async () => { const { keluar } = await import('./akun.js'); await keluar().catch(() => {}); tutup(); toast('Udah keluar'); setTimeout(() => location.reload(), 500); };
  import('./frameku.js').then((fk) => fk.statusAkun()).then((s) => {
    const p = m.querySelector('#akP'); if (!s || !p) return;
    const h = s.paket !== 'free' && s.sampai ? Math.max(0, Math.ceil((new Date(s.sampai) - Date.now()) / 864e5)) : 0;
    p.textContent = (s.nama || 'Free') + (h ? ' · ' + h + (window.LDP?.lang === 'en' ? (h === 1 ? ' day' : ' days') : ' hari') : ''); p.classList.remove('hide');
  }).catch(() => {});
}
async function pasangAkun() {
  const els = $$('a.akun:not([data-ak])');
  if (!els.length) return;
  els.forEach((a) => a.setAttribute('data-ak', ''));
  try {
    if (localStorage.getItem('kb_login') === '1') {
      const { pengguna, namaPengguna } = await import('./akun.js');
      const u = await pengguna();
      if (u) {
        const f = u.user_metadata?.avatar_url, n = namaPengguna(u);
        els.forEach((a) => {
          a.classList.add('akun-on'); a.title = n; a.setAttribute('aria-label', 'Akun ' + n);
          a.innerHTML = f ? `<img src="${esc(f)}" alt="" referrerpolicy="no-referrer">` : `<b>${esc(n.charAt(0).toUpperCase())}</b>`;
          a.setAttribute('aria-haspopup', 'menu'); a.setAttribute('aria-expanded', 'false');
          a.onclick = (e) => { e.preventDefault(); menuAkun(a, u, n); };
        });
        return;
      }
    }
    const { muatSetelan } = await import('./setelan.js');
    await muatSetelan();
    if (!CFG.loginGoogle) return;
    els.forEach((a) => {
      a.title = 'Login pakai Google'; a.setAttribute('aria-label', 'Login pakai Google'); a.onclick = loginKlik;
      if (a.closest('.hdr')) { a.className = 'btn sm akun akun-in'; a.innerHTML = GICON + 'Login'; } else a.classList.add('akun-dot');
    });
    if ((location.pathname.split('/').pop() || '').startsWith('profil') || sessionStorage.getItem('kb_tip') || $('.akun-tip')) return;
    sessionStorage.setItem('kb_tip', '1');
    const { SESI, muatSesi, jatahTerpakai } = await import('./sesi.js');
    await muatSesi();
    const b = SESI.batas, s = Math.max(0, b - jatahTerpakai());
    document.body.insertAdjacentHTML('beforeend', `<div class="akun-tip" role="status"><span>${b > 0 ? `Tanpa login, jatah foto gratismu tinggal <b>${s}x</b>. ` : ''}<a href="profil" class="akun-tl">Login pakai Google</a> biar foto sepuasnya dan fotomu kesimpen di galeri cloud.</span><button type="button" aria-label="Tutup">&times;</button></div>`);
    const t = $('.akun-tip'), tutup = () => t.remove();
    t.querySelector('button').onclick = tutup; t.querySelector('.akun-tl').onclick = loginKlik;
    setTimeout(tutup, 10000);
  } catch {}
}
export const LANGKAH = ['Mode', 'Ritme', 'Frame', 'Foto', 'Edit', 'Simpan'];
export function flowHeader(step, back = './', label = LANGKAH[step - 1]) {
  const n = LANGKAH.length;
  return hdrHTML(true) + `<header class="flow"><a class="sq" href="${back}" aria-label="Kembali"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></a><div class="prog" aria-label="Langkah ${step} dari ${n}"><div class="pl"><b>${label}</b><span>Langkah ${step} dari ${n}</span></div><div class="pb">${LANGKAH.map((t, i) => `<i class="${i < step ? 'on' : ''}" title="${t}"></i>`).join('')}</div></div><span class="sq fsp" aria-hidden="true"></span></header>`;
}
shell();
if (!/^(admin|backend)\./.test(location.hostname) && !/\/(admin|frame-builder)(\.html)?$/.test(location.pathname)) {
  import('./traffic.js').then(module => module.recordPageView()).catch(() => {});
}
const adPage = location.pathname.split('/').pop().replace(/\.html$/, '');
if (['bilik', 'ritme', 'kamera', 'paket', 'karya', 'cerita', 'hubungi'].includes(adPage)) import('./adsense-layout.js').catch(() => {});

function pasangGulirHP() {
  if (!document.body || $('.mobile-scroll-rail')) return;
  const rail = document.createElement('div');
  rail.className = 'mobile-scroll-rail';
  rail.setAttribute('role', 'scrollbar');
  rail.setAttribute('aria-label', 'Ketuk untuk ke bawah, geser untuk menggulir');
  rail.setAttribute('aria-orientation', 'vertical');
  rail.setAttribute('tabindex', '0');
  rail.innerHTML = '<span class="mobile-scroll-thumb"></span>';
  document.body.append(rail);
  const thumb = rail.firstElementChild;
  const update = () => {
    const total = document.documentElement.scrollHeight - innerHeight;
    rail.classList.toggle('is-scrollable', total > 32);
    rail.setAttribute('aria-label', scrollY >= total * .8 ? 'Ketuk untuk kembali ke atas, geser untuk menggulir' : 'Ketuk untuk ke bawah, geser untuk menggulir');
    rail.setAttribute('aria-valuemax', String(Math.max(0, Math.round(total))));
    rail.setAttribute('aria-valuenow', String(Math.round(scrollY)));
    const height = rail.clientHeight;
    const size = Math.max(38, height * innerHeight / Math.max(innerHeight, document.documentElement.scrollHeight));
    thumb.style.height = `${Math.min(height, size)}px`;
    thumb.style.transform = `translateY(${total > 0 ? Math.min(1, Math.max(0, scrollY / total)) * Math.max(0, height - size) : 0}px)`;
  };
  const move = e => {
    const box = rail.getBoundingClientRect();
    const thumbHeight = thumb.getBoundingClientRect().height;
    const fraction = Math.min(1, Math.max(0, (e.clientY - box.top - thumbHeight / 2) / Math.max(1, box.height - thumbHeight)));
    scrollTo({ top: fraction * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' });
  };
  let startY = 0, dragging = false;
  const jump = () => {
    const total = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: scrollY >= total * .8 ? 0 : total, behavior: 'instant' });
  };
  rail.addEventListener('pointerdown', e => { startY = e.clientY; dragging = false; rail.setPointerCapture(e.pointerId); });
  rail.addEventListener('pointermove', e => {
    if (!rail.hasPointerCapture(e.pointerId)) return;
    if (Math.abs(e.clientY - startY) > 8) dragging = true;
    if (dragging) move(e);
  });
  rail.addEventListener('pointerup', e => { if (!dragging && rail.hasPointerCapture(e.pointerId)) jump(); dragging = false; });
  rail.addEventListener('pointercancel', () => { dragging = false; });
  rail.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); scrollBy({ top: e.key === 'ArrowDown' ? 120 : -120, behavior: 'instant' }); }
  });
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(document.body);
  update();
}
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', pasangGulirHP, { once: true });
else pasangGulirHP();

const vtQuiet = (e) => { const t = e.viewTransition; if (t) { t.ready?.catch(() => {}); t.finished?.catch(() => {}); t.updateCallbackDone?.catch(() => {}); } };
addEventListener('pageswap', vtQuiet);
addEventListener('pagereveal', vtQuiet);
