// Backend: menu Pesanan jasa (jasa custom frame) dan editor paket jasa.
import { $, $$, toast, esc, modal, confirmBox, loadImg, canvasBlob } from './common.js';
import { admin, deteksiSlot, jasaPaket, rupiah } from './frameku.js';
import { upload } from './awan.js';
import { UKURAN } from './layout.js';
import { ic } from './ikon.js';

const ST = { baru: 'Baru', dikerjakan: 'Dikerjakan', revisi: 'Revisi', selesai: 'Selesai', batal: 'Batal' };
const FL = { aktif: ['Perlu dikerjakan', (j) => ['baru', 'dikerjakan', 'revisi'].includes(j.status)], selesai: ['Selesai', (j) => j.status === 'selesai'], batal: ['Batal', (j) => j.status === 'batal'], semua: ['Semua', () => true] };
let ctx, L = [], fl = 'aktif';
const tgl = (t) => new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const wa = (hp) => { let n = String(hp || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '62' + n.slice(1); return n ? 'https://wa.me/' + n : ''; };

const CSS = `.jsf{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}.jsl{display:grid;gap:12px}
.jsk{background:#fff;border:1px solid var(--bd);border-radius:16px;padding:16px;display:grid;grid-template-columns:minmax(0,1fr) 220px;gap:16px}
.jsk h3{margin:0;font-size:1rem;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.jsk h3 small{font-weight:600;color:var(--mute)}
.jsb{display:inline-block;padding:2px 10px;border-radius:99px;font-size:.74rem;font-weight:700;background:#f1f1f4;color:#333}.jsb.baru{background:#ffe3ee;color:#b0195a}.jsb.dikerjakan{background:#fff1d6;color:#8a5a00}.jsb.revisi{background:#e6ecff;color:#2a44a8}.jsb.selesai{background:#dff6e6;color:#17663a}
.jsk dl{display:grid;grid-template-columns:110px minmax(0,1fr);gap:4px 10px;margin:10px 0 0;font-size:.88rem}.jsk dt{color:var(--mute)}.jsk dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
.jsr{display:flex;gap:6px;flex-wrap:wrap}.jsr a img{width:64px;height:64px;object-fit:cover;border-radius:10px;border:1px solid var(--bd);display:block}
.jsv{margin-top:10px;padding:10px 12px;border-radius:12px;background:#f5f7ff;font-size:.86rem}.jsv p{margin:4px 0 0}
.jsa{display:flex;flex-direction:column;gap:8px}.jsa .btn{width:100%;justify-content:center}.jsh{display:block;width:100%;max-height:160px;object-fit:contain;background:repeating-conic-gradient(#f3f3f3 0 25%,#fff 0 50%) 0 0/16px 16px;border-radius:12px;border:1px solid var(--bd)}
.jsp{display:grid;grid-template-columns:1.2fr 1fr .7fr .7fr 2fr auto;gap:6px;align-items:end;margin-bottom:8px}.jsp label{font-size:.72rem;color:var(--mute)}
@media(max-width:760px){.jsk{grid-template-columns:1fr}.jsk dl{grid-template-columns:1fr}.jsk dt{margin-top:4px}.jsp{grid-template-columns:1fr 1fr}}`;

function buatSeksi() {
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  $('[data-p="bayar"]').insertAdjacentHTML('afterend', `<section data-p="jasa" class="hide"><div class="top"><div><h2>Pesanan jasa frame</h2><p class="mute small" style="margin:0">Brief dari pembeli yang udah bayar. Ubah status, kirim frame jadi ke akun pembeli, dan pantau revisi.</p></div><div class="row"><button class="btn sm" id="jsPk">${ic('gem')} Paket jasa</button><button class="btn sm" id="jsRl">${ic('refresh')} Muat ulang</button></div></div><div class="jsf" id="jsFl"></div><div class="jsl" id="jsLs"><p class="mute small">Memuat…</p></div><input type="file" id="jsUp" accept="image/png" hidden></section>`);
  $('#jsRl').onclick = muat; $('#jsPk').onclick = paketEd;
  $('#jpManage').onclick = paketEd;
  $('#jsFl').onclick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; fl = b.dataset.f; gambar(); };
}
function badge() { const n = L.filter((j) => j.status === 'baru' || j.status === 'revisi').length, b = $('#nbJ'); if (b) b.textContent = n || ''; }
async function muat() {
  try { L = (await admin.jasa()) || []; } catch { $('#jsLs').innerHTML = '<p class="mute small">Pesanan gagal dimuat. Coba Muat ulang.</p>'; return; }
  badge(); gambar();
}
function gambar() {
  $('#jsFl').innerHTML = Object.entries(FL).map(([k, [n, f]]) => `<button class="btn sm${k === fl ? ' pri' : ''}" data-f="${k}">${n} (${L.filter(f).length})</button>`).join('');
  const l = L.filter(FL[fl][1]);
  $('#jsLs').innerHTML = l.length ? l.map(kartu).join('') : `<p class="mute small">${L.length ? 'Nggak ada pesanan di filter ini.' : 'Belum ada pesanan jasa yang dibayar.'}</p>`;
  $$('#jsLs [data-id]').forEach(ikat);
}
function kartu(j) {
  const b = j.brief || {}, rv = j.revisi || [], w = wa(j.hp);
  const ref = (b.ref || []).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Referensi" loading="lazy"></a>`).join('');
  return `<article class="jsk" data-id="${esc(j.id)}"><div>
<h3>${esc(j.id)} <span class="jsb ${j.status}">${ST[j.status] || j.status}</span> <small>Jasa ${esc(j.paket_nama || j.paket)} · ${rupiah(j.nominal)} · ${tgl(j.dibuat)}</small></h3>
<dl><dt>Pembeli</dt><dd>${esc(j.nama)}${j.email ? ' · ' + esc(j.email) : ''}${j.hp ? ` · ${w ? `<a href="${w}" target="_blank" rel="noopener">${esc(j.hp)}</a>` : esc(j.hp)}` : ''}</dd>
<dt>Tema</dt><dd>${esc(b.tema || '-')}</dd><dt>Teks di frame</dt><dd>${esc(b.teks || '-')}</dd><dt>Warna</dt><dd>${esc(b.warna || '-')}</dd>
<dt>Bentuk</dt><dd>${b.jenis === 'kartu' ? 'Kartu / 4R' : 'Strip memanjang'}</dd><dt>Catatan</dt><dd>${esc(b.catatan || '-')}</dd>
<dt>Referensi</dt><dd>${ref ? `<div class="jsr">${ref}</div>` : '-'}</dd><dt>Estimasi</dt><dd>${+j.hari || 3} hari kerja · revisi ${rv.length} dari ${+j.revisi_max || 0}</dd><dt>Invoice</dt><dd>${esc(j.inv || '-')}</dd></dl>
${rv.length ? `<div class="jsv"><b>Permintaan revisi</b>${rv.map((r, i) => `<p><b>${i + 1}.</b> ${tgl(r.t)}: ${esc(r.catatan)}</p>`).join('')}</div>` : ''}
</div><div class="jsa">${j.hasil?.url ? `<img class="jsh" src="${esc(j.hasil.url)}" alt="Frame terkirim"><small class="mute">Terkirim: ${esc(j.hasil.nama || '')}</small>` : ''}
<label class="f" style="margin:0">Status</label><select class="inp" data-a="st">${Object.entries(ST).map(([k, n]) => `<option value="${k}"${k === j.status ? ' selected' : ''}>${n}</option>`).join('')}</select>
<button class="btn sm pri" data-a="ed">${ic('frame')} ${j.hasil ? 'Revisi di editor' : 'Bikin di editor'}</button><button class="btn sm" data-a="up">${ic('upload')} Upload PNG jadi</button>
${j.status === 'selesai' ? `<button class="btn sm" data-a="em">${ic('mail')} Kirim ulang email</button>` : ''}${w ? `<a class="btn sm" href="${w}" target="_blank" rel="noopener">Chat pembeli</a>` : ''}</div></article>`;
}
function ikat(el) {
  const id = el.dataset.id, j = L.find((x) => x.id === id), q = (a) => el.querySelector(`[data-a="${a}"]`);
  q('st').onchange = async (e) => { const s = e.target.value;
    if (s === 'selesai' && !j.hasil) { e.target.value = j.status; return toast('Kirim frame-nya dulu lewat editor atau Upload PNG'); }
    try { if (!(await admin.jasaUbah(id, s))) throw 0; j.status = s; toast('Status: ' + ST[s]); badge(); gambar(); } catch { e.target.value = j.status; toast('Gagal mengubah status'); } };
  q('ed').onclick = () => { sessionStorage.setItem('kb_jasa_edit', JSON.stringify({ id, hasil: j.hasil || null, tema: j.brief?.tema || '', jenis: j.brief?.jenis || 'memanjang' })); location.href = 'frame-builder?jasa=' + encodeURIComponent(id); };
  q('up').onclick = () => { const f = $('#jsUp'); f.value = ''; f.onchange = () => f.files[0] && kirimPng(j, f.files[0]); f.click(); };
  const em = q('em'); if (em) em.onclick = async () => { em.disabled = true; const r = await admin.jasaEmail(id); toast(r.ok ? 'Email terkirim ke ' + j.email : 'Email gagal: ' + (r.error || '')); em.disabled = false; };
}
async function kirimPng(j, file) {
  if (file.type !== 'image/png') return toast('Harus PNG dengan area foto transparan');
  const nama = (prompt('Nama frame yang dilihat pembeli', (j.brief?.tema || 'Frame custom').slice(0, 30)) || '').trim().slice(0, 30); if (!nama) return;
  toast('Ngecek kotak foto…');
  try {
    const u = URL.createObjectURL(file), img = await loadImg(u); URL.revokeObjectURL(u);
    const k = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const d = deteksiSlot(c); if (!d) return toast('Area foto transparan nggak ketemu. Pakai editor aja, ya', 5000);
    const r = c.width / c.height, uk = UKURAN.reduce((a, x) => { const [w, h] = x.px, rr = Math.min(w, h) / Math.max(w, h), t = Math.min(r, 1 / r); return Math.abs(rr - t) < Math.abs(a.d) ? { id: x.id, d: rr - t } : a; }, { id: '4R', d: 9 }).id;
    const url = await upload(await canvasBlob(c, 'image/png'), 'frame-jasa');
    await kirim(j, { nama, url, w: c.width, h: c.height, slots: d.slots, atas: false, ukuran: uk });
  } catch { toast('Upload gagal, coba lagi'); }
}
export async function kirim(j, hasil) {
  if (!(await admin.jasaKirim(j.id, hasil))) throw new Error('kirim');
  const r = await admin.jasaEmail(j.id);
  toast(r.ok ? 'Frame masuk ke akun pembeli dan email terkirim' : 'Frame masuk ke akun pembeli. Email gagal: ' + (r.error || ''), 5000);
  await muat();
}
export function ringkasPaketJasa() {
  $('#jpSummary').innerHTML = jasaPaket(ctx.cur()).map(p => `<div class="pnl" style="margin:0;padding:10px 14px"><strong>${esc(p.nama)}</strong><div>${Number(p.harga) > 0 ? rupiah(p.harga) : 'Disembunyikan'}</div><small class="mute">${Number(p.hari) || 3} hari kerja · ${Number(p.revisi) || 0}× revisi</small></div>`).join('');
}
function paketEd() {
  const P = structuredClone(jasaPaket(ctx.cur()));
  const d = modal(`<h3>Paket jasa custom frame</h3><p class="mute small" style="margin:4px 0 12px">Tampil di jendela Jasa custom frame. Harga 0 = paket disembunyikan.</p><div id="jpL"></div><button class="btn sm" id="jpT">${ic('plus')} Tambah paket</button><div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn sm" data-close>Batal</button><button class="btn sm pri" id="jpS">${ic('check')} Simpan</button></div>`);
  d.box.style.maxWidth = '760px';
  const field = (i, key, label, value, attrs = '') => `<div><label for="jp-${i}-${key}">${label}</label><input class="inp" id="jp-${i}-${key}" data-k="${key}" value="${esc(String(value))}" ${attrs}></div>`;
  const isi = () => {
    $('#jpL', d.box).innerHTML = P.map((p, i) => `<div class="jsp" data-i="${i}">
${field(i, 'nama', 'Nama', p.nama || '', 'maxlength="24" required')}
${field(i, 'harga', 'Harga (Rp)', p.harga ?? 0, 'type="number" min="0" max="2147483647" required')}
${field(i, 'revisi', 'Revisi', p.revisi ?? 0, 'type="number" min="0" max="10" required')}
${field(i, 'hari', 'Hari kerja', p.hari ?? 3, 'type="number" min="1" max="30" required')}
${field(i, 'ket', 'Keterangan', p.ket || '', 'maxlength="60"')}
<button class="btn sm" data-h aria-label="Hapus paket">${ic('trash')}</button></div>`).join('');
  };
  const baca = () => $$('#jpL .jsp', d.box).forEach((r) => { const p = P[+r.dataset.i]; r.querySelectorAll('[data-k]').forEach((x) => { p[x.dataset.k] = x.type === 'number' ? Math.max(0, Math.round(+x.value || 0)) : x.value.trim(); }); });
  isi();
  $('#jpL', d.box).onclick = (e) => { const b = e.target.closest('[data-h]'); if (!b) return; baca(); P.splice(+b.closest('.jsp').dataset.i, 1); isi(); };
  $('#jpT', d.box).onclick = () => { baca(); if (P.length >= 4) return toast('Maksimal 4 paket'); P.push({ id: 'p' + Date.now().toString(36), nama: '', harga: 0, revisi: 1, hari: 3, ket: '' }); isi(); };
  $('#jpS', d.box).onclick = async () => {
    if ($$('#jpL input', d.box).some(input => !input.reportValidity())) return;
    baca(); if (P.some((p) => !p.nama)) return toast('Isi nama tiap paket');
    if (!P.length) return toast('Sisakan satu paket. Isi harga 0 untuk menyembunyikannya.');
    const b = $('#jpS', d.box); b.disabled = true;
    try { if (!(await ctx.simpan({ jasa: P }))) throw 0; ctx.cur().jasa = P; ringkasPaketJasa(); toast('Paket jasa tersimpan'); d.close(); } catch { toast('Gagal menyimpan'); b.disabled = false; }
  };
}
export function pasangJasa(c) { ctx = c; buatSeksi(); admin.jasa().then((l) => { L = l || []; badge(); }).catch(() => {}); }
export function bukaJasa() { muat(); }
