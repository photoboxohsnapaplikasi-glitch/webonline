// Ukuran cetak dan jenis layout untuk frame yang dikelola admin (300 dpi).
export const UKURAN = [
  { id: '4R', nama: '4R', inci: [4, 6], px: [1200, 1800] },
  { id: '2R', nama: 'Strip 2R', inci: [2, 6], px: [600, 1800] },
  { id: '5R', nama: '5R', inci: [5, 7], px: [1500, 2100] },
  { id: 'kotak', nama: 'Kotak', inci: [4, 4], px: [1200, 1200] },
  { id: 'instax', nama: 'Instax mini', inci: [2.1, 3.4], px: [640, 1012] }
];
export const JENIS = [
  { id: 'memanjang', nama: 'Memanjang' },
  { id: 'kartu', nama: 'Kartu' },
  { id: 'kolase', nama: 'Kolase' }
];
export const ukuranById = (id) => UKURAN.find((u) => u.id === id) || UKURAN[0];
export const dimensi = (id, orientasi = 'potret') => { const [w, h] = ukuranById(id).px; return orientasi === 'lanskap' ? [Math.max(w, h), Math.min(w, h)] : [Math.min(w, h), Math.max(w, h)]; };
export const tebakJenis = (w, h, slots = []) => {
  if (Math.max(w, h) / Math.min(w, h) >= 2.4) return 'memanjang';
  const kiri = slots.filter((s) => s.x + s.w <= w / 2 + 2), kanan = slots.filter((s) => s.x >= w / 2 - 2);
  return h > w && kiri.length >= 2 && kiri.length === kanan.length && kiri.length + kanan.length === slots.length ? 'memanjang' : 'kartu';
};
