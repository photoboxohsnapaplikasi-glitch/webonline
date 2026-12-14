import { $, $$, el, esc, toast, modal, confirmBox, copyText, share, shareSheet, download, canvasBlob, loadImg, fileToDataURL, qs, sleep, gallery, sementara, pageUrl, CFG } from './common.js';
import { STRIPS, INSTANTS, FILTERS, PATTERNS, COLORS, STICKERS, stripById, instantById, filterById, renderStrip, renderInstant, lembar4R, drawCover, drawPhoto, skalaMaks } from './frames.js';
import { muat, renderKustom, akses, layarBayar, catat, jumlahFoto, framePakai, kirimGaleri, gambarQR } from './frameku.js';
import { BACKDROPS, loadSegmenter, composite } from './latar.js';
import { muatSetelan } from './setelan.js';
import { pakaiJatah, SESI, muatSesi, siapLatar, muatGambar, mulaiSesi, resetSesi, pasangTimer } from './sesi.js';
import { upload, putItem } from './awan.js';
import { ic } from './ikon.js';
muatSetelan();

let sess = JSON.parse(sessionStorage.getItem('kb_sess') || 'null') || { mode: 'solo' };
const joinCode = (qs('kode') || '').toUpperCase();
if (joinCode) sess = { mode: joinCode.length === 8 ? 'squad' : 'duo', code: joinCode, host: false, kind: 'strip', style: 'polos' };
if (!sess.kind) { sess.kind = 'strip'; sess.style = 'polos'; }
sess.timer ||= 3; sess.auto ??= true;
const multi = sess.mode !== 'solo';
const gantian = () => multi && sess.couple === 'gantian';
const S = { mirror: true, zoom: 1, filter: 'none', latar: 'none', flash: true, shots: [], busy: false, opt: { bg: '#fffafc', pattern: 'none', caption: '', showDate: true, loc: '', stickers: [], strokes: [] }, date: new Date() };
let fimg = null; const muatFrame = async () => { if (sess.kind === 'kustom' && sess.frame) try { fimg = await muat(sess.frame); } catch { toast('Frame gagal dimuat'); } };
muatFrame();
const need = () => sess.kind === 'kustom' ? jumlahFoto(sess.frame) : (sess.kind === 'strip' ? stripById(sess.style).n : instantById(sess.style).n);

/* ---------- kamera lokal -> kanvas (zoom, cermin, latar) ---------- */
const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true;
const PW = 1280, PH = 960, HW = 1920; // pratinjau/Live 1280×960, jepretan sampai 1920×1440
const me = document.createElement('canvas'); me.width = PW; me.height = PH; const mctx = me.getContext('2d');
const raw = document.createElement('canvas'); raw.width = PW; raw.height = PH; const rctx = raw.getContext('2d');
let camOn = false, room = null, outStream = null;
function bingkai(g, W, H) { // potong video 4:3 + zoom + cermin
  const z = S.zoom, vw = vid.videoWidth, vh = vid.videoHeight, s = Math.max(W / vw, H / vh) * z, sw = W / s, sh = H / s;
  g.save(); if (S.mirror) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(vid, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H); g.restore();
}
function jepretHD() { // jepretan langsung dari kamera di resolusi asli (maks. 1920×1440)
  const vw = vid.videoWidth, vh = vid.videoHeight; if (!vw || !vh) return me;
  const W = Math.max(PW, Math.min(HW, Math.round(Math.min(vw, vh * 4 / 3) / S.zoom))), H = Math.round(W * 3 / 4);
  const r = document.createElement('canvas'); r.width = W; r.height = H; bingkai(r.getContext('2d'), W, H);
  if (S.latar === 'none') return r;
  const c = document.createElement('canvas'); c.width = W; c.height = H; composite(c.getContext('2d'), r, S.latar, performance.now()); return c;
}
function loop(t) {
  if (camOn && vid.readyState >= 2) {
    bingkai(rctx, PW, PH);
    if (S.latar === 'none') mctx.drawImage(raw, 0, 0); else composite(mctx, raw, S.latar, t);
  }
  (vid.requestVideoFrameCallback && !document.hidden) ? requestAnimationFrame(loop) : setTimeout(() => loop(performance.now()), 40);
}
async function startCam() {
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    vid.srcObject = st; await vid.play(); camOn = true; $('#msg').classList.add('hide'); $('#shoot').disabled = false;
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
function layout() {
  const peers = multi && room ? room.peers : [{ id: 'me' }]; const cap = multi ? (sess.cap || peers.length) : 1;
  tilesEl.className = 'tiles n' + Math.max(cap, peers.length); tilesEl.innerHTML = '';
  for (let i = 0; i < Math.max(cap, peers.length); i++) {
    const p = peers[i]; const t = el('<div class="tile"></div>');
    if (!p) { t.classList.add('wait'); t.textContent = 'Nunggu yang lain join…'; }
    else if (!multi || !room || p.id === room.id) { t.append(me); if (multi) t.insertAdjacentHTML('beforeend', '<span class="nm">Kamu</span>'); }
    else { let v = remoteVids.get(p.id); if (!v) { v = document.createElement('video'); v.autoplay = true; v.playsInline = true; v.muted = true; remoteVids.set(p.id, v); } const rs = room.remote(p.id); if (rs && v.srcObject !== rs) v.srcObject = rs; t.append(v); v.play().catch(() => { }); t.insertAdjacentHTML('beforeend', `<span class="nm">Teman ${i + 1}</span>`); }
    tilesEl.append(t);
  }
  $('#who').textContent = multi && room ? `${room.peers.length} dari ${sess.cap || '?'} orang udah join` : '';
}
function sources() { // urutan konsisten di semua peserta
  if (!multi || !room) return [me]; return room.peers.map((p) => (p.id === room.id ? me : remoteVids.get(p.id))).filter(Boolean);
}
function grab(i = 0) {
  let src = sources(); if (gantian()) src = [src[i % src.length]]; const n = src.length;
  if (n === 1 && src[0] === me) return jepretHD();
  const W = HW, H = W * 3 / 4, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const rects = n === 1 ? [[0, 0, W, H]] : n === 2 ? [[0, 0, W / 2, H], [W / 2, 0, W / 2, H]] : n === 3 ? [[0, 0, W / 3, H], [W / 3, 0, W / 3, H], [W * 2 / 3, 0, W / 3, H]] : [[0, 0, W / 2, H / 2], [W / 2, 0, W / 2, H / 2], [0, H / 2, W / 2, H / 2], [W / 2, H / 2, W / 2, H / 2]];
  src.slice(0, 4).forEach((s, i) => drawCover(g, s === me ? jepretHD() : s, ...rects[i])); return c;
}

/* ---------- kontrol ---------- */
const badge = () => {
  let t = `${Math.min(S.shots.length + 1, need())} / ${need()}`;
  if (gantian() && room && room.peers.length > 1) t += room.peers[S.shots.length % room.peers.length]?.id === room.id ? ' · giliran kamu' : ' · giliran temanmu';
  $('#badge').textContent = t;
};
$('#bMirror').onclick = () => { S.mirror = !S.mirror; $('#bMirror').innerHTML = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M8 7 3 12l5 5z"/><path d="m16 7 5 5-5 5z"/></svg> ' + (S.mirror ? 'Mirror' : 'No mirror'); $('#bMirror').classList.toggle('yel', S.mirror); };
function applyFx() { const f = filterById(S.filter); tilesEl.style.filter = f.css; const fx = $('#fx'); fx.style.background = f.tint ? f.tint[0] : 'none'; fx.style.opacity = f.tint ? f.tint[1] : 0; fx.style.mixBlendMode = f.tint ? f.tint[2] : 'normal'; }
function chips(box, items, cur, on) { box.innerHTML = ''; for (const it of items) { const b = el(`<button class="chip ${it.id === cur() ? 'on' : ''}">${esc(it.name)}</button>`); b.onclick = () => { on(it.id); $$('.chip', box).forEach((x) => x.classList.toggle('on', x === b)); }; box.append(b); } }
const pakaiLatar = async (id) => { if (id !== 'none') { toast('Nyiapin latar…'); try { await Promise.all([loadSegmenter(), siapLatar(id)]); } catch { return toast('Latar ini belum bisa dipakai di browser ini'); } } S.latar = id; };
function isiKontrol() {
  const t = $('#timer'); t.innerHTML = SESI.hitung.map((n) => `<option value="${n}">${n} detik</option>`).join('');
  t.value = String(SESI.hitung.includes(+sess.timer) ? sess.timer : SESI.hitungAwal);
  chips($('#filters'), FILTERS, () => S.filter, (id) => { S.filter = id; applyFx(); });
  chips($('#latars'), BACKDROPS, () => S.latar, pakaiLatar);
}
isiKontrol(); muatSesi().then(isiKontrol);
/* ---------- timer sesi (dari pilih frame sampai foto kelar) ---------- */
mulaiSesi();
const waktuHabis = async () => {
  if (!$('#camView') || $('#camView').classList.contains('hide')) return;
  while (S.busy) await sleep(300);
  if (S.shots.length && S.shots.length < need()) { const n = S.shots.length; while (S.shots.length < need()) S.shots.push(S.shots[S.shots.length % n]); recStop(); toast('Waktunya habis, fotomu langsung kita jadiin'); return showResult(); }
  if (S.shots.length >= need()) return;
  $('#shoot').disabled = true;
  const d = modal(`<h3>Waktu sesimu habis</h3><p class="mute">Sesi foto dibatasi ${SESI.menit} menit dari pilih frame. Pilih frame lagi buat mulai sesi baru, ya.</p><div class="row jc"><button class="btn pri" id="tmB">Mulai sesi baru</button></div>`, { closable: false });
  $('#tmB', d.box).onclick = async () => { resetSesi(); await room?.leave(); location.href = 'gaya'; };
};
const tmr = pasangTimer(waktuHabis);
$('#bFilter').onclick = () => { $('#filters').classList.toggle('hide'); $('#latars').classList.add('hide'); };
$('#bLatar').onclick = () => { $('#latars').classList.toggle('hide'); $('#filters').classList.add('hide'); };
$$('#zoom button').forEach((b) => b.onclick = () => { S.zoom = +b.dataset.z; $$('#zoom button').forEach((x) => x.classList.toggle('on', x === b)); });
$('#bFlash').onclick = () => { S.flash = !S.flash; $('#bFlash').style.background = S.flash ? 'var(--acc2)' : ''; toast(S.flash ? 'Kilat layar nyala' : 'Kilat layar mati'); }; $('#bFlash').style.background = 'var(--acc2)';
$('#upload').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const fs = [...e.target.files].slice(0, need()); if (!fs.length) return; if (multi) return toast('Galeri cuma bisa dipakai di mode Sendirian');
  S.shots = []; for (const f of fs) S.shots.push(await loadImg(await fileToDataURL(f))); while (S.shots.length < need()) S.shots.push(S.shots[S.shots.length % fs.length]);
  S.date = new Date(); liveBlob = null; showResult(); e.target.value = '';
};
$('#exit').onclick = async () => { if (S.shots.length || multi) { if (!(await confirmBox('Yakin mau udahan?', 'Foto yang belum di-download bakal hilang, lho.', 'Udahan', 'Lanjut foto'))) return; } await room?.leave(); location.href = 'bilik'; };

/* ---------- sesi foto ---------- */
let rec = null, recChunks = [], liveBlob = null;
function recStart() {
  if (rec || !outStream || !window.MediaRecorder) return; liveBlob = null; recChunks = [];
  try { rec = new MediaRecorder(outStream, { videoBitsPerSecond: 5e6 }); rec.ondataavailable = (e) => e.data.size && recChunks.push(e.data); rec.onstop = () => { liveBlob = new Blob(recChunks, { type: rec.mimeType || 'video/webm' }); rec = null; }; rec.start(); } catch { rec = null; }
}
const recStop = () => { try { rec?.stop(); } catch { } };
// one = true: satu foto per tekan (ritme manual)
async function runSession(timer, one = false) {
  if (S.busy) return; S.busy = true; if (!one || S.shots.length >= need()) { S.shots = []; $('#thumbs').innerHTML = ''; } $('#shoot').disabled = true; S.date = new Date(); recStart();
  do {
    badge();
    for (let k = timer; k > 0; k--) { $('#count').textContent = k; await sleep(1000); }
    $('#count').textContent = ''; if (S.flash) { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
    await sleep(60); const shot = grab(S.shots.length); S.shots.push(shot);
    const th = document.createElement('canvas'); th.width = 160; th.height = 120; th.getContext('2d').drawImage(shot, 0, 0, 160, 120); $('#thumbs').append(th);
    await sleep(700);
  } while (!one && S.shots.length < need());
  S.busy = false; $('#shoot').disabled = false; badge();
  if (S.shots.length >= need()) { recStop(); showResult(); }
}
$('#shoot').onclick = () => {
  const timer = +$('#timer').value, one = !sess.auto;
  if (multi) { if (!room) return; if (room.peers.length < 2) return toast('Tunggu temanmu join dulu, ya'); room.send({ t: 'go', timer, one }); }
  runSession(timer, one);
};

/* ---------- hasil ---------- */
let outCanvas, base, raf = 0;
const EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
function render() {
  base = sess.kind === 'kustom' ? renderKustom(sess.frame, fimg, S.shots, { filter: S.filter, scale: skalaMaks(sess.frame.w, sess.frame.h) }) : sess.kind === 'strip' ? renderStrip(sess.style, S.shots, { filter: S.filter, date: S.date, scale: 3 }) : renderInstant(sess.style, S.shots, { ...S.opt, stickers: [], strokes: [], filter: S.filter, date: S.date, scale: skalaMaks(1200, 1500) });
  if (!outCanvas || outCanvas.width !== base.width || outCanvas.height !== base.height) {
    outCanvas = document.createElement('canvas'); outCanvas.width = base.width; outCanvas.height = base.height;
    const pv = $('#pv'); pv.innerHTML = ''; pv.append(outCanvas); bindCanvas(outCanvas);
  }
  compose(); $('#pv2').src = '';
}
function compose() { // foto dasar + coretan + stiker
  const c = outCanvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, outCanvas.width, outCanvas.height); c.drawImage(base, 0, 0);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const k of S.opt.strokes) { c.strokeStyle = k.c; c.lineWidth = k.w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); k.p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (k.p.length === 1) c.lineTo(k.p[0][0] + .1, k.p[0][1]); c.stroke(); }
  for (const k of S.opt.stickers) { if (k.img) { const r = k.img.naturalHeight / k.img.naturalWidth || 1, w = k.s * (r > 1 ? 1 / r : 1), h = w * r; c.drawImage(k.img, k.x - w / 2, k.y - h / 2, w, h); } else { c.font = `${k.s}px ${EMO}`; c.fillText(k.e, k.x, k.y); } }
  outCanvas.style.touchAction = S.drawing || S.opt.stickers.length ? 'none' : '';
}
const recompose = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; compose(); }); };
const pilihStiker = (k) => { S.sel = k; const r = $('#sz'); if (r && k) { r.value = Math.round(k.s / outCanvas.width * 100); $('#szv').textContent = r.value + '%'; } };
let savedOnce = false;
async function showResult() {
  $('#camView').classList.add('hide'); $('#resView').classList.remove('hide'); savedOnce = false; tmr.stop(); resetSesi(); dipajang = false; catat('sesi'); pakaiJatah(); if (localStorage.getItem('kb_login') === '1') import('./akun.js').then((m) => m.sinkron(true)).catch(() => {}); if (sess.frame?.srv) framePakai(sess.frame.id); buildTools(); await document.fonts.ready; if (sess.kind === 'kustom' && !fimg) await muatFrame(); render(); window.scrollTo(0, 0);
  try { await gallery.add(await canvasBlob(outCanvas), { kind: sess.kind, style: sess.style }); savedOnce = true; } catch { }
}
function backToCam() { mulaiSesi(true); tmr.ulang(); toCetak(false); S.shots = []; S.opt.stickers = []; S.opt.strokes = []; $('#thumbs').innerHTML = ''; badge(); $('#resView').classList.add('hide'); $('#camView').classList.remove('hide'); }
$('#retake').onclick = () => { if (multi && room) room.send({ t: 'retake' }); backToCam(); };
const fname = () => `ohsnap-photobox-${Date.now()}.png`;
$('#save').onclick = async () => { const g = await gerbang(); if (!g) return; download(await canvasBlob(sess.kind === 'strip' ? lembar4R(outCanvas) : outCanvas), fname()); catat(g === 'pro' ? 'unduh_pro' : 'unduh'); toast('Udah ke-save'); pajang(); };
$('#shareR').onclick = async () => { const g = await gerbang(); if (g) { catat('bagikan'); share({ title: CFG.brand, text: 'Hasil fotoku di ' + CFG.brand, blob: await canvasBlob(outCanvas), name: fname() }); pajang(); } };
// Dinding Oh Snap: cuma kalau kotak "pajang" dicentang customer
let dipajang = false;
async function pajang() {
  if (dipajang || !$('#pjg')?.checked) return; dipajang = true;
  try {
    const k = Math.min(1, 1400 / Math.max(outCanvas.width, outCanvas.height)), c = document.createElement('canvas'); c.width = Math.round(outCanvas.width * k); c.height = Math.round(outCanvas.height * k); c.getContext('2d').drawImage(outCanvas, 0, 0, c.width, c.height);
    const url = await upload(await canvasBlob(c, 'image/jpeg', .88), 'sorotan');
    await putItem('sorotan', { url, nama: (localStorage.kb_nama || 'Anonim').slice(0, 24), cap: '' });
    localStorage.kb_nspot = (+localStorage.kb_nspot || 0) + 1; toast('Fotomu ikut mejeng di Dinding Oh Snap');
  } catch { dipajang = false; }
}

function efekThumb(box) {
  const src = S.shots[0], dpr = Math.min(2, devicePixelRatio || 1), w = 120, h = 90;
  box.innerHTML = '';
  for (const f of FILTERS) {
    const b = el(`<button class="eft ${f.id === S.filter ? 'on' : ''}" aria-pressed="${f.id === S.filter}"><span>${esc(f.name)}</span></button>`);
    const c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr;
    if (src) try { drawPhoto(c.getContext('2d'), src, 0, 0, c.width, c.height, f.id); } catch { }
    b.prepend(c);
    b.onclick = () => { S.filter = f.id; render(); $$('.eft', box).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); };
    box.append(b);
  }
}
function buildTools() {
  const t = $('#tools'), k = sess.kind;
  const tabs = k === 'instant' ? ['Efek', 'Stiker', 'Coret', 'Latar', 'Teks', 'Tanggal'] : ['Efek', 'Stiker', 'Coret'];
  const IK = { Efek: 'wand', Stiker: 'star', Coret: 'edit', Latar: 'palette', Teks: 'type', Tanggal: 'cal' };
  t.innerHTML = `<h3>Edit fotomu</h3><div class="ed"><div class="etabs" role="tablist" aria-orientation="vertical">${tabs.map((x, i) => `<button class="etab ${i ? '' : 'on'}" role="tab" aria-selected="${!i}" data-tab="${x}">${ic(IK[x])}<span>${x}</span></button>`).join('')}</div><div class="epan">
<div data-p="Efek"><div class="efg" id="rF"></div></div>
<div data-p="Stiker" class="hide"><p class="small mute">Tap stiker buat nambah. Seret di foto buat geser, tap 2x buat hapus. Tap stikernya dulu, terus atur ukurannya di bawah.</p><label class="f">Ukuran stiker <b id="szv">13%</b></label><input type="range" class="rng" id="sz" min="4" max="45" value="13"><div id="stk"></div></div>
<div data-p="Coret" class="hide"><label class="row"><input type="checkbox" id="dr"> Mode coret (gambar langsung di foto)</label><div class="row" id="dcol" style="margin-top:8px"></div><label class="f">Tebal coretan <b id="dwv">10</b></label><input type="range" class="rng" id="dw" min="2" max="60" value="10"><button class="btn sm" id="undo" style="margin-top:10px"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg> Urungkan</button></div>
<div data-p="Latar" class="hide"><label class="f">Warna</label><div class="row" id="cols"></div><label class="f">Motif</label><div class="chips" id="pats"></div></div>
<div data-p="Teks" class="hide"><label class="f">Tulisan (maks. 80)</label><input class="inp" id="cap" maxlength="80" placeholder="Tulis sesuatu yang manis…"></div>
<div data-p="Tanggal" class="hide"><label class="row"><input type="checkbox" id="sd" checked> Tampilkan tanggal</label><label class="f">Lokasi</label><input class="inp" id="loc" maxlength="40" placeholder="mis. Yogyakarta"></div></div></div>`;
  $$('[data-p]', t).forEach((p) => { if (!tabs.includes(p.dataset.p)) p.remove(); });
  $$('[data-tab]', t).forEach((b) => b.onclick = () => { $$('[data-tab]', t).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); }); $$('[data-p]', t).forEach((p) => p.classList.toggle('hide', p.dataset.p !== b.dataset.tab)); });
  const sw = (box, cur, on) => COLORS.forEach((c) => { const b = el(`<button class="sw ${c === cur ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`); b.onclick = () => { $$('.sw', box).forEach((x) => x.classList.toggle('on', x === b)); on(c); }; box.append(b); });
  efekThumb($('#rF'));
  $('#stk').innerHTML = SESI.stiker.map((g) => `<div class="small mute">${esc(g.nama)}</div><div>${[...new Intl.Segmenter().segment(g.isi)].filter((x) => x.segment.trim()).map((x) => `<button class="stk">${x.segment}</button>`).join('')}${g.gambar.map((u) => `<button class="stk gb" data-u="${esc(u)}" aria-label="Stiker gambar"><img src="${esc(u)}" alt="" crossorigin="anonymous" loading="lazy"></button>`).join('')}</div>`).join('');
  $$('.stk').forEach((b) => b.onclick = async () => {
    const W = outCanvas.width, H = outCanvas.height; const k = { x: W * (.25 + Math.random() * .5), y: H * (.2 + Math.random() * .6), s: Math.round(W * (+$('#sz').value) / 100) };
    if (b.dataset.u) { try { k.img = await muatGambar(b.dataset.u); } catch { return toast('Stikernya gagal dimuat'); } } else k.e = b.textContent;
    S.opt.stickers.push(k); S.sel = k; compose();
  });
  $('#sz').oninput = (e) => { $('#szv').textContent = e.target.value + '%'; if (S.sel && S.opt.stickers.includes(S.sel)) { S.sel.s = Math.round(outCanvas.width * (+e.target.value) / 100); recompose(); } };
  S.drawW = S.drawW || 10; $('#dw').value = S.drawW; $('#dwv').textContent = S.drawW; $('#dw').oninput = (e) => { S.drawW = +e.target.value; $('#dwv').textContent = S.drawW; };
  S.drawCol = S.drawCol || '#e8447f'; sw($('#dcol'), S.drawCol, (c) => { S.drawCol = c; });
  $('#dr').checked = !!S.drawing; $('#dr').onchange = (e) => { S.drawing = e.target.checked; compose(); }; $('#undo').onclick = () => { S.opt.strokes.pop(); compose(); };
  if (k === 'instant') {
    sw($('#cols'), S.opt.bg, (c) => { S.opt.bg = c; render(); });
    chips($('#pats'), PATTERNS, () => S.opt.pattern, (id) => { S.opt.pattern = id; render(); });
    $('#cap').value = S.opt.caption; $('#cap').oninput = (e) => { S.opt.caption = e.target.value; render(); };
    $('#sd').checked = S.opt.showDate; $('#sd').onchange = (e) => { S.opt.showDate = e.target.checked; render(); };
    $('#loc').value = S.opt.loc; $('#loc').oninput = (e) => { S.opt.loc = e.target.value; render(); };
  }
}

/* ---------- cetak ---------- */
const toCetak = (on) => { if (on) qrLink = null; $('#editV').classList.toggle('hide', on); $('#cetakV').classList.toggle('hide', !on); if (on) $('#pv2').src = outCanvas.toDataURL('image/jpeg', .9); $('#bLive').disabled = !liveBlob; window.scrollTo(0, 0); };
$('#next').onclick = () => toCetak(true); $('#backEdit').onclick = () => toCetak(false);
let lewatIklan = false;
// Download standar (gratis): nonton iklan singkat dulu. Premium & developer langsung.
async function gerbang() {
  await muatSetelan();
  try { const a = await akses(); if (a) { if (a === 'admin') toast('Mode developer · tanpa iklan'); return 'pro'; } } catch { }
  if (lewatIklan) return 'free';
  const ik = CFG.iklan || {}, dtk = Math.max(3, Math.min(30, +ik.detik || 5)), pakai = ik.aktif && ik.gambar;
  const isi = pakai
    ? `<a class="ikl" href="${esc(ik.link || '#')}" target="_blank" rel="noopener sponsored"><img src="${esc(ik.gambar)}" alt="${esc(ik.judul || 'Iklan')}"></a>${ik.judul ? `<p class="small" style="margin:8px 0 0"><b>${esc(ik.judul)}</b></p>` : ''}`
    : `<div class="ikl ikl0"><span class="eyebrow">Oh Snap Photobox</span><b>Cetak fotomu di booth Oh Snap</b><p class="small">Rp${(+CFG.hargaCetak || 0).toLocaleString('id-ID')} per lembar ${esc(CFG.ukuranCetak || '')}, ambil di ${CFG.cabang.map((c) => c.nama || c).slice(0, 5).join(', ')}.</p></div>`;
  return new Promise((res) => {
    const d = modal(`<h3>Download standar</h3><p class="small mute" style="margin:4px 0 10px">Gratis, cukup lihat iklan sebentar. Mau GIF, Live, dan foto satuan? Ambil yang Premium.</p><div class="iklw"><span class="ikt">Iklan</span>${isi}</div>
<div class="row jc" style="margin-top:14px"><button class="btn sm" id="gX">Batal</button><button class="btn sm" id="gPro">Premium</button><button class="btn pri" id="gOk" disabled>Download dalam <b id="gN">${dtk}</b></button></div>`, { closable: false });
    let ok = null, n = dtk; const fin = (v) => { ok = v; clearInterval(t); d.close(); res(ok); };
    const t = setInterval(() => { n--; if (n > 0) $('#gN', d.box).textContent = n; else { clearInterval(t); const b = $('#gOk', d.box); b.disabled = false; b.textContent = 'Download sekarang'; } }, 1000);
    catat('iklan');
    $('#gOk', d.box).onclick = () => { lewatIklan = true; fin('free'); }; $('#gX', d.box).onclick = () => fin(null);
    $('#gPro', d.box).onclick = async () => { clearInterval(t); d.close(); res(await premium() ? 'pro' : null); };
  });
}
async function premium() { try { const a = await akses(); if (a) { if (a === 'admin') toast('Mode developer · gratis'); return true; } return await layarBayar('Buka Premium', 'premium') && !!(await akses()); } catch { toast('Akses premium gagal dicek'); return false; } }
async function buatGif() {
  const { GIFEncoder, quantize, applyPalette } = await import('https://cdn.jsdelivr.net/npm/gifenc@1.0.3/+esm');
  const W = 960, H = 720, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), gif = GIFEncoder();
  for (const sh of S.shots) { drawPhoto(g, sh, 0, 0, W, H, S.filter); const d = g.getImageData(0, 0, W, H).data, pal = quantize(d, 256); gif.writeFrame(applyPalette(d, pal), W, H, { palette: pal, delay: 550 }); }
  gif.finish(); return new Blob([gif.bytes()], { type: 'image/gif' });
}
$('#bGif').onclick = async () => { if (!(await premium())) return; toast('Lagi bikin GIF…'); try { download(await buatGif(), `ohsnap-photobox-${Date.now()}.gif`); catat('gif'); } catch { toast('GIF-nya gagal dibuat'); } };
$('#bLive').onclick = async () => { if (!liveBlob) return toast('Live cuma ada kalau fotonya dari kamera'); if (!(await premium())) return; catat('live'); download(liveBlob, `ohsnap-photobox-${Date.now()}.${liveBlob.type.includes('mp4') ? 'mp4' : 'webm'}`); };
let qrLink = null;
async function fileHasil() {
  const out = sess.kind === 'strip' ? [[await canvasBlob(lembar4R(outCanvas)), 'hasil-foto-4r.png'], [await canvasBlob(outCanvas), 'strip-2r.png']] : [[await canvasBlob(outCanvas), 'hasil-foto.png']];
  for (const [i, sh] of [...new Set(S.shots)].entries()) {
    const c = document.createElement('canvas'); c.width = sh.naturalWidth || sh.videoWidth || sh.width; c.height = sh.naturalHeight || sh.videoHeight || sh.height;
    drawPhoto(c.getContext('2d'), sh, 0, 0, c.width, c.height, S.filter); out.push([await canvasBlob(c, 'image/jpeg', 1), `jepretan-${i + 1}.jpg`]);
  }
  if (S.shots.length > 1) try { out.push([await buatGif(), 'animasi.gif']); } catch { }
  if (liveBlob && liveBlob.size < 30e6) out.push([liveBlob, 'live.' + (liveBlob.type.includes('mp4') ? 'mp4' : 'webm')]);
  return out;
}
$('#bQr').onclick = async () => {
  if (!(await premium())) return;
  const b = $('#bQr');
  if (!qrLink) {
    b.disabled = true; const t = b.innerHTML; b.textContent = 'Lagi nyimpen fotomu…';
    try { const r = await kirimGaleri(await fileHasil(), sess.kind); qrLink = pageUrl('ambil?g=' + r.id); }
    catch (e) { toast(e.message || 'Gagal upload, coba lagi'); return; } finally { b.disabled = false; b.innerHTML = t; }
  }
  const m = modal(`<h3>Scan buat ambil fotomu</h3><img src="${await gambarQR(qrLink)}" alt="QR download" style="width:min(260px,80%);display:block;margin:10px auto;image-rendering:pixelated"><p class="small mute center">Buka kamera HP, arahkan ke QR ini. Semua file (foto, GIF, Live) ada di sana.</p><div class="row jc"><button class="btn sm" id="qL">Salin link</button><a class="btn sm" href="${esc(qrLink)}" target="_blank" rel="noopener">Buka</a><button class="btn sm pri" data-close>Selesai</button></div>`);
  $('#qL', m.box).onclick = () => copyText(qrLink);
};
$('#bBooth').onclick = async () => { try { const dobel = sess.kind === 'strip'; await sementara.set('cetak', dobel ? await canvasBlob(lembar4R(outCanvas), 'image/jpeg', 1) : await canvasBlob(outCanvas)); sessionStorage.removeItem('kb_cetak'); sessionStorage.setItem('kb_dobel', dobel ? '1' : ''); } catch { return toast('Fotonya gagal disiapin, coba lagi'); } location.href = 'cetak'; };

function bindCanvas(cv) {
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  let drag = null, off = [0, 0], stroke = null, lastTap = 0;
  cv.onpointerdown = (e) => {
    const [x, y] = pt(e);
    if (S.drawing) { cv.setPointerCapture(e.pointerId); stroke = { c: S.drawCol, w: Math.round((S.drawW || 10) * cv.width / 1200), p: [[x, y]] }; S.opt.strokes.push(stroke); recompose(); return; }
    const i = S.opt.stickers.findLastIndex((s) => Math.abs(s.x - x) < s.s * .6 && Math.abs(s.y - y) < s.s * .6); if (i < 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    if (Date.now() - lastTap < 320) { S.opt.stickers.splice(i, 1); S.sel = null; lastTap = 0; compose(); return; }
    lastTap = Date.now(); drag = S.opt.stickers.splice(i, 1)[0]; S.opt.stickers.push(drag); off = [drag.x - x, drag.y - y]; pilihStiker(drag);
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
  room.on('peers', (list) => { const h = list.find((p) => p.host); if (h?.cap) sess.cap = h.cap; layout(); badge(); if (sess.host) room.send(state()); });
  room.on('stream', () => layout()); room.on('gone', (id) => { remoteVids.delete(id); toast('Ada yang cabut dari sesi'); });
  room.on('msg', (m) => {
    if (m.t === 'state' && !sess.host) { sess.kind = m.kind; sess.style = m.style; sess.cap = m.cap; sess.frame = m.frame; sess.couple = m.couple; sess.auto = m.auto; muatFrame(); badge(); layout(); }
    if (m.t === 'go') { if (!$('#resView').classList.contains('hide')) backToCam(); runSession(m.timer, m.one); }
    if (m.t === 'retake') { backToCam(); toast('Temanmu minta foto ulang'); }
  });
  layout();
}
window.addEventListener('pagehide', () => room?.leave());
badge(); layout(); applyFx();
if (sess.src === 'upload' && !multi) { $('#msg').innerHTML = '<div><h2>Unggah fotomu</h2><p>Pilih ' + need() + ' foto dari galeri untuk dimasukkan ke frame.</p><button class="btn yel" id="up3"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg> Pilih foto</button> <button class="btn" id="cam3"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9a2 2 0 0 1 2-2h2l2-3h6l2 3h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/></svg> Pakai kamera</button></div>'; $('#up3').onclick = () => $('#file').click(); $('#cam3').onclick = startCam; } else await startCam();
if (multi) initRoom();
window.__kb = { S, sess, buatGif, get room() { return room; } };
