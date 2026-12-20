// Teks web dari backend (menu Teks web): ganti/sembunyikan teks dan tampilkan teks tambahan.
import { CFG } from './config.js';

const q = new URLSearchParams(location.search);
const KUNCI = 'kb_teks', UMUR = 300000;
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const hal = (location.pathname.replace(/^\/en(?=\/|$)/, '').replace(/^\/+|\/+$/g, '').replace(/\.html$/, '') || 'index').split('/').pop();
const LEWATI = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA']);
const asli = new WeakMap(), diset = new WeakMap(), asliAttr = new WeakMap();
const EN = window.LDP?.lang === 'en';
let peta = new Map(), pita = [], judul = null, disembunyikan = new Set();

function siapkan(d) {
  d = d || {};
  const r = Array.isArray(d.teks) ? d.teks : [];
  peta = new Map();
  const set = (k, v, x) => { if (k && (x.h === hal || !peta.has(k))) peta.set(k, v); };
  for (const x of r) if (x && (x.h === '*' || x.h === hal) && norm(x.a)) {
    const k = norm(x.a), b = norm(x.b), e = norm(x.e);
    if (!EN) set(k, b, x);
    else if (e || b === '') { const v = b === '' ? '' : e; set(k, v, x); const t = norm(window.LDP.t(k)); if (t !== k) set(t, v, x); }
  }
  pita = (Array.isArray(d.teksBaru) ? d.teksBaru : []).filter((x) => x && (x.h === '*' || x.h === hal) && norm(x.t)).map((x) => ({ ...x, t: EN ? norm(x.te) || x.t : x.t, en: EN && !!norm(x.te) }));
}
function teks(n) {
  const p = n.parentNode;
  if (!p || LEWATI.has(p.nodeName) || p.closest?.('[data-kb-skip]')) return;
  let o = asli.get(n);
  if (o === undefined || n.nodeValue !== diset.get(n)) { o = n.nodeValue; asli.set(n, o); }
  const k = norm(o), b = peta.get(k);
  let v = o;
  if (b !== undefined && k) v = b === '' ? '' : o.match(/^\s*/)[0] + b + o.match(/\s*$/)[0];
  if (n.nodeValue !== v) n.nodeValue = v;
  diset.set(n, v);
  if (b === '' && k && p !== document.body && !p.querySelector('img,svg,canvas,video,input,select,iframe') && norm(p.textContent) === '') { p.dataset.kbHid = '1'; p.style.display = 'none'; disembunyikan.add(p); }
}
function atribut(el) {
  for (const a of ['placeholder', 'title', 'aria-label']) {
    if (!el.hasAttribute(a)) continue;
    const m = asliAttr.get(el) || {}; asliAttr.set(el, m);
    const cur = el.getAttribute(a);
    if (!(a in m) || cur !== m['_' + a]) m[a] = cur;
    const b = peta.get(norm(m[a]));
    const v = b === undefined ? m[a] : b;
    m['_' + a] = v; if (cur !== v) el.setAttribute(a, v);
  }
}
function jalan(root) {
  if (root.nodeType === 3) return teks(root);
  if (root.nodeType !== 1 || LEWATI.has(root.nodeName) || root.closest('[data-kb-skip]')) return;
  atribut(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? teks(n) : atribut(n);
}
function pasangPita() {
  document.querySelectorAll('.kb-info').forEach((e) => e.remove());
  if (!pita.length) return;
  if (!document.getElementById('kbInfoCss')) document.head.insertAdjacentHTML('beforeend', '<style id="kbInfoCss">.kb-info{box-sizing:border-box;width:calc(100% - 28px);max-width:960px;margin:12px auto;padding:10px 16px;border-radius:14px;background:#ffe3ec;border:1px solid #f9a8d4;color:#9d174d;font-weight:700;font-size:.92rem;line-height:1.5;text-align:center;white-space:pre-line}</style>');
  const host = document.querySelector('main') || document.body;
  [...pita].reverse().forEach((x) => { const d = document.createElement('div'); d.className = 'kb-info' + (x.en ? ' notranslate' : ''); d.dataset.kbSkip = '1'; d.setAttribute('role', 'note'); d.textContent = norm(x.t); host.prepend(d); });
}
function terapkan(d) {
  siapkan(d);
  disembunyikan.forEach((p) => { p.style.display = ''; delete p.dataset.kbHid; }); disembunyikan = new Set();
  if (judul === null) judul = document.title;
  const t = peta.get(norm(judul)); document.title = t ? t : judul;
  jalan(document.body); pasangPita();
}
let antre = new Set(), jadwal = 0;
function lanjut() { jadwal = 0; const a = antre; antre = new Set(); a.forEach((n) => n.isConnected && jalan(n)); }
function amati() {
  new MutationObserver((ms) => {
    if (!peta.size) return;
    for (const m of ms) { if (m.type === 'characterData') antre.add(m.target); else m.addedNodes.forEach((n) => antre.add(n)); }
    if (!jadwal) jadwal = requestAnimationFrame(lanjut);
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
function cache() {
  try { const c = JSON.parse(localStorage.getItem(KUNCI) || 'null'); if (c && c.d) return c; } catch {}
  try { const c = JSON.parse(sessionStorage.getItem('kb_set') || 'null'); if (c && c.d) return { t: c.t, d: { teks: c.d.teks, teksBaru: c.d.teksBaru } }; } catch {}
  return null;
}
async function segar() {
  const r = await fetch(CFG.supabaseUrl + '/rest/v1/rpc/kb_setelan_publik', { method: 'POST', headers: { apikey: CFG.supabaseKey, Authorization: 'Bearer ' + CFG.supabaseKey, 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) throw new Error(r.status);
  const s = (await r.json()) || {};
  const d = { teks: s.teks || [], teksBaru: s.teksBaru || [] };
  try { localStorage.setItem(KUNCI, JSON.stringify({ t: Date.now(), d })); } catch {}
  return d;
}
if (!q.has('asli')) {
  const c = q.has('teks') ? null : cache();
  if (c) terapkan(c.d);
  amati();
  if (!c || Date.now() - c.t > UMUR) segar().then(terapkan).catch(() => {});
}
