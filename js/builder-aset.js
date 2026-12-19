// Aset Frame Builder: template background, vector, font teks.
const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const campur = (c, d, t) => { const a = hex(c), b = hex(d); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const terang = (c, t) => campur(c, '#ffffff', t), gelap = (c, t) => campur(c, '#1a0c14', t);
const alfa = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };
const acak = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const hatiP = (g, x, y, w, h) => { const X = (v) => x + w * v, Y = (v) => y + h * v; g.beginPath(); g.moveTo(X(.5), Y(1)); g.bezierCurveTo(X(.15), Y(.75), X(0), Y(.5), X(0), Y(.3)); g.bezierCurveTo(X(0), Y(.1), X(.15), Y(0), X(.28), Y(0)); g.bezierCurveTo(X(.4), Y(0), X(.48), Y(.08), X(.5), Y(.18)); g.bezierCurveTo(X(.52), Y(.08), X(.6), Y(0), X(.72), Y(0)); g.bezierCurveTo(X(.85), Y(0), X(1), Y(.1), X(1), Y(.3)); g.bezierCurveTo(X(1), Y(.5), X(.85), Y(.75), X(.5), Y(1)); g.fill(); };
const kilau = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x + r * .12, y - r * .12, x + r, y); g.quadraticCurveTo(x + r * .12, y + r * .12, x, y + r); g.quadraticCurveTo(x - r * .12, y + r * .12, x - r, y); g.quadraticCurveTo(x - r * .12, y - r * .12, x, y - r); g.fill(); };
const isi = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };

export const PALET = ['#ff8fb4', '#f0528c', '#ffc2d6', '#7fb8ff', '#a78bfa', '#ffb38a', '#7dd3a8', '#fff4e6'];
export const TPL = [
  { id: 'polos', nama: 'Polos', f: (g, w, h, c) => isi(g, w, h, c) },
  { id: 'gradasi', nama: 'Gradasi', f: (g, w, h, c) => { const l = g.createLinearGradient(0, 0, w * .5, h); l.addColorStop(0, terang(c, .72)); l.addColorStop(1, c); isi(g, w, h, l); } },
  { id: 'duakota', nama: 'Dua kota', f: (g, w, h, c) => { isi(g, w, h, terang(c, .55)); g.fillStyle = '#cfe0ff'; g.beginPath(); g.moveTo(w, h * .35); g.lineTo(w, h); g.lineTo(0, h); g.lineTo(0, h * .65); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = w * .012; g.setLineDash([w * .03, w * .025]); g.beginPath(); g.moveTo(0, h * .65); g.lineTo(w, h * .35); g.stroke(); g.setLineDash([]); } },
  { id: 'polka', nama: 'Polkadot', f: (g, w, h, c) => { isi(g, w, h, terang(c, .84)); g.fillStyle = alfa(c, .55); const s = w * .085, r = w * .017; for (let y = 0, j = 0; y < h + s; y += s * .87, j++) for (let x = j % 2 ? s / 2 : 0; x < w + s; x += s) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } },
  { id: 'gingham', nama: 'Gingham', f: (g, w, h, c) => { isi(g, w, h, '#fff'); g.fillStyle = alfa(c, .26); const s = w * .09; for (let x = 0; x < w; x += s * 2) g.fillRect(x, 0, s, h); for (let y = 0; y < h; y += s * 2) g.fillRect(0, y, w, s); } },
  { id: 'garis', nama: 'Garis miring', f: (g, w, h, c) => { isi(g, w, h, terang(c, .86)); g.strokeStyle = alfa(c, .35); g.lineWidth = w * .035; const s = w * .1; for (let x = -h; x < w + h; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); } } },
  { id: 'hati', nama: 'Hati kecil', f: (g, w, h, c) => { isi(g, w, h, terang(c, .86)); g.fillStyle = alfa(c, .5); const s = w * .12, k = w * .045; for (let y = s * .3, j = 0; y < h; y += s, j++) for (let x = j % 2 ? s / 2 : 0; x < w + s; x += s) hatiP(g, x - k / 2, y, k, k * .9); } },
  { id: 'catur', nama: 'Kotak-kotak', f: (g, w, h, c) => { isi(g, w, h, terang(c, .7)); g.fillStyle = c; const s = w * .1; for (let y = 0, j = 0; y < h; y += s, j++) for (let x = j % 2 ? s : 0; x < w; x += s * 2) g.fillRect(x, y, s, s); } },
  { id: 'malam', nama: 'Langit malam', f: (g, w, h, c) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#22101b'); l.addColorStop(1, gelap(c, .45)); isi(g, w, h, l); const r = acak(7); for (let i = 0; i < 46; i++) { g.fillStyle = i % 3 ? 'rgba(255,255,255,.85)' : terang(c, .3); kilau(g, r() * w, r() * h, w * (.006 + r() * .018)); } } },
  { id: 'awan', nama: 'Awan', f: (g, w, h, c) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, terang(c, .45)); l.addColorStop(1, terang(c, .9)); isi(g, w, h, l); const r = acak(11); g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, s = w * (.06 + r() * .06); [[0, 0, 1], [s * .9, s * .2, .8], [-s * .9, s * .25, .75], [s * .3, -s * .45, .8]].forEach(([dx, dy, k]) => { g.beginPath(); g.arc(x + dx, y + dy, s * k, 0, 7); g.fill(); }); } } },
  { id: 'kertas', nama: 'Kertas', f: (g, w, h, c) => { isi(g, w, h, '#fbf6ee'); const r = acak(3); g.fillStyle = 'rgba(120,90,60,.07)'; for (let i = 0; i < 900; i++) g.fillRect(r() * w, r() * h, w * .003, w * .003); const m = w * .035; g.strokeStyle = c; g.lineWidth = w * .012; g.beginPath(); g.roundRect ? g.roundRect(m, m, w - m * 2, h - m * 2, w * .03) : g.rect(m, m, w - m * 2, h - m * 2); g.stroke(); } },
  { id: 'konfeti', nama: 'Konfeti', f: (g, w, h, c) => { isi(g, w, h, '#fffaf5'); const r = acak(5), cs = [c, '#7fb8ff', '#ffc94d', terang(c, .4)]; for (let i = 0; i < 70; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6.3); g.fillStyle = cs[i % 4]; const s = w * (.012 + r() * .016); i % 2 ? g.fillRect(-s, -s / 3, s * 2, s / 1.5) : (g.beginPath(), g.arc(0, 0, s * .6, 0, 7), g.fill()); g.restore(); } } },
];

const W = '#fff';
export const VEK = [
  { id: 'hati', nama: 'Hati', c: '#f0528c', d: '<path d="M12 21C6 17 2.5 13.5 2.5 9.3 2.5 6.3 4.8 4 7.6 4c1.8 0 3.4.9 4.4 2.4C13 4.9 14.6 4 16.4 4c2.8 0 5.1 2.3 5.1 5.3 0 4.2-3.5 7.7-9.5 11.7z"/>' },
  { id: 'bintang', nama: 'Bintang', c: '#ffc94d', d: '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2 6.1 20.4l1.3-6.5L2.5 9.3l6.6-.8z"/>' },
  { id: 'kilau', nama: 'Kilau', c: '#ff8fb4', d: '<path d="M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2z"/>' },
  { id: 'bunga', nama: 'Bunga', c: '#ff8fb4', d: `<circle cx="12" cy="6.5" r="4"/><circle cx="17.2" cy="10.3" r="4"/><circle cx="15.2" cy="16.4" r="4"/><circle cx="8.8" cy="16.4" r="4"/><circle cx="6.8" cy="10.3" r="4"/><circle cx="12" cy="12" r="3" fill="#ffe08a"/>` },
  { id: 'pita', nama: 'Pita', c: '#f0528c', d: '<path d="M11 11.2 4.2 6.6C3.4 6 2.5 6.5 2.5 7.5v8.6c0 1 .9 1.5 1.7.9L11 12.8zM13 11.2l6.8-4.6c.8-.6 1.7-.1 1.7.9v8.6c0 1-.9 1.5-1.7.9L13 12.8zM10.6 13.4 8.3 20.6l2.4-.9 1.3 2 .9-8.3zM13.4 13.4l2.3 7.2-2.4-.9-1.3 2-.9-8.3z"/><rect x="9.6" y="9.4" width="4.8" height="5.2" rx="1.6"/>' },
  { id: 'awan', nama: 'Awan', c: '#7fb8ff', d: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.5 9.2 4.7 4.7 0 0 0 7 18.5z"/>' },
  { id: 'kupu', nama: 'Kupu-kupu', c: '#a78bfa', d: '<ellipse cx="7.6" cy="8.6" rx="4.4" ry="5" transform="rotate(-25 7.6 8.6)"/><ellipse cx="16.4" cy="8.6" rx="4.4" ry="5" transform="rotate(25 16.4 8.6)"/><ellipse cx="8.6" cy="16" rx="3" ry="3.6"/><ellipse cx="15.4" cy="16" rx="3" ry="3.6"/><rect x="11.3" y="6" width="1.4" height="13" rx=".7" fill="#2b1220"/>' },
  { id: 'bulan', nama: 'Bulan', c: '#ffc94d', d: '<path d="M15.5 3a9 9 0 1 0 5.5 15.2A7.5 7.5 0 0 1 15.5 3z"/>' },
  { id: 'pesawat', nama: 'Pesawat kertas', c: '#7fb8ff', d: '<path d="M2.5 11.2 21 3.5l-3.6 17-5.6-4.6-3 3.3v-4.8l8.4-8.6-10.3 7.3z"/>' },
  { id: 'surat', nama: 'Surat', c: '#f0528c', d: `<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3.8 6.6 12 13l8.2-6.4" fill="none" stroke="${W}" stroke-width="1.6" stroke-linejoin="round"/>` },
  { id: 'kamera', nama: 'Kamera', c: '#2b1220', d: `<path d="M8.5 5 10 3.5h4L15.5 5H19a2.5 2.5 0 0 1 2.5 2.5v9A2.5 2.5 0 0 1 19 19H5a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 5 5z"/><circle cx="12" cy="12" r="4.2" fill="${W}"/><circle cx="12" cy="12" r="2.5"/>` },
  { id: 'pin', nama: 'Pin lokasi', c: '#f0528c', d: `<path d="M12 22s7-6.6 7-12.2A7 7 0 0 0 5 9.8C5 15.4 12 22 12 22z"/><circle cx="12" cy="9.8" r="2.6" fill="${W}"/>` },
  { id: 'chat', nama: 'Balon chat', c: '#ff8fb4', d: '<path d="M4.5 4h15A2.5 2.5 0 0 1 22 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h-1A2.5 2.5 0 0 1 2 14.5v-8A2.5 2.5 0 0 1 4.5 4z"/>' },
  { id: 'hatigaris', nama: 'Hati garis', c: '#f0528c', d: '<path d="M12 20C6.5 16.4 3.5 13.2 3.5 9.5 3.5 6.9 5.5 5 7.9 5c1.7 0 3.1.9 4.1 2.3C13 5.9 14.4 5 16.1 5c2.4 0 4.4 1.9 4.4 4.5 0 3.7-3 6.9-8.5 10.5z" fill="none" stroke="currentColor" stroke-width="2"/>' },
  { id: 'lingkar', nama: 'Lingkaran garis', c: '#f0528c', d: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.6 2"/>' },
  { id: 'gelombang', nama: 'Gelombang', c: '#f0528c', d: '<path d="M1.5 12c2.6-4 4.6-4 7 0s4.4 4 7 0 4.4-4 7 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>' },
  { id: 'titik', nama: 'Titik-titik', c: '#ff8fb4', d: '<circle cx="5" cy="12" r="2.4"/><circle cx="12" cy="12" r="2.4"/><circle cx="19" cy="12" r="2.4"/>' },
  { id: 'panah', nama: 'Panah', c: '#2b1220', d: '<path d="M3 15c4-6 10-8 16-6m0 0-3.5-3.3M19 9l-3.6 3.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' },
];
export const svgUrl = (id, c) => { const v = VEK.find((x) => x.id === id); return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="240" height="240" fill="${c}" color="${c}">${v ? v.d.replaceAll('currentColor', c) : ''}</svg>`); };

export const FONT = [
  { id: 'bric', nama: 'Bricolage tebal', css: "800 S 'Bricolage Grotesque',sans-serif" },
  { id: 'kalam', nama: 'Kalam (tulisan tangan)', css: '700 S Kalam,cursive' },
  { id: 'news', nama: 'Newsreader miring', css: 'italic 400 S Newsreader,serif' },
  { id: 'gochi', nama: 'Gochi Hand', css: "400 S 'Gochi Hand',cursive" },
  { id: 'shadow', nama: 'Shadows Into Light', css: "400 S 'Shadows Into Light',cursive" },
  { id: 'fig', nama: 'Figtree', css: '700 S Figtree,sans-serif' },
];
const fontOf = (id, px) => (FONT.find((x) => x.id === id) || FONT[0]).css.replace('S', px + 'px');
let ukurG;
export const ukurTeks = (t, f, h) => { ukurG ||= document.createElement('canvas').getContext('2d'); ukurG.font = fontOf(f, h * .78); return ukurG.measureText(t).width + h * .3; };
const cache = new Map();
const muatSvg = (u) => cache.get(u) || (cache.set(u, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; })), cache.get(u));
export async function gambarVek(g, v) {
  g.save(); g.translate(v.x + v.w / 2, v.y + v.h / 2); g.rotate((v.r || 0) * Math.PI / 180);
  if (v.t === 'teks') { const f = fontOf(v.f, v.h * .78); try { await document.fonts.load(f); } catch {} g.font = f; g.fillStyle = v.c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v.teks, 0, v.h * .04); }
  else { try { g.drawImage(await muatSvg(svgUrl(v.t, v.c)), -v.w / 2, -v.h / 2, v.w, v.h); } catch {} }
  g.restore();
}
