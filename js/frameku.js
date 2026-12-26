// Custom Frame: akses (developer gratis, lainnya pakai kode aktivasi), deteksi slot, dan render.
import { $, esc, toast, modal, loadImg, canvasBlob, uid, CFG } from './common.js';
import { supa } from './rt.js';
import { upload } from './awan.js';
import { drawPhoto } from './frames.js';

const rpc = async (fn, args = {}) => { const sb = await supa(); const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };
export const perangkat = () => { let d = localStorage.getItem('kb_dev'); if (!d) { d = uid(20); localStorage.setItem('kb_dev', d); } return d; };
export const sandiAdmin = () => localStorage.getItem('kb_admin') || '';
export const admin = {
  masuk: async (s) => { const ok = (await rpc('kb_admin_kode_daftar', { p_sandi: s })) !== null; if (ok) localStorage.setItem('kb_admin', s); return ok; },
  keluar: () => localStorage.removeItem('kb_admin'),
  awal: (s) => rpc('kb_admin_awal', { p_sandi: s }),
  gantiSandi: async (baru) => { const ok = await rpc('kb_admin_sandi', { p_sandi: sandiAdmin(), p_baru: baru }); if (ok) localStorage.setItem('kb_admin', baru); return ok; },
  tambahLatar: (items, defaults) => rpc('kb_admin_latar_tambah', { p_sandi: sandiAdmin(), p_items: items, p_defaults: defaults }),
  setelan: (data) => rpc('kb_admin_setelan', { p_sandi: sandiAdmin(), p_data: data }),
  kodeBuat: (catatan, nominal = 0) => rpc('kb_admin_kode_buat', { p_sandi: sandiAdmin(), p_catatan: catatan || '', p_nominal: Math.max(0, Math.round(+nominal || 0)) }),
  pesanan: (dari, sampai) => rpc('kb_admin_pesanan', { p_sandi: sandiAdmin(), p_dari: dari, p_sampai: sampai }),
  foto: (no) => rpc('kb_admin_foto', { p_sandi: sandiAdmin(), p_no: no }),
  fotoCetak: (key, nama) => kirimGaleri([], '', 'cetak_url', { key, nama }),
  pesananUbah: (no, status) => rpc('kb_admin_pesanan_ubah', { p_sandi: sandiAdmin(), p_no: no, p_status: status }),
  frameSemua: () => rpc('kb_admin_frame_semua', { p_sandi: sandiAdmin() }),
  frameSimpan: (f) => rpc('kb_admin_frame_simpan', { p_sandi: sandiAdmin(), p: f }),
  frameUbah: (id, p) => rpc('kb_admin_frame_ubah', { p_sandi: sandiAdmin(), p_id: id, p }),
  frameHapus: (id) => rpc('kb_admin_frame_hapus', { p_sandi: sandiAdmin(), p_id: id }),
  frameUrut: (ids) => rpc('kb_admin_frame_urut', { p_sandi: sandiAdmin(), p_ids: ids }),
  katSimpan: (id, nama, banner = '') => rpc('kb_admin_kategori_simpan', { p_sandi: sandiAdmin(), p_id: id ?? null, p_nama: nama, p_banner: banner }),
  katHapus: (id) => rpc('kb_admin_kategori_hapus', { p_sandi: sandiAdmin(), p_id: id }),
  trafik: (dari, sampai) => rpc('kb_admin_trafik', { p_sandi: sandiAdmin(), p_dari: dari, p_sampai: sampai }),
  statistik: (dari, sampai) => rpc('kb_admin_statistik', { p_sandi: sandiAdmin(), p_dari: dari, p_sampai: sampai }),
  kodeDaftar: () => rpc('kb_admin_kode_daftar', { p_sandi: sandiAdmin() }),
  kodeUbah: (kode, aksi) => rpc('kb_admin_kode_ubah', { p_sandi: sandiAdmin(), p_kode: kode, p_aksi: aksi }),
  drive: () => rpc('kb_admin_drive', { p_sandi: sandiAdmin() }),
  driveSimpan: (p) => rpc('kb_admin_drive_simpan', { p_sandi: sandiAdmin(), p }),
  driveTes: () => kirimGaleri([], '', 'tes'),
  galeri: () => kirimGaleri([], '', 'daftar'),
  galeriHapus: (id) => kirimGaleri([], '', 'hapus', { id }),
  masukan: () => rpc('kb_admin_masukan', { p_sandi: sandiAdmin() }),
  masukanHapus: (id) => rpc('kb_admin_masukan_hapus', { p_sandi: sandiAdmin(), p_id: id }),
  pajang: () => rpc('kb_admin_pajang', { p_sandi: sandiAdmin() }),
  pajangAtur: (id, aksi) => rpc('kb_admin_pajang_atur', { p_sandi: sandiAdmin(), p_id: id, p_aksi: aksi }),
  wa: () => rpc('kb_admin_wa', { p_sandi: sandiAdmin() }),
  waSimpan: (p) => rpc('kb_admin_wa_simpan', { p_sandi: sandiAdmin(), p }),
  doku: () => rpc('kb_admin_doku', { p_sandi: sandiAdmin() }),
  dokuSimpan: (p) => rpc('kb_admin_doku_simpan', { p_sandi: sandiAdmin(), p }),
  biayaSimpan: (biayaAdmin) => panggilBayar({ aksi: 'simpan_biaya', sandi: sandiAdmin(), biayaAdmin }),
  email: () => rpc('kb_admin_email', { p_sandi: sandiAdmin() }),
  emailSimpan: (p) => rpc('kb_admin_email_simpan', { p_sandi: sandiAdmin(), p }),
  emailTes: async (ke) => { const r = await fetch(CFG.supabaseUrl + '/functions/v1/bayar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'email_tes', sandi: sandiAdmin(), ke }) }); const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || 'Tes gagal'); return j; },
  dokuTes: async () => { const r = await fetch(CFG.supabaseUrl + '/functions/v1/bayar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'tes', sandi: sandiAdmin() }) }); const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || 'Tes gagal'); return j; },
  bayarDaftar: () => rpc('kb_admin_bayar', { p_sandi: sandiAdmin() }),
  jasa: () => rpc('kb_admin_jasa', { p_sandi: sandiAdmin() }),
  jasaUbah: (id, status, catatan = null) => rpc('kb_admin_jasa_ubah', { p_sandi: sandiAdmin(), p_id: id, p_status: status, p_catatan: catatan }),
  jasaKirim: (id, hasil) => rpc('kb_admin_jasa_kirim', { p_sandi: sandiAdmin(), p_id: id, p_hasil: hasil }),
  jasaEmail: async (id) => { const r = await fetch(CFG.supabaseUrl + '/functions/v1/bayar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'jasa_email', sandi: sandiAdmin(), id }) }); return r.json().catch(() => ({ ok: false })); },
  cust: () => rpc('kb_admin_cust', { p_sandi: sandiAdmin() }),
  paket: (akun, paket, hari) => rpc('kb_admin_paket', { p_sandi: sandiAdmin(), p_akun: akun, p_paket: paket, p_hari: hari }),
  framePremium: (id, on) => rpc('kb_admin_frame_premium', { p_sandi: sandiAdmin(), p_id: id, p_on: on }),
  frameReview: (id, ok, catatan = '') => rpc('kb_admin_frame_review', { p_sandi: sandiAdmin(), p_id: id, p_ok: ok, p_catatan: catatan }),
  waTes: async () => { const r = await fetch(CFG.supabaseUrl + '/functions/v1/wa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'tes', sandi: sandiAdmin() }) }); const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || 'Gagal kirim tes'); return j; },
};
// Gallery: hasil premium dikirim ke IDrive e2 lewat fungsi server, lalu diambil pengguna lewat QR.
const FN = () => CFG.supabaseUrl + '/functions/v1/galeri';
export async function kirimGaleri(files, jenis = '', aksi = 'simpan', extra = {}) {
  const fd = new FormData();
  fd.append('perangkat', perangkat()); fd.append('kode', localStorage.getItem('kb_kode') || ''); fd.append('sandi', sandiAdmin()); fd.append('jenis', jenis); fd.append('aksi', aksi);
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  for (const [blob, nama] of files) fd.append('f', blob, nama);
  const h = {}; if (aksi === 'simpan' || aksi === 'saya') { try { const t = await tokenAkun(); if (t) h['X-Akun'] = t; } catch {} }
  const r = await fetch(FN(), { method: 'POST', headers: h, body: fd });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw new Error(j.error || 'Gagal menyimpan ke IDrive'); return j;
}
export const kirimCetak = async (blob) => (await kirimGaleri([[blob, blob.type === 'image/png' ? 'cetak.png' : 'cetak.jpg']], '', 'cetak')).key;
export const galeriSaya = () => kirimGaleri([], '', 'saya');
export const galeriZip = (id) => FN() + '?zip=1&g=' + encodeURIComponent(id);
export async function ambilGaleri(id) { const r = await fetch(FN() + '?g=' + encodeURIComponent(id)); return r.ok || r.status === 410 ? r.json() : null; }
export async function gambarQR(teks, skala = 8) {
  const { default: qrcode } = await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm');
  const q = qrcode(0, 'M'); q.addData(teks); q.make(); return q.createDataURL(skala, 2);
}
export const frameDaftar = () => rpc('kb_frame_daftar');
export const framePakai = (id) => { if (!sandiAdmin()) rpc('kb_frame_pakai', { p_id: id }).catch(() => {}); };
// Slot boleh punya nomor foto (beberapa slot bisa memakai foto yang sama) dan bentuk rect/round/circle.
export const jumlahFoto = (f) => Math.max(1, ...(f?.slots || []).map((s, i) => s.foto || i + 1));
export const setelanPublik = () => rpc('kb_setelan_publik');
export const catat = (jenis) => { if (!sandiAdmin()) rpc('kb_catat', { p_jenis: jenis, p_perangkat: perangkat() }).catch(() => {}); };
export const pesanCetak = (data, foto) => rpc('kb_pesan_buat', { p: { ...data, perangkat: perangkat() }, p_foto: foto });
// 'admin' | 'kode' | null
export async function akses() {
  if (sandiAdmin() && (await admin.kodeDaftar()) !== null) return 'admin';
  const k = localStorage.getItem('kb_kode');
  if (k && await rpc('kb_kode_cek', { p_kode: k, p_perangkat: perangkat() })) return 'kode';
  return null;
}
export async function pakaiKode(k) {
  k = (k || '').trim().toUpperCase(); if (!k) return false;
  const ok = await rpc('kb_kode_cek', { p_kode: k, p_perangkat: perangkat() });
  if (ok) localStorage.setItem('kb_kode', k); return ok;
}
// Checkout otomatis DOKU (QRIS). Halaman bayar DOKU dibuka di tab baru, tab ini menunggu status lunas.
const FNB = () => CFG.supabaseUrl + '/functions/v1/bayar';
async function panggilBayar(body) {
  const h = { 'Content-Type': 'application/json' };
  if (['langganan', 'addon', 'jasa'].includes(body.produk)) { const sb = await supa(); const t = (await sb.auth.getSession()).data.session?.access_token; if (!t) throw new Error('Login dulu, ya'); h['X-Akun'] = t; }
  const r = await fetch(FNB(), { method: 'POST', headers: h, body: JSON.stringify({ ...body, perangkat: perangkat() }) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 409 && Number.isInteger(j.subtotal) && Number.isInteger(j.biayaAdmin)) return j;
  if (!r.ok || !j.ok) throw new Error(j.error || 'Pembayaran gagal diproses');
  return j;
}
export const cekBayar = (inv) => panggilBayar({ aksi: 'cek', inv });
export const rupiah = (n) => 'Rp' + (+n || 0).toLocaleString('id-ID');
// total sudah termasuk biaya per pesanan. Sembunyikan rincian tambahan jika gratis.
export function barisBiaya(total, biayaAdmin = 0) {
  return [
    ...(biayaAdmin > 0 ? [['Subtotal', rupiah(total - biayaAdmin)], ['Biaya admin', rupiah(biayaAdmin)]] : []),
    ['Total bayar', rupiah(total)],
  ];
}
export function ringkasanBayar(total, biayaAdmin) {
  return barisBiaya(total, biayaAdmin).map(([label, nilai], i, rows) => {
    const akhir = i === rows.length - 1;
    return `<div class="row between${akhir ? '' : ' small mute'}" style="padding:3px 0;${akhir ? 'border-top:1.5px dashed var(--bd);margin-top:6px;padding-top:8px' : ''}"><span>${label}</span><b${akhir ? ' style="font-size:1.2rem;color:var(--acc)"' : ''}>${nilai}</b></div>`;
  }).join('');
}
const NAMA_PRODUK = { premium: 'Premium hasil foto', custom: 'Custom frame', cetak: 'Cetak foto', langganan: 'Paket langganan', addon: 'Addon', jasa: 'Jasa custom frame' };
export const hargaProduk = (s, produk) => Math.round(+(s?.[{ custom: 'hargaCustom', jasa: 'hargaJasa' }[produk] || 'hargaPremium']) || 0);
// Jasa custom frame: pilih paket, isi brief, bayar QRIS. Hasilnya dikirim admin ke akun pembeli.
export const JASA_BAWAAN = [
  { id: 'basic', nama: 'Basic', harga: 25000, revisi: 1, hari: 3, ket: '1 desain frame sesuai brief' },
  { id: 'plus', nama: 'Plus', harga: 45000, revisi: 3, hari: 1, ket: 'Prioritas, jadi lebih cepat' },
];
export const jasaPaket = (s) => (Array.isArray(s?.jasa) && s.jasa.length ? s.jasa : JASA_BAWAAN).filter((p) => p?.id);
export const jasaSaya = () => rpc('kb_jasa_saya');
export const jasaRevisi = (id, catatan) => rpc('kb_jasa_revisi', { p_id: id, p_catatan: catatan });
// Frame hasil jasa disalin ke Frame-ku (daftar lokal) supaya langsung bisa dipakai foto.
export async function sinkronJasa(list) {
  let n = 0;
  for (const j of list || (await jasaSaya()) || []) {
    const h = j.hasil; if (!h?.url) continue;
    const id = 'jasa-' + j.id, ada = daftar().find((x) => x.id === id);
    if (!ada || ada.url !== h.url) { simpanSaya({ id, nama: h.nama, url: h.url, w: h.w, h: h.h, slots: h.slots, atas: !!h.atas, ukuran: h.ukuran, jasa: true }); n++; }
  }
  return n;
}
const SALAH_JASA = { login: 'Login dulu, ya', tema: 'Isi tema atau acaranya dulu', paket: 'Paket jasa lagi nggak tersedia', antre: 'Kebanyakan pesanan belum dibayar. Coba lagi besok, ya' };
export async function pesanJasa() {
  const { muatSetelan } = await import('./setelan.js'), C = await muatSetelan(), s = await setelanPublik().catch(() => ({})) || {};
  const wa = String(C.wa || '').replace(/\D/g, ''), tanya = wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(`Halo admin ${C.brand}, aku mau tanya soal jasa custom frame.`) : 'hubungi';
  const P = jasaPaket(s).filter((p) => +p.harga >= 1);
  if (!s.doku || !P.length) { location.href = tanya; return; }
  if (!(await wajibLogin('Frame hasil jasa langsung dikirim ke akun Google-mu. Login dulu, ya.'))) return;
  let pk = P[0], jenis = 'memanjang', files = [];
  const d = modal(`<h3>Jasa custom frame</h3><p class="mute small" style="margin:4px 0 0">Pilih paket, ceritain frame impianmu, bayar QRIS. Frame jadi langsung nongol di Frame-ku.</p>
<div class="pkm" id="jsP">${P.map((p, i) => `<button type="button" class="pkc opt2${i ? '' : ' on'}" data-v="${i}"><span class="pkh"><b>${esc(p.nama)}</b><span class="pkb">${+p.hari || 3} hari kerja</span></span><span class="pkp">${rupiah(p.harga)}</span><ul><li>${esc(p.ket || '1 desain frame')}</li><li>${+p.revisi || 0}x revisi lewat dashboard</li><li>Hasil masuk ke akunmu</li></ul></button>`).join('')}</div>
<form id="jsF" class="col" style="gap:2px;margin-top:14px" novalidate>
<label class="f" for="jsT">Tema atau acara</label><input class="inp" id="jsT" maxlength="120" required placeholder="mis. Ultah ke-17 Sasa, nuansa pastel">
<label class="f" for="jsX">Teks di frame <span class="mute">(opsional)</span></label><input class="inp" id="jsX" maxlength="120" placeholder="mis. Sasa Sweet Seventeen · 20.12.26">
<label class="f" for="jsW">Warna favorit <span class="mute">(opsional)</span></label><input class="inp" id="jsW" maxlength="80" placeholder="mis. pink pastel + putih">
<label class="f">Bentuk frame</label><div class="seg" id="jsJ" style="align-self:flex-start"><button type="button" data-v="memanjang" class="on">Strip memanjang</button><button type="button" data-v="kartu">Kartu / 4R</button></div>
<label class="f" for="jsC">Catatan lain <span class="mute">(opsional)</span></label><textarea class="inp" id="jsC" rows="3" maxlength="800" placeholder="Jumlah foto, gaya font, vibe yang kamu mau"></textarea>
<label class="f" for="jsR">Foto referensi atau logo <span class="mute">(maks 3 gambar, 5 MB per file)</span></label><input class="inp" id="jsR" type="file" accept="image/png,image/jpeg,image/webp" multiple><p class="small mute" id="jsRn" style="margin:4px 0 0"></p>
<div id="jsTotal" aria-live="polite" style="margin-top:12px">${ringkasanBayar(Math.round(+pk.harga) + (s.biayaAdmin || 0), s.biayaAdmin)}</div>
<button class="btn pri blk" style="margin-top:14px" id="jsB">Lanjut bayar</button>
<div class="row jc" style="margin-top:6px;gap:6px"><button type="button" class="btn sm flat" data-close>Nanti aja</button><a class="btn sm flat" target="_blank" rel="noopener" href="${esc(tanya)}">Tanya admin dulu</a></div></form>`);
  d.box.classList.add('box-lebar');
  const B = $('#jsB', d.box);
  $('#jsP', d.box).onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; pk = P[+b.dataset.v]; $('#jsP', d.box).querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b)); $('#jsTotal', d.box).innerHTML = ringkasanBayar(Math.round(+pk.harga) + (s.biayaAdmin || 0), s.biayaAdmin); };
  $('#jsJ', d.box).onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; jenis = b.dataset.v; $('#jsJ', d.box).querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b)); };
  $('#jsR', d.box).onchange = (e) => {
    files = [...e.target.files].filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type));
    if (files.some((f) => f.size > 5 * 1024 * 1024)) { toast('Ada file di atas 5 MB, pilih yang lebih kecil'); files = files.filter((f) => f.size <= 5 * 1024 * 1024); }
    if (files.length > 3) { toast('Maksimal 3 gambar'); files = files.slice(0, 3); }
    $('#jsRn', d.box).textContent = files.length ? files.map((f) => f.name).join(', ') : '';
  };
  $('#jsF', d.box).onsubmit = async (e) => {
    e.preventDefault();
    const v = (k) => $(k, d.box).value.trim(), tema = v('#jsT');
    if (tema.length < 2) { $('#jsT', d.box).focus(); return toast('Isi tema atau acaranya dulu'); }
    B.disabled = true; B.textContent = files.length ? 'Upload referensi…' : 'Nyimpen brief…';
    let id;
    try {
      const ref = []; for (const f of files) ref.push(await upload(f, 'jasa-ref'));
      const pb = JSON.parse(localStorage.getItem('kb_pembeli') || '{}');
      id = await rpc('kb_jasa_buat', { p: { paket: pk.id, tema, teks: v('#jsX'), warna: v('#jsW'), jenis, catatan: v('#jsC'), ref, nama: pb.nama, hp: pb.hp } });
    } catch (er) { B.disabled = false; B.textContent = 'Lanjut bayar'; const m = String(er?.message || ''); return toast(SALAH_JASA[Object.keys(SALAH_JASA).find((k) => m.includes(k))] || 'Brief gagal disimpan, coba lagi'); }
    d.close();
    let email = ''; try { email = (await (await import('./akun.js')).pengguna())?.email || ''; } catch {}
    const c = await checkout({ produk: 'jasa', ref: id, nominal: Math.round(+pk.harga), biayaAdmin: s.biayaAdmin, judul: `Jasa custom frame ${pk.nama}`, isi: email ? { email } : {} });
    if (c?.status !== 'lunas') return;
    modal(`<h3>Pesanan masuk</h3><p class="mute small" style="margin:4px 0 12px">Pesanan <b>${esc(id)}</b> udah lunas dan brief-mu udah sampai ke tim Oh Snap. Estimasi ${+pk.hari || 3} hari kerja. Frame jadi langsung masuk ke Frame-ku, plus ada email pemberitahuan.</p><a class="btn pri blk" href="profil#custom">Pantau pesanan</a><div class="row jc" style="margin-top:8px"><button class="btn sm flat" data-close>Tutup</button></div>`);
  };
}
export const dokuSiap = (s, produk) => !!s?.doku && (produk === 'cetak' || hargaProduk(s, produk) >= 1);
// Resolve { status: 'lunas', kode? } saat lunas, atau null kalau dibatalkan.
export function checkout({ produk, nominal: subtotal, biayaAdmin = 0, ref = null, judul, isi = {} }) {
  const lama = JSON.parse(localStorage.getItem('kb_pembeli') || '{}'), v = { ...lama, ...isi };
  return new Promise((res) => {
    const d = modal(`<h3>${esc(judul || NAMA_PRODUK[produk])}</h3><p class="mute small" style="margin:4px 0 12px">${esc(NAMA_PRODUK[produk])}${ref && produk === 'cetak' ? ' · ' + esc(ref) : ''}</p>
<form id="ckF" class="col" style="gap:2px"><label class="f" for="ckN">Nama</label><input class="inp" id="ckN" maxlength="60" required autocomplete="name" value="${esc(v.nama || '')}">
<label class="f" for="ckE">Email (buat kirim invoice${['premium', 'custom'].includes(produk) ? ' dan kode' : ''})</label><input class="inp" id="ckE" type="email" maxlength="80" required autocomplete="email" value="${esc(v.email || '')}">
<label class="f" for="ckH">Nomor HP / WhatsApp</label><input class="inp" id="ckH" inputmode="tel" maxlength="16" required autocomplete="tel" placeholder="08xxxxxxxxxx" value="${esc(v.hp || '')}">
<div id="ckTotal" style="margin-top:12px" aria-live="polite">${ringkasanBayar(subtotal + biayaAdmin, biayaAdmin)}</div>
<button class="btn pri blk" style="margin-top:14px">Bayar pakai QRIS</button><button type="button" class="btn sm" data-close style="margin-top:6px">Nanti dulu</button></form>`, { closable: false });
    let selesai = null, t = null;
    const obs = new MutationObserver(() => { if (!d.ov.isConnected) { obs.disconnect(); clearTimeout(t); res(selesai); } }); obs.observe(document.body, { childList: true });
    $('#ckF', d.box).onsubmit = async (e) => {
      e.preventDefault();
      const p = { nama: $('#ckN', d.box).value.trim(), email: $('#ckE', d.box).value.trim(), hp: $('#ckH', d.box).value.trim() };
      if (p.hp.replace(/\D/g, '').length < 9) return toast('Nomor HP-nya kurang lengkap');
      localStorage.setItem('kb_pembeli', JSON.stringify(p));
      const b = e.target.querySelector('button.pri'); b.disabled = true; b.textContent = 'Nyiapin QRIS…';
      const w = window.open('', '_blank');
      let r;
      try {
        r = await panggilBayar({ aksi: 'buat', produk, ref, ...p, subtotal, biayaAdmin, asal: location.origin });
        if (!r.ok) {
          subtotal = r.subtotal;
          biayaAdmin = r.biayaAdmin;
          $('#ckTotal', d.box).innerHTML = ringkasanBayar(subtotal + biayaAdmin, biayaAdmin);
          throw new Error(r.error);
        }
        if (r.nominal !== subtotal + biayaAdmin) throw new Error('Total pembayaran berubah. Muat ulang halaman, ya.');
      }
      catch (er) { w?.close(); b.disabled = false; b.textContent = 'Bayar pakai QRIS'; return toast(er.message); }
      if (w) { w.opener = null; w.location.href = r.url; }
      else { sessionStorage.setItem('kb_balik', location.href); location.href = r.url; return; }
      tunggu(r.inv, r.url, r.nominal);
    };
    function tunggu(inv, url, nominal) {
      d.box.innerHTML = `<h3>Selesaikan pembayaran</h3><p class="mute small">Scan QRIS di tab DOKU yang barusan kebuka, bayar ${rupiah(nominal)}. Halaman ini otomatis lanjut begitu pembayaran masuk.</p>
${ringkasanBayar(nominal, biayaAdmin)}
<div class="row jc" style="margin:16px 0 6px"><span class="spin" aria-hidden="true"></span><b id="ckS">Menunggu pembayaran…</b></div><p class="small mute center">No. invoice <b>${esc(inv)}</b></p>
<div class="row jc" style="margin-top:12px"><a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">Buka halaman QRIS lagi</a><button class="btn sm" data-close>Tutup</button></div>`;
      const mulai = Date.now();
      const cek = async () => {
        let r = null; try { r = await cekBayar(inv); } catch {}
        if (r?.status === 'lunas') {
          if (r.kode) localStorage.setItem('kb_kode', r.kode);
          selesai = { status: 'lunas', kode: r.kode || null, inv };
          d.box.innerHTML = `<h3>Pembayaran berhasil</h3><p class="mute small">Makasih! Invoice ${esc(inv)} udah lunas.</p>${ringkasanBayar(r.nominal, r.biayaAdmin)}${r.kode ? `<p class="small mute center" style="margin:14px 0 2px">Kode premium kamu</p><p class="center" style="font:800 1.7rem ui-monospace,monospace;letter-spacing:.08em;margin:0 0 6px">${esc(r.kode)}</p><p class="small mute center">Simpan kodenya. Kode ini udah aktif di HP ini.</p>` : ''}<button class="btn pri blk" data-close style="margin-top:14px">Lanjut</button>`;
          return;
        }
        if (r && r.status !== 'menunggu') { const s = $('#ckS', d.box); if (s) s.textContent = r.status === 'kedaluwarsa' ? 'Waktu bayar habis. Tutup terus coba lagi, ya' : 'Pembayaran gagal. Tutup terus coba lagi, ya'; return; }
        if (Date.now() - mulai < 40 * 60e3) t = setTimeout(cek, 4000);
      };
      t = setTimeout(cek, 4000);
    }
  });
}

/* ---------- paket Free / Premium / Eksklusif (nempel di akun Google) ---------- */
// Cadangan kalau admin belum ngatur paket. Sumber utamanya setelan.paket dari backend.
export const PAKET_BAWAAN = {
  hari: 30,
  free: { nama: 'Free', harga: 0, unduh: 1, livegif: 0, frame: 1, iklan: true, hd: false, framePremium: false, maksMB: 6 },
  premium: { nama: 'Premium', harga: 14999, unduh: 7, livegif: 10, frame: -1, iklan: false, hd: true, framePremium: true, maksMB: 0 },
  eksklusif: { nama: 'Eksklusif', harga: 19999, unduh: 30, livegif: -1, frame: -1, iklan: false, hd: true, framePremium: true, maksMB: 0 },
  addon: [{ id: 'lg10', nama: '+10 Live & GIF', livegif: 10, harga: 5000 }],
};
export function paketCfg(s = {}) {
  const p = s?.paket || {}, b = PAKET_BAWAAN;
  return { hari: +p.hari || b.hari, free: { ...b.free, ...p.free }, premium: { ...b.premium, ...p.premium }, eksklusif: { ...b.eksklusif, ...p.eksklusif }, addon: Array.isArray(p.addon) ? p.addon : b.addon };
}
export const tgl = (t) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
export const masaTeks = (h) => (+h <= 1 ? '1x24 jam' : `${+h} hari`);
export const jatahTeks = (j) => (!j ? '-' : j.batas < 0 ? 'Unlimited' : `${Math.max(0, j.batas - j.pakai)} dari ${j.batas}`);
export function fiturPaket(q) {
  return [
    q.hd ? 'Foto kualitas HD penuh' : `Foto kualitas standar${+q.maksMB ? ` (maks ${q.maksMB} MB)` : ''}`,
    +q.livegif < 0 ? 'Live mode + GIF unlimited' : +q.livegif > 0 ? `Live mode + GIF ${q.livegif}x` : 'Tanpa Live mode & GIF',
    `Link download aktif ${masaTeks(q.unduh)}`,
    q.iklan ? 'Ada iklan sebelum download' : 'Bebas iklan',
    +q.frame < 0 ? 'Bikin frame sendiri unlimited' : `Bikin frame sendiri ${q.frame}x/bulan`,
    q.framePremium ? 'Akses frame premium' : null,
  ].filter(Boolean);
}
async function tokenAkun() { const sb = await supa(); return (await sb.auth.getSession()).data.session?.access_token || null; }
export async function statusAkun() {
  if (!(await tokenAkun())) return null;
  const sb = await supa(); const { data, error } = await sb.rpc('kb_akun_status'); if (error) throw error; return data;
}
export const statusHdGratis = () => rpc('kb_hd_gratis_status');
export const pakaiHdGratis = () => rpc('kb_hd_gratis_pakai');
// Hak akses sekarang: kode premium lama / admin (setara Eksklusif), paket akun, atau Free.
export async function hakSaya() {
  const P = paketCfg(await setelanPublik().catch(() => ({})) || {});
  let a = null; try { a = await akses(); } catch {}
  if (a) return { ...P.eksklusif, paket: a, nama: a === 'admin' ? 'Developer' : 'Kode premium', livegif: { batas: -1, pakai: 0 }, frame: { batas: -1, pakai: 0 }, kode: true };
  let st = null; try { st = await statusAkun(); } catch {}
  if (st) return { ...st, login: true };
  return { ...P.free, paket: 'free', livegif: { batas: 0, pakai: 0 }, frame: { batas: +P.free.frame, pakai: 0 }, login: false };
}
// jenis: 'livegif' | 'frame'. { ok, sisa, batas } dari server.
export async function pakaiJatah(jenis) {
  const sb = await supa(); const { data, error } = await sb.rpc('kb_paket_pakai', { p_jenis: jenis, p_perangkat: perangkat() });
  if (error) throw error; return data;
}
export async function wajibLogin(pesan) {
  const { pengguna, loginGoogle } = await import('./akun.js');
  if (await pengguna()) return true;
  return !!(await loginGoogle(location.href.split('#')[0], { tetap: true, pesan }));
}
export async function beliPaket(id) {
  const s = await setelanPublik() || {}, q = paketCfg(s)[id], harga = Math.round(+q?.harga || 0);
  if (!q || !s.doku || !(harga >= 1)) { toast('Checkout lagi off. Chat admin dulu, ya'); return false; }
  if (!(await wajibLogin(`Paket ${q.nama} nempel di akun Google-mu, jadi bisa dipakai di HP mana aja. Login dulu, ya.`))) return false;
  const c = await checkout({ produk: 'langganan', ref: id, nominal: harga, biayaAdmin: s.biayaAdmin, judul: `Paket ${q.nama}` });
  if (c?.status !== 'lunas') return false;
  toast(`Paket ${q.nama} aktif. Gas foto!`, 5000); return true;
}
export async function beliAddon(id) {
  const s = await setelanPublik() || {}, a = paketCfg(s).addon.find((x) => x.id === id), harga = Math.round(+a?.harga || 0);
  if (!a || !s.doku || !(harga >= 1)) { toast('Addon lagi off. Chat admin dulu, ya'); return false; }
  const c = await checkout({ produk: 'addon', ref: id, nominal: harga, biayaAdmin: s.biayaAdmin, judul: `Addon ${a.nama}` });
  if (c?.status !== 'lunas') return false;
  toast(`${a.nama} udah masuk ke akunmu`, 5000); return true;
}
// Modal pilih paket berbayar. Resolve true kalau paket berhasil dibeli.
export async function tawarPaket({ judul = 'Upgrade paketmu', isi = '', fokus = 'premium' } = {}) {
  const s = await setelanPublik() || {}, P = paketCfg(s);
  if (!s.doku) return layarBayar(judul, 'kode');
  let st = null; try { st = await statusAkun(); } catch {}
  return new Promise((res) => {
    const kartu = (id) => { const q = P[id], aktif = st?.paket === id;
      return `<div class="pkc${id === fokus ? ' on' : ''}"><div class="pkh"><b>${esc(q.nama)}</b>${aktif ? '<span class="pkb">Paketmu</span>' : ''}</div><div class="pkp">${rupiah(q.harga)}<small>/${P.hari} hari</small></div><ul>${fiturPaket(q).slice(0, 5).map((f) => `<li>${esc(f)}</li>`).join('')}</ul><button class="btn ${id === fokus ? 'pri' : ''} blk" data-beli="${id}">${aktif ? 'Perpanjang' : st?.paket === 'premium' && id === 'eksklusif' ? 'Upgrade ke Eksklusif' : 'Ambil ' + esc(q.nama)}</button></div>`; };
    const d = modal(`<h3>${esc(judul)}</h3>${isi ? `<p class="mute small" style="margin:4px 0 0">${esc(isi)}</p>` : ''}<div class="pkm">${kartu('premium')}${kartu('eksklusif')}</div>
<div class="row jc" style="margin-top:12px;gap:6px"><a class="btn sm" href="paket">Bandingin semua paket</a><button class="btn sm" id="pkK">Punya kode?</button><button class="btn sm" data-close>Nanti dulu</button></div>`);
    d.box.classList.add('box-lebar');
    let sibuk = false; const obs = new MutationObserver(() => { if (!d.ov.isConnected && !sibuk) { obs.disconnect(); res(false); } }); obs.observe(document.body, { childList: true });
    d.box.querySelectorAll('[data-beli]').forEach((b) => b.onclick = async () => { sibuk = true; obs.disconnect(); d.close(); res(await beliPaket(b.dataset.beli)); });
    $('#pkK', d.box).onclick = async () => { sibuk = true; obs.disconnect(); d.close(); res(await layarBayar('Masukin kode premium', 'kode')); };
  });
}

// Layar bayar: checkout DOKU kalau aktif, kalau belum pakai QRIS statis + WhatsApp admin + isian kode aktivasi. Resolve true jika akses terbuka.
export async function layarBayar(judul = 'Buka Custom Frame', produk = 'custom') {
  const s = await setelanPublik() || {};
  if (produk !== 'kode' && dokuSiap(s, produk)) return (await checkout({ produk, nominal: hargaProduk(s, produk), biayaAdmin: s.biayaAdmin, judul }))?.status === 'lunas';
  const wa = String(s.wa || '').replace(/\D/g, '');
  // Harga manual lama berupa teks bebas. Jangan menebak angka dari deskripsi paket.
  const harga = String(s.harga || '').trim(), biaya = s.biayaAdmin || 0;
  const angka = /^(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,00)?$/i.exec(harga);
  const dasar = angka ? Number(angka[1].replaceAll('.', '')) : 0;
  const pasti = dasar > 0 && Number.isSafeInteger(dasar + biaya);
  const detail = !biaya ? harga : pasti
    ? barisBiaya(dasar + biaya, biaya).map(([k, v]) => k + ' ' + v).join(', ')
    : `${harga}, biaya admin ${rupiah(biaya)}. Mohon konfirmasi totalnya`;
  const teks = encodeURIComponent(`Halo admin ${CFG.brand}, saya mau beli akses premium (${detail}). ID perangkat: ${perangkat().slice(0, 8)}`);
  return new Promise((res) => {
    const d = modal(`<h3>${esc(judul)}</h3><p class="mute">Fitur berbayar${s.harga ? ` · <b>${esc(s.harga)}</b>` : ''}. ${esc(s.catatan || '')}</p>
${biaya ? pasti ? ringkasanBayar(dasar + biaya, biaya) : `<p>Biaya admin ${rupiah(biaya)}. Konfirmasi total ke admin sebelum bayar.</p>` : ''}
${s.qris && (!biaya || pasti) ? `<img src="${esc(s.qris)}" alt="QRIS" style="width:min(240px,70%);display:block;margin:10px auto;border:1.5px solid var(--bd);border-radius:12px"><p class="small mute center">1. Pindai QRIS di atas dan bayar. 2. Kirim bukti ke WhatsApp admin. 3. Masukkan kode aktivasi dari admin.</p>` : '<p class="small mute">Hubungi admin lewat WhatsApp untuk pembayaran, lalu masukkan kode aktivasi yang kamu terima.</p>'}
${wa ? `<a class="btn pri" style="width:100%;justify-content:center" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${teks}">WhatsApp admin</a>` : ''}
<label class="f" style="margin-top:14px">Sudah punya kode aktivasi?</label><div class="row"><input class="inp" id="kk" placeholder="KB-XXXXXXXX" style="flex:1;text-transform:uppercase"><button class="btn sm pri" id="kok">Buka</button></div>
<div class="row jc" style="margin-top:12px"><button class="btn sm" data-close>Nanti saja</button></div>`);
    let ok = false; const obs = new MutationObserver(() => { if (!d.ov.isConnected) { obs.disconnect(); res(ok); } }); obs.observe(document.body, { childList: true });
    $('#kok', d.box).onclick = async () => {
      try { if (await pakaiKode($('#kk', d.box).value)) { ok = true; toast('Premium udah kebuka'); d.close(); } else toast('Kodenya salah, udah dicabut, atau udah dipakai di HP lain'); } catch { toast('Kodenya gagal dicek. Coba lagi, ya'); }
    };
  });
}

/* ---------- daftar frame (disimpan di perangkat) ---------- */
export const daftar = () => JSON.parse(localStorage.getItem('kb_frames') || '[]');
const simpan = (l) => localStorage.setItem('kb_frames', JSON.stringify(l));
export const hapus = (id) => simpan(daftar().filter((f) => f.id !== id));
export const simpanSaya = (f) => { simpan([f, ...daftar().filter((x) => x.id !== f.id)]); return f; };
export const ajukanFrame = (p) => rpc('kb_frame_ajukan', { p });
export const frameSaya = () => rpc('kb_frame_saya');
// Bentuk slot: rect | round | circle | oval | heart. r0 = sudut bawaan untuk slot lama tanpa bentuk.
export function bentukPath(g, s, r0 = 0) {
  const { x, y, w, h } = s, m = Math.min(w, h); g.beginPath();
  if (s.bentuk === 'circle') g.arc(x + w / 2, y + h / 2, m / 2, 0, Math.PI * 2);
  else if (s.bentuk === 'oval') g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (s.bentuk === 'heart') {
    const X = (v) => x + w * v, Y = (v) => y + h * v;
    g.moveTo(X(.5), Y(1)); g.bezierCurveTo(X(.15), Y(.75), X(0), Y(.5), X(0), Y(.3)); g.bezierCurveTo(X(0), Y(.1), X(.15), Y(0), X(.28), Y(0));
    g.bezierCurveTo(X(.4), Y(0), X(.48), Y(.08), X(.5), Y(.18)); g.bezierCurveTo(X(.52), Y(.08), X(.6), Y(0), X(.72), Y(0));
    g.bezierCurveTo(X(.85), Y(0), X(1), Y(.1), X(1), Y(.3)); g.bezierCurveTo(X(1), Y(.5), X(.85), Y(.75), X(.5), Y(1)); g.closePath();
  } else { const r = s.bentuk === 'round' ? m * .12 : r0; if (r && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
}
// Slot foto = area transparan pada gambar (PNG). Urut atas ke bawah, kiri ke kanan.
export function cariSlot(img, { max = 6, min = .02, res = 320 } = {}) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, res / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
  const a = g.getImageData(0, 0, w, h).data, seen = new Uint8Array(w * h), out = [];
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || a[i * 4 + 3] > 100) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0; const st = [i]; seen[i] = 1;
    while (st.length) {
      const p = st.pop(), x = p % w, y = (p - x) / w; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) if (q >= 0 && !seen[q] && a[q * 4 + 3] <= 100) { seen[q] = 1; st.push(q); }
    }
    if (n > w * h * min) out.push({ x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k });
  }
  const row = H * .06; return out.sort((p, q) => (Math.abs(p.y - q.y) < row ? p.x - q.x : p.y - q.y)).slice(0, max).map((s) => ({ x: Math.round(s.x), y: Math.round(s.y), w: Math.round(s.w), h: Math.round(s.h) }));
}
// Kotak berwarna polos (mis. hijau) di frame tanpa lubang transparan: dicari lalu dijadikan lubang.
export function cariKotak(img, { res = 420, tol = 60 } = {}) {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, res / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
  const a = g.getImageData(0, 0, w, h).data, seen = new Uint8Array(w * h), reg = [], t2 = tol * tol;
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || a[i * 4 + 3] < 200) continue;
    const R = a[i * 4], G = a[i * 4 + 1], B = a[i * 4 + 2], st = [i]; seen[i] = 1;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0, sr = 0, sg = 0, sb = 0;
    while (st.length) {
      const p = st.pop(), x = p % w, y = (p - x) / w; n++; sr += a[p * 4]; sg += a[p * 4 + 1]; sb += a[p * 4 + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q < 0 || seen[q] || a[q * 4 + 3] < 200) continue;
        const dr = a[q * 4] - R, dg = a[q * 4 + 1] - G, db = a[q * 4 + 2] - B; if (dr * dr + dg * dg + db * db <= t2) { seen[q] = 1; st.push(q); }
      }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (n > w * h * .004 && n / (bw * bh) > .8 && bw * bh < w * h * .7 && bw > w * .06 && bh > h * .03) reg.push({ x: x0, y: y0, w: bw, h: bh, c: [sr / n, sg / n, sb / n] });
  }
  if (!reg.length) return null;
  const sat = (c) => Math.max(...c) - Math.min(...c), mirip = (p, q) => p.reduce((t, v, j) => t + (v - q[j]) ** 2, 0) < 1600;
  const grup = reg.map((r) => reg.filter((q) => mirip(r.c, q.c))).sort((p, q) => q.length - p.length || sat(q[0].c) - sat(p[0].c))[0];
  if (grup.length < 2 && sat(grup[0].c) < 120) return null;
  const warna = grup.reduce((t, r) => t.map((v, j) => v + r.c[j] / grup.length), [0, 0, 0]);
  return { warna, slots: grup.map((r) => ({ x: Math.round(r.x / k), y: Math.round(r.y / k), w: Math.round(r.w / k), h: Math.round(r.h / k) })) };
}
export function lubangi(c, warna, slots, tol = 90) {
  const g = c.getContext('2d', { willReadFrequently: true });
  for (const s of slots) {
    const m = Math.round(Math.min(s.w, s.h) * .03), x = Math.max(0, s.x - m), y = Math.max(0, s.y - m), w = Math.min(c.width - x, s.w + m * 2), h = Math.min(c.height - y, s.h + m * 2);
    const im = g.getImageData(x, y, w, h), a = im.data;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.sqrt((a[i] - warna[0]) ** 2 + (a[i + 1] - warna[1]) ** 2 + (a[i + 2] - warna[2]) ** 2);
      if (d < tol) a[i + 3] = 0; else if (d < tol * 1.5) a[i + 3] = Math.min(a[i + 3], Math.round(255 * (d - tol) / (tol * .5)));
    }
    g.putImageData(im, x, y);
  }
}
// Dua kotak per baris dan minimal 3 baris = strip kembar: kiri & kanan memakai foto yang sama.
export function nomorFoto(slots, H) {
  const rows = []; for (const s of slots) { const r = rows.find((r) => Math.abs(r[0].y - s.y) < H * .04 && Math.abs(r[0].h - s.h) < H * .04); r ? r.push(s) : rows.push([s]); }
  const kembar = rows.length >= 3 && rows.every((r) => r.length === 2);
  return slots.map((s, i) => ({ ...s, bentuk: s.bentuk || 'rect', foto: kembar ? rows.findIndex((r) => r.includes(s)) + 1 : i + 1 }));
}
// Urutan: lubang transparan → kotak warna polos. Mengubah kanvas bila kotak warna dipakai.
export function deteksiSlot(c) {
  let slots = cariSlot(c, { max: 30, min: .004, res: 600 }), kotak = false;
  if (!slots.length) { const r = cariKotak(c); if (r) { lubangi(c, r.warna, r.slots); slots = r.slots; kotak = true; } }
  return slots.length ? { slots: nomorFoto(slots, c.height), kotak } : null;
}
// Tanpa area transparan: foto ditempel di atas gambar dalam n kotak bertumpuk.
export function slotBawaan(W, H, n) {
  const mx = W * .08, top = H * .06, bot = H * .14, gap = H * .025, h = (H - top - bot - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ x: Math.round(mx), y: Math.round(top + i * (h + gap)), w: Math.round(W - mx * 2), h: Math.round(h) }));
}
export async function tambah(file, nama, n = 3) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Format harus PNG, JPG, atau WebP');
  const u = URL.createObjectURL(file); let img; try { img = await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 3000); }
  const k = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const d = deteksiSlot(c), atas = !d, slots = d ? d.slots : slotBawaan(c.width, c.height, n);
  const url = await upload(await canvasBlob(c, 'image/png'), 'frame');
  const f = { id: uid(8), nama: (nama || 'Frame-ku').slice(0, 30), url, w: c.width, h: c.height, slots, atas };
  simpan([f, ...daftar()]); return f;
}
const cache = new Map();
export const muat = (f) => { if (!cache.has(f.url)) cache.set(f.url, loadImg(f.url)); return cache.get(f.url); };
// img: hasil muat(f). Slot kosong diberi warna netral.
export function renderKustom(f, img, shots = [], { filter = 'none', scale = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(f.w * scale); c.height = Math.round(f.h * scale); const g = c.getContext('2d'); g.scale(scale, scale);
  const foto = () => f.slots.forEach((s, i) => {
    const n = (s.foto || i + 1) - 1; g.save(); bentukPath(g, s, f.atas && !s.bentuk ? Math.min(s.w, s.h) * .04 : 0); g.clip();
    if (shots[n]) drawPhoto(g, shots[n], s.x, s.y, s.w, s.h, filter, 0);
    else { g.fillStyle = f.atas ? 'rgba(255,255,255,.75)' : '#d9d4c8'; g.fillRect(s.x, s.y, s.w, s.h); g.fillStyle = '#8a8478'; g.font = `700 ${Math.round(Math.min(s.w, s.h) * .3)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n + 1, s.x + s.w / 2, s.y + s.h / 2); }
    g.restore();
  });
  if (f.atas) { g.drawImage(img, 0, 0, f.w, f.h); foto(); } else { foto(); g.drawImage(img, 0, 0, f.w, f.h); }
  return c;
}
