import { $, $$, toast, esc, modal, loadImg, canvasBlob, uid } from './common.js';
import { admin, sandiAdmin, renderKustom, deteksiSlot, jumlahFoto, bentukPath, hakSaya, pakaiJatah, tawarPaket, simpanSaya, ajukanFrame } from './frameku.js';
import { upload } from './awan.js';
import { UKURAN, JENIS, ukuranById, dimensi, tebakJenis } from './layout.js';
import { TPL, PALET, VEK, FONT, svgUrl, gambarVek, ukurTeks } from './builder-aset.js';
import { ic, pasangIkon } from './ikon.js';
pasangIkon();

const WARNA = ['#ff4f8b', '#3aa0ff', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6', '#ef4444', '#6366f1'];
const SAYA = new URLSearchParams(location.search).has('saya') || !sandiAdmin();
let garis = localStorage.getItem('kb_garis') !== '0';
const JASA = SAYA ? '' : (new URLSearchParams(location.search).get('jasa') || '').toUpperCase();
const S = { id: null, nama: '', jenis: [], kategori: [], ukuran: '4R', orientasi: 'potret', w: 1200, h: 1800, bg: null, atas: false, slots: [], event: false, tpl: null, vek: [], vis: 'pribadi' };
let KAT = [], src = null, dirty = false, sel = -1, selV = -1, z = 1, pickMode = false, BK = 'round', HAK = null, awalSlot = '';
const NAMA_BK = { rect: 'Kotak', round: 'Rounded', circle: 'Bulat', oval: 'Oval', heart: 'Hati' };
const bgc = $('#bgc'), stg = $('#stg');

const ukI = () => { const u = ukuranById(S.ukuran), [a, b] = u.inci, p = S.orientasi === 'lanskap'; $('#ukI').textContent = `${p ? 'Lanskap' : 'Potret'} ${p ? b : a}×${p ? a : b} inci` + (u.id === '2R' ? ' · hasil foto otomatis jadi lembar 4R isi 2 strip kembar' : ''); };
const chip = (el, v, multi) => $$('button', el).forEach((b) => b.classList.toggle('on', multi ? v.includes(b.dataset.v) : b.dataset.v === String(v)));

function gambarBg() {
  bgc.width = S.w; bgc.height = S.h; const g = bgc.getContext('2d'); g.clearRect(0, 0, S.w, S.h);
  if (!src) { const t = S.tpl && TPL.find((x) => x.id === S.tpl.id); if (t) t.f(g, S.w, S.h, S.tpl.c); return; }
  const k = Math.max(S.w / src.width, S.h / src.height), w = src.width * k, h = src.height * k;
  g.drawImage(src, (S.w - w) / 2, (S.h - h) / 2, w, h);
}
function ubahUkuran(uk, or) {
  const [w, h] = dimensi(uk, or), kx = w / S.w, ky = h / S.h;
  S.slots = S.slots.map((s) => ({ ...s, x: s.x * kx, y: s.y * ky, w: s.w * kx, h: s.h * ky }));
  const kv = Math.min(kx, ky); S.vek = S.vek.map((v) => ({ ...v, x: (v.x + v.w / 2) * kx - v.w * kv / 2, y: (v.y + v.h / 2) * ky - v.h * kv / 2, w: v.w * kv, h: v.h * kv }));
  Object.assign(S, { ukuran: uk, orientasi: or, w, h }); if (src) { gambarBg(); dirty = true; } else { gambarBg(); rapikanSemua(); }
  $('#uk').value = uk; chip($('#or'), or); ukI(); pas();
}

function pas() { const r = $('#wrap').getBoundingClientRect(); z = Math.max(.05, Math.min(1.5, (r.width - 60) / S.w, (r.height - 60) / S.h)); skala(); }
function skala() { stg.style.width = S.w * z + 'px'; stg.style.height = S.h * z + 'px'; $('#zv').textContent = Math.round(z * 100) + '%'; gambarSlot(); gambarV(); }

function gambarSlot() {
  $$('.sl', stg).forEach((e) => e.remove()); gambarGaris(); $('#ks').classList.toggle('hide', !!S.slots.length);
  S.slots.forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'sl ' + (s.bentuk || 'rect') + (i === sel ? ' on' : ''); d.dataset.i = i;
    d.style.cssText = `--c:${WARNA[i % WARNA.length]};left:${s.x * z}px;top:${s.y * z}px;width:${s.w * z}px;height:${s.h * z}px`;
    d.innerHTML = `${s.foto || i + 1}<span class="h nw" data-h="nw"></span><span class="h ne" data-h="ne"></span><span class="h sw" data-h="sw"></span><span class="h se" data-h="se"></span>`;
    stg.append(d);
  });
  $('#slN').textContent = S.slots.length;
  $('#sll').innerHTML = S.slots.map((s, i) => `<div class="si${i === sel ? ' on' : ''}" data-i="${i}" style="--c:${WARNA[i % WARNA.length]}"><i></i><b>Kotak ${i + 1}</b><small class="mute">Foto ${s.foto || i + 1} · ${NAMA_BK[s.bentuk || 'rect']}</small><button data-a="u" title="Naik">${ic('up')}</button><button data-a="d" title="Turun">${ic('down')}</button><button data-a="x" title="Hapus">${ic('x')}</button></div>`).join('') || '<p class="hint">Belum ada kotak foto. Pilih Mulai cepat atau Tambah 1 kotak.</p>';
  const s = S.slots[sel]; $('#slE').classList.toggle('hide', !s);
  if (s) {
    $$('#slE [data-k]').forEach((x) => { if (document.activeElement !== x) x.value = Math.round(s[x.dataset.k]); });
    $('#slT').textContent = `Kotak ${sel + 1}`; $('#slB').value = s.bentuk || 'rect';
    $('#slF').innerHTML = S.slots.map((_, i) => `<option value="${i + 1}">Foto ${i + 1}</option>`).join(''); $('#slF').value = s.foto || sel + 1;
  }
  cekValid();
}
const pilih = (i) => { sel = i; if (i >= 0) selV = -1; gambarSlot(); gambarV(); };
const pilihBK = (b) => { BK = b; $$('#bk button').forEach((x) => x.classList.toggle('on', x.dataset.b === b)); };
const rapikan = (s) => { s.w = Math.max(20, Math.min(S.w, s.w)); s.h = Math.max(20, Math.min(S.h, s.h)); s.x = Math.max(0, Math.min(S.w - s.w, s.x)); s.y = Math.max(0, Math.min(S.h - s.h, s.y)); if (s.bentuk === 'circle') { const m = Math.min(s.w, s.h); s.w = s.h = m; } return s; };
const fotoBaru = () => Math.max(0, ...S.slots.map((s, i) => s.foto || i + 1)) + 1;
function duplikat() { const s = S.slots[sel]; if (!s) return; S.slots.push(rapikan({ ...s, x: s.x + 30, y: s.y + 30, foto: fotoBaru() })); pilih(S.slots.length - 1); }
function hapusSlot() { if (sel < 0) return; S.slots.splice(sel, 1); renomor(); pilih(-1); }
function tambahSlot(bentuk) {
  const m = Math.round(Math.min(S.w, S.h) * .4), n = S.slots.length;
  S.slots.push(rapikan({ x: S.w / 2 - m / 2 + n * 18, y: S.h / 2 - m / 2 + n * 18, w: m, h: bentuk === 'circle' ? m : bentuk === 'heart' ? Math.round(m * .9) : Math.round(m * .75), bentuk, foto: fotoBaru() }));
  pilih(S.slots.length - 1);
}
const renomor = () => S.slots.forEach((s, i) => { s.foto = Math.min(s.foto || i + 1, S.slots.length); });

function gambarGaris(ax = [], ay = []) {
  $$('.gd', stg).forEach((e) => e.remove()); if (!garis) return;
  const f = (k, p) => { const d = document.createElement('div'); d.className = `gd ${k}${(k === 'v' ? ax : ay).includes(p) ? ' on' : ''}`; d.style[k === 'v' ? 'left' : 'top'] = p * z + 'px'; stg.append(d); };
  new Set([S.w / 2, ...ax]).forEach((p) => f('v', p)); new Set([S.h / 2, ...ay]).forEach((p) => f('h', p));
}
// Snap ke tengah/tepi frame dan tepi/tengah objek lain.
function tempel(x, y, w, h, iS, iV, lepasSnap) {
  if (!garis || lepasSnap) return { x, y, gx: [], gy: [] };
  const tx = [0, S.w / 2, S.w], ty = [0, S.h / 2, S.h];
  S.slots.forEach((s, i) => { if (i !== iS) { tx.push(s.x, s.x + s.w / 2, s.x + s.w); ty.push(s.y, s.y + s.h / 2, s.y + s.h); } });
  S.vek.forEach((v, i) => { if (i !== iV) { tx.push(v.x, v.x + v.w / 2, v.x + v.w); ty.push(v.y, v.y + v.h / 2, v.y + v.h); } });
  const t = 8 / z, cari = (p, l, ts) => { let b = null; for (const k of [0, l / 2, l]) for (const g of ts) { const d = g - (p + k); if (Math.abs(d) <= t && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, g }; } return b; };
  const bx = cari(x, w, tx), by = cari(y, h, ty);
  return { x: x + (bx?.d || 0), y: y + (by?.d || 0), gx: bx ? [bx.g] : [], gy: by ? [by.g] : [] };
}
const setGaris = (v) => { garis = v; localStorage.setItem('kb_garis', v ? '1' : '0'); $('#gr').setAttribute('aria-pressed', v); gambarGaris(); };
$('#gr').setAttribute('aria-pressed', garis); $('#gr').onclick = () => setGaris(!garis);
addEventListener('keydown', (e) => { if ((e.key === 'g' || e.key === 'G') && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) setGaris(!garis); });

// Seret & ubah ukuran slot
let drag = null, dragV = null;
stg.addEventListener('pointerdown', (e) => {
  if (pickMode) return ambilWarna(e);
  const vk = e.target.closest('.vk');
  if (vk) { const i = +vk.dataset.v; selV = i; sel = -1; dragV = { i, h: e.target.dataset.h || null, x: e.clientX, y: e.clientY, o: { ...S.vek[i] } }; stg.setPointerCapture(e.pointerId); gambarSlot(); gambarV(); return; }
  const d = e.target.closest('.sl'); if (!d) { selV = -1; pilih(-1); return; }
  selV = -1; gambarV();
  const i = +d.dataset.i, s = S.slots[i]; sel = i;
  drag = { i, h: e.target.dataset.h || null, x: e.clientX, y: e.clientY, o: { ...s } }; stg.setPointerCapture(e.pointerId); gambarSlot();
});
stg.addEventListener('pointermove', (e) => {
  if (dragV) { const v = S.vek[dragV.i], o = dragV.o, dx = (e.clientX - dragV.x) / z, dy = (e.clientY - dragV.y) / z;
    if (!dragV.h) { const r = tempel(o.x + dx, o.y + dy, v.w, v.h, -1, dragV.i, e.altKey); v.x = r.x; v.y = r.y; gambarGaris(r.gx, r.gy); } else { const k = Math.max(20 / o.h, (o.w + dx) / o.w, (o.h + dy) / o.h); v.w = o.w * k; v.h = o.h * k; }
    const el = stg.querySelector(`.vk[data-v="${dragV.i}"]`); posV(el, v); return; }
  if (!drag) return; const s = S.slots[drag.i], o = drag.o, dx = (e.clientX - drag.x) / z, dy = (e.clientY - drag.y) / z;
  if (!drag.h) { const r = tempel(o.x + dx, o.y + dy, s.w, s.h, drag.i, -1, e.altKey); s.x = r.x; s.y = r.y; gambarGaris(r.gx, r.gy); }
  else {
    if (drag.h.includes('e')) s.w = o.w + dx; if (drag.h.includes('s')) s.h = o.h + dy;
    if (drag.h.includes('w')) { s.w = o.w - dx; s.x = o.x + dx; } if (drag.h.includes('n')) { s.h = o.h - dy; s.y = o.y + dy; }
    if (s.bentuk === 'circle') { const m = Math.max(s.w, s.h); if (drag.h.includes('w')) s.x = o.x + o.w - m; if (drag.h.includes('n')) s.y = o.y + o.h - m; s.w = s.h = m; }
  }
  rapikan(s); const el = stg.querySelector(`.sl[data-i="${drag.i}"]`); Object.assign(el.style, { left: s.x * z + 'px', top: s.y * z + 'px', width: s.w * z + 'px', height: s.h * z + 'px' });
});
const lepas = () => { if (drag) { drag = null; gambarSlot(); } if (dragV) { dragV = null; gambarV(); } };
stg.addEventListener('pointerup', lepas); stg.addEventListener('pointercancel', lepas);

$('#sll').onclick = (e) => {
  const r = e.target.closest('[data-i]'); if (!r) return; const i = +r.dataset.i, a = e.target.closest('[data-a]')?.dataset.a;
  if (a === 'x') { S.slots.splice(i, 1); renomor(); sel = -1; }
  else if (a === 'u' || a === 'd') { const n = i + (a === 'u' ? -1 : 1); if (n < 0 || n >= S.slots.length) return; [S.slots[i], S.slots[n]] = [S.slots[n], S.slots[i]]; sel = n; }
  else sel = i;
  gambarSlot();
};
$$('#slE [data-k]').forEach((x) => (x.oninput = () => { const s = S.slots[sel]; if (!s) return; s[x.dataset.k] = +x.value || 0; rapikan(s); gambarSlot(); }));
$('#slB').onchange = () => { const s = S.slots[sel]; s.bentuk = $('#slB').value; rapikan(s); gambarSlot(); };
$('#slF').onchange = () => { S.slots[sel].foto = +$('#slF').value; gambarSlot(); };
$('#bk').onclick = (e) => { const b = e.target.closest('[data-b]'); if (!b) return; pilihBK(b.dataset.b); const s = S.slots[sel]; if (s) { s.bentuk = BK; rapikan(s); gambarSlot(); } };
$('#slA').onclick = () => tambahSlot(BK);
$('#slD').onclick = duplikat; $('#slX').onclick = hapusSlot;
$('#rp').onclick = () => { rapikanSemua(); toast('Kotak foto udah dirapiin'); };
$('#lc').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) layoutCepat(+b.dataset.n); };
// Susun kotak jadi grid rapi: ukuran sama, rata tengah, jarak sama. W = lebar area (setengah lembar untuk strip kembar).
function susunGrid(list, X0 = 0, W = S.w) {
  const n = list.length, strip = S.h / W >= 2.4, lan = W > S.h, mx = W * (strip ? .08 : .07), top = S.h * (strip ? .05 : .07), bot = S.h * (strip ? .15 : .17), gap = Math.min(W, S.h) * .035;
  const cols = strip ? 1 : n === 1 ? 1 : lan ? (n <= 4 ? 2 : 3) : (n <= 3 ? 1 : 2), rows = Math.ceil(n / cols);
  const cw = (W - mx * 2 - gap * (cols - 1)) / cols, ch = (S.h - top - bot - gap * (rows - 1)) / rows;
  return list.map((o, i) => {
    const c = i % cols, r = Math.floor(i / cols), sisa = n - r * cols < cols;
    let x = X0 + (sisa ? (W - (cw * (n - r * cols) + gap * (n - r * cols - 1))) / 2 + c * (cw + gap) : mx + c * (cw + gap)), y = top + r * (ch + gap), w = cw, h = ch;
    if (o.bentuk === 'circle') { const m = Math.min(w, h); x += (w - m) / 2; y += (h - m) / 2; w = h = m; }
    return { ...o, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  });
}
function layoutCepat(n) {
  S.slots = susunGrid(Array.from({ length: n }, (_, i) => ({ bentuk: BK, foto: i + 1 })));
  S.atas = false; chip($('#ps'), 0); pilih(-1);
}
function rapikanSemua() {
  if (!S.slots.length) return;
  const urut = [...S.slots].sort((a, b) => (Math.abs(a.y - b.y) > Math.min(a.h, b.h) / 2 ? a.y - b.y : a.x - b.x)).map(({ bentuk, foto }) => ({ bentuk: bentuk || 'rect', foto }));
  const hit = {}; urut.forEach((o) => { hit[o.foto] = (hit[o.foto] || 0) + 1; });
  const kembar = S.h > S.w && Object.values(hit).every((v) => v === 2), unik = urut.filter((o, i) => urut.findIndex((p) => p.foto === o.foto) === i);
  S.slots = kembar ? [...susunGrid(unik, 0, S.w / 2), ...susunGrid(unik, S.w / 2, S.w / 2)] : susunGrid(urut);
  pilih(-1);
}

document.addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || document.querySelector('.ov')) return;
  const s = S.slots[sel], v = S.vek[selV];
  if (/^[1-5]$/.test(e.key) && !e.ctrlKey && !e.metaKey) { const b = ['rect', 'round', 'circle', 'oval', 'heart'][+e.key - 1]; pilihBK(b); return tambahSlot(b); }
  if (e.key === 'Escape') { pickMode = false; stg.classList.remove('pick'); selV = -1; return pilih(-1); }
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (v) {
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return hapusV(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); return dupV(); }
    if (m) { e.preventDefault(); const k = e.shiftKey ? 10 : 1; v.x += m[0] * k; v.y += m[1] * k; gambarV(); }
    return;
  }
  if (!s) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return hapusSlot(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); return duplikat(); }
  if (m) { e.preventDefault(); const k = e.shiftKey ? 10 : 1; s.x += m[0] * k; s.y += m[1] * k; rapikan(s); gambarSlot(); }
});

// Background
async function pasangGambar(img, nama, ukuranFile) {
  src = img; dirty = true;
  const r = img.width / img.height, cocok = UKURAN.flatMap((u) => ['potret', 'lanskap'].map((o) => [u.id, o])).find(([u, o]) => { const [w, h] = dimensi(u, o); return Math.abs(w / h - r) / r < .02; });
  const [w0, h0] = dimensi(S.ukuran, S.orientasi);
  if (Math.abs(w0 / h0 - r) / r >= .02 && cocok) { ubahUkuran(cocok[0], cocok[1]); toast('Ukuran disesuaikan ke ' + ukuranById(cocok[0]).nama + ' ' + cocok[1]); }
  else { if (Math.abs(w0 / h0 - r) / r >= .02) toast('Rasio gambar beda, gambar dipotong agar pas'); gambarBg(); }
  $('#bgN').textContent = nama ? `${nama}${ukuranFile ? ' · ' + (ukuranFile / 1048576).toFixed(1) + ' MB' : ''}` : '';
  cekValid();
}
$('#bgF').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Format harus PNG, JPG, atau WebP');
  if (f.size > 8 * 1048576) return toast('Maksimal 8 MB');
  const u = URL.createObjectURL(f);
  try { const img = await loadImg(u); await pasangGambar(img, f.name, f.size); if (!S.slots.length) deteksi(true); } catch { toast('Gambarnya gagal dibaca'); } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); }
};
$('#bgX').onclick = () => { src = null; S.bg = null; dirty = true; if (!S.tpl) S.tpl = { id: 'gradasi', c: PALET[0] }; gambarBg(); gambarTpl(); $('#bgN').textContent = ''; cekValid(); };
$('#ps').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.atas = b.dataset.v === '1'; chip($('#ps'), +S.atas); };

function deteksi(diam) {
  if (!src) return diam || toast('Upload gambar sendiri dulu di tab Background');
  const d = deteksiSlot(bgc);
  if (!d) return diam || toast('Nggak ketemu kotak foto. Coba "Ambil warna" atau tambah slot manual');
  if (d.kotak) { const c = document.createElement('canvas'); c.width = S.w; c.height = S.h; c.getContext('2d').drawImage(bgc, 0, 0); src = c; dirty = true; }
  S.slots = d.slots; S.atas = false; chip($('#ps'), 0); pilih(-1);
  toast(d.slots.length + ' slot terdeteksi' + (d.kotak ? ' dari kotak warna' : '') + (jumlahFoto(S) < d.slots.length ? ' · strip kembar: ' + jumlahFoto(S) + ' foto' : ''));
}
$('#det').onclick = () => deteksi();
$('#tol').oninput = () => ($('#tolV').textContent = $('#tol').value);
$('#pick').onclick = () => { if (!src) return toast('Upload gambar sendiri dulu di tab Background'); pickMode = !pickMode; stg.classList.toggle('pick', pickMode); $('#pick').classList.toggle('pri', pickMode); if (pickMode) toast('Klik area warna di kanvas'); };
function ambilWarna(e) {
  const r = stg.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / z), y = Math.floor((e.clientY - r.top) / z);
  const g = bgc.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, S.w, S.h), a = im.data, p = (y * S.w + x) * 4;
  const [R, G, B] = [a[p], a[p + 1], a[p + 2]], t = (+$('#tol').value) ** 2 * 3;
  for (let i = 0; i < a.length; i += 4) if ((a[i] - R) ** 2 + (a[i + 1] - G) ** 2 + (a[i + 2] - B) ** 2 <= t) a[i + 3] = 0;
  g.putImageData(im, 0, 0); const c = document.createElement('canvas'); c.width = S.w; c.height = S.h; c.getContext('2d').drawImage(bgc, 0, 0); src = c; dirty = true;
  pickMode = false; stg.classList.remove('pick'); $('#pick').classList.remove('pri'); deteksi();
}

// Zoom & pratinjau
$('#zi').onclick = () => { z = Math.min(3, z * 1.2); skala(); };
$('#zo').onclick = () => { z = Math.max(.05, z / 1.2); skala(); };
$('#zf').onclick = pas; addEventListener('resize', pas);
function contoh(i) {
  const c = document.createElement('canvas'); c.width = 600; c.height = 600; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 600, 600);
  gr.addColorStop(0, ['#ffc2d6', '#c7e3ff', '#d4f5d9', '#ffe7b3'][i % 4]); gr.addColorStop(1, ['#ff8fb4', '#7fb8ff', '#8fdc9e', '#ffc56b'][i % 4]);
  g.fillStyle = gr; g.fillRect(0, 0, 600, 600); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(300, 250, 95, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(300, 560, 190, 170, 0, Math.PI, 0); g.fill(); return c;
}
$('#pv').onclick = async () => {
  if (!S.slots.length) return toast('Tambah kotak foto dulu');
  const f = { ...S, slots: S.slots.map(bulat) }, shots = Array.from({ length: jumlahFoto(f) }, (_, i) => contoh(i)), cv = renderKustom(f, await susun(), shots);
  cv.style.cssText = 'max-width:100%;max-height:70vh;display:block;margin:0 auto;box-shadow:0 4px 20px #0003';
  const m = modal('<h3>Pratinjau</h3><div id="pw"></div><div class="row jc" style="margin-top:12px"><button class="btn sm" data-close>Tutup</button></div>'); $('#pw', m.box).append(cv);
};

// Jenis, kategori, nama
$('#jn').innerHTML = JENIS.map((j) => `<button data-v="${j.id}">${j.nama}</button>`).join('');
$('#jn').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v; S.jenis = S.jenis.includes(v) ? S.jenis.filter((x) => x !== v) : [...S.jenis, v]; chip($('#jn'), S.jenis, 1); cekValid(); };
$('#kt').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; const v = +b.dataset.v; S.kategori = S.kategori.includes(v) ? S.kategori.filter((x) => x !== v) : [...S.kategori, v]; chip($('#kt'), S.kategori.map(String), 1); };
$('#nm').oninput = () => { S.nama = $('#nm').value; cekValid(); };
$('#ev').onchange = () => (S.event = $('#ev').checked);
$('#uk').innerHTML = UKURAN.map((u) => `<option value="${u.id}">${u.nama}</option>`).join('');
$('#uk').onchange = () => ubahUkuran($('#uk').value, S.orientasi);
$('#or').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) ubahUkuran(S.ukuran, b.dataset.v); };

const bulat = (s) => ({ x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.w), h: Math.round(s.h), bentuk: s.bentuk || 'rect', foto: s.foto || 1 });
// Gabung background + lubang kotak (kalau foto di bawah) + vector jadi satu PNG.
async function susun() {
  const c = document.createElement('canvas'); c.width = S.w; c.height = S.h; const g = c.getContext('2d'); g.drawImage(bgc, 0, 0);
  if (!S.atas) { const px = g.getImageData(0, 0, S.w, S.h).data; g.save(); g.globalCompositeOperation = 'destination-out';
    for (const s of S.slots) { const i = (Math.round(s.y + s.h / 2) * S.w + Math.round(s.x + s.w / 2)) * 4; if (px[i + 3] > 20) { bentukPath(g, s); g.fill(); } } g.restore(); }
  for (const v of S.vek) await gambarVek(g, v);
  return c;
}
function cekValid() {
  const e = [];
  if (!S.slots.length) e.push(['minimal 1 kotak foto', 'slot']); if (!src && !S.tpl) e.push(['background', 'bg']); if (!S.nama.trim()) e.push(['nama frame', 'nm']);
  $('#er').innerHTML = e.length ? 'Belum lengkap: ' + e.map(([t, g]) => `<button type="button" data-go="${g}">${t}</button>`).join(', ') : ''; $('#er').classList.toggle('hide', !e.length); $('#sv').disabled = !!e.length; return !e.length;
}
const labelSv = () => (JASA ? 'Kirim ke pembeli' : SAYA ? (S.vis === 'publik' ? 'Simpan & ajukan publik' : 'Simpan & pakai') : S.id ? 'Perbarui layout' : 'Simpan layout');
async function simpanPelanggan(b) {
  if (!HAK?.kode) { const r = await pakaiJatah('frame');
    if (r?.login) throw new Error('Login dulu, ya');
    if (!r?.ok) { b.disabled = false; b.textContent = labelSv(); if (await tawarPaket({ judul: 'Jatah bikin frame habis', isi: `Paket Free dapet ${r?.batas ?? 1}x bikin frame. Ambil Premium atau Eksklusif biar unlimited.` })) $('#sv').click(); return; } }
  const url = await upload(await canvasBlob(await susun(), 'image/png'), 'frame'), slots = S.slots.map(bulat);
  simpanSaya({ id: uid(8), nama: S.nama.trim().slice(0, 30), url, w: S.w, h: S.h, slots, atas: S.atas, ukuran: S.ukuran });
  let pesan = 'Frame tersimpan. Langsung bisa kamu pakai';
  if (S.vis === 'publik') try { await ajukanFrame({ nama: S.nama.trim(), jenis: [tebakJenis(S.w, S.h, slots)], ukuran: S.ukuran, orientasi: S.orientasi, w: S.w, h: S.h, bg: url, atas: S.atas, slots }); pesan = 'Frame tersimpan dan masuk antrean review publik'; }
    catch (e) { pesan = /antre/.test(e?.message) ? 'Frame tersimpan pribadi. Antrean review-mu penuh (maks 5)' : 'Frame tersimpan pribadi. Pengajuan publik gagal, coba lagi nanti'; }
  toast(pesan, 4000); setTimeout(() => (location.href = 'frame'), 900);
}
$('#sv').onclick = async () => {
  if (!cekValid()) return; const b = $('#sv'); b.disabled = true; b.textContent = 'Menyimpan…';
  if (JASA) {
    try {
      const url = await upload(await canvasBlob(await susun(), 'image/png'), 'frame-jasa');
      if (!(await admin.jasaKirim(JASA, { nama: S.nama.trim().slice(0, 30), url, w: S.w, h: S.h, slots: S.slots.map(bulat), atas: S.atas, ukuran: S.ukuran }))) throw 0;
      const r = await admin.jasaEmail(JASA);
      toast(r.ok ? 'Frame masuk ke akun pembeli dan email terkirim' : 'Frame masuk ke akun pembeli. Email gagal: ' + (r.error || ''), 4000); setTimeout(() => (location.href = 'admin#jasa'), 1200);
    } catch { toast('Gagal mengirim frame'); b.disabled = false; b.textContent = labelSv(); }
    return;
  }
  if (SAYA) { try { await simpanPelanggan(b); } catch (e) { toast(e?.message || 'Gagal menyimpan'); b.disabled = false; b.textContent = labelSv(); } return; }
  try {
    if (dirty || !S.bg || S.vek.length || S.tpl || JSON.stringify(S.slots.map(bulat)) !== awalSlot) S.bg = await upload(await canvasBlob(await susun(), 'image/png'), 'frame-admin');
    dirty = false;
    const id = await admin.frameSimpan({ id: S.id, nama: S.nama.trim(), jenis: S.jenis.length ? S.jenis : [tebakJenis(S.w, S.h, S.slots)], kategori: S.kategori, ukuran: S.ukuran, orientasi: S.orientasi, w: S.w, h: S.h, bg: S.bg, atas: S.atas, slots: S.slots.map(bulat), event: S.event });
    if (!id) throw 0;
    toast(S.id ? 'Layout diperbarui' : 'Layout disimpan'); setTimeout(() => (location.href = 'admin#frame'), 600);
  } catch { toast('Gagal menyimpan'); b.disabled = false; b.textContent = labelSv(); }
};

// Tab
const keTab = (t) => { $$('#tb button').forEach((x) => { x.classList.toggle('on', x.dataset.t === t); x.setAttribute('aria-selected', x.dataset.t === t); }); $$('[data-tp]').forEach((x) => x.classList.toggle('hide', x.dataset.tp !== t)); $('.side').scrollTop = 0; };
$('#tb').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) keTab(b.dataset.t); };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (!b) return; if (b.dataset.go === 'nm') { $('.side').scrollTop = 0; $('#nm').focus(); } else keTab(b.dataset.go); });

// Template background
function gambarTpl() {
  const c0 = S.tpl?.c || PALET[0];
  $$('#tpl button').forEach((b) => b.classList.toggle('on', !src && S.tpl?.id === b.dataset.t));
  $$('#tpl canvas').forEach((cv) => { const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); TPL.find((x) => x.id === cv.parentNode.dataset.t).f(g, cv.width, cv.height, c0); });
  $$('#tw button').forEach((b) => b.classList.toggle('on', b.dataset.c === c0));
}
$('#tpl').innerHTML = TPL.map((t) => `<button data-t="${t.id}"><canvas width="80" height="120"></canvas>${t.nama}</button>`).join('');
$('#tpl').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; src = null; S.bg = null; $('#bgN').textContent = ''; S.tpl = { id: b.dataset.t, c: S.tpl?.c || PALET[0] }; dirty = true; gambarBg(); gambarTpl(); cekValid(); };
$('#tw').innerHTML = PALET.map((c) => `<button data-c="${c}" style="background:${c}" aria-label="Warna ${c}"></button>`).join('') + '<input type="color" id="twC" aria-label="Warna lain" value="#ff8fb4">';
$('#tw').onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) warnaTpl(b.dataset.c); };
$('#twC').oninput = (e) => warnaTpl(e.target.value);
function warnaTpl(c) { if (!S.tpl) S.tpl = { id: 'polos', c }; S.tpl.c = c; if (src) { src = null; S.bg = null; $('#bgN').textContent = ''; } dirty = true; gambarBg(); gambarTpl(); cekValid(); }

// Vector
const posV = (el, v) => { if (!el) return; Object.assign(el.style, { left: v.x * z + 'px', top: v.y * z + 'px', width: v.w * z + 'px', height: v.h * z + 'px', transform: `rotate(${v.r || 0}deg)` }); const t = el.querySelector('.t'); if (t) t.style.fontSize = v.h * z * .78 + 'px'; };
function gambarV() {
  $$('.vk', stg).forEach((e) => e.remove());
  S.vek.forEach((v, i) => {
    const d = document.createElement('div'); d.className = 'vk' + (i === selV ? ' on' : ''); d.dataset.v = i;
    if (v.t === 'teks') { const f = FONT.find((x) => x.id === v.f) || FONT[0]; d.innerHTML = `<span class="t" style="font:${f.css.replace('S', '10px')};color:${v.c}">${esc(v.teks)}</span>`; }
    else d.innerHTML = `<img alt="" src="${svgUrl(v.t, v.c)}">`;
    d.insertAdjacentHTML('beforeend', '<span class="h" data-h="se"></span>'); posV(d, v); stg.append(d);
  });
  const v = S.vek[selV]; $('#vE').classList.toggle('hide', !v);
  if (v) {
    $('#vTl').textContent = v.t === 'teks' ? 'Teks' : (VEK.find((x) => x.id === v.t)?.nama || 'Vector');
    $('#vTx').classList.toggle('hide', v.t !== 'teks'); if (v.t === 'teks') { if (document.activeElement !== $('#vT')) $('#vT').value = v.teks; $('#vF').value = v.f; }
    $$('#vw button').forEach((b) => b.classList.toggle('on', b.dataset.c === v.c)); $('#vR').value = v.r || 0; $('#vRv').textContent = (v.r || 0) + '°';
  }
}
const pilihV = (i) => { selV = i; sel = -1; gambarSlot(); gambarV(); $$('#tb button').forEach((x) => x.classList.toggle('on', x.dataset.t === 'vek')); $$('[data-tp]').forEach((x) => x.classList.toggle('hide', x.dataset.tp !== 'vek')); };
function tambahV(v) { const m = Math.min(S.w, S.h); v.h = v.h || m * .16; v.w = v.w || v.h; const o = (S.vek.length % 6) * m * .05; v.x = (S.w - v.w) / 2 + o; v.y = (S.h - v.h) / 2 + o; v.r = 0; S.vek.push(v); dirty = true; pilihV(S.vek.length - 1); }
const dupV = () => { const v = S.vek[selV]; if (!v) return; S.vek.push({ ...v, x: v.x + 24, y: v.y + 24 }); pilihV(S.vek.length - 1); };
const hapusV = () => { if (selV < 0) return; S.vek.splice(selV, 1); selV = -1; gambarV(); };
$('#vg').innerHTML = VEK.map((v) => `<button data-v="${v.id}" title="${v.nama}" aria-label="${v.nama}"><img alt="" src="${svgUrl(v.id, v.c)}"></button>`).join('');
$('#vg').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; const d = VEK.find((x) => x.id === b.dataset.v); tambahV({ t: d.id, c: d.c }); };
function teksBaru(teks, f) { const h = Math.min(S.w, S.h) * .075; return { t: 'teks', teks, f, c: '#2b1220', h, w: ukurTeks(teks, f, h) }; }
$('#txA').onclick = () => { const t = $('#txI').value.trim(); if (!t) return $('#txI').focus(); tambahV(teksBaru(t, FONT[0].id)); $('#txI').value = ''; };
$('#txI').onkeydown = (e) => { if (e.key === 'Enter') $('#txA').click(); };
$('#vF').innerHTML = FONT.map((f) => `<option value="${f.id}">${f.nama}</option>`).join('');
const ulangTeks = () => { const v = S.vek[selV], cx = v.x + v.w / 2; v.w = ukurTeks(v.teks, v.f, v.h); v.x = cx - v.w / 2; gambarV(); };
$('#vT').oninput = (e) => { const v = S.vek[selV]; if (!v) return; v.teks = e.target.value || ' '; ulangTeks(); };
$('#vF').onchange = async (e) => { const v = S.vek[selV]; if (!v) return; v.f = e.target.value; const f = FONT.find((x) => x.id === v.f); try { await document.fonts.load(f.css.replace('S', '40px')); } catch {} ulangTeks(); };
$('#vw').innerHTML = PALET.concat('#2b1220').filter((c, i, a) => a.indexOf(c) === i).map((c) => `<button data-c="${c}" style="background:${c}" aria-label="Warna ${c}"></button>`).join('') + '<input type="color" id="vC" aria-label="Warna lain" value="#2b1220">';
$('#vw').onclick = (e) => { const b = e.target.closest('[data-c]'); const v = S.vek[selV]; if (b && v) { v.c = b.dataset.c; gambarV(); } };
$('#vC').oninput = (e) => { const v = S.vek[selV]; if (v) { v.c = e.target.value; gambarV(); } };
$('#vR').oninput = (e) => { const v = S.vek[selV]; if (!v) return; v.r = +e.target.value; $('#vRv').textContent = v.r + '°'; posV(stg.querySelector(`.vk[data-v="${selV}"]`), v); };
$('#vD').onclick = dupV; $('#vX').onclick = hapusV;
$('#vUp').onclick = () => { if (selV < 0) return; const [v] = S.vek.splice(selV, 1); S.vek.push(v); selV = S.vek.length - 1; gambarV(); };
$('#vDn').onclick = () => { if (selV < 0) return; const [v] = S.vek.splice(selV, 1); S.vek.unshift(v); selV = 0; gambarV(); };
$('#vis').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.vis = b.dataset.v; $$('#vis button').forEach((x) => x.classList.toggle('on', x === b)); $('#sv').textContent = labelSv(); };

async function mulaiPelanggan() {
  try { HAK = await hakSaya(); } catch {}
  if (!HAK?.login && HAK?.paket !== 'admin') {
    $('#gH').textContent = 'Login dulu buat bikin frame'; $('#gP').textContent = 'Bikin dan upload frame wajib login Google. Habis login kamu masuk dashboard, tinggal klik Bikin frame sendiri.';
    $('#gA').classList.add('hide');
    const login = $('#gLogin');
    login.classList.remove('hide');
    login.onclick = async () => { try { const { loginGoogle } = await import('./akun.js'); await loginGoogle(); } catch { toast('Login Google lagi bermasalah, coba lagi'); } };
    return $('#gate').classList.remove('hide');
  }
  document.title = 'Bikin frame | long distance photobox';
  $('#bk0').href = 'frame'; $('#bk0').lastChild.textContent = 'Frame-ku'; $('#bt0').href = 'frame'; $('#ttl').textContent = 'Bikin frame';
  $$('.usr').forEach((x) => x.classList.remove('hide')); $('.adm').classList.add('hide'); $('#tb [data-t=det] span').textContent = 'Simpan';
  Object.assign(S, { ukuran: '2R', orientasi: 'potret', tpl: { id: 'gradasi', c: PALET[0] } }); [S.w, S.h] = dimensi('2R', 'potret');
  $('#app').classList.remove('hide'); $('#uk').value = S.ukuran; chip($('#or'), S.orientasi); chip($('#ps'), 0);
  try { await document.fonts.load(FONT[0].css.replace('S', '40px')); } catch {}
  gambarBg(); ukI(); pilih(-1); S.vek.push({ ...teksBaru('long distance', FONT[0].id), r: 0 }); { const v = S.vek[0]; v.x = (S.w - v.w) / 2; v.y = S.h * .92 - v.h / 2; }
  gambarTpl(); pas(); $('#sv').textContent = labelSv();
}

(async () => {
  pilihBK(BK);
  if (SAYA) return mulaiPelanggan();
  let r = null; if (sandiAdmin()) try { r = await admin.frameSemua(); } catch {}
  if (!r) return $('#gate').classList.remove('hide');
  r = { ...r, frame: r.frame || [], kategori: r.kategori || [] };
  $('#app').classList.remove('hide'); KAT = r.kategori;
  $('#kt').innerHTML = KAT.map((k) => `<button data-v="${k.id}">${esc(k.nama)}</button>`).join('');
  $('#ktI').textContent = KAT.length ? 'Boleh pilih lebih dari satu.' : 'Belum ada kategori. Buat lewat tombol Kategori di daftar frame.';
  const id = new URLSearchParams(location.search).get('id'), f = id && r.frame.find((x) => x.id === id);
  if (id && !f) toast('Frame nggak ketemu, bikin layout baru');
  if (f) {
    Object.assign(S, { id: f.id, nama: f.nama, jenis: f.jenis, kategori: f.kategori, ukuran: f.ukuran, orientasi: f.orientasi, w: f.w, h: f.h, bg: f.bg, atas: f.atas, slots: f.slots.map((s, i) => ({ bentuk: 'rect', foto: i + 1, ...s })), event: f.event });
    $('#ttl').textContent = 'Edit · ' + f.nama; $('#sv').textContent = 'Perbarui layout'; document.title = 'Edit ' + f.nama + ' | Layout Builder';
    try { src = await loadImg(f.bg); $('#bgN').textContent = 'tersimpan'; } catch { toast('Background gagal dimuat'); }
  }
  if (JASA) {
    const J = JSON.parse(sessionStorage.getItem('kb_jasa_edit') || 'null'), h = J?.id === JASA ? J.hasil : null;
    $('#ttl').textContent = 'Jasa · ' + JASA; document.title = 'Jasa ' + JASA + ' | Layout Builder'; $('#bt0').href = 'admin#jasa'; $('#bk0').href = 'admin#jasa'; $$('.adm').forEach((x) => x.classList.add('hide'));
    if (h) { Object.assign(S, { nama: h.nama, w: h.w, h: h.h, ukuran: h.ukuran || '4R', orientasi: h.w > h.h ? 'lanskap' : 'potret', atas: !!h.atas, slots: h.slots.map((s, i) => ({ bentuk: 'rect', foto: i + 1, ...s })) }); try { src = await loadImg(h.url); $('#bgN').textContent = 'hasil sebelumnya'; } catch { toast('Frame lama gagal dimuat'); } }
    else { S.nama = String(J?.tema || '').slice(0, 30); if (J?.jenis === 'memanjang') { S.ukuran = '2R'; S.orientasi = 'potret'; [S.w, S.h] = dimensi('2R', 'potret'); } }
  }
  $('#nm').value = S.nama; $('#ev').checked = S.event; $('#uk').value = S.ukuran; chip($('#or'), S.orientasi); chip($('#ps'), +S.atas); chip($('#jn'), S.jenis, 1); chip($('#kt'), S.kategori.map(String), 1);
  if (!f) S.tpl = null; awalSlot = JSON.stringify(S.slots.map(bulat));
  gambarBg(); gambarTpl(); ukI(); pas(); if (JASA) $('#sv').textContent = labelSv();
})();
