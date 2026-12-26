import { $, $$, el, esc, toast, modal, confirmBox, copyText, shareSheet, download, flowHeader, LANGKAH, canvasBlob, loadImg, fileToDataURL, qs, sleep, gallery, sementara, pageUrl, CFG } from './common.js';
import { STRIPS, INSTANTS, FILTERS, PATTERNS, COLORS, STICKERS, stripById, instantById, filterById, renderStrip, renderInstant, lembar4R, drawCover, drawPhoto, skalaMaks, stamp } from './frames.js';
import { muat, renderKustom, akses, hakSaya, pakaiJatah as pakaiPaket, statusHdGratis, pakaiHdGratis, tawarPaket, beliAddon, paketCfg, setelanPublik, masaTeks, catat, jumlahFoto, framePakai, kirimGaleri, gambarQR } from './frameku.js';
import { BACKDROPS, loadSegmenter, composite, gambarLatar, potongSubjek, gambarKomposit } from './latar.js';
import { muatSetelan } from './setelan.js';
import { pakaiJatah, SESI, muatSesi, siapLatar, muatGambar, mulaiSesi, resetSesi, pasangTimer } from './sesi.js';
import { upload, putItem } from './awan.js';
import { ic } from './ikon.js';
import { showFreeAd } from './adsense.js';
muatSetelan();

let sess = JSON.parse(sessionStorage.getItem('kb_sess') || 'null') || { mode: 'solo' };
const joinCode = (qs('kode') || '').toUpperCase();
if (joinCode) sess = { mode: joinCode.length === 8 ? 'squad' : 'duo', code: joinCode, host: false, kind: 'strip', style: 'polos' };
if (!sess.kind) { sess.kind = 'strip'; sess.style = 'polos'; }
sess.auto ??= true;
const hitung = () => SESI.hitungAwal || SESI.hitung[0] || 3;
const multi = sess.mode !== 'solo';
const gantian = () => multi && sess.couple === 'gantian';
const S = { mirror: true, zoom: 1, filter: 'none', latar: 'none', flash: true, shots: [], busy: false, opt: { bg: '#fffafc', pattern: 'none', caption: '', showDate: true, loc: '', stickers: [], strokes: [] }, date: new Date() };
let sharedDateText;
let fimg = null; const muatFrame = async () => { if (sess.kind === 'kustom' && sess.frame) try { fimg = await muat(sess.frame); } catch { toast('Frame gagal dimuat'); } try { panel(); } catch { } };
muatFrame();
$('#flow').outerHTML = flowHeader(4, 'gaya');
$$('[data-ic]').forEach((e) => e.insertAdjacentHTML('afterbegin', ic(e.dataset.ic) + ' '));
function langkah(n) {
  const h = $('.flow'); if (!h) return;
  $('.pl b', h).textContent = LANGKAH[n - 1]; $('.pl span', h).textContent = `Langkah ${n} dari ${LANGKAH.length}`;
  $('.prog', h).setAttribute('aria-label', `Langkah ${n} dari ${LANGKAH.length}`); $$('.pb i', h).forEach((x, i) => x.classList.toggle('on', i < n));
}
const need = () => sess.kind === 'kustom' ? jumlahFoto(sess.frame) : (sess.kind === 'strip' ? stripById(sess.style).n : instantById(sess.style).n);

/* ---------- kamera lokal -> kanvas (zoom, cermin, latar) ---------- */
const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true;
const PW = 1280, PH = 960, HW = 1920; // pratinjau/Live 1280×960, jepretan sampai 1920×1440
const me = document.createElement('canvas'); me.width = PW; me.height = PH; const mctx = me.getContext('2d');
const raw = document.createElement('canvas'); raw.width = PW; raw.height = PH; const rctx = raw.getContext('2d');
let camOn = false, room = null, outStream = null;
let cameraZoom = null, changingZoom = false;

async function setZoom(value, notify = true) {
  if (changingZoom) return;
  const buttons = $$('#zoom button');
  changingZoom = true;
  buttons.forEach(button => { button.disabled = true; });
  try {
    const camera = cameraZoom;
    if (camera && value === .5 && camera.range?.min <= .5 && camera.range.max >= .5 && camera.normal != null) {
      try {
        await camera.track.applyConstraints({
          ...camera.constraints,
          advanced: [...(camera.constraints.advanced || []), { zoom: .5 }],
        });
        camera.wide = Math.abs(camera.track.getSettings().zoom - .5) < .05;
      } catch { camera.wide = false; }
    } else if (camera?.normal != null && camera.track.getSettings().zoom !== camera.normal) {
      await camera.track.applyConstraints({
        ...camera.constraints,
        advanced: [...(camera.constraints.advanced || []), { zoom: camera.normal }],
      });
      if (Math.abs(camera.track.getSettings().zoom - camera.normal) >= .05) throw new Error('zoom');
      camera.wide = false;
    }
    S.zoom = value;
    if (notify && value === .5 && !camera?.wide) {
      toast(dlText('Memakai bidang terlebar yang tersedia di kamera ini.', 'Using the widest view available on this camera.'));
    }
  } catch {
    toast(dlText('Zoom kamera gagal diubah. Coba lagi.', 'Could not change camera zoom. Try again.'));
  } finally {
    changingZoom = false;
    buttons.forEach(button => {
      button.disabled = false;
      const selected = Number(button.dataset.z) === S.zoom;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }
}
function bingkai(g, W, H) { // potong video 4:3 + zoom + cermin
  const vw = vid.videoWidth, vh = vid.videoHeight;
  if (S.zoom === .5 && !cameraZoom?.wide) {
    const scale = Math.min(W / vw, H / vh), w = vw * scale, h = vh * scale;
    g.save();
    g.fillStyle = '#17131a';
    g.fillRect(0, 0, W, H);
    if (S.mirror) { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(vid, (W - w) / 2, (H - h) / 2, w, h);
    g.restore();
    return;
  }
  const s = Math.max(W / vw, H / vh) * Math.max(1, S.zoom), sw = W / s, sh = H / s;
  g.save(); if (S.mirror) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(vid, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H); g.restore();
}
function jepretHD() { // jepretan langsung dari kamera di resolusi asli (maks. 1920×1440)
  const vw = vid.videoWidth, vh = vid.videoHeight; if (!vw || !vh) return me;
  const W = Math.max(PW, Math.min(HW, Math.round(Math.min(vw, vh * 4 / 3) / Math.max(1, S.zoom)))), H = Math.round(W * 3 / 4);
  const r = document.createElement('canvas'); r.width = W; r.height = H; bingkai(r.getContext('2d'), W, H);
  if (S.latar === 'none') return r;
  const c = document.createElement('canvas'); c.width = W; c.height = H; composite(c.getContext('2d'), r, S.latar, performance.now()); return c;
}
let lastFrame = 0, editorOpen = false;
function loop(t) {
  const interval = editorOpen && !kr ? 250 : 32;
  if (camOn && vid.readyState >= 2 && t - lastFrame >= interval) {
    lastFrame = t;
    bingkai(rctx, PW, PH);
    if (S.latar === 'none') mctx.drawImage(raw, 0, 0); else composite(mctx, raw, S.latar, t);
    if (kr && multi) gambarLiveSumber();
  }
  if (document.hidden) setTimeout(() => loop(performance.now()), 40);
  else requestAnimationFrame(loop);
}
async function startCam() {
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    const [track] = st.getVideoTracks();
    cameraZoom = { track, range: track.getCapabilities?.()?.zoom, normal: track.getSettings().zoom,
      constraints: track.getConstraints?.() || {}, wide: false };
    vid.srcObject = st; await vid.play();
    if (S.zoom === .5) await setZoom(.5, false);
    camOn = true; $('#msg').classList.add('hide'); tombol();
    outStream = me.captureStream(30); room?.setStream(outStream);
  } catch (e) {
    const nf = e.name === 'NotFoundError' || e.name === 'OverconstrainedError';
    $('#msg').innerHTML = `<div><h2>${nf ? 'Kamera tidak ditemukan' : 'Akses kamera ditolak'}</h2><p>${nf ? 'Tidak ada kamera yang terdeteksi di perangkat ini. Sambungkan kamera lalu coba lagi, atau pakai foto dari galeri.' : 'Izinkan kamera lewat ikon gembok di bilah alamat, lalu coba lagi.'}</p><button class="btn yel" id="enable">Ulangi</button> <button class="btn" id="up2">Pakai foto</button></div>`;
    $('#enable').onclick = startCam; $('#up2').onclick = () => $('#file').click();
  }
}
$('#enable').onclick = startCam; requestAnimationFrame(loop);

/* ---------- ubin peserta ---------- */
const tilesEl = $('#tiles'); const remoteVids = new Map();
let lastTiles = '';
function putarTeman(v) {
  if (v.srcObject?.getVideoTracks().some(t => t.readyState === 'live')) v.play().catch(() => {});
}
function pasangTeman(v, stream) {
  if (stream && v.srcObject !== stream) v.srcObject = stream;
  putarTeman(v);
}
function layout() {
  const peers = multi && room ? room.peers : [{ id: 'me' }]; const cap = multi ? (sess.cap || peers.length) : 1;
  const tilesKey = `${cap}:${peers.map(p => p.id).join(',')}`;
  if (tilesKey === lastTiles) {
    for (const p of peers) if (p.id !== room?.id) { const v = remoteVids.get(p.id); if (v) pasangTeman(v, room?.remote(p.id)); }
    return;
  }
  lastTiles = tilesKey;
  tilesEl.className = 'tiles n' + Math.max(cap, peers.length); tilesEl.innerHTML = '';
  for (let i = 0; i < Math.max(cap, peers.length); i++) {
    const p = peers[i]; const t = el('<div class="tile"></div>');
    if (!p) { t.classList.add('wait'); t.textContent = 'Nunggu yang lain join…'; }
    else if (!multi || !room || p.id === room.id) { t.append(me); if (multi) t.insertAdjacentHTML('beforeend', '<span class="nm">Kamu</span>'); }
    else { let v = remoteVids.get(p.id); if (!v) { v = document.createElement('video'); v.autoplay = true; v.playsInline = true; v.muted = true; v.addEventListener('loadedmetadata', () => putarTeman(v)); remoteVids.set(p.id, v); } pasangTeman(v, room.remote(p.id)); t.append(v); putarTeman(v); t.insertAdjacentHTML('beforeend', `<span class="nm">Teman ${i + 1}</span>`); }
    tilesEl.append(t);
  }
  $('#who').textContent = multi && room ? `${room.peers.length} dari ${sess.cap || '?'} orang udah join` : '';
}
function sources() { // urutan konsisten di semua peserta
  if (!multi || !room) return [me]; return room.peers.map((p) => (p.id === room.id ? me : remoteVids.get(p.id))).filter(Boolean);
}
function slotRects(n, W, H) {
  return n === 1 ? [[0, 0, W, H]] : n === 2 ? [[0, 0, W / 2, H], [W / 2, 0, W / 2, H]] : n === 3 ? [[0, 0, W / 3, H], [W / 3, 0, W / 3, H], [W * 2 / 3, 0, W / 3, H]] : [[0, 0, W / 2, H / 2], [W / 2, 0, W / 2, H / 2], [0, H / 2, W / 2, H / 2], [W / 2, H / 2, W / 2, H / 2]];
}
function grab(i = 0) {
  let src = sources(); if (gantian()) src = [src[i % src.length]]; const n = src.length;
  if (n === 1 && src[0] === me) return jepretHD();
  const W = HW, H = W * 3 / 4, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const rects = slotRects(n, W, H);
  src.slice(0, 4).forEach((s, i) => drawCover(g, s === me ? jepretHD() : s, ...rects[i])); return c;
}

/* ---------- kontrol ---------- */
const lengkap = () => S.shots.length >= need();
const pilihan = () => (S.ulang != null && S.ulang < S.shots.length ? S.ulang : S.shots.length - 1);
const badge = (ulang = null) => {
  const n = need(); let t = ulang != null ? `Ulang foto ${ulang + 1} dari ${n}` : lengkap() ? `${n} dari ${n} foto beres` : `Foto ${S.shots.length + 1} dari ${n}`;
  const k = ulang ?? S.shots.length;
  if (gantian() && room && room.peers.length > 1 && (ulang != null || !lengkap())) t += room.peers[k % room.peers.length]?.id === room.id ? ' · giliran kamu' : ' · giliran temanmu';
  $('#badge').textContent = t;
};
const mediaReady = () => !multi || (room?.peers.length >= 2 && room.peers.every(p =>
  p.id === room.id ? camOn : (remoteVids.get(p.id)?.readyState || 0) >= 2));
function tombol() {
  const full = lengkap(), sh = $('#shoot');
  sh.classList.toggle('hide', full); sh.disabled = S.busy || (!camOn && sess.src !== 'upload');
  $('#retakeOne').disabled = S.busy || !S.shots.length || !camOn;
  $('#retakeMobile').disabled = $('#retakeOne').disabled;
  $('#done').disabled = S.busy || !full;
  if (multi) updateEditReadiness();
}
// Frame di panel kiri, terisi tiap jepret. Nomor di bawahnya buat milih foto yang mau di-retake.
function gambarFrame(shots, scale, filter = S.filter) {
  if (sess.kind === 'kustom') return fimg ? renderKustom(sess.frame, fimg, shots, { filter, scale }) : null;
  if (sess.kind === 'strip') return renderStrip(sess.style, shots, { filter, date: S.date, dateText: sharedDateText, scale });
  return renderInstant(sess.style, shots, { ...S.opt, stickers: [], strokes: [], filter, date: S.date, dateText: sharedDateText, scale });
}
function dobel(c) { // strip 2R -> pratinjau lembar 4R (2 strip berdampingan)
  const d = document.createElement('canvas'); d.width = c.width * 2; d.height = c.height; const g = d.getContext('2d');
  g.drawImage(c, 0, 0); g.drawImage(c, c.width, 0); return d;
}
function panel() {
  const n = need(), box = $('#fprev'); if (!box) return;
  $('#fcnt').textContent = `${Math.min(S.shots.length, n)} dari ${n}`;
  try { const sc = sess.kind === 'strip' ? .5 : sess.kind === 'kustom' ? Math.min(1, 900 / Math.max(sess.frame.w, sess.frame.h)) : .45, c = gambarFrame(S.shots, sc); if (c) box.replaceChildren(sess.kind === 'strip' ? dobel(c) : c); } catch { }
  const th = $('#fthumbs'), sel = pilihan(); th.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const b = el(`<button type="button" class="${S.shots[i] && i === sel ? 'on' : ''}" aria-label="Foto ${i + 1}" aria-pressed="${i === sel}"><span>${i + 1}</span></button>`);
    if (S.shots[i]) { const t = document.createElement('canvas'); t.width = 100; t.height = 75; try { drawCover(t.getContext('2d'), S.shots[i], 0, 0, 100, 75); } catch { } b.prepend(t); b.onclick = () => { S.ulang = i; panel(); }; } else b.disabled = true;
    th.append(b);
  }
  $('#fhint').textContent = S.shots.length ? `Retake bakal ngulang foto ${sel + 1}. Tap nomor lain buat ganti.` : 'Habis foto, tap nomornya buat milih yang mau di-retake.';
}

$('#bMirror').onclick = () => { S.mirror = !S.mirror; $('#bMirror').innerHTML = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M8 7 3 12l5 5z"/><path d="m16 7 5 5-5 5z"/></svg> ' + (S.mirror ? 'Mirror' : 'No mirror'); $('#bMirror').classList.toggle('yel', S.mirror); };
function applyFx() { const f = filterById(S.filter); tilesEl.style.filter = f.css; const fx = $('#fx'); fx.style.background = f.tint ? f.tint[0] : 'none'; fx.style.opacity = f.tint ? f.tint[1] : 0; fx.style.mixBlendMode = f.tint ? f.tint[2] : 'normal'; }
function chips(box, items, cur, on) { box.innerHTML = ''; for (const it of items) { const b = el(`<button class="chip ${it.id === cur() ? 'on' : ''}">${esc(it.name)}</button>`); b.onclick = () => { on(it.id); $$('.chip', box).forEach((x) => x.classList.toggle('on', x === b)); }; box.append(b); } }
const pakaiLatar = async (id) => { if (id !== 'none') { toast('Nyiapin latar…'); try { await Promise.all([loadSegmenter(), siapLatar(id)]); } catch { toast('Latar ini belum bisa dipakai di browser ini'); return false; } } S.latar = id; isiKontrol(); return true; };
/* ---------- background: preview hasil tiap latar pakai kamera sekarang ---------- */
const latarNama = (id) => (BACKDROPS.find((b) => b.id === id) || BACKDROPS[0] || { name: 'Tanpa' }).name;
function gambarPreview(cv, id) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.fillStyle = '#f3e3ea'; g.fillRect(0, 0, W, H);
  if (id === 'blur') { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#d9c4cf'); gr.addColorStop(1, '#f6e7ee'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.filter = 'blur(6px)'; }
  else gambarLatar(g, id, W, H);
  g.filter = 'none'; g.fillStyle = 'rgba(61,31,51,.5)'; g.beginPath(); g.arc(W / 2, H * .42, H * .16, 0, 7); g.fill(); g.beginPath(); g.ellipse(W / 2, H * 1.02, W * .26, H * .4, 0, 0, 7); g.fill();
}
function isiKontrol() {
  const nm = $('#lNm'); if (nm) nm.textContent = latarNama(S.latar);
  const sw = $('#lSw'); if (sw) gambarPreview(sw, S.latar);
}
async function bukaLatar() {
  const m = modal(`<div class="lhd"><div><h3>Background</h3><p class="mute small" data-latar-status>Menyiapkan cuplikan kamera untuk semua background…</p></div><div class="lnav"><button type="button" data-g="-1" aria-label="Geser ke kiri">&#8249;</button><button type="button" data-g="1" aria-label="Geser ke kanan">&#8250;</button></div></div>
<div class="lpv" id="lpv" role="listbox" aria-label="Pilihan background"></div><div class="row jc" style="margin-top:6px"><button class="btn pri" data-close>Selesai</button></div>`);
  m.box.classList.add('lbox');
  const box = $('#lpv', m.box), cards = [];
  const status = $('[data-latar-status]', m.box);
  const lebar = 320, tinggi = 240;
  const label = (b, on) => esc(b.name) + (on ? '<em>Dipakai</em>' : b.paket && b.paket !== 'free'
    ? '<em>' + (b.paket === 'eksklusif' ? 'Eksklusif' : 'Premium') + '</em>' : '');
  let selecting = false;
  for (const b of BACKDROPS) {
    const c = el(`<button type="button" class="lpc ${b.id === S.latar ? 'on' : ''}" role="option" aria-selected="${b.id === S.latar}"><canvas width="${lebar}" height="${tinggi}" aria-hidden="true"></canvas><span>${label(b, b.id === S.latar)}</span></button>`);
    c.onclick = async () => {
      if (selecting || b.id === S.latar) return;
      selecting = true;
      try {
        if (b.paket && b.paket !== 'free') {
          const h = await hakSaya();
          const rank = { free: 0, premium: 1, eksklusif: 2, admin: 2, kode: 2 };
          if ((rank[h.paket] ?? 0) < (rank[b.paket] ?? 0)) {
            await tawarPaket({ judul: 'Background khusus paket ' + (b.paket === 'eksklusif' ? 'Eksklusif' : 'Premium'), fokus: b.paket });
            return;
          }
        }
        if (!(await pakaiLatar(b.id))) return;
        cards.forEach(([x, bb]) => {
          const on = bb.id === b.id;
          x.classList.toggle('on', on);
          x.setAttribute('aria-selected', on);
          x.querySelector('span').innerHTML = label(bb, on);
        });
      } finally { selecting = false; }
    };
    box.append(c); cards.push([c, b]);
    if (!b.url) gambarPreview(c.querySelector('canvas'), b.id);
  }
  $$('[data-g]', m.box).forEach((b) => b.onclick = () => box.scrollBy({ left: +b.dataset.g * box.clientWidth * .8, behavior: 'smooth' }));
  // Satu cuplikan dan satu segmentasi per buka menu. Gunakan hasilnya di semua kartu.
  const cuplikan = document.createElement('canvas');
  cuplikan.width = lebar;
  cuplikan.height = tinggi;
  const kameraSiap = () => camOn && vid.readyState >= 2 && vid.videoWidth > 0;
  for (let tunggu = 0; m.box.isConnected && !kameraSiap() && tunggu < 20; tunggu++) await sleep(150);
  if (!m.box.isConnected) return;
  let subjek = null;
  if (kameraSiap()) {
    bingkai(cuplikan.getContext('2d'), lebar, tinggi);
    for (const [kartu, latar] of cards) {
      if (latar.id === 'none') kartu.querySelector('canvas').getContext('2d').drawImage(cuplikan, 0, 0);
    }
    try {
      await loadSegmenter();
      if (!m.box.isConnected) return;
      subjek = potongSubjek(cuplikan, performance.now(), document.createElement('canvas'));
    } catch { /* Tetap tampilkan contoh latar saat segmentasi gagal. */ }
  }
  if (!m.box.isConnected) return;
  status.textContent = subjek ? 'Semua preview memakai cuplikan kamera yang sama.'
    : 'Preview kamera belum tersedia. Contoh background tetap bisa dilihat.';
  async function gambarKartu([kartu, latar]) {
    if (latar.url) {
      try { await siapLatar(latar.id); } catch { return; }
    }
    if (!kartu.isConnected || latar.id === 'none') return;
    const cv = kartu.querySelector('canvas');
    if (subjek) gambarKomposit(cv.getContext('2d'), cuplikan, latar.id, subjek);
    else gambarPreview(cv, latar.id);
  }
  const unggahan = [];
  for (const kartu of cards) {
    if (kartu[1].url) unggahan.push(kartu);
    else gambarKartu(kartu);
  }
  for (let i = 0; m.box.isConnected && i < unggahan.length; i += 4) {
    await Promise.all(unggahan.slice(i, i + 4).map(gambarKartu));
  }
}
isiKontrol(); muatSesi().then(isiKontrol);
/* ---------- timer sesi (dari pilih frame sampai foto kelar) ---------- */
mulaiSesi();
const waktuHabis = async () => {
  if (!$('#camView') || $('#camView').classList.contains('hide')) return;
  while (S.busy) await sleep(300);
  if (S.shots.length && S.shots.length < need()) { const n = S.shots.length; while (S.shots.length < need()) S.shots.push(S.shots[S.shots.length % n]); toast('Waktunya habis, fotomu langsung kita jadiin');
    if (multi) { tombol(); panel(); return; }
    return showResult(); }
  if (S.shots.length >= need()) {
    if (multi) { tombol(); return; }
    toast('Waktunya habis, lanjut ke edit'); return showResult();
  }
  $('#shoot').disabled = true;
  const d = modal(`<h3>Waktu sesimu habis</h3><p class="mute">Sesi foto dibatasi ${SESI.menit} menit dari pilih frame. Pilih frame lagi buat mulai sesi baru, ya.</p><div class="row jc"><button class="btn pri" id="tmB">Mulai sesi baru</button></div>`, { closable: false });
  $('#tmB', d.box).onclick = async () => { resetSesi(); await room?.leave(); location.href = 'gaya'; };
};
const tmr = pasangTimer(waktuHabis);
$('#bLatar').onclick = () => bukaLatar().catch(() => toast('Preview background gagal dibuka'));
$$('#zoom button').forEach(button => button.onclick = () => setZoom(Number(button.dataset.z)));
$('#bFlash').onclick = () => { S.flash = !S.flash; $('#bFlash').style.background = S.flash ? 'var(--acc2)' : ''; toast(S.flash ? 'Kilat layar nyala' : 'Kilat layar mati'); }; $('#bFlash').style.background = 'var(--acc2)';
$('#file').onchange = async (e) => {
  const fs = [...e.target.files].slice(0, need()); if (!fs.length) return; if (multi) return toast('Galeri cuma bisa dipakai di mode Sendirian');
  S.shots = []; for (const f of fs) S.shots.push(await loadImg(await fileToDataURL(f))); while (S.shots.length < need()) S.shots.push(S.shots[S.shots.length % fs.length]);
  S.date = new Date(); klip = []; proSesi = false; dihitung = false; showResult(); e.target.value = '';
};
$('.flow a.sq').onclick = async (e) => {
  e.preventDefault();
  if (!$('#resView').classList.contains('hide')) {
    if (!$('#cetakV').classList.contains('hide')) return toCetak(false);
    return confirmRetake();
  }
  if (S.shots.length || multi) { if (!(await confirmBox('Yakin mau udahan?', 'Foto yang belum di-download bakal hilang, lho.', 'Udahan', 'Lanjut foto'))) return; }
  await room?.leave(); location.href = 'gaya';
};

/* ---------- sesi foto ---------- */
// Bunyi shutter dibikin langsung pakai Web Audio, jadi nggak perlu file suara.
let ac = null;
const audioSiap = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { } suaraSiap(); };
// Hitung mundur diucapkan dalam bahasa Inggris pakai suara bawaan browser.
const tts = window.speechSynthesis; let suara = null, ttsSiap = false;
const pilihSuara = () => { const v = tts?.getVoices() || [], en = v.filter((x) => /^en[-_]/i.test(x.lang)); suara = en.find((x) => /en[-_]US/i.test(x.lang) && /google|samantha|aria|jenny|natural/i.test(x.name)) || en.find((x) => /en[-_]US/i.test(x.lang)) || en[0] || null; };
if (tts) { pilihSuara(); tts.addEventListener?.('voiceschanged', pilihSuara); }
function suaraSiap() { if (!tts || ttsSiap) return; ttsSiap = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; tts.speak(u); } catch { } }
function sebut(k) {
  if (tts) { try { tts.cancel(); const u = new SpeechSynthesisUtterance(String(k)); u.lang = suara?.lang || 'en-US'; if (suara) u.voice = suara; u.rate = 1.05; u.pitch = 1; u.volume = 1; tts.speak(u); return; } catch { } }
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.value = k > 1 ? 880 : 1320; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .15); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .16);
}
function cekrek() {
  if (!ac) return; const t0 = ac.currentTime;
  const klik = (at, dur, gain, freq) => {
    const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8; g.gain.value = gain;
    src.connect(f).connect(g).connect(ac.destination); src.start(t0 + at);
  };
  // Cekrek DSLR: klik tirai buka, hentakan cermin, klik tirai tutup, sisa getar bodi.
  const out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.connect(ac.destination);
  const bising = (at, dur, gain, freq, q, tipe = 'bandpass', kurva = 4) => {
    const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, kurva);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = b; f.type = tipe; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
    src.connect(f).connect(g).connect(out); src.start(t0 + at);
  };
  const dentum = (at, f0, f1, dur, gain) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0 + at); o.frequency.exponentialRampToValueAtTime(f1, t0 + at + dur);
    g.gain.setValueAtTime(gain, t0 + at); g.gain.exponentialRampToValueAtTime(.001, t0 + at + dur);
    o.connect(g).connect(out); o.start(t0 + at); o.stop(t0 + at + dur + .02);
  };
  bising(0, .03, 1.5, 4500, 1.3); dentum(0, 190, 60, .1, 1); bising(.008, .08, .8, 1300, .7, 'lowpass', 3);
  bising(.1, .035, 1.3, 3800, 1.2); dentum(.1, 160, 55, .09, .8); bising(.11, .16, .35, 900, .6, 'lowpass', 2);
}
// Live: klip pendek ~2,5 detik di tiap jepretan, nanti diputar di dalam frame.
let klip = [], kr = null, kc = [], liveCanvas = null, liveStream = null, liveIndex = 0;
const KMIME = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
function gambarLiveSumber() {
  if (!liveCanvas) return;
  const W = liveCanvas.width, H = liveCanvas.height, g = liveCanvas.getContext('2d');
  let src = sources();
  if (gantian() && src.length) src = [src[liveIndex % src.length]];
  const n = Math.min(src.length, 4);
  const rects = slotRects(n, W, H);
  g.fillStyle = '#2a1422'; g.fillRect(0, 0, W, H);
  src.slice(0, 4).forEach((s, i) => {
    if (s instanceof HTMLVideoElement && s.readyState < 2) return;
    try { drawCover(g, s, ...rects[i]); } catch { /* video teman belum siap */ }
  });
}
function klipMulai(i) {
  if (kr || !outStream || !window.MediaRecorder) return;
  kc = [];
  try {
    liveIndex = i;
    if (multi) {
      liveCanvas = document.createElement('canvas'); liveCanvas.width = PW; liveCanvas.height = PH;
      gambarLiveSumber(); liveStream = liveCanvas.captureStream(30);
    }
    kr = new MediaRecorder(liveStream || outStream, { ...(KMIME ? { mimeType: KMIME } : {}), videoBitsPerSecond: 4e6 });
    kr.ondataavailable = (e) => e.data.size && kc.push(e.data); kr.start();
  } catch { kr = null; liveStream?.getTracks().forEach(t => t.stop()); liveStream = liveCanvas = null; }
}
const klipStop = () => new Promise((res) => {
  if (!kr) return res(null); const r = kr; kr = null;
  r.onstop = () => { liveStream?.getTracks().forEach(t => t.stop()); liveStream = liveCanvas = null; res(kc.length ? new Blob(kc, { type: r.mimeType || 'video/webm' }) : null); };
  try { r.stop(); } catch { liveStream?.getTracks().forEach(t => t.stop()); liveStream = liveCanvas = null; res(null); }
});
async function jepret(i, timer) {
  const epoch = photoEpoch;
  for (let k = timer; k > 0 && epoch === photoEpoch; k--) { $('#count').textContent = k; sebut(k); if (k === Math.min(timer, 2)) klipMulai(i); await sleep(1000); }
  if (epoch !== photoEpoch) { $('#count').textContent = ''; await klipStop(); return false; }
  klipMulai(i); $('#count').textContent = '';
  if (S.flash) { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  cekrek(); await sleep(60);
  if (epoch !== photoEpoch) { await klipStop(); return false; }
  const captured = mediaReady();
  if (captured) S.shots[i] = grab(i);
  else toast('Video teman terputus. Tunggu tersambung lalu coba lagi.');
  S.ulang = null; panel();
  await sleep(450);
  const clip = await klipStop();
  if (epoch !== photoEpoch) return false;
  if (captured) { klip[i] = clip; liveCache = null; }
  if (sess.host && lengkap()) {
    for (const [peer, request] of pendingPhotoPeers) sendSharedPhotos(peer, request);
    pendingPhotoPeers.clear();
  }
  return captured;
}
let dihitung = false, proSesi = false;
// one = true: satu foto per tekan (ritme manual)
async function runSession(timer, one = false) {
  if (S.busy) return; S.busy = true;
  if (!one || lengkap()) { S.shots = []; klip = []; liveCache = null; S.ulang = null; dihitung = false; proSesi = false; panel(); }
  tombol(); S.date = new Date();
  do {
    badge();
    if (!(await jepret(S.shots.length, timer))) break;
    await sleep(350);
  } while (!one && !lengkap());
  S.busy = false; badge(); tombol(); panel();
  if (lengkap()) toast(multi ? 'Fotonya lengkap. Retake atau tekan Siap edit.' : 'Fotonya lengkap. Retake yang kurang sreg, atau tekan Selesai');
}
async function ulangFoto(i, timer) {
  if (S.busy || i < 0 || i >= S.shots.length) return; S.busy = true; S.ulang = i; tombol(); badge(i);
  await jepret(i, timer); S.busy = false; badge(); tombol(); panel();
}
$('#shoot').onclick = () => {
  audioSiap(); const timer = hitung(), one = !sess.auto;
  if (multi) {
    if (!mediaReady()) return toast('Tunggu sampai video teman tersambung');
    const round = crypto.randomUUID();
    resetEditReadiness(round);
    room.send({ t: 'go', timer, one, round });
  }
  runSession(timer, one);
};
$('#retakeOne').onclick = () => {
  audioSiap(); const i = pilihan(), timer = hitung();
  if (multi && !mediaReady()) return toast('Tunggu sampai video teman tersambung');
  if (multi && room) {
    const round = crypto.randomUUID();
    resetEditReadiness(round);
    room.send({ t: 'ulang', i, timer, round });
  }
  ulangFoto(i, timer);
};
$('#done').onclick = () => {
  if (!lengkap() || S.busy) return;
  if (multi) toggleEditReadiness();
  else showResult();
};

/* ---------- kesiapan edit bersama ---------- */
let editRound = 'initial', wantsEdit = false, savingReadiness = false, openingRound = null;

function resetEditReadiness(round) {
  editRound = round;
  wantsEdit = false;
  openingRound = null;
}

function updateEditReadiness() {
  const button = $('#done');
  const card = $('#editReadiness');
  const peers = room?.peers || [];
  const host = peers.find(peer => peer.host);
  const ready = peers.filter(peer => peer.readyForEdit === editRound);
  const canJoin = !!host && peers.length >= 2 && peers.some(peer => peer.id === room.id);
  const opened = canJoin && host.editOpenedRound === editRound;
  const canConfirm = canJoin && lengkap() && !S.busy;
  const updating = canConfirm && savingReadiness;
  const label = updating ? dlText('Menyimpan…', 'Saving…') : wantsEdit ?
    dlText('Batal siap', 'Cancel ready') : dlText('Siap edit', 'Ready to edit');
  if (button.textContent !== label) button.textContent = label;
  button.disabled = !canConfirm || savingReadiness || (opened && wantsEdit);
  if (button.getAttribute('aria-pressed') !== String(wantsEdit)) button.setAttribute('aria-pressed', String(wantsEdit));

  const showStatus = !editorOpen && !!room && (lengkap() || ready.length > 0);
  card.classList.toggle('hide', !showStatus);
  if (!showStatus) return;
  const summary = !host ? dlText('Host terputus. Tunggu host kembali.', 'Waiting for the host to reconnect.') :
    peers.length < 2 ? dlText('Tunggu teman masuk ke sesi.', 'Wait for a friend to join.') :
    dlText(`${ready.length} dari ${peers.length} siap edit`, `${ready.length} of ${peers.length} ready to edit`);
  const status = $('#editReadinessStatus');
  if (status.textContent !== summary) status.textContent = summary;
  const list = peers.map((peer, index) => {
    const name = peer.id === room.id ? dlText('Kamu', 'You') : dlText(`Teman ${index + 1}`, `Friend ${index + 1}`);
    const isReady = ready.includes(peer);
    const state = isReady ? dlText('Siap', 'Ready') : dlText('Belum siap', 'Not ready');
    return `<li class="${isReady ? 'is-ready' : ''}">${name} · ${state}</li>`;
  }).join('');
  const roster = $('#editReadinessPeers');
  if (roster.dataset.list !== list) { roster.dataset.list = list; roster.innerHTML = list; }

  if (opened && canConfirm && wantsEdit && ready.length === peers.length) {
    if (!editChoice && !editMode) { tmr.stop(); chooseEdit(); }
  } else if (!opened && sess.host && canConfirm && wantsEdit && !savingReadiness && ready.length === peers.length && openingRound !== editRound) {
    openReadyEditor(editRound);
  }
}

async function toggleEditReadiness() {
  if ($('#done').disabled) return;
  const round = editRound;
  const previous = wantsEdit;
  wantsEdit = !wantsEdit;
  savingReadiness = true;
  updateEditReadiness();
  try {
    if (await room.update({ readyForEdit: wantsEdit ? round : null }) !== 'ok') throw new Error('presence');
  } catch {
    if (editRound === round) wantsEdit = previous;
    toast(dlText('Status siap gagal dikirim. Coba lagi.', 'Could not send your ready status. Try again.'));
  } finally {
    savingReadiness = false;
    updateEditReadiness();
  }
}

async function openReadyEditor(round) {
  openingRound = round;
  try {
    if (await room.update({ editOpenedRound: round }) !== 'ok') throw new Error('presence');
  } catch {
    if (openingRound === round) openingRound = null;
    toast(dlText('Editor belum bisa dibuka. Coba batal siap, lalu siap lagi.', 'Could not open the editor. Cancel ready, then try again.'));
  }
}

/* ---------- hasil ---------- */
let outCanvas, previewCanvas, previewBase, outputScale, raf = 0, outputDirty = true;
let editMode = null, editChoice = null, sharedEdit = null, sharedPhotos = null;
let editTimer = 0, editSignature = '', editRevision = 0, sentFromSignature = '';
let photoRequest = null, photoRetry = 0, photoEpoch = 0;
const pendingPhotoPeers = new Map();
const sharedPhotoCache = new Map();
const activePhotoSends = new Set();
const pendingPhotoRetries = new Map();
const editShots = () => editMode === 'shared' && sharedPhotos ? sharedPhotos : S.shots;

function resetSharedEdit() {
  clearTimeout(editTimer);
  editTimer = 0;
  sentFromSignature = '';
  clearTimeout(photoRetry);
  editChoice?.close();
  editChoice = null;
  editMode = sharedEdit = sharedPhotos = photoRequest = null;
  sharedDateText = undefined;
  editSignature = '';
  editRevision = 0;
  photoEpoch++;
  pendingPhotoPeers.clear();
  sharedPhotoCache.clear();
  activePhotoSends.clear();
  pendingPhotoRetries.clear();
}

function chooseEdit() {
  editChoice = modal(`<h3>Pilih cara edit</h3><p class="mute">Edit bareng agar perubahan terlihat oleh teman yang ikut, atau buat versi fotomu sendiri.</p>
<div class="row jc"><button class="btn pri" id="editTogether">Edit bareng</button><button class="btn" id="editAlone">Edit sendiri</button></div>`, { closable: false });
  const choose = mode => {
    editChoice.close();
    editChoice = null;
    editMode = mode;
    if (mode === 'shared') S.filter = 'none';
    showResult();
  };
  $('#editTogether', editChoice.box).onclick = () => choose('shared');
  $('#editAlone', editChoice.box).onclick = () => choose('solo');
}

function packEdit() {
  const { stickers, ...options } = S.opt;
  return { filter: S.filter, options: { ...options, stickers: stickers.map(sticker => {
    sticker.id ||= crypto.randomUUID();
    const { img, w, ...data } = sticker;
    return data;
  }) } };
}

function shareEdit() {
  if (editMode !== 'shared' || !sharedPhotos || !room) return;
  clearTimeout(editTimer);
  editTimer = setTimeout(() => {
    editTimer = 0;
    const data = packEdit();
    const signature = JSON.stringify(data);
    if (signature === editSignature) return;
    sentFromSignature = editSignature;
    editSignature = signature;
    sharedEdit = { t: 'edit-state', rev: ++editRevision, from: room.id, data: JSON.parse(signature) };
    room.send(sharedEdit);
  }, 180);
}

function applySharedEdit(update, localChanges) {
  if (editMode !== 'shared' || !sharedPhotos || !outCanvas || !update) return;
  const remote = update.data;
  const { filter, options } = localChanges || remote;
  const existing = new Map(S.opt.stickers.map(sticker => [sticker.id, sticker]));
  const stickers = options.stickers.map(data => {
    const sticker = existing.get(data.id) || {};
    if (sticker.url !== data.url) delete sticker.img;
    Object.assign(sticker, data);
    if (data.url && !sticker.img && SESI.stiker.some(group => group.gambar.includes(data.url))) {
      muatGambar(data.url).then(img => {
        if (sticker.url !== data.url || !S.opt.stickers.includes(sticker)) return;
        sticker.img = img;
        compose(false);
      }).catch(() => {});
    }
    return sticker;
  });
  const { bg, pattern, caption, showDate, loc, strokes } = options;
  const baseChanged = filter !== S.filter || (sess.kind === 'instant' &&
    (bg !== S.opt.bg || pattern !== S.opt.pattern || caption !== S.opt.caption || showDate !== S.opt.showDate || loc !== S.opt.loc));
  Object.assign(S.opt, { bg, pattern, caption, showDate, loc, strokes: structuredClone(strokes), stickers });
  S.filter = filter;
  if (!stickers.includes(S.sel)) S.sel = null;
  if (!stickers.includes(txEdit)) txEdit = null;
  editSignature = JSON.stringify(remote);
  if (baseChanged) render(false); else compose(false);
  if (localChanges) shareEdit();
  $$('#rF [data-f]').forEach(button => {
    const selected = button.dataset.f === S.filter;
    button.classList.toggle('on', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  for (const [selector, value] of [['#cap', caption], ['#loc', loc]]) {
    const field = $(selector);
    if (field && document.activeElement !== field) field.value = value;
  }
  if ($('#sd')) $('#sd').checked = showDate;
}

function receiveEdit(message) {
  const { rev, from } = message;
  let { data } = message;
  if (!Number.isSafeInteger(rev) || rev < 1 || !FILTERS.some(filter => filter.id === data?.filter) ||
      !Array.isArray(data.options?.stickers) || !Array.isArray(data.options.strokes)) return;
  if (sharedEdit && (rev < sharedEdit.rev || (rev === sharedEdit.rev && from <= sharedEdit.from))) return;
  data = { ...data, options: { ...data.options, stickers: data.options.stickers.map(({ w, ...sticker }, index) => ({
    ...sticker, id: sticker.id || `${from}-${index}`,
  })) } };
  message = { ...message, data };
  let merged;
  const collision = sharedEdit?.from === room.id && rev === sharedEdit.rev;
  const baseline = collision ? sentFromSignature : editSignature;
  if ((editTimer || collision) && baseline && sharedPhotos) {
    const previous = JSON.parse(baseline);
    const current = packEdit();
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const stickers = new Map(data.options.stickers.map(sticker => [sticker.id, sticker]));
    const before = new Map(previous.options.stickers.map(sticker => [sticker.id, sticker]));
    const now = new Map(current.options.stickers.map(sticker => [sticker.id, sticker]));
    for (const [id, sticker] of now) {
      if (!same(sticker, before.get(id)) && (!collision || same(stickers.get(id), before.get(id)))) stickers.set(id, sticker);
    }
    for (const [id, sticker] of before) {
      if (!now.has(id) && (!collision || same(stickers.get(id), sticker))) stickers.delete(id);
    }
    const options = { ...data.options, stickers: [...stickers.values()] };
    for (const key of ['bg', 'pattern', 'caption', 'showDate', 'loc', 'strokes']) {
      if (!same(current.options[key], previous.options[key]) &&
          (!collision || same(data.options[key], previous.options[key]))) options[key] = current.options[key];
    }
    const filter = current.filter !== previous.filter && (!collision || data.filter === previous.filter) ?
      current.filter : data.filter;
    merged = { filter, options };
  }
  clearTimeout(editTimer);
  editTimer = 0;
  editRevision = Math.max(rev, editRevision);
  sharedEdit = message;
  applySharedEdit(message, merged);
}

// Host supplies the same stills to all shared editors. Photos stay within the live room.
const PHOTO_CHUNK = 48_000;
let nextPhotoChunk = 0;
function sharedPhotoJpeg(shot, index) {
  if (!sharedPhotoCache.has(index)) {
    const encode = async () => {
      const scale = Math.min(1, 1600 / Math.max(shot.width, shot.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(shot.width * scale);
      canvas.height = Math.round(shot.height * scale);
      canvas.getContext('2d').drawImage(shot, 0, 0, canvas.width, canvas.height);
      try {
        const blob = await canvasBlob(canvas, 'image/jpeg', .8);
        if (!blob) throw new Error('Foto bersama gagal disiapkan');
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
      } finally {
        canvas.width = canvas.height = 0;
      }
    };
    sharedPhotoCache.set(index, encode().catch(error => {
      sharedPhotoCache.delete(index);
      throw error;
    }));
  }
  return sharedPhotoCache.get(index);
}
async function sendSharedPhotos(to, request) {
  if (!lengkap()) { pendingPhotoPeers.set(to, request); return; }
  if (activePhotoSends.has(to)) { pendingPhotoRetries.set(to, request); return; }
  activePhotoSends.add(to);
  const epoch = photoEpoch;
  const dateText = stamp(S.date);
  try {
    for (const [index, shot] of S.shots.entries()) {
      if (epoch !== photoEpoch) return;
      const jpeg = await sharedPhotoJpeg(shot, index);
      const total = Math.ceil(jpeg.length / PHOTO_CHUNK);
      for (let part = 0; part < total; part++) {
        if (epoch !== photoEpoch) return;
        // Leave room for edit messages and WebRTC signalling on the same channel.
        const now = performance.now();
        const sendAt = Math.max(now, nextPhotoChunk);
        nextPhotoChunk = sendAt + 50;
        if (sendAt > now) await sleep(sendAt - now);
        if (epoch !== photoEpoch) return;
        const status = await room.send({ t: 'edit-photo', to, request, index, part, total, dateText, jpeg: jpeg.slice(part * PHOTO_CHUNK, (part + 1) * PHOTO_CHUNK) });
        if (status !== 'ok') return;
      }
    }
    if (sharedEdit) room.send({ ...sharedEdit, to });
  } catch {
    // The guest retries if a transfer is interrupted.
  } finally {
    activePhotoSends.delete(to);
    const retry = pendingPhotoRetries.get(to);
    pendingPhotoRetries.delete(to);
    if (retry && epoch === photoEpoch) sendSharedPhotos(to, retry);
  }
}

function retrySharedPhotos() {
  clearTimeout(photoRetry);
  photoRetry = setTimeout(() => {
    if (!photoRequest || sharedPhotos || editMode !== 'shared') return;
    if (Date.now() >= photoRequest.deadline) return editFallback();
    const host = room?.peers.find(peer => peer.host);
    if (host) room.send({ t: 'edit-request', to: host.id, request: photoRequest.id });
    retrySharedPhotos();
  }, 8_000);
}

async function receivePhoto(message) {
  const request = photoRequest;
  const { index, part, total, dateText, jpeg } = message;
  if (!request || request.id !== message.request || !Number.isInteger(index) || index < 0 || index >= need() ||
      !Number.isInteger(total) || total < 1 || total > 150 || !Number.isInteger(part) || part < 0 || part >= total ||
      typeof jpeg !== 'string' || jpeg.length > PHOTO_CHUNK || typeof dateText !== 'string' || dateText.length > 80) return;
  const pieces = request.chunks[index] ||= new Map();
  if (pieces.has(part)) return;
  pieces.set(part, jpeg);
  retrySharedPhotos();
  if (pieces.size !== total || request.photos[index]) return;
  const src = Array.from({ length: total }, (_, i) => pieces.get(i)).join('');
  if (!/^data:image\/jpeg;base64,/.test(src)) return;
  const img = await loadImg(src).catch(() => null);
  if (request !== photoRequest) return;
  if (!img) { request.chunks[index] = null; return; }
  request.photos[index] = img;
  if (request.photos.filter(Boolean).length !== need()) return;
  clearTimeout(photoRetry);
  sharedPhotos = request.photos;
  photoRequest = null;
  sharedDateText = dateText;
  editSignature = JSON.stringify(packEdit());
  $('#sharedStatus').textContent = 'Edit bareng aktif';
  $('#tools').inert = false;
  $('#next').disabled = false;
  render();
  applySharedEdit(sharedEdit);
  saveToDeviceGallery(previewCanvas, 'image/jpeg');
}

async function startSharedEdit() {
  const status = $('#sharedStatus');
  $('#tools').inert = true;
  $('#next').disabled = true;
  if (sess.host) {
    const photos = S.shots.slice();
    if (photos.length === need()) {
      sharedPhotos = photos;
      sharedDateText = stamp(S.date);
      editSignature = JSON.stringify(packEdit());
      status.textContent = 'Edit bareng aktif';
      $('#tools').inert = false;
      $('#next').disabled = false;
      render();
      applySharedEdit(sharedEdit);
      saveToDeviceGallery(previewCanvas, 'image/jpeg');
      return;
    }
  } else {
    photoRequest = { id: crypto.randomUUID(), chunks: [], photos: [], deadline: Date.now() + 90_000 };
    const host = room.peers.find(p => p.host);
    if (host) room.send({ t: 'edit-request', to: host.id, request: photoRequest.id });
    retrySharedPhotos();
    return;
  }
  editFallback();
}

function editFallback() {
  if (editMode !== 'shared' || sharedPhotos) return;
  photoRequest = null;
  $('#sharedStatus').textContent = 'Foto bersama belum diterima.';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn sm';
  button.textContent = 'Edit sendiri';
  button.onclick = () => {
    editMode = 'solo';
    $('#tools').inert = false;
    $('#next').disabled = false;
    $('#sharedStatus').remove();
    saveToDeviceGallery(previewCanvas, 'image/jpeg');
  };
  $('#sharedStatus').append(' ', button);
}
const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const TFONT = [{ id: 'Bricolage Grotesque', name: 'Tegas', w: '800' }, { id: 'Kalam', name: 'Tulisan tangan', w: '700' }, { id: 'Gochi Hand', name: 'Santai', w: '400' }, { id: 'Newsreader', name: 'Klasik', w: 'italic 400' }, { id: 'Shadows Into Light', name: 'Tipis', w: '400' }, { id: 'Indie Flower', name: 'Imut', w: '400' }];
const TF = (id) => TFONT.find((f) => f.id === id) || TFONT[0];
const fontTx = (k, s = k.s) => `${TF(k.f).w} ${s}px "${k.f}", sans-serif`;
const gelap = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) < 140; };
let txEdit = null;
let stickerHud = null;
function updateStickerHud() {
  const k = S.sel, host = $('#pv');
  if (!stickerHud || !k || !S.opt.stickers.includes(k) || !outCanvas || !host) {
    if (stickerHud) stickerHud.hidden = true;
    return;
  }
  const rect = previewCanvas.getBoundingClientRect(), parent = host.getBoundingClientRect();
  if (!rect.width || !rect.height) { stickerHud.hidden = true; return; }
  const sx = rect.width / outCanvas.width, sy = rect.height / outCanvas.height;
  const ratio = k.img ? k.img.naturalHeight / k.img.naturalWidth || 1 : 1;
  const width = k.t != null ? (k.w || k.s) + k.s * .25 : k.img ? k.s * (ratio > 1 ? 1 / ratio : 1) : k.s;
  const height = k.t != null ? k.s * 1.25 : k.img ? width * ratio : k.s;
  const minBox = matchMedia('(max-width:520px)').matches ? 72 : 52;
  const angle = (k.r || 0) * Math.PI / 180;
  const rotatedWidth = Math.abs(width * Math.cos(angle)) + Math.abs(height * Math.sin(angle));
  const rotatedHeight = Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle));
  const edge = matchMedia('(max-width:520px)').matches ? 24 : 18;
  const bw = Math.min(rect.width - edge * 2, Math.max(minBox, rotatedWidth * sx + 8));
  const bh = Math.min(rect.height - edge * 2, Math.max(minBox, rotatedHeight * sy + 8));
  const cx = Math.max(edge + bw / 2, Math.min(rect.width - edge - bw / 2, k.x * sx));
  const cy = Math.max(edge + bh / 2, Math.min(rect.height - edge - bh / 2, k.y * sy));
  stickerHud.style.left = `${rect.left - parent.left + cx - bw / 2}px`;
  stickerHud.style.top = `${rect.top - parent.top + cy - bh / 2}px`;
  stickerHud.style.width = `${bw}px`;
  stickerHud.style.height = `${bh}px`;
  stickerHud.hidden = false;
}
addEventListener('resize', updateStickerHud, {passive: true});
function setupStickerHud() {
  stickerHud = el(`<div class="sticker-hud" role="group" aria-label="${dlText('Atur stiker atau teks', 'Adjust sticker or text')}" hidden>
    <button type="button" data-sticker-action="delete" aria-label="${dlText('Hapus', 'Delete')}" title="${dlText('Hapus', 'Delete')}">${ic('x')}</button>
    <button type="button" data-sticker-action="rotate" aria-label="${dlText('Putar 15 derajat', 'Rotate 15 degrees')}" title="${dlText('Putar 15 derajat', 'Rotate 15 degrees')}">${ic('rotate')}</button>
    <button type="button" data-sticker-action="duplicate" aria-label="${dlText('Duplikat', 'Duplicate')}" title="${dlText('Duplikat', 'Duplicate')}">${ic('copy')}</button>
    <button type="button" data-sticker-action="resize" aria-label="${dlText('Ubah ukuran', 'Resize')}" title="${dlText('Ubah ukuran', 'Resize')}">${ic('max')}</button>
  </div>`);
  stickerHud.addEventListener('pointerdown', e => e.stopPropagation());
  stickerHud.addEventListener('click', e => {
    const action = e.target.closest('[data-sticker-action]')?.dataset.stickerAction;
    const k = S.sel;
    if (!action || !k || !S.opt.stickers.includes(k) || action === 'resize') return;
    if (action === 'delete') {
      S.opt.stickers.splice(S.opt.stickers.indexOf(k), 1);
      pilihStiker(null);
      compose();
    } else if (action === 'duplicate') {
      const copy = {...k, id: crypto.randomUUID(), x: Math.min(outCanvas.width, k.x + outCanvas.width * .04), y: Math.min(outCanvas.height, k.y + outCanvas.height * .04)};
      S.opt.stickers.push(copy);
      pilihStiker(copy);
      compose();
    } else if (action === 'rotate') {
      k.r = ((k.r || 0) + 15) % 360;
      compose();
    }
  });
  const resize = stickerHud.querySelector('[data-sticker-action="resize"]');
  resize.onpointerdown = e => {
    const k = S.sel;
    if (!k || !S.opt.stickers.includes(k)) return;
    e.preventDefault(); e.stopPropagation();
    resize.setPointerCapture(e.pointerId);
    const startX = e.clientX, startY = e.clientY, startSize = k.s;
    resize.onpointermove = move => {
      if (!resize.hasPointerCapture(move.pointerId)) return;
      const factor = outCanvas.width / previewCanvas.getBoundingClientRect().width;
      const delta = ((move.clientX - startX) + (move.clientY - startY)) * factor * .7;
      const max = outCanvas.width * (k.t != null ? .25 : .45);
      k.s = Math.round(Math.max(outCanvas.width * .03, Math.min(max, startSize + delta)));
      const slider = $(k.t != null ? '#txs' : '#sz');
      if (slider) { slider.value = Math.round(k.s / outCanvas.width * 100); $(k.t != null ? '#txsv' : '#szv').textContent = slider.value + '%'; }
      recompose();
    };
    resize.onpointerup = resize.onpointercancel = () => { resize.onpointermove = resize.onpointerup = resize.onpointercancel = null; };
  };
}
function render(sync = true) {
  const [width, height] = sess.kind === 'kustom' ? [sess.frame.w, sess.frame.h] :
    sess.kind === 'strip' ? [600, 1800] : [1200, 1500];
  outputScale = sess.kind === 'strip' ? 3 : skalaMaks(width, height);
  const limit = matchMedia('(max-width:860px)').matches ? 1100 : 1600;
  previewBase = gambarFrame(editShots(), Math.min(outputScale, limit / Math.max(width, height)));
  if (!previewBase) return;
  const outputWidth = Math.round(width * outputScale), outputHeight = Math.round(height * outputScale);
  if (!outCanvas || outCanvas.width !== outputWidth || outCanvas.height !== outputHeight) {
    outCanvas = document.createElement('canvas');
    outCanvas.width = outputWidth; outCanvas.height = outputHeight;
  }
  if (!previewCanvas || previewCanvas.width !== previewBase.width || previewCanvas.height !== previewBase.height) {
    previewCanvas = document.createElement('canvas');
    previewCanvas.width = previewBase.width;
    previewCanvas.height = previewBase.height;
    bindCanvas(previewCanvas);
    setupStickerHud();
    $('#pv').replaceChildren(previewCanvas, stickerHud);
  }
  outputDirty = true;
  compose(sync);
}
function compose(sync = true) { // foto dasar + coretan + stiker
  daftarTx();
  if (!previewCanvas || !previewBase) return;
  const c = previewCanvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, previewCanvas.width, previewCanvas.height); c.drawImage(previewBase, 0, 0);
  lapisan(c, previewCanvas.width / outCanvas.width, previewCanvas.height / outCanvas.height);
  outputDirty = true;
  previewCanvas.style.touchAction = S.drawing || S.opt.stickers.length ? 'none' : '';
  updateStickerHud();
  refreshResultPreview();
  if (sync) shareEdit();
}
function ensureOutput() {
  if (!outputDirty) return outCanvas;
  const c = outCanvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
  const fullFrame = gambarFrame(editShots(), outputScale);
  c.clearRect(0, 0, outCanvas.width, outCanvas.height); c.drawImage(fullFrame, 0, 0);
  fullFrame.width = fullFrame.height = 0;
  lapisan(c);
  outputDirty = false;
  return outCanvas;
}
function lapisan(c, k = 1, ky = k) {
  c.save(); c.scale(k, ky); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const k of S.opt.strokes) { c.strokeStyle = k.c; c.lineWidth = k.w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); k.p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (k.p.length === 1) c.lineTo(k.p[0][0] + .1, k.p[0][1]); c.stroke(); }
  for (const item of S.opt.stickers) {
    c.save(); c.translate(item.x, item.y); c.rotate((item.r || 0) * Math.PI / 180);
    if (item.t != null) {
      c.font = fontTx(item); item.w = c.measureText(item.t).width;
      if (item.o) { c.lineJoin = 'round'; c.lineWidth = item.s * .16; c.strokeStyle = gelap(item.c) ? '#fffdf8' : '#1d1320'; c.strokeText(item.t, 0, 0); }
      c.fillStyle = item.c; c.fillText(item.t, 0, 0);
    } else if (item.img) {
      const ratio = item.img.naturalHeight / item.img.naturalWidth || 1, w = item.s * (ratio > 1 ? 1 / ratio : 1), h = w * ratio;
      c.drawImage(item.img, -w / 2, -h / 2, w, h);
    } else if (item.e) { c.font = `${item.s}px ${EMO}`; c.fillText(item.e, 0, 0); }
    c.restore();
  }
  c.restore();
}
const recompose = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; compose(); }); };
const pilihStiker = (k) => {
  S.sel = k;
  const tx = k?.t != null, r = $(tx ? '#txs' : '#sz');
  if (r && k) { r.value = Math.round(k.s / outCanvas.width * 100); $(tx ? '#txsv' : '#szv').textContent = r.value + '%'; }
  if (tx) {
    S.txF = k.f; S.txC = k.c; S.txO = k.o;
    $$('#txF .chip').forEach((button, index) => button.classList.toggle('on', TFONT[index].id === k.f));
    $$('#txC .sw').forEach(button => button.classList.toggle('on', button.dataset.color === k.c));
    if ($('#txO')) $('#txO').checked = !!k.o;
  }
  txEdit = tx ? k : null;
  daftarTx(); updateStickerHud();
};
// Daftar teks di panel Teks: tap buat edit langsung, tombol silang buat hapus.
let txSig = '';
const XI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
function daftarTx() {
  const box = $('#txL'); if (!box) return;
  const L = S.opt.stickers.map((k, i) => [k, i]).filter(([k]) => k.t != null), on = txEdit;
  const sig = L.map(([k, i]) => i + (k === on ? '*' : ':' + k.t)).join('|'); if (sig === txSig) return; txSig = sig;
  $('#txLh').classList.toggle('hide', !L.length);
  box.innerHTML = L.map(([k, i]) => `<div class="txi${k === on ? ' on' : ''}">${k === on ? `<input class="inp" data-e="${i}" maxlength="40" value="${esc(k.t)}" aria-label="Edit teks">` : `<button type="button" class="txb" data-s="${i}">${esc(k.t)}</button>`}<button type="button" class="txx" data-x="${i}" aria-label="Hapus teks ${esc(k.t)}" title="Hapus">${XI}</button></div>`).join('');
}
async function saveToDeviceGallery(canvas, type) {
  try {
    const blob = await canvasBlob(canvas, type, .9);
    if (blob) await gallery.add(blob, { kind: sess.kind, style: sess.style });
  } catch { }
}
async function showResult() {
  if (multi && !editMode) return;
  editorOpen = true;
  $('#camView').classList.add('hide'); $('#resView').classList.remove('hide'); tmr.stop(); resetSesi(); dipajang = false; langkah(5);
  if (!dihitung) { dihitung = true; catat('sesi'); if (localStorage.getItem('kb_login') === '1') { import('./akun.js').then((m) => m.sinkron(true)).catch(() => {}); } else pakaiJatah(); }
  if (sess.frame?.srv) framePakai(sess.frame.id); buildTools(); if (sess.kind === 'kustom' && !fimg) await muatFrame();
  if (sess.kind === 'kustom' && !fimg) { backToCam(true); return; }
  if (editMode !== 'shared' || !sess.host) render();
  window.scrollTo(0, 0);
  if (editMode === 'shared') {
    $('#tools').before(el('<p class="small mute" id="sharedStatus" role="status">Menyiapkan foto bersama…</p>'));
    startSharedEdit();
  } else saveToDeviceGallery(ensureOutput());
  if (document.fonts.status === 'loading') {
    const epoch = photoEpoch;
    document.fonts.ready.then(() => {
      if (epoch === photoEpoch && !$('#resView').classList.contains('hide')) render(false);
    });
  }
}
function backToCam(keepShots = false) {
  editorOpen = false;
  $('#sharedStatus')?.remove();
  $('#tools').inert = false;
  $('#next').disabled = false;
  lgSesi = false; proSesi = false; freeFullSesi = false; liveCache = null; dihitung = false;
  if (!keepShots) { S.shots = []; klip = []; }
  S.sel = null; txEdit = null;
  S.filter = 'none';
  Object.assign(S.opt, { bg: '#fffafc', pattern: 'none', caption: '', showDate: true, loc: '', stickers: [], strokes: [] });
  applyFx();
  resetSharedEdit();
  mulaiSesi(true); tmr.ulang(); toCetak(false); S.ulang = null;
  $('#resView').classList.add('hide'); $('#camView').classList.remove('hide');
  langkah(4); badge(); tombol(); panel(); window.scrollTo(0, 0);
}
async function confirmRetake() {
  if (!(await confirmBox('Ulang sesi foto?', 'Foto dan editan sesi ini akan terhapus. Kamu akan mulai memotret dari awal.', 'Ulang sesi', 'Tetap edit'))) return;
  if (multi && room) {
    const round = crypto.randomUUID();
    resetEditReadiness(round);
    room.send({ t: 'retake', round });
  }
  backToCam();
}
$('#retake').onclick = confirmRetake;
const fname = (ext = 'png') => `ohsnap-photobox-${Date.now()}.${ext}`;
const hasilAkhir = () => (sess.kind === 'strip' ? lembar4R(ensureOutput()) : ensureOutput());
// Standar mulai dari JPEG 80%. Turunkan kualitas dan ukuran hanya jika melampaui batas transfer.
async function jpegStandar(canvas) {
  const batas = 6 * 1024 * 1024;
  for (const kualitas of [.8, .64, .48]) {
    const blob = await canvasBlob(canvas, 'image/jpeg', kualitas);
    if (blob && blob.size <= batas) return blob;
  }
  const kecil = document.createElement('canvas');
  const ctx = kecil.getContext('2d');
  let skala = .75;
  while (skala > .04) {
    kecil.width = Math.max(1, Math.floor(canvas.width * skala));
    kecil.height = Math.max(1, Math.floor(canvas.height * skala));
    ctx.drawImage(canvas, 0, 0, kecil.width, kecil.height);
    const blob = await canvasBlob(kecil, 'image/jpeg', .8);
    if (blob && blob.size <= batas) return blob;
    skala *= .75;
  }
  throw new Error('Foto standar gagal disiapkan');
}
const sudahLogin = () => localStorage.getItem('kb_login') === '1';
// Akun mengambil foto lewat QR. Tamu mengunduh JPEG dan menyimpan salinan cloud.
async function unduhStandar() {
  const g = await gerbang(); if (!g) return; catat(g === 'pro' ? 'unduh_pro' : 'unduh');
  if (sudahLogin()) { pajang(); return bukaQr(); }
  let foto;
  try { foto = await jpegStandar(hasilAkhir()); }
  catch { return toast('Foto standar gagal disiapkan. Coba lagi.'); }
  download(foto, fname('jpg'));
  pajang(foto);
  toast('Foto diunduh. Lagi nyimpen salinan ke cloud…');
  const link = await simpanCloud(true, foto);
  toast(link ? 'Salinan tersimpan di cloud. Login untuk lihat di Gallery.' : 'File sudah diunduh, tapi salinan cloud gagal. Coba unduh lagi.', 5000);
}
const dlText = (id, en) => window.LDP?.lang === 'en' ? en : id;

// Render a small preview locally. Only the existing export flow spends quota.
async function previewLive(box) {
  const cv = $('#liveSample', box);
  const ctx = cv.getContext('2d');
  const ref = gambarFrame(editShots(), 1);
  const scale = Math.min(1, 360 / Math.max(ref.width, ref.height));
  cv.width = Math.round(ref.width * scale);
  cv.height = Math.round(ref.height * scale);
  ctx.drawImage(previewCanvas, 0, 0, cv.width, cv.height);
  const videos = await Promise.all(S.shots.map((_, i) => muatVideo(klip[i])));
  const clips = videos.filter(Boolean);
  let timer;
  function pause() {
    clearInterval(timer);
    clips.forEach(v => v.pause());
  }
  function dispose() {
    pause();
    clips.forEach(v => URL.revokeObjectURL(v.src));
    observer.disconnect();
  }
  const observer = new MutationObserver(() => { if (!box.isConnected) dispose(); });
  if (!box.isConnected) return dispose();
  observer.observe(document.body, { childList: true });
  if (!clips.length) {
    $('#liveStatus', box).textContent = dlText('Live gagal dimuat', 'Live preview unavailable');
    return dispose();
  }
  function draw() {
    const frame = gambarFrame(editShots().map((s, i) => videos[i]?.readyState >= 2 ? videos[i] : s), scale);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(frame, 0, 0, cv.width, cv.height);
    lapisan(ctx, cv.width / outCanvas.width);
  }
  const results = await Promise.allSettled(clips.map(v => v.play()));
  if (!box.isConnected) return dispose();
  if (results.every(r => r.status === 'rejected')) {
    $('#liveStatus', box).textContent = dlText('Browser memblokir putar otomatis.', 'Your browser blocked autoplay.');
    return dispose();
  }
  draw();
  timer = setInterval(draw, 80);
}

function menuSimpan() {
  const mobileResult = matchMedia('(max-width:860px) and (pointer:coarse)').matches;
  if (!mobileResult && $('#downloadAd').childElementCount) showFreeAd($('#downloadAd')).catch(() => {});
  const live = klip.some(Boolean) && !!window.MediaRecorder;
  const t = dlText;
  const lg = sudahLogin();
  const m = modal(`<header class="download-head">
<h3>${t('Unduh hasil foto','Download your photos')}</h3>
<button type="button" class="sq" data-close aria-label="${t('Tutup','Close')}">${ic('x')}</button>
<p class="small mute">${lg ? t('Ambil file lewat QR atau buka lagi dari Galeri akunmu.', 'Get your files with a QR code or reopen them from your Gallery.') : t('Unduh langsung ke perangkat ini. Salinan standar tersimpan 24 jam.', 'Download to this device. Standard copies are kept for 24 hours.')}</p>
</header>
<section class="download-live${live ? '' : ' is-unavailable'}" aria-labelledby="downloadLiveTitle">
${live ? `<canvas id="liveSample" width="120" height="150" aria-label="${t('Pratinjau video Live berbingkai','Framed Live video preview')}" role="img"></canvas>` : ''}
<div><h4 id="downloadLiveTitle">${ic('film')}Live Mode</h4>
<p class="small mute">${live ? t('Putar momen sebelum jepretan, lengkap dengan frame dan editanmu.', 'Replay the moments before each shot with your frame and edits.') : t('Live tersedia untuk jepretan kamera yang terekam selama sesi.', 'Live is available for camera shots recorded during the session.')}</p>
${live ? '<p class="small mute" id="liveStatus" role="status"></p>' : ''}
</div></section>
${mobileResult ? `<label class="pjg" for="pjgPopup"><input type="checkbox" id="pjgPopup" ${$('#pjg').checked ? 'checked' : ''}><span><b>${t('Boleh dipajang di web Oh Snap','Allow Oh Snap to feature my photo')}</b><small class="mute">${t('Pas kamu save, fotomu dikirim ke admin dulu. Tampil di beranda cuma kalau di-approve. Nggak mau? Hapus centangnya.','When you save, your photo goes to our admin first. It only appears on the homepage after approval. Uncheck to opt out.')}</small></span></label>` : ''}
<div class="dl-options">
<button type="button" class="dl-option" id="mS">${ic('download')}<span><b>${t('Foto standar','Standard photos')}</b><small>${t('JPEG maks. 6 MB. Paket Free menampilkan iklan.', 'JPEG up to 6 MB. The Free plan shows ads.')}</small></span><span class="dl-tag">${t('Gratis','Free')}</span></button>
<button type="button" class="dl-option dl-primary" id="mH">${ic('frame')}<span><b>${t('Buka semua file','Unlock all files')}</b><small>${t('Foto HD, jepretan asli, GIF, dan Live bila tersedia.', 'HD photos, original shots, GIF, and Live when available.')}</small><small id="fullAccessStatus">${!lg ? (!localStorage.getItem(HD_TRIAL) ? t('1x gratis tanpa login', '1 free download without signing in') : t('Login Google untuk 2x gratis lagi', 'Sign in with Google for 2 more free downloads')) : t('Cek jatah gratis akun…', 'Checking your free credits…')}</small><small id="livePlans"></small></span>${ic('arrow')}</button>
</div>
${mobileResult ? `<button type="button" class="dl-option dl-print" id="mPrint">${ic('printer')}<span><b>${t('Pesan cetak','Order a print')}</b><small>${t('Cetak di booth Oh Snap, bayar QRIS, lalu ambil di cabang pilihanmu.','Print at an Oh Snap booth, pay with QRIS, then collect at your chosen branch.')}</small></span>${ic('arrow')}</button>` : ''}
${lg ? '' : `<div class="dl-footer"><button type="button" class="btn sm flat" id="mL">${ic('qr')}${t('Masuk untuk akses QR','Sign in for QR access')}</button></div>`}
<div id="downloadAdPopup"></div>`);
  m.box.classList.add('download-dialog');
  if (mobileResult) {
    $('#pjgPopup', m.box).onchange = e => { $('#pjg').checked = e.target.checked; };
    $('#mPrint', m.box).onclick = () => { m.close(); $('#bBooth').click(); };
  }
  showFreeAd($('#downloadAdPopup', m.box)).catch(() => {});
  if (lg) hakSaya().then(h => h?.hd ? { paid: true } : statusHdGratis()).then(q => {
    const el = $('#fullAccessStatus', m.box);
    if (el) el.textContent = q.paid ? t('Paket lengkap aktif', 'Full access plan active') : q.sisa > 0 ? t(`${q.sisa}x unduhan lengkap gratis tersisa`, `${q.sisa} free full downloads left`) : t('Jatah gratis habis · Premium atau Eksklusif', 'Free credits used · Premium or Exclusive');
  }).catch(() => { const el = $('#fullAccessStatus', m.box); if (el) el.textContent = t('Jatah akun belum bisa dicek', 'Could not check account credits'); });
  if (live) previewLive(m.box);
  if (live || S.shots.length > 1) {
    const showLimits = (settings) => {
      if (!m.box.isConnected) return;
      const { premium, eksklusif } = paketCfg(settings);
      const limit = q => +q.livegif < 0 ? t('tanpa batas', 'unlimited') : Number(q.livegif) + '×';
      const formats = live ? (S.shots.length > 1 ? 'Live & GIF' : 'Live') : 'GIF';
      $('#livePlans', m.box).textContent = `${formats} · Premium ${limit(premium)} · ${t('Eksklusif','Exclusive')} ${limit(eksklusif)}`;
    };
    showLimits({});
    setelanPublik().then(settings => { if (settings) showLimits(settings); }).catch(() => {});
  }
  $('#mS', m.box).onclick = () => { m.close(); unduhStandar(); };
  $('#mH', m.box).onclick = async () => { m.close(); await bukaHd(); };
  if (!lg) $('#mL', m.box).onclick = async () => { m.close(); try { if (await (await import('./akun.js')).loginGoogle(undefined, { tetap: true })) { toast('Udah login'); menuSimpan(); } } catch { toast('Login Google lagi bermasalah, coba lagi'); } };
}
$('#saveMenu').onclick = menuSimpan;
$('#saveMobile').onclick = menuSimpan;
$('#retakeMobile').onclick = () => $('#retakeOne').click();
$$('[data-cam-panel]').forEach(button => {
  button.onclick = () => {
    if (button.dataset.camPanel === 'background') { $('#bLatar').click(); return; }
    const panel = button.dataset.camPanel === 'zoom' ? $('#zoomPanel') : $('#settingsPanel');
    const open = !panel.classList.contains('is-open');
    $$('.ctl>.cg').forEach(group => group.classList.remove('is-open'));
    $$('[data-cam-panel]').forEach(item => item.setAttribute('aria-expanded', 'false'));
    panel.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  };
});
// Pajang di web: cuma kalau dicentang customer, lalu masuk antrean persetujuan admin
let dipajang = false;
async function pajang(unduhanStandar) {
  if (dipajang || !$('#pjg')?.checked) return; dipajang = true;
  try {
    const link = freeFullSesi ? null : await simpanCloud(true, unduhanStandar);
    const galeriId = link ? new URL(link).searchParams.get('g') : null;
    const output = ensureOutput(), k = Math.min(1, 1400 / Math.max(output.width, output.height)), c = document.createElement('canvas'); c.width = Math.round(output.width * k); c.height = Math.round(output.height * k); c.getContext('2d').drawImage(output, 0, 0, c.width, c.height);
    const url = await upload(await canvasBlob(c, 'image/jpeg', .88), 'sorotan');
    await putItem('pajang', { url, nama: (localStorage.kb_nama || 'Anonim').slice(0, 24), cap: '', ...(galeriId ? { galeri_id: galeriId } : {}) });
    localStorage.kb_nspot = (+localStorage.kb_nspot || 0) + 1; toast('Fotomu dikirim ke admin. Tampil di beranda kalau udah di-approve');
  } catch { dipajang = false; }
}

function efekThumb(box) {
  const src = S.shots[0], dpr = Math.min(2, devicePixelRatio || 1), w = 120, h = 90;
  box.innerHTML = '';
  for (const f of FILTERS) {
    const b = el(`<button class="eft ${f.id === S.filter ? 'on' : ''}" data-f="${esc(f.id)}" aria-pressed="${f.id === S.filter}"><span>${esc(f.name)}</span></button>`);
    const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr;
    if (src) try { drawPhoto(c.getContext('2d'), src, 0, 0, c.width, c.height, f.id); } catch { }
    b.prepend(c);
    b.onclick = () => { S.filter = f.id; render(); $$('.eft', box).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); };
    box.append(b);
  }
}
const mobileEditTabs = matchMedia('(max-width:560px)');
const syncEditTabs = () => {
  $('#tools .etabs')?.setAttribute('aria-orientation', mobileEditTabs.matches ? 'horizontal' : 'vertical');
};
if (mobileEditTabs.addEventListener) mobileEditTabs.addEventListener('change', syncEditTabs);
else mobileEditTabs.addListener(syncEditTabs);
function pecahStiker(isi) {
  if (typeof Intl.Segmenter === 'function') return [...new Intl.Segmenter().segment(isi)].map(({ segment }) => segment).filter(x => x.trim());
  const hasil = [];
  for (const huruf of Array.from(isi)) {
    if (!huruf.trim()) continue;
    const terakhir = hasil[hasil.length - 1] || '';
    const kode = huruf.codePointAt(0), kodeTerakhir = terakhir.codePointAt(0);
    const penggabung = huruf === '\u200d' || huruf === '\uFE0E' || huruf === '\uFE0F' || huruf === '\u20E3' ||
      (kode >= 0x1F3FB && kode <= 0x1F3FF) || terakhir.endsWith('\u200d') ||
      (kode >= 0x1F1E6 && kode <= 0x1F1FF && kodeTerakhir >= 0x1F1E6 && kodeTerakhir <= 0x1F1FF && Array.from(terakhir).length === 1);
    if (penggabung && hasil.length) hasil[hasil.length - 1] += huruf;
    else hasil.push(huruf);
  }
  return hasil;
}
function buildTools() {
  const t = $('#tools'), k = sess.kind;
  const tabs = k === 'instant' ? ['Efek', 'Stiker', 'Coret', 'Teks', 'Latar', 'Caption', 'Tanggal'] : ['Efek', 'Stiker', 'Coret', 'Teks'];
  const IK = { Efek: 'wand', Stiker: 'star', Coret: 'edit', Teks: 'type', Latar: 'palette', Caption: 'edit', Tanggal: 'cal' };
  t.innerHTML = `<h3>Edit fotomu</h3><div class="ed"><div class="etabs" role="tablist" aria-orientation="${mobileEditTabs.matches ? 'horizontal' : 'vertical'}">${tabs.map((x, i) => `<button class="etab ${i ? '' : 'on'}" role="tab" aria-selected="${!i}" data-tab="${x}">${ic(IK[x])}<span>${x}</span></button>`).join('')}</div><div class="epan">
<div data-p="Efek"><div class="efg" id="rF"></div></div>
<div data-p="Stiker" class="hide"><p class="small mute">${dlText('Tap stiker buat nambah. Tap stiker di foto untuk hapus, putar, duplikat, atau ubah ukuran. Seret untuk geser.', 'Tap a sticker to add it. Tap it on the photo to delete, rotate, duplicate, or resize. Drag to move it.')}</p><label class="f">Ukuran stiker <b id="szv">13%</b></label><input type="range" class="rng" id="sz" min="4" max="45" value="13"><div id="stk"></div></div>
<div data-p="Coret" class="hide"><label class="row"><input type="checkbox" id="dr"> Mode coret (gambar langsung di foto)</label><div class="row" id="dcol" style="margin-top:8px"></div><label class="f">Tebal coretan <b id="dwv">10</b></label><input type="range" class="rng" id="dw" min="2" max="60" value="10"><button class="btn sm" id="undo" style="margin-top:10px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg> Urungkan</button></div>
<div data-p="Teks" class="hide"><label class="f" for="tx">Tulis kata-katamu</label><div class="row" style="gap:8px"><input class="inp" id="tx" maxlength="40" placeholder="mis. kangen kamu" style="flex:1;min-width:0"><button class="btn sm pri" id="txA">Tambah</button></div><label class="f hide" id="txLh">Teks kamu</label><div class="txl" id="txL"></div><p class="small mute" style="margin:6px 0 0">Tap teks di daftar atau di foto buat ganti isi, font, warna, atau ukurannya. Seret di foto buat geser.</p><label class="f">Font</label><div class="chips" id="txF"></div><label class="f">Warna</label><div class="row" id="txC"></div><label class="f">Ukuran <b id="txsv">9%</b></label><input type="range" class="rng" id="txs" min="3" max="25" value="9"><label class="row" style="margin-top:8px"><input type="checkbox" id="txO"> Garis tepi biar kebaca</label></div>
<div data-p="Latar" class="hide"><label class="f">Warna</label><div class="row" id="cols"></div><label class="f">Motif</label><div class="chips" id="pats"></div></div>
<div data-p="Caption" class="hide"><label class="f">Tulisan (maks. 80)</label><input class="inp" id="cap" maxlength="80" placeholder="Tulis sesuatu yang manis…"></div>
<div data-p="Tanggal" class="hide"><label class="row"><input type="checkbox" id="sd" checked> Tampilkan tanggal</label><label class="f">Lokasi</label><input class="inp" id="loc" maxlength="40" placeholder="mis. Yogyakarta"></div></div></div>`;
  $$('[data-p]', t).forEach((p) => { if (!tabs.includes(p.dataset.p)) p.remove(); });
  S.drawing = false;
  const drawToggle = $('#dr', t);
  $$('[data-tab]', t).forEach((b) => b.onclick = () => {
    if (mobileEditTabs.matches) b.scrollIntoView({block: 'nearest', inline: 'nearest'});
    if (b.dataset.tab !== 'Coret' && S.drawing) {
      S.drawing = false;
      drawToggle.checked = false;
      compose();
    }
    $$('[data-tab]', t).forEach((tab) => {
      tab.classList.toggle('on', tab === b);
      tab.setAttribute('aria-selected', tab === b);
    });
    $$('[data-p]', t).forEach((panel) => panel.classList.toggle('hide', panel.dataset.p !== b.dataset.tab));
  });
  const sw = (box, cur, on) => COLORS.forEach((c) => { const b = el(`<button class="sw ${c === cur ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`); b.dataset.color = c; b.onclick = () => { $$('.sw', box).forEach((x) => x.classList.toggle('on', x === b)); on(c); }; box.append(b); });
  efekThumb($('#rF'));
  $('#stk').innerHTML = SESI.stiker.map((g) => `<div class="small mute">${esc(g.nama)}</div><div>${pecahStiker(g.isi).map((x) => `<button class="stk">${esc(x)}</button>`).join('')}${g.gambar.map((u) => `<button class="stk gb" data-u="${esc(u)}" aria-label="Stiker gambar"><img src="${esc(u)}" alt="" crossorigin="anonymous" loading="lazy"></button>`).join('')}</div>`).join('');
  $$('.stk').forEach((b) => b.onclick = async () => {
    const W = outCanvas.width, H = outCanvas.height; const k = { id: crypto.randomUUID(), x: W * (.25 + Math.random() * .5), y: H * (.2 + Math.random() * .6), s: Math.round(W * (+$('#sz').value) / 100) };
    if (b.dataset.u) { try { k.img = await muatGambar(b.dataset.u); k.url = b.dataset.u; } catch { return toast('Stikernya gagal dimuat'); } } else k.e = b.textContent;
    S.opt.stickers.push(k); pilihStiker(k); compose();
  });
  $('#sz').oninput = (e) => { $('#szv').textContent = e.target.value + '%'; if (S.sel && S.opt.stickers.includes(S.sel)) { S.sel.s = Math.round(outCanvas.width * (+e.target.value) / 100); recompose(); } };
  S.drawW = S.drawW || 10; $('#dw').value = S.drawW; $('#dwv').textContent = S.drawW; $('#dw').oninput = (e) => { S.drawW = +e.target.value; $('#dwv').textContent = S.drawW; };
  S.drawCol = S.drawCol || '#e8447f'; sw($('#dcol'), S.drawCol, (c) => { S.drawCol = c; });
  $('#dr').checked = !!S.drawing; $('#dr').onchange = (e) => { S.drawing = e.target.checked; compose(); }; $('#undo').onclick = () => { S.opt.strokes.pop(); compose(); };
  const txSel = () => (S.sel?.t != null && S.opt.stickers.includes(S.sel) ? S.sel : null);
  const siapFont = (k) => { try { return document.fonts.load(fontTx(k, 40), k.t || 'a').catch(() => {}); } catch { return Promise.resolve(); } };
  const ubahTx = (f) => { const k = txSel(); if (k) { f(k); recompose(); siapFont(k).then(recompose); } };
  S.txF = S.txF || TFONT[0].id; S.txC = S.txC || '#fffdf8'; S.txO = S.txO ?? true;
  chips($('#txF'), TFONT, () => S.txF, (id) => { S.txF = id; ubahTx((k) => { k.f = id; }); });
  $$('#txF .chip').forEach((b, i) => { b.style.fontFamily = `"${TFONT[i].id}", sans-serif`; b.style.font = `${TFONT[i].w} .95rem "${TFONT[i].id}", sans-serif`; });
  sw($('#txC'), S.txC, (c) => { S.txC = c; ubahTx((k) => { k.c = c; }); });
  $('#txO').checked = S.txO; $('#txO').onchange = (e) => { S.txO = e.target.checked; ubahTx((k) => { k.o = S.txO; }); };
  $('#txs').oninput = (e) => { $('#txsv').textContent = e.target.value + '%'; ubahTx((k) => { k.s = Math.round(outCanvas.width * (+e.target.value) / 100); }); };
  $('#txA').onclick = () => {
    const t = $('#tx').value.trim(); if (!t) return toast('Tulis dulu kata-katanya');
    const W = outCanvas.width, H = outCanvas.height, n = S.opt.stickers.filter((x) => x.t != null).length;
    const k = { id: crypto.randomUUID(), t, f: S.txF, c: S.txC, o: S.txO, x: W / 2, y: H * (.5 + ((n % 5) - 2) * .08), s: Math.round(W * (+$('#txs').value) / 100) };
    S.opt.stickers.push(k); pilihStiker(k); $('#tx').value = ''; compose();
    siapFont(k).then(recompose);
  };
  $('#txL').onclick = (e) => {
    const x = e.target.closest('[data-x]'), s = e.target.closest('[data-s]');
    if (x) { const k = S.opt.stickers[+x.dataset.x]; S.opt.stickers.splice(+x.dataset.x, 1); if (S.sel === k) pilihStiker(null); compose(); daftarTx(); return toast('Teks dihapus'); }
    if (s) { pilihStiker(S.opt.stickers[+s.dataset.s]); compose(); const i = $('#txL [data-e]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  };
  $('#txL').oninput = (e) => { const i = e.target.dataset.e; if (i == null) return; const k = S.opt.stickers[+i]; if (k) { k.t = e.target.value; recompose(); siapFont(k).then(recompose); } };
  $('#txL').onchange = (e) => { const i = e.target.dataset.e; if (i == null || e.target.value.trim()) return; S.opt.stickers.splice(+i, 1); pilihStiker(null); compose(); };
  txSig = ''; daftarTx();
  $('#tx').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('#txA').click(); } };
  if (k === 'instant') {
    sw($('#cols'), S.opt.bg, (c) => { S.opt.bg = c; render(); });
    chips($('#pats'), PATTERNS, () => S.opt.pattern, (id) => { S.opt.pattern = id; render(); });
    $('#cap').value = S.opt.caption; $('#cap').oninput = (e) => { S.opt.caption = e.target.value; render(); };
    $('#sd').checked = S.opt.showDate; $('#sd').onchange = (e) => { S.opt.showDate = e.target.checked; render(); };
    $('#loc').value = S.opt.loc; $('#loc').oninput = (e) => { S.opt.loc = e.target.value; render(); };
  }
}

/* ---------- cetak ---------- */
function refreshResultPreview() {
  if (!previewCanvas || $('#cetakV').classList.contains('hide')) return;
  const result = $('#pv2');
  if (sess.kind === 'strip') {
    lembar4R(previewCanvas, 1200, result);
    return;
  }
  if (result.width !== previewCanvas.width) result.width = previewCanvas.width;
  if (result.height !== previewCanvas.height) result.height = previewCanvas.height;
  const context = result.getContext('2d');
  context.clearRect(0, 0, result.width, result.height);
  context.drawImage(previewCanvas, 0, 0);
}
const toCetak = (on) => {
  if (on && (!previewCanvas || $('#next').disabled)) return;
  if (on) { qrLink = null; qrHd = false; }
  $('#editV').classList.toggle('hide', on);
  $('#cetakV').classList.toggle('hide', !on);
  if (on) {
    refreshResultPreview();
    if (!proSesi) showFreeAd($('#downloadAd')).catch(() => {});
  }
  langkah(on ? 6 : 5);
  window.scrollTo(0, 0);
};
$('#jumpToEdit').textContent = dlText('Ke alat edit ↓', 'Go to editing tools ↓');
$('#editScrollTip').textContent = dlText('Scroll ke bawah untuk edit', 'Scroll down to edit');
$('#jumpToEdit').onclick = () => {
  const target = $('#sharedStatus') || $('#tools');
  target.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  const tab = $('#tools [aria-selected="true"]');
  if (!$('#tools').inert) tab?.focus({ preventScroll: true });
};
$('#next').onclick = () => toCetak(true); $('#backEdit').onclick = () => toCetak(false);
let lewatIklan = false;
// Download standar (gratis): nonton iklan singkat dulu. Premium & developer langsung.
async function gerbang() {
  await muatSetelan();
  let h = null; try { h = await hakSaya(); } catch { }
  if (h?.kode) { if (h.paket === 'admin') toast('Mode developer · tanpa iklan'); return 'pro'; }
  if (h && !h.iklan) return 'free';
  if (lewatIklan) return 'free';
  const ik = CFG.iklan || {}, dtk = Math.max(3, Math.min(30, +ik.detik || 5)), pakai = ik.aktif && ik.gambar;
  const gambarIklan = pakai ? `<img src="${esc(ik.gambar)}" alt="${esc(ik.judul || 'Iklan')}">` : '';
  const linkIklan = String(ik.link || '').trim();
  const isi = pakai
    ? `${!linkIklan || linkIklan === '#' ? `<div class="ikl">${gambarIklan}</div>` : `<a class="ikl" href="${esc(linkIklan)}" target="_blank" rel="noopener sponsored">${gambarIklan}</a>`}${ik.judul ? `<p class="small" style="margin:8px 0 0"><b>${esc(ik.judul)}</b></p>` : ''}`
    : `<div class="ikl ikl0"><span class="eyebrow">Oh Snap Photobox</span><b>Cetak fotomu di booth Oh Snap</b><p class="small">Rp${(+CFG.hargaCetak || 0).toLocaleString('id-ID')} per lembar ${esc(CFG.ukuranCetak || '')}, ambil di ${CFG.cabang.map((c) => c.nama || c).slice(0, 5).join(', ')}.</p></div>`;
  return new Promise((res) => {
    const d = modal(`<h3>Download standar</h3><p class="small mute" style="margin:4px 0 10px">Gratis, cukup lihat iklan bentar. Paket Premium & Eksklusif bebas iklan.</p><div class="iklw"><span class="ikt">Iklan</span>${isi}</div>
<div class="row jc" style="margin-top:14px"><button class="btn sm" id="gX">Batal</button><button class="btn sm" id="gPro">Premium</button><button class="btn pri" id="gOk" disabled>Download dalam <b id="gN">${dtk}</b></button></div>`, { closable: false });
    let ok = null, n = dtk; const fin = (v) => { ok = v; clearInterval(t); d.close(); res(ok); };
    const t = setInterval(() => { n--; if (n > 0) $('#gN', d.box).textContent = n; else { clearInterval(t); const b = $('#gOk', d.box); b.disabled = false; b.textContent = 'Download sekarang'; } }, 1000);
    catat('iklan');
    $('#gOk', d.box).onclick = () => { lewatIklan = true; fin('free'); }; $('#gX', d.box).onclick = () => fin(null);
    $('#gPro', d.box).onclick = async () => { clearInterval(t); d.close(); res(await premium() ? 'pro' : null); };
  });
}
async function premium() {
  if (proSesi) return true;
  try {
    const h = await hakSaya();
    if (h.hd) { if (h.paket === 'admin') toast('Mode developer · gratis'); return (proSesi = true); }
    return (proSesi = !!(await tawarPaket({ judul: 'HD-nya khusus paket berbayar', isi: 'Ambil Premium atau Eksklusif: foto HD penuh, Live berframe, GIF, foto satuan, bebas iklan.' })));
  } catch { toast('Paketmu gagal dicek, coba lagi'); return false; }
}
const HD_TRIAL = 'kb_guest_hd_used';
let freeFullSesi = false, fullAccessPromise = null;
async function unlockFull(retriedLogin = false) {
  const h = await hakSaya().catch(() => null);
  if (!h) { toast(dlText('Akses unduhan gagal dicek. Coba lagi.', 'Could not check download access. Try again.')); return false; }
  if (h.hd) { proSesi = true; return true; }
  if (h.login) {
    let r;
    try { r = await pakaiHdGratis(); }
    catch { toast(dlText('Jatah gratis akun belum tersedia. Paket berbayar tetap bisa dipakai.', 'Free account credits are unavailable. Paid plans still work.')); return premium(); }
    if (r?.ok) {
      proSesi = freeFullSesi = lgSesi = true;
      toast(dlText(`Unduhan lengkap gratis aktif. Sisa ${r.sisa}x.`, `Free full download unlocked. ${r.sisa} left.`));
      return true;
    }
    return premium();
  }
  if (sudahLogin()) {
    toast(dlText('Sesi Google perlu diperbarui. Masuk lagi lalu coba.', 'Your Google session needs refreshing. Sign in again.'));
    return false;
  }
  const claimGuest = () => {
    if (localStorage.getItem(HD_TRIAL)) return false;
    localStorage.setItem(HD_TRIAL, '1');
    return true;
  };
  if (await (navigator.locks ? navigator.locks.request(HD_TRIAL, claimGuest) : claimGuest())) {
    proSesi = freeFullSesi = lgSesi = true;
    toast(dlText('Unduhan lengkap gratis aktif. Login Google untuk 2x lagi.', 'Free full download unlocked. Sign in for 2 more.'));
    return true;
  }
  if (retriedLogin || !await confirmBox(dlText('Masuk untuk lanjut', 'Sign in to continue'),
    dlText('Jatah tanpa login sudah dipakai. Login Google untuk 2x unduhan lengkap gratis lagi; foto standar tetap gratis.', 'Your guest credit is used. Sign in with Google for 2 more free full downloads; standard photos stay free.'),
    dlText('Masuk dengan Google', 'Sign in with Google'), dlText('Nanti', 'Later'))) return false;
  try {
    const { loginGoogle } = await import('./akun.js');
    return !!(await loginGoogle(undefined, { tetap: true })) && unlockFull(true);
  } catch { toast(dlText('Login Google gagal. Coba lagi.', 'Google sign-in failed. Try again.')); return false; }
}
async function ensureFullAccess() {
  if (proSesi) return true;
  if (!fullAccessPromise) fullAccessPromise = unlockFull().finally(() => { fullAccessPromise = null; });
  return fullAccessPromise;
}
function bukaHd() { menuPremium(); }
// Live & GIF: satu jatah kepakai per hasil foto. diam = jangan nawarin apa-apa kalau jatah habis.
let lgSesi = false;
async function bukaLiveGif(diam = false) {
  if (lgSesi) return true;
  let h; try { h = await hakSaya(); } catch { if (!diam) toast('Paketmu gagal dicek, coba lagi'); return false; }
  if (h.livegif?.batas < 0) return (lgSesi = true);
  if (!h.livegif?.batas && !h.login) { if (diam) return false; return (lgSesi = !!(await tawarPaket({ judul: 'Live & GIF khusus paket berbayar', isi: 'Premium dapet 10x, Eksklusif unlimited selama masa paket.', fokus: 'eksklusif' }))); }
  if (h.livegif.batas > h.livegif.pakai) {
    try { const r = await pakaiPaket('livegif'); if (r?.ok) { toast(r.batas < 0 ? 'Live & GIF unlimited' : `Jatah Live & GIF kepakai. Sisa ${r.sisa}x`); return (lgSesi = true); } } catch { if (!diam) toast('Jatahnya gagal dicek, coba lagi'); return false; }
  }
  if (diam) return false;
  return (lgSesi = !!(await habisLiveGif(h)));
}
async function habisLiveGif(h) {
  const P = paketCfg(await setelanPublik().catch(() => ({})) || {}), a = P.addon[0];
  return new Promise((res) => {
    const d = modal(`<h3>Jatah Live & GIF habis</h3><p class="small mute" style="margin:4px 0 12px">Jatah ${h.livegif?.batas || 0}x di paket ${esc(h.nama || 'kamu')} udah kepakai semua. Tambah addon atau upgrade biar unlimited.</p>
<div class="col" style="gap:8px">${a ? `<button class="btn blk" id="hA">Tambah addon ${esc(a.nama)} · Rp${(+a.harga || 0).toLocaleString('id-ID')}</button>` : ''}<button class="btn pri blk" id="hU">Upgrade ke ${esc(P.eksklusif.nama)} (unlimited)</button><button class="btn sm blk" data-close>Nanti dulu</button></div>`);
    let sibuk = false; const obs = new MutationObserver(() => { if (!d.ov.isConnected && !sibuk) { obs.disconnect(); res(false); } }); obs.observe(document.body, { childList: true });
    const lanjut = async (fn) => { sibuk = true; obs.disconnect(); d.close(); res(await fn()); };
    if (a) $('#hA', d.box).onclick = () => lanjut(async () => (await beliAddon(a.id)) && (await pakaiPaket('livegif'))?.ok);
    $('#hU', d.box).onclick = () => lanjut(() => tawarPaket({ judul: 'Upgrade ke ' + P.eksklusif.nama, fokus: 'eksklusif' }));
  });
}
async function buatGif() {
  const { GIFEncoder, quantize, applyPalette } = await import('./vendor/gifenc.js');
  const W = 960, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), gif = GIFEncoder();
  for (const sh of editShots()) { drawPhoto(g, sh, 0, 0, W, H, S.filter); const d = g.getImageData(0, 0, W, H).data, pal = quantize(d, 256); gif.writeFrame(applyPalette(d, pal), W, H, { palette: pal, delay: 550 }); }
  gif.finish(); return new Blob([gif.bytes()], { type: 'image/gif' });
}
// Live berframe: klip tiap jepretan diputar barengan di slot frame, plus stiker & coretan.
const muatVideo = (b) => new Promise((res) => { if (!b) return res(null); const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.loop = true; v.src = URL.createObjectURL(b); const finish = ok => {
    clearTimeout(timeout);
    v.onloadeddata = v.onerror = null;
    if (!ok) URL.revokeObjectURL(v.src);
    res(ok ? v : null);
  };
  const timeout = setTimeout(() => finish(v.readyState >= 2), 4000);
  v.onloadeddata = () => finish(true);
  v.onerror = () => finish(false);
});
const LMIME = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
let liveCache = null;
async function buatLive() {
  if (!klip.some(Boolean) || !window.MediaRecorder) return null;
  const kunci = [S.filter, S.opt.stickers.length, S.opt.strokes.length, JSON.stringify(S.opt.stickers.map((k) => [k.x, k.y, k.s, k.r, k.t, k.c])), S.opt.bg, S.opt.pattern, S.opt.caption].join('|');
  if (liveCache?.kunci === kunci) return liveCache.blob;
  const vids = await Promise.all(S.shots.map((_, i) => muatVideo(klip[i])));
  const sc = sess.kind === 'kustom' ? Math.min(1, 1600 / Math.max(sess.frame.w, sess.frame.h)) : sess.kind === 'strip' ? 1 : .8;
  const dbl = sess.kind === 'strip', f0 = gambarFrame(S.shots, sc), cv = document.createElement('canvas'); cv.width = (f0.width * (dbl ? 2 : 1)) & ~1; cv.height = f0.height & ~1;
  const dw = dbl ? cv.width / 2 : cv.width, g = cv.getContext('2d'), k = dw / outCanvas.width, st = cv.captureStream(30), ch = [];
  const rec = new MediaRecorder(st, { ...(LMIME ? { mimeType: LMIME } : {}), videoBitsPerSecond: 8e6 });
  rec.ondataavailable = (e) => e.data.size && ch.push(e.data);
  await Promise.all(vids.map((v) => v?.play().catch(() => { })));
  const gambar = () => { const f = gambarFrame(S.shots.map((s, i) => (vids[i]?.readyState >= 2 ? vids[i] : s)), sc); for (const x of dbl ? [0, dw] : [0]) { g.save(); g.translate(x, 0); g.drawImage(f, 0, 0, dw, cv.height); lapisan(g, k); g.restore(); } };
  gambar(); rec.start(); const t0 = performance.now();
  await new Promise((res) => { const step = () => { gambar(); if (performance.now() - t0 < 5000) setTimeout(step, 33); else res(); }; step(); });
  const blob = await new Promise((res) => { rec.onstop = () => res(new Blob(ch, { type: rec.mimeType || 'video/webm' })); rec.stop(); });
  vids.forEach((v) => { if (v) { v.pause(); URL.revokeObjectURL(v.src); } });
  liveCache = { kunci, blob }; return blob;
}
const extVideo = (b) => (b.type.includes('mp4') ? 'mp4' : 'webm');
function menuPremium() {
  $('#downloadAd').replaceChildren();
  const t = dlText;
  const live = klip.some(Boolean) && !!window.MediaRecorder;
  const gif = S.shots.length > 1;
  const m = modal(`<header class="download-head">
<h3>${t('Unduh semua file','Download all files')}</h3>
<button type="button" class="sq" data-close aria-label="${t('Tutup','Close')}">${ic('x')}</button>
<p class="small mute">${t('Satu jatah unduhan lengkap berlaku untuk semua file dari hasil foto ini.', 'One full-download credit unlocks every file from this photo result.')}${live || gif ? ' ' + t('Paket berbayar memakai jatah Live & GIF terpisah.', 'Paid plans use a separate Live & GIF credit.') : ''}</p>
</header><div class="dl-options">
<button type="button" class="dl-option dl-primary" id="pAll">${ic('download')}<span><b>${t('Unduh semua file','Download all files')}</b><small>${t('Foto HD, jepretan asli, GIF, dan Live yang tersedia.', 'HD photos, original shots, and available GIF and Live files.')}</small></span><span class="dl-tag">↓</span></button>
<button type="button" class="dl-option dl-primary" id="pFoto">${ic('download')}<span><b>${t('Foto HD','HD photos')}</b><small>${t('Hasil foto dalam format PNG.', 'Your photos in PNG format.')}</small></span><span class="dl-tag">PNG</span></button>
<button type="button" class="dl-option" id="pLive" ${live ? '' : 'disabled'}>${ic('film')}<span><b>${t('Live berbingkai','Framed Live video')}</b><small>${live ? t('Video singkat dengan frame dan editanmu.','A short video with your frame and edits.') : t('Sesi ini tidak punya rekaman Live.','This session has no Live clips.')}</small></span></button>
<button type="button" class="dl-option" id="pGif" ${gif ? '' : 'disabled'}>${ic('layers')}<span><b>${t('GIF tanpa frame','GIF without a frame')}</b><small>${gif ? t('Animasi dari urutan jepretanmu.','An animation made from your shots.') : t('GIF butuh minimal dua jepretan.','GIFs need at least two shots.')}</small></span></button>
${sudahLogin() ? `<button type="button" class="dl-option" id="pQr">${ic('qr')}<span><b>${t('Ambil file lewat QR','Get files via QR')}</b><small>${t('Buka hasil sesi di perangkat lain.','Open the session files on another device.')}</small></span></button>` : ''}</div>`);
  m.box.classList.add('download-dialog');
  const sibuk = async (b, teks, fn) => { const t = b.innerHTML; b.disabled = true; b.textContent = teks; try { await fn(); } finally { b.disabled = false; b.innerHTML = t; } };
  $('#pAll', m.box).onclick = (e) => sibuk(e.currentTarget, t('Menyiapkan file…', 'Preparing files…'), async () => {
    if (!(await ensureFullAccess())) return;
    if ((live || gif) && !await bukaLiveGif()) return;
    try {
      const files = (await fileHasil(true)).filter(([blob]) => blob?.size);
      const missing = [gif && !files.some(([, name]) => name === 'animasi.gif') ? 'GIF' : '', live && !files.some(([, name]) => name.startsWith('live.')) ? 'Live' : ''].filter(Boolean);
      const batch = Date.now();
      for (const [blob, name] of files) {
        download(blob, `ohsnap-${batch}-${name}`);
        await sleep(750);
      }
      const retry = el('<div class="col" style="gap:6px"><p class="small mute"></p></div>');
      retry.querySelector('p').textContent = t('Izinkan beberapa unduhan jika browser meminta. File yang belum tersimpan bisa diunduh di bawah.', 'Allow multiple downloads if your browser asks. Download any missing files below.');
      for (const [blob, name] of files) {
        const button = document.createElement('button');
        button.className = 'btn sm';
        button.textContent = name;
        button.onclick = () => download(blob, `ohsnap-${batch}-${name}`);
        retry.append(button);
      }
      m.box.querySelector('[data-download-files]')?.remove();
      retry.dataset.downloadFiles = '';
      m.box.append(retry);
      catat('unduh_pro');
      toast(missing.length ? t(`File diunduh, tapi ${missing.join(' & ')} gagal dibuat. Coba unduh terpisah.`, `Files downloaded, but ${missing.join(' & ')} could not be made. Try downloading them separately.`) : t('Semua file siap diunduh', 'All files are ready to download'), missing.length ? 5000 : 2600);
      pajang(); if (!freeFullSesi) simpanCloud();
    } catch { toast(t('File gagal disiapkan. Coba lagi.', 'Could not prepare the files. Try again.')); }
  });
  $('#pFoto', m.box).onclick = (e) => sibuk(e.currentTarget, t('Menyiapkan foto…', 'Preparing photos…'), async () => {
    if (!(await ensureFullAccess())) return;
    try { download(await canvasBlob(hasilAkhir()), fname('png')); catat('unduh_pro'); toast(t('Udah ke-save', 'Saved')); pajang(); if (!freeFullSesi) simpanCloud(); }
    catch { toast(t('Foto gagal disiapkan. Coba lagi.', 'Could not prepare the photo. Try again.')); }
  });
  $('#pLive', m.box).onclick = (e) => sibuk(e.currentTarget, 'Lagi bikin Live…', async () => { if (!(await ensureFullAccess()) || !(await bukaLiveGif())) return; const b = await buatLive(); if (!b) return toast('Live-nya gagal dibuat'); download(b, fname(extVideo(b))); catat('live'); });
  $('#pGif', m.box).onclick = (e) => sibuk(e.currentTarget, 'Lagi bikin GIF…', async () => { if (!(await ensureFullAccess()) || !(await bukaLiveGif())) return; try { download(await buatGif(), fname('gif')); catat('gif'); } catch { toast('GIF-nya gagal dibuat'); } });
  const q = $('#pQr', m.box);
  if (q) {
    q.disabled = true;
    hakSaya().then(h => { if (!q.isConnected) return; if (h?.hd) q.disabled = false; else q.remove(); }).catch(() => q.remove());
    q.onclick = async () => { if (!(await ensureFullAccess()) || freeFullSesi) return; m.close(); bukaQr(); };
  }
}
let qrLink = null, qrHabis = null, qrHd = false, cloudJanji = null;
// hd = file penuh (PNG, foto satuan, + GIF/Live kalau jatahnya kebuka). Free memakai JPEG standar.
async function fileHasil(hd, unduhanStandar) {
  ensureOutput();
  if (!hd) {
    const utama = unduhanStandar || await jpegStandar(hasilAkhir());
    return sess.kind === 'strip'
      ? [[utama, 'hasil-foto-4r.jpg'], [await jpegStandar(outCanvas), 'strip-2r.jpg']]
      : [[utama, 'hasil-foto.jpg']];
  }
  const out = sess.kind === 'strip' ? [[await canvasBlob(lembar4R(outCanvas)), 'hasil-foto-4r.png'], [await canvasBlob(outCanvas), 'strip-2r.png']] : [[await canvasBlob(outCanvas), 'hasil-foto.png']];
  for (const [i, sh] of [...new Set(editShots())].entries()) {
    const c = document.createElement('canvas'); c.width = sh.naturalWidth || sh.videoWidth || sh.width; c.height = sh.naturalHeight || sh.videoHeight || sh.height;
    drawPhoto(c.getContext('2d'), sh, 0, 0, c.width, c.height, S.filter); out.push([await canvasBlob(c, 'image/jpeg', 1), `jepretan-${i + 1}.jpg`]);
  }
  if (lgSesi) {
    if (S.shots.length > 1) try { out.push([await buatGif(), 'animasi.gif']); } catch { }
    try { const lv = await buatLive(); if (lv && lv.size < 30e6) out.push([lv, 'live.' + extVideo(lv)]); } catch { }
  }
  return out;
}
// Upload ke galeri cloud (IDrive). Sekali per hasil; versi HD menggantikan versi standar.
function simpanCloud(diam = true, unduhanStandar) {
  const hd = proSesi;
  if (qrLink && (qrHd || !hd)) return Promise.resolve(qrLink);
  if (cloudJanji) return cloudJanji;
  cloudJanji = (async () => {
    if (hd) await bukaLiveGif(true);
    const r = await kirimGaleri(await fileHasil(hd, unduhanStandar), sess.kind);
    qrLink = pageUrl('ambil?g=' + r.id); qrHabis = r.kedaluwarsa || null; qrHd = hd; return qrLink;
  })().catch((e) => { if (!diam) throw e; return null; }).finally(() => { cloudJanji = null; });
  return cloudJanji;
}
async function bukaQr() {
  if (!sudahLogin()) return toast('QR cuma buat yang login, ya');
  if (!qrLink || (proSesi && !qrHd)) {
    const w = modal(`<h3>Lagi nyimpen fotomu…</h3><p class="small mute">${proSesi ? 'Foto HD, GIF, dan Live' : 'Fotomu'} lagi di-upload. Jangan tutup halaman ini, ya.</p><div class="row jc" style="margin:14px 0 4px"><span class="spin" aria-hidden="true"></span></div>`, { closable: false });
    try { await simpanCloud(false); } catch (e) { toast(e.message || 'Gagal upload, coba lagi'); return; } finally { w.close(); }
    if (!qrLink) return;
  }
  const sisa = qrHabis ? Math.max(0, new Date(qrHabis) - Date.now()) : 0, jam = Math.round(sisa / 36e5);
  const ket = qrHabis ? `Link aktif ${jam <= 24 ? masaTeks(1) : Math.round(jam / 24) + ' hari'}, habis itu file kehapus otomatis.` : '';
  const m = modal(`<h3>Scan buat ambil fotomu</h3><img src="${await gambarQR(qrLink)}" alt="QR download" style="width:min(260px,80%);display:block;margin:10px auto;image-rendering:pixelated"><p class="small mute center">Buka kamera HP, arahkan ke QR ini. ${esc(ket)}</p><div class="row jc"><button class="btn sm" id="qD">Download di HP ini</button><button class="btn sm" id="qL">Salin link</button><a class="btn sm" href="${esc(qrLink)}" target="_blank" rel="noopener">Buka</a><button class="btn sm pri" data-close>Selesai</button></div>`);
  $('#qL', m.box).onclick = () => copyText(qrLink);
  $('#qD', m.box).onclick = async () => { download(qrHd ? await canvasBlob(hasilAkhir()) : await jpegStandar(hasilAkhir()), fname(qrHd ? 'png' : 'jpg')); toast('Udah ke-save'); };
}
$('#bBooth').onclick = async () => { try { const dobel = sess.kind === 'strip'; await sementara.set('cetak', dobel ? await canvasBlob(lembar4R(ensureOutput()), 'image/jpeg', 1) : await canvasBlob(ensureOutput())); sessionStorage.removeItem('kb_cetak'); sessionStorage.setItem('kb_dobel', dobel ? '1' : ''); } catch { return toast('Fotonya gagal disiapin, coba lagi'); } location.href = 'cetak'; };

function bindCanvas(cv) {
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * outCanvas.width / r.width, (e.clientY - r.top) * outCanvas.height / r.height]; };
  let drag = null, off = [0, 0], stroke = null;
  cv.onpointerdown = (e) => {
    const [x, y] = pt(e);
    if (S.drawing) { cv.setPointerCapture(e.pointerId); stroke = { c: S.drawCol, w: Math.round((S.drawW || 10) * outCanvas.width / 1200), p: [[x, y]] }; S.opt.strokes.push(stroke); recompose(); return; }
    let i = -1;
    for (let j = S.opt.stickers.length - 1; j >= 0; j--) {
      const s = S.opt.stickers[j];
      const angle = (s.r || 0) * Math.PI / 180, dx = x - s.x, dy = y - s.y;
      const localX = dx * Math.cos(angle) + dy * Math.sin(angle), localY = -dx * Math.sin(angle) + dy * Math.cos(angle);
      const touch = e.pointerType === 'touch' ? 26 * outCanvas.width / cv.getBoundingClientRect().width : 0;
      const halfWidth = s.t != null ? (s.w || s.s) / 2 + s.s * .2 : s.s * .6;
      if (Math.abs(localX) < Math.max(touch, halfWidth) && Math.abs(localY) < Math.max(touch, s.s * .6)) { i = j; break; }
    }
    if (i < 0) { pilihStiker(null); return; }
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    drag = S.opt.stickers.splice(i, 1)[0]; S.opt.stickers.push(drag); off = [drag.x - x, drag.y - y]; pilihStiker(drag);
  };
  cv.onpointermove = (e) => { if (!drag && !stroke) return; const [x, y] = pt(e); if (stroke) stroke.p.push([x, y]); else { drag.x = x + off[0]; drag.y = y + off[1]; } recompose(); };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; stroke = null; };
}

/* ---------- sesi bareng ---------- */
async function initRoom() {
  const { joinRoom } = await import('./rt.js');
  try {
    room = await joinRoom('bilik-' + sess.code, { create: !!sess.host, cap: sess.cap, stream: outStream });
  } catch (e) {
    const m = { notfound: ['Sesinya nggak ketemu', 'Kodenya salah atau sesinya udah bubar. Minta link baru ke temanmu, ya.'], full: ['Yah, sesinya udah penuh', 'Slot di sesi ini udah keisi semua.'] }[e.message] || ['Koneksinya putus', 'Cek internetmu dulu, terus coba lagi.'];
    const d = modal(`<h3>${m[0]}</h3><p class="mute">${m[1]}</p><div class="row jc"><a class="btn sm" href="bilik">Pilih mode lain</a><button class="btn sm pri" id="rt">Ulangi</button></div>`, { closable: false }); $('#rt', d.box).onclick = () => location.reload(); return;
  }
  const link = pageUrl('bilik?gabung=' + sess.code);
  $('#invite').classList.remove('hide'); $('#code').textContent = sess.code; $('#invT').textContent = sess.mode === 'duo' ? 'Ajak dia join sesi ini' : 'Ajak circle-mu join sesi ini';
  $('#cpLink').onclick = () => copyText(link); $('#shLink').onclick = () => shareSheet(link, `Foto bareng yuk di ${CFG.brand}! Kodenya: ${sess.code}`);
  const state = () => ({ t: 'state', kind: sess.kind, style: sess.style, cap: sess.cap, frame: sess.frame, couple: sess.couple, auto: sess.auto });
  let rosterKey;
  room.on('peers', (list) => {
    const host = list.find(peer => peer.host);
    if (host?.cap) sess.cap = host.cap;
    const key = `${sess.cap}:${list.map(peer => peer.id).join(',')}`;
    if (key !== rosterKey) {
      rosterKey = key;
      layout();
      badge();
      if (sess.host) room.send(state());
    }
    updateEditReadiness();
  });
  room.on('stream', (id, stream) => { const v = remoteVids.get(id); if (v) pasangTeman(v, stream); else layout(); });
  room.on('conn', (id, state) => { if (state === 'connected') { const v = remoteVids.get(id); if (v) pasangTeman(v, room.remote(id)); } });
  room.on('gone', (id) => { remoteVids.delete(id); toast('Ada yang cabut dari sesi'); });
  room.on('msg', (m) => {
    const peer = room.peers.find(p => p.id === m.from);
    if (m.t === 'edit-photo' && peer?.host) receivePhoto(m);
    if (m.t === 'edit-request' && peer && sess.host && typeof m.request === 'string' && m.request.length === 36) sendSharedPhotos(m.from, m.request);
    if (m.t === 'edit-state' && peer) receiveEdit(m);
    if (m.t === 'state' && !sess.host) { sess.kind = m.kind; sess.style = m.style; sess.cap = m.cap; sess.frame = m.frame; sess.couple = m.couple; sess.auto = m.auto; muatFrame(); badge(); layout(); }
    if (m.t === 'state-request' && sess.host) room.send({ ...state(), to: m.from });
    if (peer && ['go', 'retake', 'ulang'].includes(m.t)) {
      resetEditReadiness(m.round || crypto.randomUUID());
      if (m.t === 'go') {
        if (editorOpen || editChoice) backToCam();
        runSession(m.timer, m.one);
      } else if (m.t === 'retake') {
        backToCam();
        toast('Temanmu balik ke kamera');
      } else {
        if (editorOpen || editChoice) backToCam(true);
        ulangFoto(m.i, m.timer);
      }
      updateEditReadiness();
    }
  });
  if (!sess.host) room.send({ t: 'state-request' });
  layout();
  if (sess.host) {
    const invite = modal(`<h3>Undang teman ke sesi foto</h3><p class="mute">Kirim link ini atau minta temanmu memasukkan kode undangan.</p>
<p class="center"><strong class="pill">${esc(sess.code)}</strong></p>
<div class="row jc"><button class="btn sm" id="copyInvite">Salin link</button><button class="btn sm" id="shareInvite">Bagikan</button><button class="btn pri sm" data-close>Lanjut ke kamera</button></div>`);
    $('#copyInvite', invite.box).onclick = () => copyText(link);
    $('#shareInvite', invite.box).onclick = () => shareSheet(link, `Foto bareng yuk di ${CFG.brand}! Kodenya: ${sess.code}`);
  }
}
window.addEventListener('pagehide', () => room?.leave());
badge(); layout(); applyFx(); panel(); tombol();
if (sess.src === 'upload' && !multi) { $('#msg').innerHTML = '<div><h2>Unggah fotomu</h2><p>Pilih ' + need() + ' foto dari galeri untuk dimasukkan ke frame.</p><button class="btn yel" id="up3"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg> Pilih foto</button> <button class="btn" id="cam3"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h2l2-3h6l2 3h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/></svg> Pakai kamera</button></div>'; $('#up3').onclick = () => $('#file').click(); $('#cam3').onclick = startCam; } else await startCam();
if (multi) initRoom();
window.__kb = { S, sess, buatGif, buatLive, get klip() { return klip; }, get room() { return room; } };

// Place desktop Retake beside the photo selector and readiness below Background.
const desktopControls = matchMedia('(min-width:861px) and (pointer:fine)');
const cameraActions = $('.sbar');
const cameraStage = $('.stage');
const cameraPanel = $('.ctl');
function placeCameraActions() {
  const retake = $('#retakeOne');
  if (desktopControls.matches) {
    $('#fthumbs').after(retake);
    cameraPanel.append(cameraActions);
  } else {
    cameraActions.prepend(retake);
    cameraStage.append(cameraActions);
  }
}
desktopControls.addEventListener('change', placeCameraActions);
placeCameraActions();
