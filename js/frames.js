// Gaya strip, bingkai instan, filter, dan perender kanvas. Semua digambar secara prosedural.
import { CFG } from './config.js';
const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
const fill = (c, W, H, col) => { c.fillStyle = col; c.fillRect(0, 0, W, H); };
const grad = (c, W, H, cols, ang = 90) => { const a = ang * Math.PI / 180, g = c.createLinearGradient(W / 2 - Math.cos(a) * W / 2, H / 2 - Math.sin(a) * H / 2, W / 2 + Math.cos(a) * W / 2, H / 2 + Math.sin(a) * H / 2); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const stripes = (c, W, H, a, b, w = 30, vertical = true) => { fill(c, W, H, a); c.fillStyle = b; const L = vertical ? W : H; for (let i = 0; i < L; i += w * 2) vertical ? c.fillRect(i, 0, w, H) : c.fillRect(0, i, W, w); };
const diag = (c, W, H, a, b, w = 26) => { fill(c, W, H, a); c.save(); c.strokeStyle = b; c.lineWidth = w; for (let i = -H; i < W + H; i += w * 2.4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); } c.restore(); };
const dots = (c, W, H, a, b, gap = 40, r = 7) => { fill(c, W, H, a); c.fillStyle = b; for (let y = gap / 2, j = 0; y < H; y += gap, j++) for (let x = (j % 2 ? gap : gap / 2); x < W; x += gap) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } };
const checker = (c, W, H, a, b, s = 40) => { fill(c, W, H, a); c.fillStyle = b; for (let y = 0, j = 0; y < H; y += s, j++) for (let x = (j % 2) * s; x < W; x += s * 2) c.fillRect(x, y, s, s); };
const gingham = (c, W, H, a, b, s = 36) => { fill(c, W, H, a); c.globalAlpha = .5; c.fillStyle = b; for (let x = 0; x < W; x += s * 2) c.fillRect(x, 0, s, H); for (let y = 0; y < H; y += s * 2) c.fillRect(0, y, W, s); c.globalAlpha = 1; };
const scatter = (c, W, H, chars, n, seed = 7, size = [22, 46], alpha = 1) => { const r = rng(seed); c.save(); c.globalAlpha = alpha; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < n; i++) { const s = size[0] + r() * (size[1] - size[0]); c.font = `${s}px serif`; c.save(); c.translate(r() * W, r() * H); c.rotate((r() - .5) * .9); c.fillText(chars[Math.floor(r() * chars.length)], 0, 0); c.restore(); } c.restore(); };
const specks = (c, W, H, cols, n, seed = 3, s = [3, 9]) => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = cols[Math.floor(r() * cols.length)]; const z = s[0] + r() * (s[1] - s[0]); c.save(); c.translate(r() * W, r() * H); c.rotate(r() * 3); c.fillRect(-z, -z / 2, z * 2, z); c.restore(); } };
const star = (c, x, y, R, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? R * .45 : R; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
const stars = (c, W, H, col, n, seed = 5) => { const r = rng(seed); for (let i = 0; i < n; i++) star(c, r() * W, r() * H, 4 + r() * 12, col); };
const kawung = (c, W, H, a, b, s = 60) => { fill(c, W, H, a); c.fillStyle = b; for (let y = 0; y <= H; y += s) for (let x = 0; x <= W; x += s) { for (const [dx, dy, rot] of [[-1, -1, .785], [1, -1, -.785], [-1, 1, -.785], [1, 1, .785]]) { c.save(); c.translate(x + dx * s * .22, y + dy * s * .22); c.rotate(rot); c.beginPath(); c.ellipse(0, 0, s * .24, s * .13, 0, 0, 7); c.fill(); c.restore(); } } c.fillStyle = a; for (let y = 0; y <= H; y += s) for (let x = 0; x <= W; x += s) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } };
const ketupat = (c, W, H, a, b, s = 70) => { fill(c, W, H, a); c.strokeStyle = b; c.lineWidth = 3; for (let y = 0; y <= H + s; y += s) for (let x = (Math.round(y / s) % 2) * s / 2; x <= W + s; x += s) { c.beginPath(); c.moveTo(x, y - s * .3); c.lineTo(x + s * .3, y); c.lineTo(x, y + s * .3); c.lineTo(x - s * .3, y); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(x - s * .15, y - s * .15); c.lineTo(x + s * .15, y + s * .15); c.moveTo(x + s * .15, y - s * .15); c.lineTo(x - s * .15, y + s * .15); c.stroke(); } };
const holes = (c, W, H, col) => { c.fillStyle = col; for (let y = 14; y < H; y += 44) { rr(c, 8, y, 18, 26, 4); c.fill(); rr(c, W - 26, y, 18, 26, 4); c.fill(); } };
const perforate = (c, W, H, col) => { c.fillStyle = col; for (let x = 0; x <= W; x += 28) { c.beginPath(); c.arc(x, 0, 9, 0, 7); c.arc(x, H, 9, 0, 7); c.fill(); } for (let y = 0; y <= H; y += 28) { c.beginPath(); c.arc(0, y, 9, 0, 7); c.arc(W, y, 9, 0, 7); c.fill(); } };
const pixels = (c, W, H, cols, s = 20, seed = 9) => { const r = rng(seed); for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) { c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(x, y, s, s); } };
const lines = (c, W, H, col, gap = 9) => { c.fillStyle = col; for (let y = 0; y < H; y += gap) c.fillRect(0, y, W, 1); };

// n = jumlah foto; ink = warna teks; slot = bingkai foto
export const STRIPS = [
  { id: 'polos', name: 'Klasik Putih', tag: 'Paling Dipakai', n: 4, ink: '#161b33', bg: (c, W, H) => fill(c, W, H, '#fffdf8') },
  { id: 'malam', name: 'Hitam Pekat', tag: 'Paling Dipakai', n: 4, ink: '#fff', bg: (c, W, H) => fill(c, W, H, '#111') },
  { id: 'rolfilm', name: 'Rol Film', tag: 'Favorit', n: 4, ink: '#f5c04a', px: 52, bg: (c, W, H) => { fill(c, W, H, '#16130f'); holes(c, W, H, '#f3ead7'); } },
  { id: 'batik', name: 'Batik Kawung', tag: 'Baru', n: 4, ink: '#fff3d6', slot: { stroke: '#fff3d6', sw: 6 }, bg: (c, W, H) => kawung(c, W, H, '#5b3418', '#b8813f') },
  { id: 'permen', name: 'Permen Karet', n: 4, ink: '#c2185b', slot: { r: 26, stroke: '#fff', sw: 8 }, bg: (c, W, H) => diag(c, W, H, '#ffd6e6', '#ff9ec4') },
  { id: 'langit', name: 'Langit Sore', n: 4, ink: '#fff', slot: { r: 18 }, bg: (c, W, H) => { grad(c, W, H, ['#5b7cfa', '#f29fc5', '#ffd08a']); scatter(c, W, H, ['☁️'], 16, 11, [40, 90], .8); } },
  { id: 'piknik', name: 'Taplak Piknik', n: 3, ink: '#b3261e', slot: { stroke: '#fff', sw: 10 }, bg: (c, W, H) => gingham(c, W, H, '#fff', '#e53935') },
  { id: 'jins', name: 'Jins Biru', tag: 'Favorit', n: 4, ink: '#ffd98a', slot: { r: 10 }, bg: (c, W, H) => { grad(c, W, H, ['#2f4f86', '#3f66a8', '#294675'], 60); lines(c, W, H, 'rgba(255,255,255,.07)', 5); c.setLineDash([14, 10]); c.strokeStyle = '#ffd98a'; c.lineWidth = 3; c.strokeRect(16, 16, W - 32, H - 32); c.setLineDash([]); } },
  { id: 'hati', name: 'Deg-degan', tag: 'Favorit', n: 4, ink: '#fff', slot: { r: 22, stroke: '#fff', sw: 6 }, bg: (c, W, H) => { fill(c, W, H, '#e23d5b'); scatter(c, W, H, ['💗', '💕', '🤍'], 60, 21, [20, 44], .9); } },
  { id: 'piksel', name: 'Dunia Piksel', tag: 'Paling Dipakai', n: 4, ink: '#fff', slot: { stroke: '#111', sw: 8 }, font: 'monospace', bg: (c, W, H) => pixels(c, W, H, ['#3ddc84', '#34c676', '#2fb86c', '#46e391'], 24) },
  { id: 'bintang', name: 'Malam Bintang', tag: 'Baru', n: 3, ink: '#ffe9a8', slot: { r: 14, stroke: '#ffe9a8', sw: 4 }, bg: (c, W, H) => { grad(c, W, H, ['#1d1147', '#42207a', '#1a0f3d']); stars(c, W, H, '#ffe9a8', 70); } },
  { id: 'cokelat', name: 'Cokelat Susu', n: 3, ink: '#5a3620', slot: { r: 8 }, bg: (c, W, H) => stripes(c, W, H, '#f3e3cd', '#c79a6b', 22) },
  { id: 'perangko', name: 'Perangko Lawas', n: 4, ink: '#7b3f1d', slot: { stroke: '#7b3f1d', sw: 3 }, bg: (c, W, H) => { fill(c, W, H, '#f1e3c4'); lines(c, W, H, 'rgba(123,63,29,.08)', 7); perforate(c, W, H, '#b7a785'); } },
  { id: 'koran', name: 'Koran Pagi', n: 3, ink: '#111', mono: true, font: 'Georgia,serif', bg: (c, W, H) => { fill(c, W, H, '#ece7dc'); const r = rng(4); c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 60; y < H; y += 12) for (let x = 14; x < W - 14;) { const w = 14 + r() * 50; c.fillRect(x, y, Math.min(w, W - 14 - x), 4); x += w + 6; } } },
  { id: 'ultah', name: 'Pesta Ultah', n: 4, ink: '#161b33', slot: { r: 16, stroke: '#161b33', sw: 4 }, bg: (c, W, H) => { fill(c, W, H, '#fff6d8'); specks(c, W, H, ['#ff6b4a', '#0e9f9a', '#7c6cf2', '#ffc531', '#ff8fb8'], 260); scatter(c, W, H, ['🎈', '🎂', '🎉'], 10, 31, [34, 60]); } },
  { id: 'kucing', name: 'Geng Kucing', tag: 'Paling Dipakai', n: 4, ink: '#4a3728', slot: { r: 30 }, bg: (c, W, H) => { dots(c, W, H, '#ffe6c7', '#ffd3a1', 46, 6); scatter(c, W, H, ['🐾', '🐱'], 26, 41, [26, 48], .9); } },
  { id: 'lebaran', name: 'Hari Raya', n: 4, ink: '#f7e7a6', slot: { r: 12, stroke: '#f7e7a6', sw: 4 }, bg: (c, W, H) => ketupat(c, W, H, '#0f5c3f', '#2f8a63') },
  { id: 'merdeka', name: 'Merah Putih', n: 4, ink: '#fff', slot: { stroke: '#fff', sw: 8 }, bg: (c, W, H) => { fill(c, W, H, '#d81f26'); c.fillStyle = '#fff'; c.fillRect(0, H / 2, W, H / 2); c.fillStyle = '#d81f26'; }, ink2: '#d81f26' },
  { id: 'bioskop', name: 'Layar Tancap', tag: 'Baru', n: 3, ink: '#ffd34d', slot: { stroke: '#ffd34d', sw: 5 }, bg: (c, W, H) => { stripes(c, W, H, '#7a0f16', '#93141c', 34); scatter(c, W, H, ['🍿', '🎬', '⭐'], 14, 51, [30, 54]); } },
  { id: 'neon', name: 'Neon 2000-an', tag: 'Baru', n: 4, ink: '#fff', slot: { r: 20, stroke: '#fff', sw: 4 }, bg: (c, W, H) => { grad(c, W, H, ['#ff5fd2', '#7a5cff', '#22d3ee'], 60); stars(c, W, H, 'rgba(255,255,255,.85)', 40, 12); } },
  { id: 'semanggi', name: 'Semanggi Hoki', n: 4, ink: '#1e5631', slot: { r: 16 }, bg: (c, W, H) => { checker(c, W, H, '#e6f4d7', '#cfe9b5', 50); scatter(c, W, H, ['🍀'], 22, 61, [26, 44]); } },
  { id: 'rajut', name: 'Rajut Hangat', n: 4, ink: '#fff', slot: { r: 14, stroke: '#fff', sw: 5 }, bg: (c, W, H) => { fill(c, W, H, '#b5463c'); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3; for (let y = 0; y < H; y += 18) for (let x = 0; x < W; x += 18) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 9, y + 12); c.lineTo(x + 18, y); c.stroke(); } } },
  { id: 'ceri', name: 'Ceri Manis', tag: 'Favorit', n: 4, ink: '#a3122b', slot: { r: 20, stroke: '#a3122b', sw: 4 }, bg: (c, W, H) => { fill(c, W, H, '#fff1f1'); scatter(c, W, H, ['🍒'], 34, 71, [26, 46]); } },
  { id: 'gol', name: 'Gol!', n: 4, ink: '#fff', slot: { stroke: '#fff', sw: 6 }, bg: (c, W, H) => { stripes(c, W, H, '#2e9e4f', '#278a44', 50, false); scatter(c, W, H, ['⚽'], 8, 81, [34, 54]); } },
];
export const stripById = (id) => STRIPS.find((s) => s.id === id) || STRIPS[0];

export const INSTANTS = [
  { id: 'potret', name: 'Potret', desc: 'Satu foto besar', n: 1, slots: [[80, 80, 1040, 1100]] },
  { id: 'tumpuk', name: 'Tumpuk', desc: 'Dua foto bertumpuk', n: 2, slots: [[80, 80, 1040, 540], [80, 640, 1040, 540]] },
  { id: 'cerita', name: 'Cerita', desc: 'Tiga foto dalam satu kartu', n: 3, slots: [[80, 80, 1040, 620], [80, 720, 510, 460], [610, 720, 510, 460]] },
  { id: 'kolase', name: 'Kolase', desc: 'Empat foto 2×2', n: 4, slots: [[80, 80, 510, 540], [610, 80, 510, 540], [80, 640, 510, 540], [610, 640, 510, 540]] },
];
export const instantById = (id) => INSTANTS.find((s) => s.id === id);

export const PATTERNS = [
  { id: 'none', name: 'Polos' },
  { id: 'titik', name: 'Titik', f: (c, W, H, col) => dots(c, W, H, col, 'rgba(255,255,255,.55)', 60, 10) },
  { id: 'garis', name: 'Garis', f: (c, W, H, col) => diag(c, W, H, col, 'rgba(255,255,255,.4)', 30) },
  { id: 'catur', name: 'Catur', f: (c, W, H, col) => checker(c, W, H, col, 'rgba(255,255,255,.4)', 60) },
  { id: 'piknik', name: 'Piknik', f: (c, W, H, col) => gingham(c, W, H, '#fff', col, 50) },
  { id: 'hati', name: 'Hati', f: (c, W, H, col) => { fill(c, W, H, col); scatter(c, W, H, ['💗', '💕'], 90, 2, [30, 60]); } },
  { id: 'bintang', name: 'Bintang', f: (c, W, H, col) => { fill(c, W, H, col); stars(c, W, H, 'rgba(255,255,255,.9)', 120, 8); } },
  { id: 'bunga', name: 'Bunga', f: (c, W, H, col) => { fill(c, W, H, col); scatter(c, W, H, ['🌼', '🌸'], 80, 6, [34, 64]); } },
  { id: 'ceri', name: 'Ceri', f: (c, W, H, col) => { fill(c, W, H, col); scatter(c, W, H, ['🍒'], 70, 9, [34, 60]); } },
  { id: 'kucing', name: 'Kucing', f: (c, W, H, col) => { fill(c, W, H, col); scatter(c, W, H, ['🐱', '🐾'], 70, 13, [34, 60]); } },
  { id: 'batik', name: 'Batik', f: (c, W, H, col) => kawung(c, W, H, col, 'rgba(255,255,255,.45)', 90) },
  { id: 'piksel', name: 'Piksel', f: (c, W, H, col) => { fill(c, W, H, col); const r = rng(5); c.fillStyle = 'rgba(255,255,255,.25)'; for (let y = 0; y < H; y += 40) for (let x = 0; x < W; x += 40) if (r() > .6) c.fillRect(x, y, 40, 40); } },
];
export const COLORS = ['#fffdf8', '#161b33', '#ffc531', '#ff6b4a', '#0e9f9a', '#7c6cf2', '#ff8fb8', '#8ed1fc', '#b7e4a0', '#e9d5b5', '#d81f26', '#5b3418'];

// css = filter kanvas; tint = lapisan warna; vig = vinyet; grain = bintik
export const FILTERS = [
  { id: 'none', name: 'Asli', css: 'none' },
  { id: 'hitamputih', name: 'Hitam Putih', css: 'grayscale(1) contrast(1.15)' },
  { id: 'kamargelap', name: 'Kamar Gelap', css: 'grayscale(1) contrast(1.5) brightness(.9)', vig: .5, grain: .12 },
  { id: 'lawas', name: 'Tempo Dulu', css: 'sepia(.75) contrast(1.05) brightness(1.02)', vig: .35, grain: .1 },
  { id: 'film', name: 'Film', css: 'contrast(1.12) saturate(1.2) sepia(.18)', grain: .1 },
  { id: 'hangat', name: 'Madu', css: 'saturate(1.25) brightness(1.05)', tint: ['#ffb347', .16, 'soft-light'] },
  { id: 'sejuk', name: 'Sejuk', css: 'saturate(1.05) brightness(1.03)', tint: ['#4fa8ff', .18, 'soft-light'] },
  { id: 'merona', name: 'Merona', css: 'brightness(1.08) saturate(1.1)', tint: ['#ff8fb8', .2, 'soft-light'] },
  { id: 'mawar', name: 'Mawar', css: 'contrast(1.05) saturate(1.3)', tint: ['#e23d5b', .18, 'overlay'] },
  { id: 'lila', name: 'Lila', css: 'saturate(1.1)', tint: ['#a78bfa', .25, 'soft-light'] },
  { id: 'ungu', name: 'Ultra Ungu', css: 'contrast(1.2) saturate(1.4) hue-rotate(-18deg)', tint: ['#7c3aed', .22, 'overlay'] },
  { id: 'listrik', name: 'Listrik', css: 'contrast(1.3) saturate(1.8)', tint: ['#22d3ee', .15, 'overlay'] },
  { id: 'zamrud', name: 'Zamrud', css: 'contrast(1.1) saturate(1.1)', tint: ['#10b981', .22, 'soft-light'] },
  { id: 'merah', name: 'Merah Bata', css: 'grayscale(1) contrast(1.3)', tint: ['#dc2626', .45, 'multiply'] },
  { id: 'mimpi', name: 'Mimpi', css: 'brightness(1.12) contrast(.9) saturate(1.15) blur(.6px)', tint: ['#fde68a', .12, 'soft-light'] },
  { id: 'beku', name: 'Beku', css: 'saturate(.7) brightness(1.1)', tint: ['#bae6fd', .3, 'soft-light'] },
  { id: 'tengahmalam', name: 'Tengah Malam', css: 'brightness(.85) contrast(1.2) saturate(.9)', tint: ['#1e3a8a', .3, 'soft-light'], vig: .5 },
  { id: 'bioskop', name: 'Bioskop', css: 'contrast(1.2) saturate(1.1)', tint: ['#0f766e', .18, 'soft-light'], vig: .45 },
  { id: 'polaroid', name: 'Instan', css: 'contrast(.92) brightness(1.08) saturate(1.15) sepia(.12)', vig: .2 },
  { id: 'kota', name: 'Kota', css: 'contrast(1.25) saturate(.75)', vig: .3, grain: .08 },
];
export const filterById = (id) => FILTERS.find((f) => f.id === id) || FILTERS[0];
const CAN_FILTER = (() => { try { return 'filter' in document.createElement('canvas').getContext('2d'); } catch { return false; } })();

export function drawCover(c, img, x, y, w, h, mirror = false) {
  const iw = img.videoWidth || img.naturalWidth || img.width, ih = img.videoHeight || img.naturalHeight || img.height;
  if (!iw || !ih) { c.fillStyle = '#222'; c.fillRect(x, y, w, h); return; }
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s, sx = (iw - sw) / 2, sy = (ih - sh) / 2;
  c.save(); if (mirror) { c.translate(x + w, y); c.scale(-1, 1); c.drawImage(img, sx, sy, sw, sh, 0, 0, w, h); } else c.drawImage(img, sx, sy, sw, sh, x, y, w, h); c.restore();
}
let grainC;
function grainCanvas() {
  if (grainC) return grainC;
  grainC = document.createElement('canvas');
  grainC.width = grainC.height = 256;
  const g = grainC.getContext('2d'), d = g.createImageData(256, 256), random = rng(7);
  for (let i = 0; i < d.data.length; i += 4) {
    const tone = random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = tone;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return grainC;
}
function manualCss(t, css) { // cadangan untuk peramban tanpa ctx.filter (grayscale / sepia saja)
  const g = /grayscale\(([\d.]+)\)/.exec(css), s = /sepia\(([\d.]+)\)/.exec(css); if (!g && !s) return;
  const d = t.getImageData(0, 0, t.canvas.width, t.canvas.height), p = d.data, ga = g ? +g[1] : 0, sa = s ? +s[1] : 0;
  for (let i = 0; i < p.length; i += 4) { let r = p[i], gg = p[i + 1], b = p[i + 2]; const l = .3 * r + .59 * gg + .11 * b; r += (l - r) * ga; gg += (l - gg) * ga; b += (l - b) * ga; if (sa) { const sr = .393 * r + .769 * gg + .189 * b, sg = .349 * r + .686 * gg + .168 * b, sb = .272 * r + .534 * gg + .131 * b; r += (sr - r) * sa; gg += (sg - gg) * sa; b += (sb - b) * sa; } p[i] = r; p[i + 1] = gg; p[i + 2] = b; }
  t.putImageData(d, 0, 0);
}
// Menggambar satu foto ke slot dengan filter.
export function drawPhoto(c, img, x, y, w, h, filter, r = 0) {
  const f = typeof filter === 'string' ? filterById(filter) : (filter || FILTERS[0]);
  const m = c.getTransform ? c.getTransform() : { a: 1, b: 0, c: 0, d: 1 }, kx = Math.hypot(m.a, m.b) || 1, ky = Math.hypot(m.c, m.d) || 1;
  const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(w * kx)); t.height = Math.max(1, Math.round(h * ky)); const g = t.getContext('2d');
  if (CAN_FILTER && f.css !== 'none') g.filter = f.css;
  drawCover(g, img, 0, 0, t.width, t.height); g.filter = 'none';
  if (!CAN_FILTER && f.css !== 'none') manualCss(g, f.css);
  if (f.tint) { g.save(); g.globalCompositeOperation = f.tint[2]; g.globalAlpha = f.tint[1]; g.fillStyle = f.tint[0]; g.fillRect(0, 0, t.width, t.height); g.restore(); }
  if (f.vig) { const v = g.createRadialGradient(t.width / 2, t.height / 2, Math.min(t.width, t.height) * .35, t.width / 2, t.height / 2, Math.max(t.width, t.height) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${f.vig})`); g.fillStyle = v; g.fillRect(0, 0, t.width, t.height); }
  if (f.grain) { g.save(); g.globalAlpha = f.grain; g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(grainCanvas(), 'repeat'); g.fillRect(0, 0, t.width, t.height); g.restore(); }
  c.save(); rr(c, x, y, w, h, r); c.clip(); c.drawImage(t, x, y, w, h); c.restore();
}
// Skala hasil akhir: setinggi mungkin, maksimal ±10 MP supaya tetap aman di HP.
export const skalaMaks = (w, h, maks = 3) => Math.max(1, Math.min(maks, Math.floor(Math.sqrt(1e7 / (w * h)) * 100) / 100));
export const stamp = (d = new Date()) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

// Strip vertikal. shots: array kanvas/gambar (boleh kosong untuk pratinjau).
export function renderStrip(styleId, shots = [], { filter = 'none', date = new Date(), dateText, scale = 1 } = {}) {
  // Ukuran tetap 2×6 (2R, 1:3) supaya pas dicetak dobel di lembar 4R.
  const st = stripById(styleId), W = 600, H = 1800, px = st.px || 40, sw = W - px * 2, gap = 22, n = st.n;
  let top = 96, sh = Math.round(sw * .75), foot = 118;
  const sisa = H - (top + n * sh + (n - 1) * gap + foot);
  if (sisa < 0) sh = Math.floor((H - top - (n - 1) * gap - foot) / n);
  else { sh += Math.floor(Math.min(sisa, n * sw * .15) / n); top += Math.round((H - (top + n * sh + (n - 1) * gap + foot)) * .4); }
  foot = H - top - n * sh - (n - 1) * gap;
  const cv = document.createElement('canvas'); cv.width = Math.round(W * scale); cv.height = Math.round(H * scale); const c = cv.getContext('2d'); c.scale(scale, scale);
  st.bg(c, W, H);
  const font = st.font || "'Plus Jakarta Sans',sans-serif";
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = st.ink; c.font = `800 30px ${font}`; c.fillText(CFG.brand, W / 2, top / 2 + 4);
  const fl = st.mono && filter === 'none' ? 'hitamputih' : filter;
  for (let i = 0; i < st.n; i++) {
    const y = top + i * (sh + gap), r = st.slot?.r || 0;
    if (st.slot?.stroke) { c.fillStyle = st.slot.stroke; const b = st.slot.sw; rr(c, px - b, y - b, sw + b * 2, sh + b * 2, r + b); c.fill(); }
    if (shots[i]) drawPhoto(c, shots[i], px, y, sw, sh, fl, r);
    else { c.save(); rr(c, px, y, sw, sh, r); c.clip(); c.fillStyle = ['#cfd4e6', '#d9cfe6', '#cfe6dc', '#e6dccf'][i % 4]; c.fillRect(px, y, sw, sh); c.fillStyle = 'rgba(22,27,51,.25)'; c.beginPath(); c.arc(W / 2, y + sh * .42, sh * .2, 0, 7); c.fill(); c.beginPath(); c.ellipse(W / 2, y + sh * 1.02, sh * .42, sh * .32, 0, 0, 7); c.fill(); c.restore(); }
  }
  c.fillStyle = st.ink2 || st.ink; c.font = `600 20px ${font}`; c.fillText(dateText ?? stamp(date), W / 2, H - foot / 2 + 4);
  return cv;
}

// Lembar cetak 4R (4×6 in, 600 dpi): dua strip 2R berdampingan.
export function lembar4R(strip, W = 2400, cv = document.createElement('canvas')) {
  const H = W * 1.5;
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high';
  for (const x of [0, W / 2]) c.drawImage(strip, x, 0, W / 2, H);
  return cv;
}

// Bingkai instan. opt: {bg, pattern, caption, showDate, date, loc, stickers:[{e,x,y,s}], strokes:[{c,w,p:[[x,y]...]}]}
export function renderInstant(layoutId, shots = [], opt = {}) {
  const L = instantById(layoutId) || INSTANTS[0], W = 1200, H = 1500, k = opt.scale || 1;
  const cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k); const c = cv.getContext('2d'); c.scale(k, k);
  const bg = opt.bg || '#fffdf8', pat = PATTERNS.find((p) => p.id === opt.pattern);
  if (pat?.f) pat.f(c, W, H, bg); else fill(c, W, H, bg);
  const dark = lum(bg) < .5 && !(pat?.f && opt.pattern === 'piknik'); const ink = opt.ink || (dark ? '#fff' : '#161b33');
  L.slots.forEach(([x, y, w, h], i) => {
    c.fillStyle = '#fff'; c.fillRect(x - 10, y - 10, w + 20, h + 20);
    if (shots[i]) drawPhoto(c, shots[i], x, y, w, h, opt.filter || 'none');
    else { c.fillStyle = ['#cfd4e6', '#d9cfe6', '#cfe6dc', '#e6dccf'][i % 4]; c.fillRect(x, y, w, h); }
  });
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
  if (pat?.f && (opt.caption || opt.showDate !== false)) { c.save(); c.fillStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.8)'; rr(c, 80, 1215, 1040, 240, 24); c.fill(); c.restore(); c.fillStyle = ink; }
  if (opt.caption) { c.font = "64px 'Gochi Hand',cursive"; wrapText(c, opt.caption, W / 2, 1300, 980, 70); }
  const sub = [opt.showDate !== false ? (opt.dateText ?? stamp(opt.date || new Date())) : '', opt.loc ? '📍 ' + opt.loc : ''].filter(Boolean).join('   ·   ');
  c.font = "600 30px 'Plus Jakarta Sans',sans-serif"; c.fillText(sub || '', W / 2, opt.caption ? 1420 : 1330);
  c.font = "800 26px 'Plus Jakarta Sans',sans-serif"; c.globalAlpha = .55; if (!opt.caption) c.fillText(CFG.brand, W / 2, 1400); c.globalAlpha = 1;
  for (const s of opt.strokes || []) { c.strokeStyle = s.c; c.lineWidth = s.w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); s.p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
  for (const s of opt.stickers || []) { c.font = `${s.s || 120}px serif`; c.fillText(s.e, s.x, s.y); }
  return cv;
}
function lum(hex) { const n = parseInt(hex.slice(1), 16); return (.299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255)) / 255; }
export function wrapText(c, text, x, y, maxW, lh) {
  const words = text.split(/\s+/), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur);
  const y0 = y - (lines.length - 1) * lh / 2; lines.forEach((l, i) => c.fillText(l, x, y0 + i * lh)); return lines.length;
}
export const STICKERS = { Wajah: '😀😍🥰😎🤩😜🥳😇🤭😴🥺😭', Hati: '❤️🧡💛💚💙💜🖤🤍💖💘💝💞', Hewan: '🐱🐶🐰🐻🐼🦊🐸🐥🦋🐝🐢🐬', Makanan: '🍓🍒🍉🍕🍔🍟🍩🍰🍪☕🍜🍦', Alam: '🌸🌼🌻🌈⭐🌙☀️☁️🔥❄️🍀🌴', Pesta: '🎉🎈🎂🎁🎊🎶👑💎📸✨💫🎀' };
