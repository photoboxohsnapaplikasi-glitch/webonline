// Backend: menu Sesi foto (Timer, Background, Warna, Efek, Stiker) dan Iklan download.
import { $, $$, toast, esc, confirmBox, modal } from './common.js';
import { upload } from './awan.js';
import { BAWAAN, fBawaan } from './sesi.js';
import { ic } from './ikon.js';

const salin = (o) => JSON.parse(JSON.stringify(o));
const MENU = {
  'sesi-timer': ['Timer', 'Batas waktu sesi, hitung mundur otomatis, dan kuota foto', 'timer'],
  'sesi-latar': ['Background', 'Latar virtual yang bisa dipilih di kamera. Upload foto sendiri atau atur latar bawaan', 'latar'],
  'sesi-warna': ['Warna', 'Pilihan warna kertas frame kartu dan warna coretan di editor', 'warna'],
  'sesi-efek': ['Efek', 'Filter foto di kamera dan editor', 'efek'],
  'sesi-stiker': ['Stiker', 'Grup stiker di editor. Isi emoji atau upload gambar PNG transparan', 'stiker'],
};
const KUNCI = { timer: ['timerAktif', 'menit', 'hitung', 'hitungAwal', 'batas', 'kuotaStandar', 'kuotaPremium'], latar: ['latar'], warna: ['warna'], efek: ['efek'], stiker: ['stiker'] };
let ctx, D = {}, ubah = {};
let backgroundBatchRunning = false;
const backgroundDraftKey = 'kb_pending_backgrounds';
let pendingBackgrounds = [];
try {
  const draft = JSON.parse(sessionStorage.getItem(backgroundDraftKey) || '[]');
  if (Array.isArray(draft)) pendingBackgrounds = draft;
} catch {}
function storeBackgroundDraft() {
  try {
    if (pendingBackgrounds.length) sessionStorage.setItem(backgroundDraftKey, JSON.stringify(pendingBackgrounds));
    else sessionStorage.removeItem(backgroundDraftKey);
  } catch {}
}
const tandai = (g) => { ubah[g] = true; const b = $(`[data-p="sesi-${g}"] [data-sx=simpan]`); if (b) { b.classList.add('pri'); b.innerHTML = ic('check') + ' Simpan perubahan'; } };
const bersih = (g) => { ubah[g] = false; const b = $(`[data-p="sesi-${g}"] [data-sx=simpan]`); if (b) b.innerHTML = ic('check') + ' Simpan'; };

function buatSeksi() {
  const host = $('[data-p="frame"]');
  for (const [p, [j, k, g]] of Object.entries(MENU).reverse()) {
    host.insertAdjacentHTML('afterend', `<section data-p="${p}" class="hide"><div class="top"><div><h2>${j}</h2><p class="mute small" style="margin:0">${k}</p></div><div class="row"><button class="btn sm" data-sx="reset">${ic('undo')} Pakai bawaan</button><button class="btn sm pri" data-sx="simpan">${ic('check')} Simpan</button></div></div><div id="sx-${g}"></div></section>`);
    const sec = $(`[data-p="${p}"]`);
    if (g === 'latar') $('#sx-latar', sec).insertAdjacentHTML('beforebegin', '<div class="small mute" id="lxStatus" role="status"></div>');
    $('[data-sx=simpan]', sec).onclick = async () => {
      try {
        if (!await simpanG(g)) toast('Gagal menyimpan pengaturan');
        else toast(MENU[p][0] + ' tersimpan. Pengunjung lihat perubahan paling lambat 5 menit');
      } catch { toast('Gagal menyimpan pengaturan'); }
    };
    $('[data-sx=reset]', sec).onclick = async () => { if (!(await confirmBox('Pakai pengaturan bawaan?', 'Isi ' + j + ' balik ke bawaan web. Belum tersimpan sampai kamu klik Simpan.', 'Pakai bawaan'))) return; for (const x of KUNCI[g]) D[x] = salin(BAWAAN[x]); tandai(g); gambar(g); };
  }
  const un = $('[data-p="premium"]');
  un.insertAdjacentHTML('afterend', `<section data-p="iklan" class="hide"><div class="top"><div><h2>Iklan download</h2><p class="mute small" style="margin:0">Tampil sebelum pengunjung download versi standar (gratis). Premium tidak melihat iklan.</p></div></div>
<form class="pnl col" id="ikF"><label class="chk"><input type="checkbox" id="ikA"> Tampilkan iklan ini</label>
<p class="small mute" style="margin:0">Kalau mati atau gambarnya kosong, pengunjung tetap menunggu beberapa detik dengan promo cetak Oh Snap.</p>
<div class="g2"><div><label class="f">Judul iklan (opsional)</label><input class="inp" id="ikJ" maxlength="80" placeholder="mis. Diskon cetak 20% minggu ini"></div><div><label class="f">Link tujuan saat diklik</label><input class="inp" id="ikL" type="url" maxlength="300" placeholder="https://"></div>
<div><label class="f">Lama tunggu sebelum tombol download aktif (detik)</label><input class="inp" id="ikD" type="number" min="3" max="30" value="5"></div></div>
<label class="f">Gambar iklan (JPG/PNG/WebP, disarankan 1200×800)</label><img id="ikV" alt="Pratinjau iklan" class="hide" style="max-width:360px;width:100%;border:1px solid var(--bd);border-radius:12px"><input class="inp" type="file" id="ikG" accept="image/png,image/jpeg,image/webp">
<div class="row"><button class="btn pri">Simpan iklan</button><button type="button" class="btn sm" id="ikH">Hapus gambar</button></div></form></section>`);
}
async function simpanG(g) {
  const s = { ...(ctx.cur().sesi || {}) };
  for (const k of KUNCI[g]) s[k] = salin(D[k]);
  if (g === 'timer') { s.menit = Math.max(0, Math.min(60, Math.round(+s.menit || 0))); s.batas = Math.max(0, Math.min(100, Math.round(+s.batas || 0))); s.kuotaStandar = Math.max(0, Math.min(1000, Math.round(+s.kuotaStandar || 0))); s.kuotaPremium = Math.max(0, Math.min(1000, Math.round(+s.kuotaPremium || 0))); if (!s.hitung.length) { toast('Minimal satu pilihan hitung mundur'); return false; } }
  const ok = await ctx.simpan({ sesi: s });
  if (ok) {
    ctx.cur().sesi = s;
    bersih(g);
    if (g === 'latar') {
      const saved = new Set(s.latar.map(item => item.id));
      pendingBackgrounds = pendingBackgrounds.filter(item => !saved.has(item.id));
      storeBackgroundDraft();
    }
  }
  return ok;
}
const tombol = (a, n, t, x = '') => `<button type="button" class="btn sm ico-only ${x}" data-a="${a}" title="${t}" aria-label="${t}">${ic(n)}</button>`;
const geser = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
const id = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/* ---------- Timer ---------- */
function gTimer(box) {
  box.innerHTML = `<div class="pnl col"><h3>Durasi sesi</h3><p class="small mute" style="margin:0">Dihitung sejak pengunjung masuk halaman Pilih frame sampai fotonya selesai. Waktu sisa tampil di pojok layar. Kalau habis: foto yang sudah ada langsung dijadikan hasil, kalau belum ada pengunjung mulai sesi baru. Isi 0 untuk tanpa batas.</p>
<label class="chk"><input type="checkbox" id="txA"> Aktifkan timer sesi (tampil "Sisa waktu" di halaman foto)</label>
<div class="row"><input class="inp" id="txM" type="number" min="0" max="60" style="max-width:120px" aria-label="Durasi sesi (menit)"><span>menit</span></div></div>
<div class="pnl col"><h3>Kuota foto</h3><p class="small mute" style="margin:0">Jatah dihitung per sesi foto. Setelah login, foto tanpa batas. Fitur HD, Live &amp; GIF, dan bikin frame diatur per paket di menu Paket &amp; addon.</p>
<div class="grid g3" style="gap:14px"><div><label class="f" for="txB">Tanpa login</label><div class="row" style="flex-wrap:nowrap"><input class="inp" id="txB" type="number" min="0" max="100" style="max-width:100px"><span class="small">x per perangkat</span></div><p class="small mute" style="margin:4px 0 0">Habis, wajib login. 0 = tanpa batas.</p></div>
</div></div>
<div class="pnl col"><h3>Hitung mundur sebelum jepret</h3><p class="small mute" style="margin:0">Pengunjung tidak memilih timer saat sesi foto. Yang dipakai otomatis angka bertanda <b>dipakai</b>. Klik angka lain untuk menggantinya.</p><div class="row" id="txL"></div>
<div class="row"><input class="inp" id="txN" type="number" min="1" max="30" placeholder="detik" style="max-width:120px" aria-label="Detik baru"><button type="button" class="btn sm" id="txT">${ic('plus')} Tambah</button></div></div>`;
  $('#txB').value = D.batas ?? 0; $('#txB').oninput = (e) => { D.batas = +e.target.value; tandai('timer'); };
  $('#txA').checked = D.timerAktif === true; $('#txA').onchange = (e) => { D.timerAktif = e.target.checked; tandai('timer'); };
  $('#txM').value = D.menit; $('#txM').oninput = (e) => { D.menit = +e.target.value; tandai('timer'); };
  const daftar = () => { D.hitung.sort((a, b) => a - b); $('#txL').innerHTML = D.hitung.map((n) => `<span class="sxc ${n === +D.hitungAwal ? 'on' : ''}"><button type="button" data-n="${n}" title="Pakai hitung mundur ini">${n} detik${n === +D.hitungAwal ? ' · dipakai' : ''}</button><button type="button" data-h="${n}" aria-label="Hapus ${n} detik">${ic('x')}</button></span>`).join('');
    $$('#txL [data-n]').forEach((b) => b.onclick = () => { D.hitungAwal = +b.dataset.n; tandai('timer'); daftar(); });
    $$('#txL [data-h]').forEach((b) => b.onclick = () => { if (D.hitung.length < 2) return toast('Minimal satu pilihan'); D.hitung = D.hitung.filter((n) => n !== +b.dataset.h); if (!D.hitung.includes(+D.hitungAwal)) D.hitungAwal = D.hitung[0]; tandai('timer'); daftar(); }); };
  daftar();
  $('#txT').onclick = () => { const n = Math.round(+$('#txN').value); if (!(n >= 1 && n <= 30)) return toast('Isi 1 sampai 30 detik'); if (D.hitung.includes(n)) return toast('Sudah ada'); D.hitung.push(n); $('#txN').value = ''; tandai('timer'); daftar(); };
}

/* ---------- Background ---------- */
const PAKET_LATAR = { free: 'Free', premium: 'Premium', eksklusif: 'Eksklusif' };
const paketLatar = (b) => Object.hasOwn(PAKET_LATAR, b.paket) ? b.paket : 'free';
function thumbLatar(b) {
  if (b.url) return `<img src="${esc(b.url)}" alt="" loading="lazy">`;
  const f = fBawaan(b.id); if (!f) return `<span>${b.id === 'blur' ? 'Buram' : 'Kamera asli'}</span>`;
  return `<canvas data-bd="${esc(b.id)}" width="160" height="120"></canvas>`;
}
function gLatar(box) {
  box.innerHTML = `<div class="pnl"><div class="row between" style="margin-bottom:12px"><span class="small mute">${D.latar.length} background · tarik pegangan untuk mengatur urutan di kamera</span><button type="button" class="btn sm pri" id="lxPick" ${backgroundBatchRunning ? 'disabled' : ''}>${ic('upload')} Tambah bulk background</button><input type="file" id="lxU" accept="image/png,image/jpeg,image/webp" multiple hidden></div>${pendingBackgrounds.length && !backgroundBatchRunning ? '<div class="row" style="margin-bottom:12px"><button type="button" class="btn sm" id="lxResume">Lanjut simpan background tertunda</button></div>' : ''}</div><div class="fg" id="lxL"></div>`;
  $('#lxL').innerHTML = D.latar.map((b, i) => {
    const paket = paketLatar(b);
    return `<article class="fc${b.off ? ' off' : ''}" data-i="${i}">
<div class="latar-preview">${thumbLatar(b)}</div>
<div class="bd"><b>${esc(b.name)}</b><small>${b.url ? 'Upload' : 'Bawaan'} · ${PAKET_LATAR[paket]}${b.off ? ' · Disembunyikan' : ''}</small></div>
<div class="ac latar-actions"><div class="row">
<button type="button" class="btn" data-a="edit">${ic('edit')} Edit</button>
${b.url ? `${tombol('file', 'folder', 'Ganti gambar')}<input type="file" data-a="gt" accept="image/png,image/jpeg,image/webp" hidden>` : ''}
${b.id === 'none' ? '' : tombol('paket', 'gem', 'Atur paket · ' + PAKET_LATAR[paket], paket === 'free' ? '' : 'on')}
</div><div class="row">${tombol('geser', 'grip', 'Tarik dan geser atau pakai tombol panah')}${b.id === 'none' ? '' : tombol('rm', 'trash', 'Hapus')}</div></div></article>`;
  }).join('');
  $$('#lxL canvas[data-bd]').forEach((c) => { const g = c.getContext('2d'); g.save(); g.scale(160 / 960, 120 / 720); try { fBawaan(c.dataset.bd)(g, 960, 720); } catch { } g.restore(); });
  $('#lxPick').onclick = () => $('#lxU').click();
  const resume = $('#lxResume', box);
  if (resume) resume.onclick = () => uploadBackgrounds([], box);
  $('#lxU').onchange = event => {
    const files = [...event.target.files];
    event.target.value = '';
    if (files.length && !backgroundBatchRunning) uploadBackgrounds(files, box);
  };
  baris($('#lxL'), D.latar, 'latar', () => gLatar(box), async (b, a, el) => {
    if (a === 'edit' || a === 'paket') dialogLatar(b, a, box, el);
    if (a === 'file') el.parentElement.querySelector('[data-a="gt"]').click();
    if (a === 'gt') { const f = el.files[0]; if (!f) return; try { b.url = await upload(await kecilkan(f, 1920), 'sesi'); tandai('latar'); gLatar(box); } catch { toast('Upload gagal'); } }
  });
  pasangGeserLatar($('#lxL'), box);
}
function pasangGeserLatar(list, box) {
  let drag = null;
  let frame = 0;
  const handle = (event) => event.target.closest('[data-a="geser"]');
  function pindah(dari, ke, keyboard = false) {
    if (dari === ke || ke < 0 || ke >= D.latar.length) return;
    const [latar] = D.latar.splice(dari, 1);
    D.latar.splice(ke, 0, latar);
    tandai('latar');
    gLatar(box);
    $(`[data-i="${ke}"] [data-a="geser"]`, box)?.focus({ preventScroll: !keyboard });
    $('#lxStatus').textContent = `${latar.name} dipindah ke urutan ${ke + 1}.`;
  }
  function tandaiTujuan(x, y) {
    const kartu = document.elementFromPoint(x, y)?.closest('#lxL [data-i]');
    const tujuan = kartu === drag.asal ? null : kartu;
    if (tujuan === drag.tujuan) return;
    drag.tujuan?.classList.remove('latar-target');
    tujuan?.classList.add('latar-target');
    drag.tujuan = tujuan;
  }
  function gulir() {
    if (!drag || !list.isConnected) return;
    const { x, y } = drag;
    const sisi = $('.side')?.getBoundingClientRect();
    const batasAtas = sisi && sisi.height < 140 ? Math.max(72, sisi.bottom + 36) : 72;
    const laju = y < batasAtas ? -8 : y > window.innerHeight - 64 ? 8 : 0;
    if (laju) {
      window.scrollBy({ top: laju, behavior: 'instant' });
      tandaiTujuan(x, y);
    }
    frame = requestAnimationFrame(gulir);
  }
  list.onpointerdown = (event) => {
    const pegangan = handle(event);
    if (!pegangan || drag || event.button !== 0 || backgroundBatchRunning) return;
    const asal = pegangan.closest('[data-i]');
    pegangan.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, asal, x: event.clientX, y: event.clientY, tujuan: null };
    asal.classList.add('latar-dragging');
  };
  list.onpointermove = (event) => {
    if (event.pointerId !== drag?.id) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    tandaiTujuan(drag.x, drag.y);
    if (!frame) frame = requestAnimationFrame(gulir);
  };
  function selesai(event) {
    if (event.pointerId !== drag?.id) return;
    if (event.type === 'pointerup') tandaiTujuan(event.clientX, event.clientY);
    const { asal, tujuan } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    frame = 0;
    asal.classList.remove('latar-dragging');
    tujuan?.classList.remove('latar-target');
    if (event.type === 'pointerup' && tujuan) pindah(+asal.dataset.i, +tujuan.dataset.i);
  }
  list.onpointerup = list.onpointercancel = list.onlostpointercapture = selesai;
  list.onkeydown = (event) => {
    const pegangan = handle(event);
    if (!pegangan || drag || backgroundBatchRunning) return;
    const langkah = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
    if (!langkah) return;
    event.preventDefault();
    const dari = +pegangan.closest('[data-i]').dataset.i;
    pindah(dari, dari + langkah, true);
  };
}
function dialogLatar(b, aksi, box, opener) {
  const aturPaket = aksi === 'paket';
  const pilihan = Object.entries(PAKET_LATAR).map(([id, nama]) =>
    `<label class="chk"><input type="radio" name="paket" value="${id}" ${paketLatar(b) === id ? 'checked' : ''}> ${nama}</label>`).join('');
  const dialog = modal(`<h3>${aturPaket ? 'Paket background' : 'Edit background'}</h3>
<form class="col">${aturPaket ? `<p class="small mute">${esc(b.name)}</p>${pilihan}` : `
<label>Nama background <input class="inp" name="nama" value="${esc(b.name)}" maxlength="30" required></label>
<label class="chk"><input type="checkbox" name="tampil" ${b.off ? '' : 'checked'} ${b.id === 'none' ? 'disabled' : ''}> Tampil</label>`}
<div class="row"><button class="btn sm" type="button" data-close>Batal</button><button class="btn sm pri" type="submit">Terapkan</button></div></form>`);
  $('form', dialog.box).onsubmit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (aturPaket) {
      const paket = data.get('paket');
      if (paket === 'free') delete b.paket;
      else b.paket = paket;
    } else {
      const nama = data.get('nama').trim();
      if (!nama) return;
      b.name = nama;
      if (b.id === 'none' || data.has('tampil')) delete b.off;
      else b.off = true;
    }
    const indeks = opener.closest('[data-i]').dataset.i;
    dialog.close();
    tandai('latar');
    gLatar(box);
    $(`[data-i="${indeks}"] [data-a="${aksi}"]`, box)?.focus({ preventScroll: true });
  };
}
async function uploadBackgrounds(files, box) {
  backgroundBatchRunning = true;
  $('#lxPick', box).disabled = true;
  const section = box.closest('section');
  const controls = $$('[data-sx]', section);
  controls.forEach(button => { button.disabled = true; });
  const dialog = modal(`<h3>Unggah background</h3>
<p class="small mute" data-bg-summary role="status"></p>
<progress class="bg-upload-progress" aria-label="File selesai diproses"></progress>
<ul class="bg-upload-list" aria-label="Progres setiap file"></ul>
<div class="row hide" data-bg-setup style="margin-top:10px">
<a class="btn sm" href="https://raw.githubusercontent.com/photoboxohsnapaplikasi-glitch/webonline/main/supabase/skema-setelan-bulk.sql" target="_blank" rel="noopener">Buka SQL terbaru</a>
<a class="btn sm" href="https://supabase.com/dashboard/project/phbvqsxoktrrgkuwnopy/sql/new" target="_blank" rel="noopener">Buka SQL Editor Supabase</a></div>
<div class="row" style="margin-top:14px"><button type="button" class="btn sm" data-bg-done disabled>Selesai</button><button type="button" class="btn sm pri hide" data-bg-retry>Coba simpan lagi</button></div>`, { closable: false });
  const summary = $('[data-bg-summary]', dialog.box);
  const progress = $('progress', dialog.box);
  const list = $('.bg-upload-list', dialog.box);
  const done = $('[data-bg-done]', dialog.box);
  const retry = $('[data-bg-retry]', dialog.box);
  const setup = $('[data-bg-setup]', dialog.box);
  const pageStatus = $('#lxStatus', section);
  progress.hidden = !files.length;
  progress.max = Math.max(1, files.length);
  progress.value = 0;
  done.onclick = dialog.close;
  const rows = files.map(file => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = file.name;
    const state = document.createElement('span');
    state.textContent = 'Menunggu';
    state.className = 'tag s-diambil';
    item.append(name, state);
    list.append(item);
    return state;
  });
  let uploaded = 0;
  const failed = () => files.length - uploaded;
  const report = message => {
    summary.textContent = message;
    pageStatus.textContent = message;
  };
  const save = async () => {
    done.disabled = true;
    retry.disabled = true;
    setup.classList.add('hide');
    controls.forEach(button => { button.disabled = true; });
    report('Menyimpan daftar background…');
    try {
      const count = pendingBackgrounds.length;
      try {
        const published = new Set((ctx.cur().sesi?.latar || BAWAAN.latar).map(item => item.id));
        const result = await ctx.tambahLatar(pendingBackgrounds, BAWAAN.latar);
        if (!Array.isArray(result?.latar)) throw new Error(result?.error || 'SETTINGS');
        ctx.cur().sesi = { ...ctx.cur().sesi, latar: result.latar };
        ctx.lupakanSetelan();
        if (!ubah.latar) D.latar = salin(result.latar);
        else {
          const known = new Set(D.latar.map(item => item.id));
          D.latar.push(...result.latar.filter(item => !known.has(item.id) && !published.has(item.id)));
        }
        pendingBackgrounds = [];
        storeBackgroundDraft();
      } catch (error) {
        if (!['PGRST202', '42883'].includes(error?.code)) throw error;
        // Older deployments still accept small lists through the existing settings RPC.
        const known = new Set(D.latar.map(item => item.id));
        const saved = new Set((ctx.cur().sesi?.latar || []).map(item => item.id));
        D.latar.push(...pendingBackgrounds.filter(item => !known.has(item.id) && !saved.has(item.id)));
        tandai('latar');
        if (!await simpanG('latar')) throw new Error('MIGRATION');
      }
      report(`${count} background tersimpan otomatis · ${failed()} gagal diunggah.`);
      retry.classList.add('hide');
    } catch (error) {
      const notes = {
        AUTH: 'Sesi admin tidak diterima. Masuk kembali, lalu lanjutkan lewat tombol Lanjut simpan background tertunda.',
        LIMIT: 'Daftar pengaturan mencapai batas penyimpanan.',
        INVALID: 'Ada metadata background yang ditolak database.',
        SETTINGS: 'Data pengaturan situs tidak ditemukan.',
        MIGRATION: 'Fungsi simpan bulk belum tersedia di database situs. Jalankan seluruh SQL terbaru di Supabase, lalu coba simpan lagi.',
      };
      report(`Daftar background belum tersimpan. ${notes[error?.message] || 'Coba simpan lagi tanpa mengunggah ulang.'}`);
      retry.classList.remove('hide');
      if (error?.message === 'MIGRATION') setup.classList.remove('hide');
    } finally {
      controls.forEach(button => { button.disabled = false; });
      retry.disabled = false;
      done.disabled = false;
    }
  };
  retry.onclick = save;

  try {
    for (const [index, file] of files.entries()) {
      const state = rows[index];
      report(`Memproses ${index + 1} dari ${files.length} background…`);
      state.textContent = 'Menyiapkan';
      state.scrollIntoView({ block: 'nearest' });
      try {
        const image = await kecilkan(file, 1920);
        state.textContent = 'Mengunggah';
        state.className = 'tag s-baru';
        const url = await upload(image, 'sesi');
        pendingBackgrounds.push({ id: id('u'), name: file.name.replace(/\.[^.]+$/, '').slice(0, 30) || 'Background', url });
        storeBackgroundDraft();
        uploaded++;
        state.textContent = 'Terunggah';
        state.className = 'tag s-lunas';
      } catch {
        state.textContent = 'Gagal diunggah';
        state.className = 'tag s-batal';
      }
      progress.value = index + 1;
    }
    if (pendingBackgrounds.length) await save();
    else report('Semua file gagal diunggah. Periksa file gambar dan coba lagi.');
  } finally {
    backgroundBatchRunning = false;
    controls.forEach(button => { button.disabled = false; });
    done.disabled = false;
    gLatar(box);
    list.scrollTop = 0;
  }
}

// perilaku umum baris: nama, tampil, naik/turun, hapus
function baris(list, arr, g, ulang, lain) {
  list.oninput = (e) => { const r = e.target.closest('[data-i]'); if (r && e.target.dataset.a === 'nm') { arr[+r.dataset.i].name = e.target.value.slice(0, 30); tandai(g); } };
  list.onchange = (e) => { const r = e.target.closest('[data-i]'); if (!r) return; const it = arr[+r.dataset.i], a = e.target.dataset.a;
    if (a === 'on') { if (e.target.checked) delete it.off; else it.off = true; r.classList.toggle('off', !e.target.checked); tandai(g); } else if (lain) lain(it, a, e.target); };
  list.onclick = async (e) => { const b = e.target.closest('button[data-a]'), r = e.target.closest('[data-i]'); if (!b || !r) return; const i = +r.dataset.i, a = b.dataset.a;
    if (a === 'up' || a === 'dn') { if (geser(arr, i, a === 'up' ? -1 : 1)) { tandai(g); ulang(); } }
    else if (a === 'rm') { if (await confirmBox('Hapus "' + (arr[i].name || arr[i].nama) + '"?', 'Hilang dari pilihan pengunjung setelah disimpan.', 'Hapus')) { arr.splice(i, 1); tandai(g); ulang(); } }
    else if (lain) lain(arr[i], a, b); };
}
async function kecilkan(file, maks) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const scale = Math.min(1, maks / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 2.5e6) return file;
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally { bitmap.close(); }
  return new Promise(resolve => canvas.toBlob(resolve, file.type === 'image/png' ? 'image/png' : 'image/jpeg', .92));
}

/* ---------- Warna ---------- */
function gWarna(box) {
  box.innerHTML = `<div class="pnl"><div class="row between" style="margin-bottom:12px"><span class="small mute">${D.warna.length} warna · klik kotak warna untuk mengubah</span><button type="button" class="btn sm pri" id="wxT">${ic('plus')} Tambah warna</button></div><div class="sxw" id="wxL"></div></div>`;
  $('#wxL').innerHTML = D.warna.map((c, i) => `<div class="sxs" data-i="${i}"><input type="color" value="${c}" data-a="c" aria-label="Warna ${i + 1}"><input class="inp" value="${c}" maxlength="7" data-a="h" aria-label="Kode warna ${i + 1}"><div class="row">${tombol('up', 'prev', 'Geser kiri')}${tombol('dn', 'next', 'Geser kanan')}${tombol('rm', 'trash', 'Hapus', 'red')}</div></div>`).join('');
  $('#wxT').onclick = () => { D.warna.push('#ff8fb8'); tandai('warna'); gWarna(box); };
  const L = $('#wxL');
  L.oninput = (e) => { const r = e.target.closest('[data-i]'); if (!r) return; const i = +r.dataset.i, v = e.target.value.trim();
    if (e.target.dataset.a === 'c') { D.warna[i] = v; $('[data-a=h]', r).value = v; tandai('warna'); }
    if (e.target.dataset.a === 'h' && /^#[0-9a-f]{6}$/i.test(v)) { D.warna[i] = v.toLowerCase(); $('[data-a=c]', r).value = v; tandai('warna'); } };
  L.onclick = (e) => { const b = e.target.closest('button[data-a]'), r = e.target.closest('[data-i]'); if (!b || !r) return; const i = +r.dataset.i;
    if (b.dataset.a === 'rm') { if (D.warna.length < 2) return toast('Minimal satu warna'); D.warna.splice(i, 1); } else if (!geser(D.warna, i, b.dataset.a === 'up' ? -1 : 1)) return;
    tandai('warna'); gWarna(box); };
}

/* ---------- Efek ---------- */
const FX = [['brightness', 'Kecerahan', .5, 1.6, .01, 1], ['contrast', 'Kontras', .5, 1.8, .01, 1], ['saturate', 'Saturasi', 0, 2.2, .01, 1], ['sepia', 'Sepia', 0, 1, .01, 0], ['grayscale', 'Hitam putih', 0, 1, .01, 0], ['hue-rotate', 'Geser warna (derajat)', -180, 180, 1, 0], ['blur', 'Blur (px)', 0, 3, .1, 0]];
const urai = (css = '') => Object.fromEntries(FX.map(([k, , , , , d]) => { const m = new RegExp(k + '\\(([-\\d.]+)').exec(css); return [k, m ? +m[1] : d]; }));
const rakit = (v) => FX.filter(([k, , , , , d]) => +v[k] !== d).map(([k]) => k === 'hue-rotate' ? `${k}(${v[k]}deg)` : k === 'blur' ? `${k}(${v[k]}px)` : `${k}(${v[k]})`).join(' ') || 'none';
const CONTOH = '/assets/demo/kamu-1.jpg';
const pratinjau = (f) => `<span class="sxf"><img src="${CONTOH}" alt="" style="filter:${f.css === 'none' ? 'none' : esc(f.css)}">${f.tint ? `<i style="background:${esc(f.tint[0])};opacity:${+f.tint[1]};mix-blend-mode:${esc(f.tint[2])}"></i>` : ''}${f.vig ? `<i style="background:radial-gradient(circle,transparent 45%,rgba(0,0,0,${+f.vig}) 100%)"></i>` : ''}</span>`;
function gEfek(box) {
  box.innerHTML = `<div class="pnl"><div class="row between" style="margin-bottom:12px"><span class="small mute">${D.efek.length} efek · "Asli" selalu ada</span><button type="button" class="btn sm pri" id="exT">${ic('plus')} Tambah efek</button></div><div class="sxl" id="exL"></div></div>`;
  $('#exL').innerHTML = D.efek.map((f, i) => `<div class="sxr ${f.off ? 'off' : ''}" data-i="${i}"><div class="sxt">${pratinjau(f)}</div><input class="inp" value="${esc(f.name)}" maxlength="30" data-a="nm" aria-label="Nama efek">
<span class="small mute sxk" title="${esc(f.css)}">${esc(f.css === 'none' ? 'Tanpa filter' : f.css)}</span>
<label class="chk sm"><input type="checkbox" data-a="on" ${f.off ? '' : 'checked'} ${f.id === 'none' ? 'disabled' : ''}> Tampil</label>
<div class="row">${tombol('up', 'up', 'Naikkan')}${tombol('dn', 'down', 'Turunkan')}${f.id === 'none' ? '' : tombol('ed', 'edit', 'Atur efek') + tombol('rm', 'trash', 'Hapus', 'red')}</div></div>`).join('');
  $('#exT').onclick = () => aturEfek(null, box);
  baris($('#exL'), D.efek, 'efek', () => gEfek(box), (f, a) => { if (a === 'ed') aturEfek(f, box); });
}
function aturEfek(f, box) {
  const baru = !f; f = f ? salin(f) : { id: id('e'), name: 'Efek baru', css: 'none' };
  const v = urai(f.css), t = f.tint || ['#ff8fb8', 0, 'soft-light'];
  const m = modal(`<h3>${baru ? 'Tambah efek' : 'Atur efek'}</h3><div class="sxe"><div id="eP"></div><div class="col" style="gap:6px">
<label class="f">Nama</label><input class="inp" id="eN" maxlength="30" value="${esc(f.name)}">
${FX.map(([k, n, a, b, s]) => `<label class="f sxv">${n} <b data-o="${k}">${v[k]}</b></label><input type="range" class="rng" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${v[k]}">`).join('')}
<label class="f sxv">Lapisan warna <b data-o="ta">${t[1]}</b></label><div class="row"><input type="color" id="eTc" value="${t[0]}" aria-label="Warna lapisan"><input type="range" class="rng" id="eTa" min="0" max=".6" step=".01" value="${t[1]}" style="flex:1"><select class="sel" id="eTm" aria-label="Mode lapisan">${['soft-light', 'overlay', 'multiply', 'screen', 'color'].map((x) => `<option ${x === t[2] ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
<label class="f sxv">Vinyet (tepi gelap) <b data-o="vig">${f.vig || 0}</b></label><input type="range" class="rng" id="eV" min="0" max=".7" step=".01" value="${f.vig || 0}">
<label class="f sxv">Bintik film <b data-o="gr">${f.grain || 0}</b></label><input type="range" class="rng" id="eG" min="0" max=".3" step=".01" value="${f.grain || 0}">
</div></div><div class="row jc" style="margin-top:14px"><button class="btn sm" data-close>Batal</button><button class="btn sm pri" id="eOk">${baru ? 'Tambah' : 'Pakai'}</button></div>`);
  m.box.style.maxWidth = '720px';
  const baca = () => { $$('[data-k]', m.box).forEach((r) => { v[r.dataset.k] = +r.value; $(`[data-o="${r.dataset.k}"]`, m.box).textContent = r.value; });
    f.css = rakit(v); const ta = +$('#eTa', m.box).value; if (ta > 0) f.tint = [$('#eTc', m.box).value, ta, $('#eTm', m.box).value]; else delete f.tint;
    const vg = +$('#eV', m.box).value, gr = +$('#eG', m.box).value; if (vg) f.vig = vg; else delete f.vig; if (gr) f.grain = gr; else delete f.grain;
    $('[data-o=ta]', m.box).textContent = ta; $('[data-o=vig]', m.box).textContent = vg; $('[data-o=gr]', m.box).textContent = gr; $('#eP', m.box).innerHTML = pratinjau(f); };
  m.box.oninput = baca; m.box.onchange = baca; baca();
  $('#eOk', m.box).onclick = () => { f.name = $('#eN', m.box).value.trim().slice(0, 30) || 'Efek'; if (baru) D.efek.push(f); else { const i = D.efek.findIndex((x) => x.id === f.id); if (i >= 0) D.efek[i] = { ...f, ...(D.efek[i].off ? { off: true } : {}) }; } m.close(); tandai('efek'); gEfek(box); };
}

/* ---------- Stiker ---------- */
function gStiker(box) {
  box.innerHTML = `<div class="row between" style="margin-bottom:12px"><span class="small mute">${D.stiker.length} grup stiker</span><button type="button" class="btn sm pri" id="sxT">${ic('plus')} Tambah grup</button></div><div class="col" id="sxL" style="gap:12px"></div>`;
  $('#sxL').innerHTML = D.stiker.map((g, i) => `<div class="pnl sxg" data-i="${i}" style="margin:0"><div class="row between"><input class="inp" value="${esc(g.nama)}" maxlength="24" data-a="nm" aria-label="Nama grup" style="max-width:260px;font-weight:700"><div class="row">${tombol('up', 'up', 'Naikkan')}${tombol('dn', 'down', 'Turunkan')}${tombol('rm', 'trash', 'Hapus grup', 'red')}</div></div>
<label class="f">Emoji (ketik atau tempel, tanpa spasi)</label><input class="inp sxem" value="${esc(g.isi)}" data-a="isi" aria-label="Emoji grup ${esc(g.nama)}">
<label class="f">Stiker gambar</label><div class="sxi">${g.gambar.map((u, j) => `<span><img src="${esc(u)}" alt=""><button type="button" data-a="hg" data-j="${j}" aria-label="Hapus stiker">${ic('x')}</button></span>`).join('')}<label class="sxa" title="Upload stiker PNG">${ic('plus')}<input type="file" data-a="ug" accept="image/png,image/webp" multiple hidden></label></div></div>`).join('');
  $('#sxT').onclick = () => { D.stiker.push({ nama: 'Grup baru', isi: '', gambar: [] }); tandai('stiker'); gStiker(box); };
  const L = $('#sxL');
  L.oninput = (e) => { const r = e.target.closest('[data-i]'); if (!r) return; const g = D.stiker[+r.dataset.i]; if (e.target.dataset.a === 'nm') g.nama = e.target.value.slice(0, 24); if (e.target.dataset.a === 'isi') g.isi = e.target.value.replace(/\s+/g, ''); tandai('stiker'); };
  L.onchange = async (e) => { if (e.target.dataset.a !== 'ug') return; const g = D.stiker[+e.target.closest('[data-i]').dataset.i], fs = [...e.target.files]; if (!fs.length) return; toast('Mengunggah…');
    try { for (const f of fs) g.gambar.push(await upload(await kecilkan(f, 600), 'stiker')); tandai('stiker'); gStiker(box); toast('Stiker ditambahkan. Klik Simpan'); } catch { toast('Upload gagal'); } };
  L.onclick = async (e) => { const b = e.target.closest('button[data-a]'), r = e.target.closest('[data-i]'); if (!b || !r) return; const i = +r.dataset.i, a = b.dataset.a;
    if (a === 'hg') { D.stiker[i].gambar.splice(+b.dataset.j, 1); }
    else if (a === 'rm') { if (!(await confirmBox('Hapus grup "' + D.stiker[i].nama + '"?', 'Semua stiker di grup ini ikut hilang setelah disimpan.', 'Hapus'))) return; D.stiker.splice(i, 1); }
    else if (!geser(D.stiker, i, a === 'up' ? -1 : 1)) return;
    tandai('stiker'); gStiker(box); };
}

const GB = { timer: gTimer, latar: gLatar, warna: gWarna, efek: gEfek, stiker: gStiker };
function gambar(g) { GB[g]($('#sx-' + g)); }

/* ---------- Iklan ---------- */
function iklan() {
  const k = ctx.cur().iklan || {};
  $('#ikA').checked = !!k.aktif; $('#ikJ').value = k.judul || ''; $('#ikL').value = k.link || ''; $('#ikD').value = k.detik || 5;
  const v = $('#ikV'); v.classList.toggle('hide', !k.gambar); if (k.gambar) v.src = k.gambar;
}
function pasangIklan() {
  let hapusG = false;
  $('#ikH').onclick = () => { hapusG = true; $('#ikV').classList.add('hide'); $('#ikG').value = ''; };
  $('#ikG').onchange = (e) => { const f = e.target.files[0]; if (f) { hapusG = false; const v = $('#ikV'); v.src = URL.createObjectURL(f); v.classList.remove('hide'); } };
  $('#ikF').onsubmit = async (e) => { e.preventDefault(); const b = e.target.querySelector('button.pri'); b.disabled = true;
    try { const lama = ctx.cur().iklan || {}; let gambar = hapusG ? '' : lama.gambar || ''; const f = $('#ikG').files[0]; if (f) gambar = await upload(await kecilkan(f, 1600), 'iklan');
      const iklan = { aktif: $('#ikA').checked, judul: $('#ikJ').value.trim(), link: $('#ikL').value.trim(), detik: Math.max(3, Math.min(30, +$('#ikD').value || 5)), gambar };
      const ok = await ctx.simpan({ iklan }); if (ok) { ctx.cur().iklan = iklan; $('#ikG').value = ''; hapusG = false; } toast(ok ? 'Iklan tersimpan' : 'Gagal menyimpan'); }
    catch { toast('Upload gagal'); } b.disabled = false; };
}

export function pasangSesi(c) {
  ctx = c; buatSeksi(); pasangIklan();
  window.addEventListener('beforeunload', (e) => { if (Object.values(ubah).some(Boolean)) { e.preventDefault(); e.returnValue = ''; } });
}
export function bukaSesi(s) {
  if (s === 'iklan') return iklan();
  const g = MENU[s]?.[2]; if (!g) return;
  if (!ubah[g]) { const s0 = ctx.cur().sesi || {}; for (const k of KUNCI[g]) D[k] = salin(s0[k] ?? BAWAAN[k]); }
  gambar(g);
}
export const ringkasSesi = (cur) => { const s = cur.sesi || {}, m = s.timerAktif ? (s.menit ?? BAWAAN.menit) : 0, n = (s.efek || BAWAAN.efek).filter((f) => !f.off).length, b = (s.latar || BAWAAN.latar).filter((x) => !x.off).length, st = (s.stiker || BAWAAN.stiker).length;
  return `Timer ${m ? m + ' menit' : 'tanpa batas'}, ${n} efek, ${b} background, ${st} grup stiker`; };
