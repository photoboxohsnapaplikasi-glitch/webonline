// Latar virtual: segmentasi orang (MediaPipe) + latar yang digambar sendiri.
const G = (c, W, H, cols, ang = 90) => { const a = ang * Math.PI / 180, g = c.createLinearGradient(W / 2 - Math.cos(a) * W / 2, H / 2 - Math.sin(a) * H / 2, W / 2 + Math.cos(a) * W / 2, H / 2 + Math.sin(a) * H / 2); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const E = (c, ch, x, y, s) => { c.font = s + 'px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x, y); };
export const BACKDROPS = [
  { id: 'none', name: 'Tanpa' },
  { id: 'blur', name: 'Buram' },
  { id: 'tirai', name: 'Tirai Booth', f: (c, W, H) => { for (let x = 0; x < W; x += 60) { const g = c.createLinearGradient(x, 0, x + 60, 0); g.addColorStop(0, '#8f1420'); g.addColorStop(.5, '#d42c3c'); g.addColorStop(1, '#8f1420'); c.fillStyle = g; c.fillRect(x, 0, 60, H); } } },
  { id: 'studio', name: 'Studio', f: (c, W, H) => { const g = c.createRadialGradient(W / 2, H * .45, 40, W / 2, H / 2, W * .7); g.addColorStop(0, '#f4f1ea'); g.addColorStop(1, '#a9a394'); c.fillStyle = g; c.fillRect(0, 0, W, H); } },
  { id: 'senja', name: 'Senja di Atap', f: (c, W, H) => { G(c, W, H, ['#2b1b5a', '#e2557a', '#ffb347']); c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(W * .7, H * .62, 60, 0, 7); c.fill(); c.fillStyle = '#1a1230'; for (let x = 0, i = 0; x < W; x += 70, i++) { const h = 120 + ((i * 53) % 160); c.fillRect(x, H - h, 62, h); } } },
  { id: 'pantai', name: 'Pantai', f: (c, W, H) => { G(c, W, H, ['#6ec6ff', '#c9efff']); c.fillStyle = '#2aa7c9'; c.fillRect(0, H * .55, W, H * .2); c.fillStyle = '#f3deb0'; c.fillRect(0, H * .72, W, H * .3); E(c, '🌴', W * .12, H * .5, 220); E(c, '☀️', W * .85, H * .15, 110); } },
  { id: 'kafe', name: 'Kafe', f: (c, W, H) => { c.fillStyle = '#e8d5b9'; c.fillRect(0, 0, W, H); c.fillStyle = '#7a5134'; c.fillRect(0, H * .7, W, H * .3); for (let i = 0; i < 4; i++) { c.fillStyle = '#5a3620'; c.fillRect(60 + i * 240, 90, 180, 12); E(c, ['☕', '🪴', '🥐', '📚'][i], 150 + i * 240, 50, 70); } E(c, '💡', W * .3, 190, 60); E(c, '💡', W * .7, 190, 60); } },
  { id: 'kamar', name: 'Kamar Nyaman', f: (c, W, H) => { c.fillStyle = '#f6d9d0'; c.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) E(c, '✨', 60 + i * 110, 60 + (i % 2) * 30, 34); c.fillStyle = '#fff'; c.fillRect(W * .62, 120, 260, 200); c.fillStyle = '#8ed1fc'; c.fillRect(W * .62 + 12, 132, 236, 176); E(c, '🧸', W * .14, H * .8, 150); } },
  { id: 'arkade', name: 'Arkade', f: (c, W, H) => { G(c, W, H, ['#12062e', '#3b0f6b']); c.strokeStyle = '#ff5fd2'; c.lineWidth = 2; for (let i = 0; i <= 12; i++) { c.beginPath(); c.moveTo(W / 2 + (i - 6) * 40, H * .55); c.lineTo(W / 2 + (i - 6) * 220, H); c.stroke(); } for (let i = 0; i < 6; i++) { const y = H * .55 + (i * i) * 9; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } E(c, '🕹️', W * .15, H * .3, 110); E(c, '👾', W * .85, H * .3, 110); } },
  { id: 'taman', name: 'Piknik Taman', f: (c, W, H) => { G(c, W, H, ['#9bdcff', '#e3f6ff']); c.fillStyle = '#69bf5b'; c.fillRect(0, H * .6, W, H * .4); E(c, '🌳', W * .12, H * .45, 240); E(c, '🌳', W * .9, H * .48, 200); E(c, '🧺', W * .8, H * .85, 90); } },
  { id: 'kereta', name: 'Kereta Kota', f: (c, W, H) => { c.fillStyle = '#d9dee6'; c.fillRect(0, 0, W, H); c.fillStyle = '#1f2a44'; for (let i = 0; i < 3; i++) c.fillRect(40 + i * 310, 110, 270, 260); c.fillStyle = '#ffb347'; c.fillRect(0, 60, W, 14); c.fillStyle = '#3b74c9'; c.fillRect(0, H * .72, W, H * .28); } },
  { id: 'pesta', name: 'Pesta Ultah', f: (c, W, H) => { c.fillStyle = '#fff3c4'; c.fillRect(0, 0, W, H); const col = ['#ff6b4a', '#e8447f', '#7c6cf2', '#ffd166', '#ff8fb8']; for (let i = 0; i < 16; i++) { c.fillStyle = col[i % 5]; c.beginPath(); c.moveTo(i * 62, 0); c.lineTo(i * 62 + 62, 0); c.lineTo(i * 62 + 31, 70); c.fill(); } for (let i = 0; i < 7; i++) E(c, '🎈', 70 + i * 140, 200 + (i % 2) * 60, 90); } },
  { id: 'layar', name: 'Bioskop', f: (c, W, H) => { c.fillStyle = '#120d18'; c.fillRect(0, 0, W, H); c.fillStyle = '#f3ead7'; c.fillRect(W * .15, 50, W * .7, 260); c.fillStyle = '#7a0f16'; for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(50 + i * 100 + (r % 2) * 50, H * .7 + r * 80, 46, Math.PI, 0); c.fill(); } } },
];
let seg, loadingSegmenter, last = -1;
export function loadSegmenter() {
  return loadingSegmenter ||= buatSegmenter().catch(error => {
    loadingSegmenter = null;
    throw error;
  });
}
async function buatSegmenter() {
  const v = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
  const fs = await v.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  seg = await v.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite', delegate: 'GPU' }, runningMode: 'VIDEO', outputCategoryMask: false, outputConfidenceMasks: true });
  return seg;
}
const bgCache = new Map(); let maskC, personC;
function bgCanvas(id, W, H) { const k = id + W; if (bgCache.has(k)) return bgCache.get(k); const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.save(); g.scale(W / 960, H / 720); BACKDROPS.find((b) => b.id === id).f(g, 960, 720); g.restore(); bgCache.set(k, c); return c; }
export function gambarLatar(ctx, id, W, H) { const b = BACKDROPS.find((x) => x.id === id); if (!b?.f) return false; ctx.drawImage(bgCanvas(id, W, H), 0, 0); return true; }
// Salin hasil segmentasi ke kanvas yang bisa dipakai di beberapa latar.
export function potongSubjek(src, now, hasil) {
  const W = src.width, H = src.height;
  if (!seg) return null;
  if (now <= last) now = last + 1; last = now;
  let res;
  try {
    res = seg.segmentForVideo(src, now);
    const m = res.confidenceMasks?.[0];
    if (!m) return null;
    const mw = m.width, mh = m.height, data = m.getAsFloat32Array();
    maskC ||= document.createElement('canvas');
    if (maskC.width !== mw || maskC.height !== mh) { maskC.width = mw; maskC.height = mh; }
    const mg = maskC.getContext('2d'), im = mg.createImageData(mw, mh);
    for (let i = 0; i < data.length; i++) { const a = Math.min(1, Math.max(0, (data[i] - .35) / .3)); im.data[i * 4 + 3] = a * 255; }
    mg.putImageData(im, 0, 0);
    const person = hasil ?? (personC ||= document.createElement('canvas'));
    if (person.width !== W || person.height !== H) { person.width = W; person.height = H; }
    const pg = person.getContext('2d');
    pg.save();
    pg.clearRect(0, 0, W, H);
    pg.filter = 'blur(' + 3 * Math.min(1, W / 1280) + 'px)';
    pg.drawImage(maskC, 0, 0, W, H);
    pg.filter = 'none';
    pg.globalCompositeOperation = 'source-in';
    pg.drawImage(src, 0, 0);
    pg.restore();
    return person;
  } catch { return null; }
  finally { res?.close?.(); }
}
export function gambarKomposit(ctx, src, id, subjek) {
  if (!subjek || id === 'none') { ctx.drawImage(src, 0, 0); return; }
  if (id === 'blur') {
    ctx.save();
    ctx.filter = 'blur(' + 14 * Math.min(1, src.width / 1280) + 'px)';
    ctx.drawImage(src, 0, 0);
    ctx.restore();
  } else if (!gambarLatar(ctx, id, src.width, src.height)) {
    ctx.drawImage(src, 0, 0);
    return;
  }
  ctx.drawImage(subjek, 0, 0);
}
export function composite(ctx, src, id, now) {
  gambarKomposit(ctx, src, id, id === 'none' ? null : potongSubjek(src, now));
}
