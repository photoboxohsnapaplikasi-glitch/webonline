// Halaman Buat template: 4 langkah (tipe & ukuran, upload, posisi foto, detail & kirim) + Frame-ku dan Riwayat upload.
import { $, $$, toast, confirmBox, esc, loadImg, canvasBlob, uid } from './common.js';
import { akses, daftar, hapus, muat, renderKustom, jumlahFoto, hakSaya, pakaiJatah, tawarPaket, jatahTeks, frameSaya, sinkronJasa, deteksiSlot, simpanSaya, ajukanFrame } from './frameku.js';
import { upload } from './awan.js';
import { UKURAN, tebakJenis } from './layout.js';
import { ic, pasangIkon } from './ikon.js';
import { TPL } from './builder-aset.js';
pasangIkon();

const HASIL = { '4R': 'Cetak 4×6 inch', '2R': 'Strip 2×6 inch, dicetak 2 strip di 4R', '5R': 'Cetak 5×7 inch', kotak: 'Cetak 4×4 inch', instax: 'Ukuran Instax mini' };
const RASIO = { '4R': '2:3', '2R': '1:3', '5R': '5:7', kotak: '1:1', instax: '5:8' };
const W = { tipe: 'pribadi', ukuran: '4R', cv: null, src: '', slots: [], atas: false, aktif: -1, langkah: 1, hasil: null };
let A0 = null, HAK = null;
let backgroundVersion = 0;
const templates = [
  ['polos', '#ffcfdf'], ['gradasi', '#aebfff'], ['polka', '#e284a6'],
  ['hati', '#e64e80', true], ['malam', '#554a9c', true], ['konfeti', '#eb6e9e', true],
].map(([id, color, paid]) => ({ ...TPL.find(t => t.id === id), color, paid }));
const shapes = { rect: 'Kotak', round: 'Sudut bulat', circle: 'Lingkaran', oval: 'Oval', heart: 'Hati' };

// Langkah
function ke(n) {
  if (n >= 3 && !W.cv) n = 2;
  W.langkah = n;
  $$('.ws').forEach((x) => x.classList.toggle('on', +x.dataset.s === n));
  $$('#wz li').forEach((x) => { const s = +x.dataset.s; x.classList.toggle('on', s === n); x.classList.toggle('ok', s < n); x.toggleAttribute('aria-current', s === n); });
  if (n === 3) gambarSlot();
  if (n === 4) ringkas();
  $('#wz').scrollIntoView({ behavior: 'smooth', block: 'start' });
  const h = $(`.ws[data-s="${n}"] h2`); if (h) { h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (b && !b.disabled) ke(+b.dataset.n); });

// 1. Tipe & ukuran
$('#uk').innerHTML = UKURAN.map((u) => { const [w, h] = u.px, k = 44 / Math.max(w, h); return `<button type="button" data-v="${u.id}"${u.id === W.ukuran ? ' class="on"' : ''}><span class="rs" style="width:${Math.round(w * k)}px;height:${Math.round(h * k)}px"></span><b>${esc(u.nama)} <span class="mute small">${RASIO[u.id] || ''}</span></b><small>${w} × ${h} px</small></button>`; }).join('');
$('#rtb').innerHTML = UKURAN.map((u) => `<tr><td>${esc(u.nama)} (${RASIO[u.id] || ''})</td><td>${u.px[0]} × ${u.px[1]} px</td><td>${HASIL[u.id] || ''}</td></tr>`).join('');
const pilih = (box, key) => $(box).addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; W[key] = b.dataset.v; $$(box + ' [data-v]').forEach((x) => x.classList.toggle('on', x === b)); if (key === 'ukuran') cekRasio(); if (key === 'tipe') labelKirim(); });
pilih('#tp', 'tipe'); pilih('#uk', 'ukuran');
$('#uk').addEventListener('click', () => { if (W.template) setBackground(W.template); });

// 2. Upload
const dz = $('#dz');
function showBackground(name, detail) {
  const preview = document.createElement('canvas');
  const scale = Math.min(1, 700 / Math.max(W.cv.width, W.cv.height));
  preview.width = Math.round(W.cv.width * scale);
  preview.height = Math.round(W.cv.height * scale);
  preview.getContext('2d').drawImage(W.cv, 0, 0, preview.width, preview.height);
  W.src = preview.toDataURL();
  const im = document.createElement('img');
  im.src = W.src;
  im.alt = '';
  const title = document.createElement('b');
  title.textContent = name;
  const info = document.createElement('small');
  info.textContent = detail;
  $('#dzI').replaceChildren(im, document.createElement('br'), title, document.createElement('br'), info);
  for (const button of $('#bgTpl').children) {
    const selected = W.template?.id === button.dataset.template;
    button.classList.toggle('on', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  $('#n3').disabled = false;
  cekRasio();
}
function setBackground(template) {
  ++backgroundVersion;
  const c = document.createElement('canvas');
  [c.width, c.height] = UKURAN.find(u => u.id === W.ukuran).px;
  template.f(c.getContext('2d'), c.width, c.height, template.color);
  Object.assign(W, { cv: c, template, deteksi: false, slots: [], aktif: -1, atas: true });
  tambahKotak(false);
  showBackground(template.nama, `${c.width} × ${c.height} px`);
}
for (const template of templates) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.template = template.id;
  button.setAttribute('aria-pressed', 'false');
  const canvas = document.createElement('canvas');
  canvas.width = 90;
  canvas.height = 60;
  canvas.style.cssText = 'width:100%;height:60px;border-radius:8px';
  template.f(canvas.getContext('2d'), canvas.width, canvas.height, template.color);
  const label = document.createElement('b');
  label.textContent = template.nama;
  const tier = document.createElement('small');
  tier.textContent = template.paid ? 'Premium & Eksklusif' : 'Gratis';
  button.append(canvas, label, tier);
  button.onclick = async () => {
    try {
      if (template.paid && !HAK?.framePremium && !HAK?.kode) {
        button.disabled = true;
        if (!(await tawarPaket({ judul: 'Buka template background', isi: 'Template ini tersedia untuk Premium dan Eksklusif.' }))) return;
        HAK = await hakSaya();
        if (!HAK?.framePremium && !HAK?.kode) return;
      }
      setBackground(template);
    } catch {
      toast('Akses template gagal dicek. Coba lagi.');
    } finally {
      button.disabled = false;
    }
  };
  $('#bgTpl').append(button);
}
['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
dz.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) baca(f); });
$('#fl').onchange = (e) => { const f = e.target.files[0]; if (f) baca(f); e.target.value = ''; };
async function baca(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('Format harus PNG, JPG, atau WebP');
  if (file.size > 10 * 1024 * 1024) return toast('File terlalu besar. Maksimal 10 MB');
  const version = ++backgroundVersion;
  const u = URL.createObjectURL(file); let img;
  try { img = await loadImg(u); } catch { URL.revokeObjectURL(u); return toast('Gambar gagal dibaca'); }
  URL.revokeObjectURL(u);
  if (version !== backgroundVersion) return;
  const k = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  W.cv = c; W.nama = file.name; W.template = null; W.slots = []; W.aktif = -1; W.deteksi = false;
  W.png = file.type === 'image/png';
  deteksi();
  showBackground(file.name, `${img.naturalWidth} × ${img.naturalHeight} px · klik untuk ganti file`);
}
function cekRasio() {
  const c = W.cv, el = $('#cek'); if (!c) return (el.innerHTML = '');
  const r = c.width / c.height, u = UKURAN.find((x) => x.id === W.ukuran), ru = u.px[0] / u.px[1];
  const dekat = UKURAN.reduce((a, x) => (Math.abs(x.px[0] / x.px[1] - r) < Math.abs(a.px[0] / a.px[1] - r) ? x : a));
  let h = '';
  if (Math.abs(r - ru) / ru > 0.04) h += `<p class="warn">Rasio desainmu (${c.width} × ${c.height} px) beda dengan ${esc(u.nama)}. Foto tetap bisa dipakai, tapi hasil cetaknya bisa terpotong.${dekat.id !== u.id && Math.abs(dekat.px[0] / dekat.px[1] - r) / r < 0.04 ? `<br><button type="button" class="btn sm" data-uk="${dekat.id}">Ganti ukuran ke ${esc(dekat.nama)}</button>` : ''}</p>`;
  else if (Math.max(c.width, c.height) < Math.max(...u.px) * 0.6) h += `<p class="warn">Resolusinya agak kecil (${c.width} × ${c.height} px). Ideal untuk ${esc(u.nama)}: ${u.px[0]} × ${u.px[1]} px supaya cetaknya tajam.</p>`;
  if (!W.template) h += W.deteksi ? `<p class="warn okb">${W.slots.length} kotak foto terdeteksi otomatis.</p>` : `<p class="warn">Area foto transparan belum ketemu. Kamu tetap bisa menaruh kotak foto sendiri di langkah berikutnya.</p>`;
  el.innerHTML = h;
}
$('#cek').addEventListener('click', (e) => { const b = e.target.closest('[data-uk]'); if (b) $(`#uk [data-v="${b.dataset.uk}"]`).click(); });

// 3. Posisi foto
function deteksi() {
  const c = document.createElement('canvas'); c.width = W.cv.width; c.height = W.cv.height; c.getContext('2d').drawImage(W.cv, 0, 0);
  const d = deteksiSlot(c);
  if (d) { W.cv = c; W.slots = d.slots; W.atas = false; W.deteksi = true; }
  else { W.slots = [{ x: Math.round(c.width * 0.1), y: Math.round(c.height * 0.1), w: Math.round(c.width * 0.5), h: Math.round(c.height * 0.3), bentuk: 'rect', foto: 1 }]; W.atas = true; W.deteksi = false; }
  W.aktif = W.slots.length ? 0 : -1;
}
const PCT = (v, t) => Math.round((v / t) * 1000) / 10;
function jepit(s) {
  const CW = W.cv.width, CH = W.cv.height, m = Math.round(Math.min(CW, CH) * 0.02);
  s.w = Math.max(m, Math.min(CW, Math.round(s.w))); s.h = Math.max(m, Math.min(CH, Math.round(s.h)));
  s.x = Math.max(0, Math.min(CW - s.w, Math.round(s.x))); s.y = Math.max(0, Math.min(CH - s.h, Math.round(s.y)));
}
function letak(i) {
  const s = W.slots[i], CW = W.cv.width, CH = W.cv.height, d = $(`#stg .sl[data-i="${i}"]`), li = $(`#sll .sli[data-i="${i}"] small`);
  if (d) Object.assign(d.style, { left: (s.x / CW) * 100 + '%', top: (s.y / CH) * 100 + '%', width: (s.w / CW) * 100 + '%', height: (s.h / CH) * 100 + '%' });
  if (s.bentuk === 'circle' && d) {
    const r = Math.min(s.w, s.h) / 2;
    d.firstElementChild.style.clipPath = `ellipse(${100 * r / s.w}% ${100 * r / s.h}% at center)`;
  }
  if (li) li.textContent = `${PCT(s.x, CW)}%, ${PCT(s.y, CH)}%`;
  if (i === W.aktif) $$('#sel [data-k]').forEach((x) => { if (document.activeElement !== x) x.value = PCT(s[x.dataset.k], x.dataset.k === 'x' || x.dataset.k === 'w' ? CW : CH); });
}
function isiSel() {
  const el = $('#sel'), s = W.slots[W.aktif];
  if (!s) { el.innerHTML = '<p class="small mute">Klik kotak di preview atau di daftar untuk mengatur posisinya.</p>'; return; }
  const CW = W.cv.width, CH = W.cv.height, ls = s.w >= s.h;
  el.innerHTML = `<div class="selh"><label for="sF"><b>Foto #</b></label><input type="number" id="sF" min="1" max="30" value="${s.foto || W.aktif + 1}"><span class="small mute">· kotak ${W.aktif + 1} terpilih</span><button type="button" class="hps" id="sD">${ic('trash')}Hapus</button></div>
<div class="g4">${[['x', 'X', CW], ['y', 'Y', CH], ['w', 'Lebar', CW], ['h', 'Tinggi', CH]].map(([k, n, t]) => `<label class="pf"><span>${n}</span><span class="pi"><input type="number" step="0.1" min="0" max="100" inputmode="decimal" data-k="${k}" value="${PCT(s[k], t)}"><i>%</i></span></label>`).join('')}</div>
<label class="pf">Bentuk foto<select class="inp" id="sShape">${Object.entries(shapes).map(([id, name]) => `<option value="${id}"${id === (s.bentuk || 'rect') ? ' selected' : ''}>${name}</option>`).join('')}</select></label>
<div class="self"><div class="seg" id="ori"><button type="button" data-v="l"${ls ? ' class="on"' : ''}>Lanskap</button><button type="button" data-v="p"${ls ? '' : ' class="on"'}>Potret</button></div><button type="button" class="btn sm" id="sDup">${ic('copy')} Duplikat (foto sama)</button></div>`;
}
function gambarSlot() {
  const st = $('#stg'), im = $('#sgI'); if (im.getAttribute('src') !== W.src) im.src = W.src;
  st.classList.toggle('atas', W.atas); $$('#lyr button').forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === W.atas));
  $('#rb').textContent = RASIO[W.ukuran] || ''; $('#nod').classList.toggle('hide', !!W.deteksi); $('#slP').disabled = W.aktif < 0;
  st.querySelectorAll('.sl').forEach((x) => x.remove());
  W.slots.forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'sl' + (i === W.aktif ? ' on' : ''); d.dataset.i = i;
    d.innerHTML = `<b>${s.foto || i + 1}</b><i data-r></i>`;
    if (s.bentuk && s.bentuk !== 'rect') {
      d.style.background = 'transparent';
      d.style.borderStyle = 'dashed';
      const shape = document.createElement('span');
      shape.style.cssText = 'position:absolute;inset:0;background:#e8447f50;pointer-events:none';
      if (s.bentuk === 'oval') shape.style.borderRadius = '50%';
      if (s.bentuk === 'round') shape.style.borderRadius = '12%';
      if (s.bentuk === 'heart') shape.style.clipPath = 'polygon(50% 100%, 12% 65%, 0 42%, 0 24%, 7% 9%, 21% 0, 35% 0, 50% 18%, 65% 0, 79% 0, 93% 9%, 100% 24%, 100% 42%, 88% 65%)';
      d.prepend(shape);
    }
    st.append(d);
  });
  $('#sll').innerHTML = W.slots.map((s, i) => `<button type="button" class="sli${i === W.aktif ? ' on' : ''}" data-i="${i}"><i>${s.foto || i + 1}</i><b>Kotak ${i + 1}</b><small></small></button>`).join('') || '<p class="small mute" style="margin:0">Belum ada kotak foto.</p>';
  W.slots.forEach((_, i) => letak(i));
  isiSel();
  $('#n4').disabled = !W.slots.length;
}
const pilihSlot = (i) => { W.aktif = i; gambarSlot(); };
let geser = null;
$('#stg').addEventListener('pointerdown', (e) => {
  const d = e.target.closest('.sl'); if (!d) return;
  const i = +d.dataset.i, r = $('#stg').getBoundingClientRect(), k = W.cv.width / r.width;
  if (W.aktif !== i) pilihSlot(i);
  const el = $(`#stg .sl[data-i="${i}"]`);
  geser = { i, r: !!e.target.closest('[data-r]'), x: e.clientX, y: e.clientY, s: { ...W.slots[i] }, k };
  el.setPointerCapture(e.pointerId); e.preventDefault();
});
$('#stg').addEventListener('pointermove', (e) => {
  if (!geser) return; const g = geser, s = W.slots[g.i], dx = (e.clientX - g.x) * g.k, dy = (e.clientY - g.y) * g.k, CW = W.cv.width, CH = W.cv.height;
  if (g.r) { s.w = Math.max(40, Math.min(CW - s.x, g.s.w + dx)); s.h = Math.max(40, Math.min(CH - s.y, g.s.h + dy)); }
  else { s.x = Math.max(0, Math.min(CW - s.w, g.s.x + dx)); s.y = Math.max(0, Math.min(CH - s.h, g.s.y + dy)); }
  letak(g.i);
});
const lepas = () => { if (!geser) return; jepit(W.slots[geser.i]); const i = geser.i; geser = null; letak(i); isiSel(); };
$('#stg').addEventListener('pointerup', lepas); $('#stg').addEventListener('pointercancel', lepas);
$('#sll').addEventListener('click', (e) => { const b = e.target.closest('.sli'); if (b) pilihSlot(+b.dataset.i); });
$('#sel').addEventListener('input', (e) => {
  const s = W.slots[W.aktif]; if (!s) return; const t = e.target;
  if (t.id === 'sF') { const v = Math.max(1, Math.min(30, Math.round(+t.value || 1))); s.foto = v; $(`#stg .sl[data-i="${W.aktif}"] b`).textContent = v; $(`#sll .sli[data-i="${W.aktif}"] i`).textContent = v; return; }
  const k = t.dataset.k; if (!k || t.value === '') return;
  const tot = k === 'x' || k === 'w' ? W.cv.width : W.cv.height; s[k] = (Math.max(0, Math.min(100, +t.value)) / 100) * tot; jepit(s); letak(W.aktif);
});
$('#sel').addEventListener('change', (e) => {
  const s = W.slots[W.aktif], t = e.target; if (!s) return;
  if (t.id === 'sF') t.value = s.foto || W.aktif + 1;
  else if (t.id === 'sShape') {
    s.bentuk = t.value;
    const layerChanged = s.bentuk !== 'rect' && !W.atas;
    if (layerChanged) W.atas = true;
    gambarSlot();
    $('#sShape').focus();
  }
  else if (t.dataset.k) t.value = PCT(s[t.dataset.k], t.dataset.k === 'x' || t.dataset.k === 'w' ? W.cv.width : W.cv.height);
});
const putar = (s) => { const cx = s.x + s.w / 2, cy = s.y + s.h / 2; [s.w, s.h] = [s.h, s.w]; s.x = cx - s.w / 2; s.y = cy - s.h / 2; jepit(s); };
$('#sel').addEventListener('click', (e) => {
  const s = W.slots[W.aktif]; if (!s) return;
  if (e.target.closest('#sD')) { hapusAktif(); $(W.aktif >= 0 ? '#sD' : '#slA2').focus({ preventScroll: true }); return; }
  const o = e.target.closest('#ori [data-v]'); if (o) { if ((o.dataset.v === 'l') !== (s.w >= s.h)) putar(s); gambarSlot(); return; }
  if (e.target.closest('#sDup')) {
    const CW = W.cv.width, n = { ...s, foto: s.foto || W.aktif + 1 }, mx = CW - s.x - s.w;
    if (s.x + s.w <= CW / 2 + 2 && !W.slots.some((x) => Math.abs(x.x - mx) < 4 && Math.abs(x.y - s.y) < 4)) n.x = mx; else { n.x += CW * 0.03; n.y += W.cv.height * 0.03; }
    jepit(n); W.slots.splice(W.aktif + 1, 0, n); W.aktif += 1; gambarSlot();
  }
});
$('#slP').onclick = () => { const s = W.slots[W.aktif]; if (s) { putar(s); gambarSlot(); } };
$('#lyr').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { W.atas = b.dataset.v === '1'; gambarSlot(); } };
const tambahKotak = (show = true) => {
  const CW = W.cv.width, CH = W.cv.height, a = W.slots[W.aktif] || W.slots[W.slots.length - 1], gap = Math.round(CH * 0.02);
  const foto = Math.max(0, ...W.slots.map((s) => s.foto || 0)) + 1;
  const n = a ? { x: a.x, y: a.y + a.h + gap, w: a.w, h: a.h, bentuk: a.bentuk || 'rect', foto } : { x: Math.round(CW * 0.1), y: Math.round(CH * 0.1), w: Math.round(CW * 0.5), h: Math.round(CH * 0.3), bentuk: 'rect', foto };
  if (a && n.y + n.h > CH) { n.x = a.x + CW * 0.03; n.y = a.y + CH * 0.03; }
  jepit(n); W.slots.push(n); W.aktif = W.slots.length - 1;
  if (show) gambarSlot();
};
function hapusAktif() { if (W.aktif < 0) return; W.slots.splice(W.aktif, 1); W.aktif = Math.min(W.aktif, W.slots.length - 1); gambarSlot(); }
$('#slA').onclick = tambahKotak; $('#slA2').onclick = tambahKotak;
$('#slR').onclick = async () => { if (W.template) return toast('Atur posisi foto langsung di template ini'); if (W.slots.length && !(await confirmBox('Deteksi ulang posisi?', 'Kotak foto yang sudah kamu atur bakal diganti hasil deteksi.', 'Deteksi ulang'))) return; deteksi(); showBackground(W.nama || 'Background', `${W.cv.width} × ${W.cv.height} px`); gambarSlot(); toast(W.deteksi ? `${W.slots.length} kotak foto terdeteksi` : 'Area transparan nggak ketemu'); };
const PANAH = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener('keydown', (e) => {
  if (W.langkah !== 3 || W.aktif < 0 || e.target.closest('input,textarea,select,.ov')) return;
  if (['Delete', 'Backspace'].includes(e.key)) { e.preventDefault(); hapusAktif(); return; }
  const p = PANAH[e.key]; if (!p) return;
  e.preventDefault(); const s = W.slots[W.aktif], k = e.shiftKey ? 0.05 : 0.005;
  s.x += p[0] * W.cv.width * k; s.y += p[1] * W.cv.height * k; jepit(s); letak(W.aktif);
});

// 4. Detail & kirim
const tags = () => [...new Set($('#tg').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 8);
const labelKirim = () => ($('#kirim').textContent = W.tipe === 'publik' ? 'Kirim untuk direview' : 'Simpan & pakai');
const fBaru = () => ({ id: 'x', nama: $('#nm').value.trim() || 'Template', w: W.cv.width, h: W.cv.height, slots: W.slots, atas: W.atas, ukuran: W.ukuran });
async function ringkas() {
  const u = UKURAN.find((x) => x.id === W.ukuran), cv = renderKustom(fBaru(), W.cv, [], { scale: Math.min(1, 540 / W.cv.height) });
  const el = $('#sm4'); el.innerHTML = ''; el.append(cv);
  el.insertAdjacentHTML('beforeend', `<dl><dt>Tipe</dt><dd>${W.tipe === 'publik' ? 'Publik' : 'Pribadi'}</dd><dt>Ukuran</dt><dd>${esc(u.nama)}</dd><dt>Foto</dt><dd>${jumlahFoto(fBaru())} foto</dd></dl>`);
  labelKirim();
}
$('#kirim').onclick = async () => {
  const nama = $('#nm').value.trim(), er = $('#er');
  if (!nama) { er.textContent = 'Isi nama template dulu, ya'; er.classList.remove('hide'); $('#nm').focus(); return; }
  er.classList.add('hide'); const b = $('#kirim'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    if (A0 !== 'admin') {
      const r = await pakaiJatah('frame'); if (r?.login) throw new Error('Login dulu, ya');
      if (!r?.ok) { b.disabled = false; labelKirim(); if (await tawarPaket({ judul: 'Jatah bikin frame habis', isi: `Paket Free dapet ${r?.batas ?? 1}x per bulan. Ambil Premium atau Eksklusif biar unlimited.` })) cek(); return; }
    }
    const url = await upload(await canvasBlob(W.cv, 'image/png'), 'frame'), slots = W.slots.map((s) => ({ ...s, x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.w), h: Math.round(s.h) }));
    const f = simpanSaya({ id: uid(8), nama: nama.slice(0, 30), url, w: W.cv.width, h: W.cv.height, slots, atas: W.atas, ukuran: W.ukuran });
    W.hasil = f; let judul = 'Template tersimpan', isi = 'Sudah masuk Frame-ku dan langsung bisa kamu pakai.';
    if (W.tipe === 'publik') {
      try { await ajukanFrame({ nama, jenis: [tebakJenis(f.w, f.h, slots)], ukuran: W.ukuran, orientasi: f.w > f.h ? 'lanskap' : 'potret', w: f.w, h: f.h, bg: url, atas: W.atas, slots, deskripsi: $('#ds').value.trim(), tag: tags() }); judul = 'Template terkirim'; isi = 'Admin akan mereview maksimal 24 jam. Statusnya bisa kamu cek di Riwayat upload. Sambil menunggu, versi pribadinya sudah bisa kamu pakai.'; }
      catch (e) { isi = /antre/.test(e?.message) ? 'Tersimpan sebagai pribadi. Antrean review-mu penuh (maks 5), coba ajukan lagi nanti.' : 'Tersimpan sebagai pribadi. Pengajuan publik gagal, coba lagi nanti.'; }
    }
    $('#fH').textContent = judul; $('#fP').textContent = isi; ke(5); galeri(); cek();
  } catch (x) { toast(x.message || 'Gagal menyimpan'); }
  b.disabled = false; labelKirim();
};
$('#fU').onclick = () => W.hasil && pakai(W.hasil);
$('#fB').onclick = () => { Object.assign(W, { cv: null, src: '', slots: [], hasil: null }); $('#fm').reset(); $('#dzI').innerHTML = '<b>Pilih file atau tarik ke sini</b><br><small>PNG disarankan · maks 10 MB</small>'; $('#cek').innerHTML = ''; $('#n3').disabled = true; ke(1); };
$('#fm').onsubmit = (e) => { e.preventDefault(); $('#kirim').click(); };

// Frame-ku & Riwayat upload
const STP = { review: 'Lagi direview', terbit: 'Tayang publik', tolak: 'Ditolak' };
$('.tabs').onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; $$('.tabs [data-t]').forEach((x) => x.classList.toggle('on', x === b)); $$('[data-tp]').forEach((x) => x.classList.toggle('hide', x.dataset.tp !== b.dataset.t)); };
async function riwayat() {
  let l = []; try { l = (await frameSaya()) || []; } catch {}
  $('#nP').textContent = l.length; $('#ksp').classList.toggle('hide', !!l.length);
  $('#pubL').innerHTML = l.map((f) => `<div class="pbi"><b>${esc(f.nama)}${f.status === 'tolak' && f.catatan ? `<small>Catatan admin: ${esc(f.catatan)}</small>` : ''}</b><span class="pbs ${f.status}">${STP[f.status] || f.status}</span></div>`).join('');
}
let sess = JSON.parse(sessionStorage.getItem('kb_sess') || 'null') || { mode: 'solo' };
function pakai(f) { sess = { ...sess, kind: 'kustom', style: f.id, frame: f }; sessionStorage.setItem('kb_sess', JSON.stringify(sess)); location.href = 'kamera'; }
let GT = 0;
async function galeri() {
  const t = ++GT, g = $('#gal'), l = daftar(); g.innerHTML = ''; $('#ksg').classList.toggle('hide', !!l.length); $('#nG').textContent = l.length;
  for (const f of l) {
    if (t !== GT) return;
    const d = document.createElement('div'); d.className = 'it'; g.append(d);
    try { const cv = renderKustom(f, await muat(f)); if (t !== GT) return; cv.onclick = () => pakai(f); d.append(cv); } catch { d.insertAdjacentHTML('beforeend', '<p class="small mute">Gambar gagal dimuat</p>'); }
    d.insertAdjacentHTML('beforeend', '<b>' + esc(f.nama) + '</b><small class="mute">' + jumlahFoto(f) + ' foto' + (f.jasa ? ' · dari jasa Oh Snap' : '') + '</small><div class="row jc" style="margin-top:6px"><button class="btn sm pri" data-a="p">Pakai</button><button class="btn sm" data-a="h">Hapus</button></div>');
    d.querySelector('[data-a=p]').onclick = () => pakai(f);
    d.querySelector('[data-a=h]').onclick = async () => { if (await confirmBox('Hapus frame?', f.nama, 'Hapus')) { hapus(f.id); galeri(); } };
  }
}
async function cek() {
  let a = null; try { a = await akses(); } catch {} A0 = a;
  try { HAK = await hakSaya(); } catch { $('#st').textContent = 'Gagal ngecek akun. Muat ulang halaman, ya.'; return; }
  const boleh = a === 'admin' || !!HAK.login;
  $('#st').textContent = a === 'admin' ? 'Mode developer · gratis' : HAK.login ? `Paket ${HAK.nama} · jatah bikin frame: ${jatahTeks(HAK.frame)}` : 'Belum login';
  $('#kunci').classList.toggle('hide', boleh); $('#isi').classList.toggle('hide', !boleh);
  if (boleh) {
    if (location.hash === '#frame-ku') $('#frame-ku').scrollIntoView({ behavior: 'instant' });
    if (HAK.login) try { await sinkronJasa(); } catch {}
    galeri();
    if (HAK.login) riwayat();
  }
}
$('#beli').onclick = async () => { try { const { loginGoogle } = await import('./akun.js'); await loginGoogle(location.origin + (window.LDP?.lang === 'en' ? '/en' : '') + '/frame' + (location.hash === '#frame-ku' ? '#frame-ku' : '')); } catch { toast('Login Google lagi bermasalah, coba lagi'); } };
ke(1); cek();
import('./sesi.js').then(({ muatSesi, pasangTimer }) => muatSesi().then(() => pasangTimer()));
