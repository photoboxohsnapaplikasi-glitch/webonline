import { $, $$, el, esc, toast, modal, confirmBox, copyText, share, shareSheet, download, canvasBlob, loadImg, fileToDataURL, qs, sleep, gallery, pageUrl, CFG } from './common.js';
import { STRIPS, INSTANTS, FILTERS, PATTERNS, COLORS, STICKERS, stripById, instantById, filterById, renderStrip, renderInstant, drawCover } from './frames.js';
import { muat, renderKustom } from './frameku.js';
import { BACKDROPS, loadSegmenter, composite } from './latar.js';

let sess = JSON.parse(sessionStorage.getItem('kb_sess') || 'null') || { mode: 'solo' };
const joinCode = (qs('kode') || '').toUpperCase();
if (joinCode) sess = { mode: joinCode.length === 8 ? 'squad' : 'duo', code: joinCode, host: false, kind: 'strip', style: 'polos' };
if (!sess.kind) { sess.kind = 'strip'; sess.style = 'polos'; }
const multi = sess.mode !== 'solo';
const S = { zoom: 1, filter: 'none', latar: 'none', flash: true, shots: [], busy: false, opt: { bg: '#fffdf8', pattern: 'none', caption: '', showDate: true, loc: '', stickers: [], strokes: [] }, date: new Date() };
let fimg = null; const muatFrame = async () => { if (sess.kind === 'kustom' && sess.frame) try { fimg = await muat(sess.frame); } catch { toast('Frame gagal dimuat'); } };
muatFrame();
const need = () => sess.kind === 'kustom' ? (sess.frame?.slots.length || 1) : (sess.kind === 'strip' ? stripById(sess.style).n : instantById(sess.style).n);

/* ---------- kamera lokal -> kanvas (zoom, cermin, latar) ---------- */
const vid = document.createElement('video'); vid.muted = true; vid.playsInline = true;
const me = document.createElement('canvas'); me.width = 960; me.height = 720; const mctx = me.getContext('2d');
const raw = document.createElement('canvas'); raw.width = 960; raw.height = 720; const rctx = raw.getContext('2d');
let camOn = false, room = null, outStream = null;
function loop(t) {
  if (camOn && vid.readyState >= 2) {
    const z = S.zoom, vw = vid.videoWidth, vh = vid.videoHeight, s = Math.max(960 / vw, 720 / vh) * z, sw = 960 / s, sh = 720 / s;
    rctx.save(); rctx.translate(960, 0); rctx.scale(-1, 1); rctx.drawImage(vid, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, 960, 720); rctx.restore();
    if (S.latar === 'none') mctx.drawImage(raw, 0, 0); else composite(mctx, raw, S.latar, t);
  }
  (vid.requestVideoFrameCallback && !document.hidden) ? requestAnimationFrame(loop) : setTimeout(() => loop(performance.now()), 40);
}
async function startCam() {
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    vid.srcObject = st; await vid.play(); camOn = true; $('#msg').classList.add('hide'); $('#shoot').disabled = false;
    outStream = me.captureStream(24); room?.setStream(outStream);
  } catch (e) {
    const nf = e.name === 'NotFoundError' || e.name === 'OverconstrainedError';
    $('#msg').innerHTML = `<div><h2>${nf ? 'Kamera tidak ditemukan' : 'Akses kamera ditolak'}</h2><p>${nf ? 'Tidak ada kamera yang terdeteksi di perangkat ini. Sambungkan kamera lalu coba lagi, atau pakai foto dari galeri.' : 'Izinkan kamera lewat ikon gembok di bilah alamat, lalu coba lagi.'}</p><button class="btn yel" id="enable">Coba lagi</button> <button class="btn" id="up2">🖼️ Pakai foto</button></div>`;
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
    if (!p) { t.classList.add('wait'); t.textContent = 'Menunggu yang lain bergabung…'; }
    else if (!multi || !room || p.id === room.id) { t.append(me); if (multi) t.insertAdjacentHTML('beforeend', '<span class="nm">Kamu</span>'); }
    else { let v = remoteVids.get(p.id); if (!v) { v = document.createElement('video'); v.autoplay = true; v.playsInline = true; v.muted = true; remoteVids.set(p.id, v); } const rs = room.remote(p.id); if (rs && v.srcObject !== rs) v.srcObject = rs; t.append(v); v.play().catch(() => { }); t.insertAdjacentHTML('beforeend', `<span class="nm">Teman ${i + 1}</span>`); }
    tilesEl.append(t);
  }
  $('#who').textContent = multi && room ? `${room.peers.length} dari ${sess.cap || '?'} orang di bilik` : '';
}
function sources() { // urutan konsisten di semua peserta
  if (!multi || !room) return [me]; return room.peers.map((p) => (p.id === room.id ? me : remoteVids.get(p.id))).filter(Boolean);
}
function grab() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 960; const g = c.getContext('2d'); const src = sources(), n = src.length;
  const rects = n === 1 ? [[0, 0, 1280, 960]] : n === 2 ? [[0, 0, 640, 960], [640, 0, 640, 960]] : n === 3 ? [[0, 0, 427, 960], [427, 0, 426, 960], [853, 0, 427, 960]] : [[0, 0, 640, 480], [640, 0, 640, 480], [0, 480, 640, 480], [640, 480, 640, 480]];
  src.slice(0, 4).forEach((s, i) => drawCover(g, s, ...rects[i])); return c;
}

/* ---------- kontrol ---------- */
const badge = () => { $('#badge').textContent = `${Math.min(S.shots.length + 1, need())} / ${need()}`; };
function applyFx() { const f = filterById(S.filter); tilesEl.style.filter = f.css; const fx = $('#fx'); fx.style.background = f.tint ? f.tint[0] : 'none'; fx.style.opacity = f.tint ? f.tint[1] : 0; fx.style.mixBlendMode = f.tint ? f.tint[2] : 'normal'; }
function chips(box, items, cur, on) { box.innerHTML = ''; for (const it of items) { const b = el(`<button class="chip ${it.id === cur() ? 'on' : ''}">${esc(it.name)}</button>`); b.onclick = () => { on(it.id); $$('.chip', box).forEach((x) => x.classList.toggle('on', x === b)); }; box.append(b); } }
chips($('#filters'), FILTERS, () => S.filter, (id) => { S.filter = id; applyFx(); });
chips($('#latars'), BACKDROPS, () => S.latar, async (id) => { if (id !== 'none') { toast('Menyiapkan latar…'); try { await loadSegmenter(); } catch { return toast('Latar virtual tidak didukung di peramban ini'); } } S.latar = id; });
$('#bFilter').onclick = () => { $('#filters').classList.toggle('hide'); $('#latars').classList.add('hide'); };
$('#bLatar').onclick = () => { $('#latars').classList.toggle('hide'); $('#filters').classList.add('hide'); };
$$('#zoom button').forEach((b) => b.onclick = () => { S.zoom = +b.dataset.z; $$('#zoom button').forEach((x) => x.classList.toggle('on', x === b)); });
$('#bFlash').onclick = () => { S.flash = !S.flash; $('#bFlash').style.background = S.flash ? 'var(--acc2)' : ''; toast(S.flash ? 'Kilat layar nyala' : 'Kilat layar mati'); }; $('#bFlash').style.background = 'var(--acc2)';
$('#upload').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const fs = [...e.target.files].slice(0, need()); if (!fs.length) return; if (multi) return toast('Unggah foto hanya untuk Bilik Sendiri');
  S.shots = []; for (const f of fs) S.shots.push(await loadImg(await fileToDataURL(f))); while (S.shots.length < need()) S.shots.push(S.shots[S.shots.length % fs.length]);
  S.date = new Date(); showResult(); e.target.value = '';
};
$('#exit').onclick = async () => { if (S.shots.length || multi) { if (!(await confirmBox('Keluar dari bilik?', 'Foto yang belum disimpan akan hilang.', 'Keluar', 'Tetap di sini'))) return; } await room?.leave(); location.href = 'bilik.html'; };

/* ---------- sesi jepret ---------- */
async function runSession(timer) {
  if (S.busy) return; S.busy = true; S.shots = []; $('#shoot').disabled = true; $('#thumbs').innerHTML = ''; S.date = new Date();
  for (let i = 0; i < need(); i++) {
    badge();
    for (let k = timer; k > 0; k--) { $('#count').textContent = k; await sleep(1000); }
    $('#count').textContent = ''; if (S.flash) { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
    await sleep(60); const shot = grab(); S.shots.push(shot);
    const th = document.createElement('canvas'); th.width = 160; th.height = 120; th.getContext('2d').drawImage(shot, 0, 0, 160, 120); $('#thumbs').append(th);
    await sleep(700);
  }
  S.busy = false; $('#shoot').disabled = false; showResult();
}
$('#shoot').onclick = () => {
  const timer = +$('#timer').value;
  if (multi) { if (!room) return; if (room.peers.length < 2) return toast('Tunggu temanmu bergabung dulu'); room.send({ t: 'go', timer }); }
  runSession(timer);
};

/* ---------- hasil ---------- */
let outCanvas;
function render() {
  outCanvas = sess.kind === 'kustom' ? renderKustom(sess.frame, fimg, S.shots, { filter: S.filter }) : sess.kind === 'strip' ? renderStrip(sess.style, S.shots, { filter: S.filter, date: S.date, scale: 2 }) : renderInstant(sess.style, S.shots, { ...S.opt, filter: S.filter, date: S.date });
  const pv = $('#pv'); pv.innerHTML = ''; pv.append(outCanvas); if (sess.kind === 'instant') bindCanvas(outCanvas);
}
let savedOnce = false;
async function showResult() {
  $('#camView').classList.add('hide'); $('#resView').classList.remove('hide'); savedOnce = false; buildTools(); await document.fonts.ready; if (sess.kind === 'kustom' && !fimg) await muatFrame(); render(); window.scrollTo(0, 0);
  try { await gallery.add(await canvasBlob(outCanvas, 'image/jpeg', .9), { kind: sess.kind, style: sess.style }); savedOnce = true; } catch { }
}
function backToCam() { S.shots = []; $('#thumbs').innerHTML = ''; badge(); $('#resView').classList.add('hide'); $('#camView').classList.remove('hide'); }
$('#retake').onclick = () => { if (multi && room) room.send({ t: 'retake' }); backToCam(); };
const fname = () => `kilasbooth-${Date.now()}.png`;
$('#save').onclick = async () => { download(await canvasBlob(outCanvas), fname()); toast('Tersimpan ke perangkat'); };
$('#shareR').onclick = async () => share({ title: CFG.brand, text: 'Strip fotoku dari ' + CFG.brand, blob: await canvasBlob(outCanvas), name: fname() });
$('#spot').onclick = async () => { sessionStorage.setItem('kb_spot', outCanvas.toDataURL('image/jpeg', .85)); location.href = 'profil.html#sorotan'; };

function buildTools() {
  const t = $('#tools');
  if (sess.kind === 'kustom') { t.innerHTML = '<h3>Filter</h3><div class="chips" id="rF"></div><p class="small mute">Frame: ' + esc(sess.frame.nama) + '</p>'; }
  else if (sess.kind === 'strip') {
    t.innerHTML = '<h3>Filter</h3><div class="chips" id="rF"></div><h3>Gaya strip</h3><div class="chips" id="rS"></div>';
    chips($('#rS'), STRIPS.filter((s) => s.n <= S.shots.length), () => sess.style, (id) => { sess.style = id; render(); });
  } else {
    t.innerHTML = `<h3>Hias bingkai</h3><div class="tabs">${['Latar', 'Teks', 'Tanggal', 'Stiker', 'Coret', 'Filter', 'Tata'].map((x, i) => `<button class="chip ${i ? '' : 'on'}" data-tab="${x}">${x}</button>`).join('')}</div>
<div data-p="Latar"><label class="f">Warna</label><div class="row" id="cols"></div><label class="f">Motif</label><div class="chips" id="pats"></div></div>
<div data-p="Teks" class="hide"><label class="f">Tulisan (maks. 80)</label><input class="inp" id="cap" maxlength="80" placeholder="Tulis sesuatu yang manis…"></div>
<div data-p="Tanggal" class="hide"><label class="row"><input type="checkbox" id="sd" checked> Tampilkan tanggal</label><label class="f">Lokasi</label><input class="inp" id="loc" maxlength="40" placeholder="mis. Yogyakarta"></div>
<div data-p="Stiker" class="hide"><p class="small mute">Ketuk untuk menambah. Seret di foto untuk memindah, ketuk dua kali untuk menghapus.</p><div id="stk"></div></div>
<div data-p="Coret" class="hide"><label class="row"><input type="checkbox" id="dr"> Mode coret (gambar langsung di foto)</label><div class="row" id="dcol" style="margin-top:8px"></div><button class="btn sm" id="undo" style="margin-top:10px">↶ Urungkan</button></div>
<div data-p="Filter" class="hide"><div class="chips" id="rF"></div></div><div data-p="Tata" class="hide"><div class="chips" id="rS"></div></div>`;
    $$('[data-tab]', t).forEach((b) => b.onclick = () => { $$('[data-tab]', t).forEach((x) => x.classList.toggle('on', x === b)); $$('[data-p]', t).forEach((p) => p.classList.toggle('hide', p.dataset.p !== b.dataset.tab)); });
    const sw = (box, cur, on) => COLORS.forEach((c) => { const b = el(`<button class="sw ${c === cur ? 'on' : ''}" style="background:${c}" aria-label="${c}"></button>`); b.onclick = () => { $$('.sw', box).forEach((x) => x.classList.toggle('on', x === b)); on(c); }; box.append(b); });
    sw($('#cols'), S.opt.bg, (c) => { S.opt.bg = c; render(); });
    chips($('#pats'), PATTERNS, () => S.opt.pattern, (id) => { S.opt.pattern = id; render(); });
    $('#cap').value = S.opt.caption; $('#cap').oninput = (e) => { S.opt.caption = e.target.value; render(); };
    $('#sd').checked = S.opt.showDate; $('#sd').onchange = (e) => { S.opt.showDate = e.target.checked; render(); };
    $('#loc').value = S.opt.loc; $('#loc').oninput = (e) => { S.opt.loc = e.target.value; render(); };
    $('#stk').innerHTML = Object.entries(STICKERS).map(([k, v]) => `<div class="small mute">${k}</div><div>${[...new Intl.Segmenter().segment(v)].map((s) => `<button class="stk">${s.segment}</button>`).join('')}</div>`).join('');
    $$('.stk').forEach((b) => b.onclick = () => { S.opt.stickers.push({ e: b.textContent, x: 300 + Math.random() * 600, y: 300 + Math.random() * 700, s: 130 }); render(); });
    S.drawCol = S.drawCol || '#ff6b4a'; sw($('#dcol'), S.drawCol, (c) => { S.drawCol = c; });
    $('#dr').checked = !!S.drawing; $('#dr').onchange = (e) => { S.drawing = e.target.checked; }; $('#undo').onclick = () => { S.opt.strokes.pop(); render(); };
    chips($('#rS'), INSTANTS.filter((s) => s.n <= S.shots.length), () => sess.style, (id) => { sess.style = id; render(); });
  }
  chips($('#rF'), FILTERS, () => S.filter, (id) => { S.filter = id; render(); });
}
function bindCanvas(cv) {
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  let drag = null, stroke = null, lastTap = 0;
  cv.onpointerdown = (e) => {
    const [x, y] = pt(e); cv.setPointerCapture(e.pointerId);
    if (S.drawing) { stroke = { c: S.drawCol, w: 10, p: [[x, y]] }; S.opt.strokes.push(stroke); return; }
    const i = S.opt.stickers.findLastIndex((s) => Math.abs(s.x - x) < s.s * .6 && Math.abs(s.y - y) < s.s * .6); if (i < 0) return;
    if (Date.now() - lastTap < 320) { S.opt.stickers.splice(i, 1); render(); return; } lastTap = Date.now(); drag = S.opt.stickers[i];
  };
  cv.onpointermove = (e) => { if (!drag && !stroke) return; const [x, y] = pt(e); if (stroke) { stroke.p.push([x, y]); const c = cv.getContext('2d'), p = stroke.p; c.strokeStyle = stroke.c; c.lineWidth = stroke.w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...p[p.length - 2]); c.lineTo(x, y); c.stroke(); } else { drag.x = x; drag.y = y; S._mv = true; } };
  cv.onpointerup = () => { const d = drag; drag = null; stroke = null; if (d && S._mv) { S._mv = false; render(); } };
}

/* ---------- bilik bareng ---------- */
async function initRoom() {
  const { joinRoom } = await import('./rt.js');
  try {
    room = await joinRoom('bilik-' + sess.code, { create: !!sess.host, cap: sess.cap, stream: outStream });
  } catch (e) {
    const m = { notfound: ['Bilik tidak ditemukan', 'Kode salah atau biliknya sudah ditutup. Minta tautan baru ke temanmu.'], full: ['Bilik sudah penuh', 'Semua tempat di bilik ini sudah terisi.'] }[e.message] || ['Gagal terhubung', 'Periksa koneksi internet lalu coba lagi.'];
    const d = modal(`<h3>${m[0]}</h3><p class="mute">${m[1]}</p><div class="row jc"><a class="btn sm" href="bilik.html">Kembali ke Bilik</a><button class="btn sm pri" id="rt">Coba lagi</button></div>`, { closable: false }); $('#rt', d.box).onclick = () => location.reload(); return;
  }
  const link = pageUrl('bilik.html?gabung=' + sess.code);
  $('#invite').classList.remove('hide'); $('#code').textContent = sess.code; $('#invT').textContent = sess.mode === 'duo' ? 'Undang pasangan, teman, atau keluarga' : 'Undang gengmu ke bilik';
  $('#cpLink').onclick = () => copyText(link); $('#shLink').onclick = () => shareSheet(link, `Yuk foto bareng di ${CFG.brand}! Kode bilik: ${sess.code}`);
  const state = () => ({ t: 'state', kind: sess.kind, style: sess.style, cap: sess.cap, frame: sess.frame });
  room.on('peers', (list) => { const h = list.find((p) => p.host); if (h?.cap) sess.cap = h.cap; layout(); if (sess.host) room.send(state()); });
  room.on('stream', () => layout()); room.on('gone', (id) => { remoteVids.delete(id); toast('Seseorang keluar dari bilik'); });
  room.on('msg', (m) => {
    if (m.t === 'state' && !sess.host) { sess.kind = m.kind; sess.style = m.style; sess.cap = m.cap; sess.frame = m.frame; muatFrame(); badge(); layout(); }
    if (m.t === 'go') { if (!$('#resView').classList.contains('hide')) backToCam(); runSession(m.timer); }
    if (m.t === 'retake') { backToCam(); toast('Temanmu ingin mengulang foto'); }
  });
  layout();
}
window.addEventListener('pagehide', () => room?.leave());
badge(); layout(); applyFx();
await startCam();
if (multi) initRoom();
window.__kb = { S, sess, get room() { return room; } };
