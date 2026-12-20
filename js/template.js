// Halaman Buat template: 4 langkah (tipe & ukuran, upload, posisi foto, detail & kirim) + Frame-ku dan Riwayat upload.
import { $, $$, toast, confirmBox, esc, loadImg, canvasBlob, uid } from './common.js';
import { akses, daftar, hapus, muat, renderKustom, jumlahFoto, hakSaya, pakaiJatah, tawarPaket, jatahTeks, frameSaya, sinkronJasa, deteksiSlot, slotBawaan, nomorFoto, simpanSaya, ajukanFrame } from './frameku.js';
import { upload } from './awan.js';
import { UKURAN, tebakJenis } from './layout.js';

const HASIL = { '4R': 'Cetak 4×6 inch', '2R': 'Strip 2×6 inch, dicetak 2 strip di 4R', '5R': 'Cetak 5×7 inch', kotak: 'Cetak 4×4 inch', instax: 'Ukuran Instax mini' };
const RASIO = { '4R': '2:3', '2R': '1:3', '5R': '5:7', kotak: '1:1', instax: '5:8' };
const W = { tipe: 'pribadi', ukuran: '4R', cv: null, src: '', slots: [], atas: false, aktif: -1, langkah: 1, hasil: null };
let A0 = null, HAK = null;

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

// 2. Upload
const dz = $('#dz');
['dragenter', 'dragover'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
['dragleave', 'drop'].forEach((t) => dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
dz.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) baca(f); });
$('#fl').onchange = (e) => { const f = e.target.files[0]; if (f) baca(f); e.target.value = ''; };
async function baca(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('Format harus PNG, JPG, atau WebP');
  if (file.size > 10 * 1024 * 1024) return toast('File terlalu besar. Maksimal 10 MB');
  const u = URL.createObjectURL(file); let img;
  try { img = await loadImg(u); } catch { URL.revokeObjectURL(u); return toast('Gambar gagal dibaca'); }
  URL.revokeObjectURL(u);
  const k = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  W.cv = c; W.nama = file.name; W.slots = []; W.aktif = -1; W.deteksi = false;
  W.png = file.type === 'image/png';
  deteksi();
  $('#dzI').innerHTML = `<img src="${W.src}" alt=""><br><b>${esc(file.name)}</b><br><small>${img.naturalWidth} × ${img.naturalHeight} px · klik untuk ganti file</small>`;
  $('#n3').disabled = false; cekRasio();
}
function cekRasio() {
  const c = W.cv, el = $('#cek'); if (!c) return (el.innerHTML = '');
  const r = c.width / c.height, u = UKURAN.find((x) => x.id === W.ukuran), ru = u.px[0] / u.px[1];
  const dekat = UKURAN.reduce((a, x) => (Math.abs(x.px[0] / x.px[1] - r) < Math.abs(a.px[0] / a.px[1] - r) ? x : a));
  let h = '';
  if (Math.abs(r - ru) / ru > 0.04) h += `<p class="warn">Rasio desainmu (${c.width} × ${c.height} px) beda dengan ${esc(u.nama)}. Foto tetap bisa dipakai, tapi hasil cetaknya bisa terpotong.${dekat.id !== u.id && Math.abs(dekat.px[0] / dekat.px[1] - r) / r < 0.04 ? `<br><button type="button" class="btn sm" data-uk="${dekat.id}">Ganti ukuran ke ${esc(dekat.nama)}</button>` : ''}</p>`;
  else if (Math.max(c.width, c.height) < Math.max(...u.px) * 0.6) h += `<p class="warn">Resolusinya agak kecil (${c.width} × ${c.height} px). Ideal untuk ${esc(u.nama)}: ${u.px[0]} × ${u.px[1]} px supaya cetaknya tajam.</p>`;
  h += W.deteksi ? `<p class="warn okb">${W.slots.length} kotak foto terdeteksi otomatis.</p>` : `<p class="warn">Area foto transparan belum ketemu. Kamu tetap bisa menaruh kotak foto sendiri di langkah berikutnya.</p>`;
  el.innerHTML = h;
}
$('#cek').addEventListener('click', (e) => { const b = e.target.closest('[data-uk]'); if (b) $(`#uk [data-v="${b.dataset.uk}"]`).click(); });

// 3. Posisi foto
function deteksi() {
  const c = document.createElement('canvas'); c.width = W.cv.width; c.height = W.cv.height; c.getContext('2d').drawImage(W.cv, 0, 0);
  const d = deteksiSlot(c);
  if (d) { W.cv = c; W.slots = d.slots; W.atas = false; W.deteksi = true; }
  else { W.slots = nomorFoto(slotBawaan(c.width, c.height, 3), c.height); W.atas = true; W.deteksi = false; }
  W.src = W.cv.toDataURL('image/png'); W.aktif = -1;
}
function gambarSlot() {
  const st = $('#stg'), im = $('#sgI'); if (im.getAttribute('src') !== W.src) im.src = W.src;
  st.querySelectorAll('.sl').forEach((x) => x.remove());
  const n = Math.max(1, W.slots.length);
  W.slots.forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'sl' + (i === W.aktif ? ' on' : ''); d.dataset.i = i;
    Object.assign(d.style, { left: (s.x / W.cv.width) * 100 + '%', top: (s.y / W.cv.height) * 100 + '%', width: (s.w / W.cv.width) * 100 + '%', height: (s.h / W.cv.height) * 100 + '%', borderRadius: s.bentuk === 'bulat' || s.bentuk === 'oval' ? '50%' : '' });
    d.innerHTML = `<b>${s.foto || i + 1}</b><i data-r></i>`; st.append(d);
  });
  $('#slN').textContent = W.slots.length;
  $('#dtI').textContent = W.atas ? 'Area transparan nggak ketemu, jadi foto ditaruh di atas desain. Geser dan ubah ukuran kotak sampai pas.' : `${W.slots.length} kotak foto terdeteksi otomatis. Geser kotak untuk memindahkan, tarik sudut kanan bawah untuk mengubah ukuran.`;
  const opt = (v) => Array.from({ length: Math.max(n, 6) }, (_, k) => `<option${k + 1 === v ? ' selected' : ''}>${k + 1}</option>`).join('');
  $('#sll').innerHTML = W.slots.map((s, i) => `<div class="sli${i === W.aktif ? ' on' : ''}" data-i="${i}"><b>Kotak ${i + 1}</b><label class="small mute">Foto <select data-f aria-label="Urutan foto kotak ${i + 1}">${opt(s.foto || i + 1)}</select></label><button type="button" data-x aria-label="Hapus kotak ${i + 1}">Hapus</button></div>`).join('') || '<p class="small mute" style="margin:0">Belum ada kotak foto.</p>';
  $('#n4').disabled = !W.slots.length;
}
let geser = null;
$('#stg').addEventListener('pointerdown', (e) => {
  const d = e.target.closest('.sl'); if (!d) { W.aktif = -1; gambarSlot(); return; }
  const i = +d.dataset.i, r = $('#stg').getBoundingClientRect(), k = W.cv.width / r.width;
  W.aktif = i; geser = { i, r: !!e.target.closest('[data-r]'), x: e.clientX, y: e.clientY, s: { ...W.slots[i] }, k, el: d };
  $$('#stg .sl').forEach((x) => x.classList.toggle('on', x === d)); $$('#sll .sli').forEach((x) => x.classList.toggle('on', +x.dataset.i === i));
  d.setPointerCapture(e.pointerId); e.preventDefault();
});
$('#stg').addEventListener('pointermove', (e) => {
  if (!geser) return; const g = geser, s = W.slots[g.i], dx = (e.clientX - g.x) * g.k, dy = (e.clientY - g.y) * g.k, CW = W.cv.width, CH = W.cv.height;
  if (g.r) { s.w = Math.max(40, Math.min(CW - s.x, g.s.w + dx)); s.h = Math.max(40, Math.min(CH - s.y, g.s.h + dy)); }
  else { s.x = Math.max(0, Math.min(CW - s.w, g.s.x + dx)); s.y = Math.max(0, Math.min(CH - s.h, g.s.y + dy)); }
  Object.assign(g.el.style, { left: (s.x / CW) * 100 + '%', top: (s.y / CH) * 100 + '%', width: (s.w / CW) * 100 + '%', height: (s.h / CH) * 100 + '%' });
});
const lepas = () => { if (!geser) return; const s = W.slots[geser.i]; ['x', 'y', 'w', 'h'].forEach((k) => (s[k] = Math.round(s[k]))); geser = null; };
$('#stg').addEventListener('pointerup', lepas); $('#stg').addEventListener('pointercancel', lepas);
$('#sll').addEventListener('change', (e) => { const r = e.target.closest('[data-f]'); if (!r) return; W.slots[+r.closest('.sli').dataset.i].foto = +r.value; gambarSlot(); });
$('#sll').addEventListener('click', (e) => {
  const it = e.target.closest('.sli'); if (!it || e.target.closest('select')) return; const i = +it.dataset.i;
  const x = !!e.target.closest('[data-x]');
  if (x) { W.slots.splice(i, 1); W.aktif = -1; } else W.aktif = i;
  gambarSlot();
  if (x) $('#slA').focus({ preventScroll: true });
});
$('#slA').onclick = () => {
  const CW = W.cv.width, CH = W.cv.height, w = Math.round(CW * 0.6), h = Math.round(Math.min(CH * 0.25, w * 0.75));
  const foto = Math.max(0, ...W.slots.map((s) => s.foto || 0)) + 1;
  W.slots.push({ x: Math.round((CW - w) / 2), y: Math.round((CH - h) / 2), w, h, bentuk: 'rect', foto }); W.aktif = W.slots.length - 1; gambarSlot();
};
$('#slR').onclick = () => { deteksi(); gambarSlot(); cekRasio(); toast(W.deteksi ? `${W.slots.length} kotak foto terdeteksi` : 'Area transparan nggak ketemu'); };

// 4. Detail & kirim
const tags = () => [...new Set($('#tg').value.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 8);
const labelKirim = () => ($('#kirim').textContent = W.tipe === 'publik' ? 'Kirim untuk direview' : 'Simpan & pakai');
const fBaru = () => ({ id: 'x', nama: $('#nm').value.trim() || 'Template', w: W.cv.width, h: W.cv.height, slots: W.slots, atas: W.atas, ukuran: W.ukuran });
async function ringkas() {
  const u = UKURAN.find((x) => x.id === W.ukuran), img = await loadImg(W.src), cv = renderKustom(fBaru(), img);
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
  if (boleh) { if (HAK.login) try { await sinkronJasa(); } catch {} galeri(); if (HAK.login) riwayat(); }
}
$('#beli').onclick = async () => { try { const { loginGoogle } = await import('./akun.js'); await loginGoogle(location.origin + (window.LDP?.lang === 'en' ? '/en' : '') + '/frame'); } catch { toast('Login Google lagi bermasalah, coba lagi'); } };
ke(1); cek();
import('./sesi.js').then(({ muatSesi, pasangTimer }) => muatSesi().then(() => pasangTimer()));
