import { $, $$, toast, esc, modal, loadImg, canvasBlob } from './common.js';
import { admin, sandiAdmin, renderKustom, deteksiSlot, jumlahFoto } from './frameku.js';
import { upload } from './awan.js';
import { UKURAN, JENIS, ukuranById, dimensi } from './layout.js';
import { ic, pasangIkon } from './ikon.js';
pasangIkon();

const WARNA = ['#ff4f8b', '#3aa0ff', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6', '#ef4444', '#6366f1'];
const S = { id: null, nama: '', jenis: [], kategori: [], ukuran: '4R', orientasi: 'potret', w: 1200, h: 1800, bg: null, atas: false, slots: [], event: false };
let KAT = [], src = null, dirty = false, sel = -1, z = 1, pickMode = false;
const bgc = $('#bgc'), stg = $('#stg');

const ukI = () => { const u = ukuranById(S.ukuran), [a, b] = u.inci, p = S.orientasi === 'lanskap'; $('#ukI').textContent = `${u.nama} ${p ? 'Lanskap' : 'Potret'} · ${p ? b : a}″×${p ? a : b}″ · ${S.w}×${S.h}px`; };
const chip = (el, v, multi) => $$('button', el).forEach((b) => b.classList.toggle('on', multi ? v.includes(b.dataset.v) : b.dataset.v === String(v)));

function gambarBg() {
  bgc.width = S.w; bgc.height = S.h; const g = bgc.getContext('2d'); g.clearRect(0, 0, S.w, S.h);
  if (!src) return;
  const k = Math.max(S.w / src.width, S.h / src.height), w = src.width * k, h = src.height * k;
  g.drawImage(src, (S.w - w) / 2, (S.h - h) / 2, w, h);
}
function ubahUkuran(uk, or) {
  const [w, h] = dimensi(uk, or), kx = w / S.w, ky = h / S.h;
  S.slots = S.slots.map((s) => ({ ...s, x: s.x * kx, y: s.y * ky, w: s.w * kx, h: s.h * ky }));
  Object.assign(S, { ukuran: uk, orientasi: or, w, h }); if (src) { gambarBg(); dirty = true; } else gambarBg();
  $('#uk').value = uk; chip($('#or'), or); ukI(); pas();
}

function pas() { const r = $('#wrap').getBoundingClientRect(); z = Math.max(.05, Math.min(1.5, (r.width - 60) / S.w, (r.height - 60) / S.h)); skala(); }
function skala() { stg.style.width = S.w * z + 'px'; stg.style.height = S.h * z + 'px'; $('#zv').textContent = Math.round(z * 100) + '%'; gambarSlot(); }

function gambarSlot() {
  $$('.sl', stg).forEach((e) => e.remove());
  S.slots.forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'sl ' + (s.bentuk || 'rect') + (i === sel ? ' on' : ''); d.dataset.i = i;
    d.style.cssText = `--c:${WARNA[i % WARNA.length]};left:${s.x * z}px;top:${s.y * z}px;width:${s.w * z}px;height:${s.h * z}px`;
    d.innerHTML = `${s.foto || i + 1}<span class="h nw" data-h="nw"></span><span class="h ne" data-h="ne"></span><span class="h sw" data-h="sw"></span><span class="h se" data-h="se"></span>`;
    stg.append(d);
  });
  $('#slN').textContent = S.slots.length;
  $('#sll').innerHTML = S.slots.map((s, i) => `<div class="si${i === sel ? ' on' : ''}" data-i="${i}" style="--c:${WARNA[i % WARNA.length]}"><i></i><b>Slot ${i + 1} · Foto ${s.foto || i + 1}</b><small class="mute">${{ rect: 'Kotak', round: 'Rounded', circle: 'Lingkaran' }[s.bentuk || 'rect']} ${Math.round(s.w)}×${Math.round(s.h)}</small><button data-a="u" title="Naik">${ic('up')}</button><button data-a="d" title="Turun">${ic('down')}</button><button data-a="x" title="Hapus">${ic('x')}</button></div>`).join('') || '<p class="hint">Belum ada slot. Tambah manual atau pakai deteksi otomatis.</p>';
  const s = S.slots[sel]; $('#slE').classList.toggle('hide', !s);
  if (s) {
    $$('#slE [data-k]').forEach((x) => { if (document.activeElement !== x) x.value = Math.round(s[x.dataset.k]); });
    $('#slB').value = s.bentuk || 'rect';
    $('#slF').innerHTML = S.slots.map((_, i) => `<option value="${i + 1}">Foto ${i + 1}</option>`).join(''); $('#slF').value = s.foto || sel + 1;
  }
  cekValid();
}
const pilih = (i) => { sel = i; gambarSlot(); };
const rapikan = (s) => { s.w = Math.max(20, Math.min(S.w, s.w)); s.h = Math.max(20, Math.min(S.h, s.h)); s.x = Math.max(0, Math.min(S.w - s.w, s.x)); s.y = Math.max(0, Math.min(S.h - s.h, s.y)); if (s.bentuk === 'circle') { const m = Math.min(s.w, s.h); s.w = s.h = m; } return s; };
function tambahSlot(bentuk) {
  const m = Math.round(Math.min(S.w, S.h) * .4), n = S.slots.length;
  S.slots.push(rapikan({ x: S.w / 2 - m / 2 + n * 18, y: S.h / 2 - m / 2 + n * 18, w: m, h: bentuk === 'circle' ? m : Math.round(m * .75), bentuk, foto: Math.max(0, ...S.slots.map((s, i) => s.foto || i + 1)) + 1 }));
  pilih(S.slots.length - 1);
}
const renomor = () => S.slots.forEach((s, i) => { s.foto = Math.min(s.foto || i + 1, S.slots.length); });

// Seret & ubah ukuran slot
let drag = null;
stg.addEventListener('pointerdown', (e) => {
  if (pickMode) return ambilWarna(e);
  const d = e.target.closest('.sl'); if (!d) { pilih(-1); return; }
  const i = +d.dataset.i, s = S.slots[i]; sel = i;
  drag = { i, h: e.target.dataset.h || null, x: e.clientX, y: e.clientY, o: { ...s } }; stg.setPointerCapture(e.pointerId); gambarSlot();
});
stg.addEventListener('pointermove', (e) => {
  if (!drag) return; const s = S.slots[drag.i], o = drag.o, dx = (e.clientX - drag.x) / z, dy = (e.clientY - drag.y) / z;
  if (!drag.h) { s.x = o.x + dx; s.y = o.y + dy; }
  else {
    if (drag.h.includes('e')) s.w = o.w + dx; if (drag.h.includes('s')) s.h = o.h + dy;
    if (drag.h.includes('w')) { s.w = o.w - dx; s.x = o.x + dx; } if (drag.h.includes('n')) { s.h = o.h - dy; s.y = o.y + dy; }
    if (s.bentuk === 'circle') { const m = Math.max(s.w, s.h); if (drag.h.includes('w')) s.x = o.x + o.w - m; if (drag.h.includes('n')) s.y = o.y + o.h - m; s.w = s.h = m; }
  }
  rapikan(s); const el = stg.querySelector(`.sl[data-i="${drag.i}"]`); Object.assign(el.style, { left: s.x * z + 'px', top: s.y * z + 'px', width: s.w * z + 'px', height: s.h * z + 'px' });
});
const lepas = () => { if (drag) { drag = null; gambarSlot(); } };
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
$$('[data-add]').forEach((b) => (b.onclick = () => tambahSlot(b.dataset.add)));

document.addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || document.querySelector('.ov')) return;
  const s = S.slots[sel];
  if (e.key === '1' || e.key === '2' || e.key === '3') return tambahSlot(['rect', 'round', 'circle'][+e.key - 1]);
  if (e.key === 'Escape') { pickMode = false; stg.classList.remove('pick'); return pilih(-1); }
  if (!s) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); S.slots.splice(sel, 1); renomor(); return pilih(-1); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); S.slots.push(rapikan({ ...s, x: s.x + 30, y: s.y + 30, foto: S.slots.length + 1 })); return pilih(S.slots.length - 1); }
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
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
  try { const img = await loadImg(u); await pasangGambar(img, f.name, f.size); if (!S.slots.length) deteksi(true); } catch { toast('Gambar gagal dibaca'); } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); }
};
$('#bgX').onclick = () => { src = null; S.bg = null; dirty = false; gambarBg(); $('#bgN').textContent = ''; cekValid(); };
$('#ps').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.atas = b.dataset.v === '1'; chip($('#ps'), +S.atas); };

function deteksi(diam) {
  if (!src) return diam || toast('Upload background dulu');
  const d = deteksiSlot(bgc);
  if (!d) return diam || toast('Nggak ketemu kotak foto. Coba "Ambil warna" atau tambah slot manual');
  if (d.kotak) { const c = document.createElement('canvas'); c.width = S.w; c.height = S.h; c.getContext('2d').drawImage(bgc, 0, 0); src = c; dirty = true; }
  S.slots = d.slots; S.atas = false; chip($('#ps'), 0); pilih(-1);
  toast(d.slots.length + ' slot terdeteksi' + (d.kotak ? ' dari kotak warna' : '') + (jumlahFoto(S) < d.slots.length ? ' · strip kembar: ' + jumlahFoto(S) + ' foto' : ''));
}
$('#det').onclick = () => deteksi();
$('#tol').oninput = () => ($('#tolV').textContent = $('#tol').value);
$('#pick').onclick = () => { if (!src) return toast('Upload background dulu'); pickMode = !pickMode; stg.classList.toggle('pick', pickMode); $('#pick').classList.toggle('pri', pickMode); if (pickMode) toast('Klik area warna di kanvas'); };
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
$('#pv').onclick = () => {
  if (!S.slots.length) return toast('Tambah slot dulu');
  const f = { ...S, slots: S.slots.map(bulat) }, shots = Array.from({ length: jumlahFoto(f) }, (_, i) => contoh(i)), cv = renderKustom(f, bgc, shots);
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
function cekValid() {
  const e = [];
  if (!src) e.push('background'); if (!S.slots.length) e.push('minimal 1 slot'); if (!S.jenis.length) e.push('jenis layout'); if (!S.nama.trim()) e.push('nama');
  $('#er').textContent = e.length ? 'Belum lengkap: ' + e.join(', ') : ''; $('#er').classList.toggle('hide', !e.length); $('#sv').disabled = !!e.length; return !e.length;
}
$('#sv').onclick = async () => {
  if (!cekValid()) return; const b = $('#sv'); b.disabled = true; b.textContent = 'Menyimpan…';
  try {
    if (dirty || !S.bg) S.bg = await upload(await canvasBlob(bgc, 'image/png'), 'frame-admin');
    dirty = false;
    const id = await admin.frameSimpan({ id: S.id, nama: S.nama.trim(), jenis: S.jenis, kategori: S.kategori, ukuran: S.ukuran, orientasi: S.orientasi, w: S.w, h: S.h, bg: S.bg, atas: S.atas, slots: S.slots.map(bulat), event: S.event });
    if (!id) throw 0;
    toast(S.id ? 'Layout diperbarui' : 'Layout disimpan'); setTimeout(() => (location.href = 'admin.html#frame'), 600);
  } catch { toast('Gagal menyimpan'); b.disabled = false; b.textContent = S.id ? 'Perbarui layout' : 'Simpan layout'; }
};

(async () => {
  let r = null; if (sandiAdmin()) try { r = await admin.frameSemua(); } catch {}
  if (!r) return $('#gate').classList.remove('hide');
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
  $('#nm').value = S.nama; $('#ev').checked = S.event; $('#uk').value = S.ukuran; chip($('#or'), S.orientasi); chip($('#ps'), +S.atas); chip($('#jn'), S.jenis, 1); chip($('#kt'), S.kategori.map(String), 1);
  gambarBg(); ukI(); pas();
})();
