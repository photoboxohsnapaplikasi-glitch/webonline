export const TEMA_HARI_BESAR = [
  { id: 'normal', nama: 'Tema utama', sub: 'Tampilan standar Oh Snap', warna: '#f0528c' },
  { id: 'nataru', nama: 'Natal & Tahun Baru', sub: 'Hangat, ceria, dan penuh warna', warna: '#b83d4d' },
  { id: 'ramadan', nama: 'Ramadan', sub: 'Nuansa hijau dan emas', warna: '#2f765c' },
  { id: 'lebaran', nama: 'Lebaran', sub: 'Nuansa hijau, krem, dan emas', warna: '#287c63' },
  { id: 'kemerdekaan', nama: 'Hari Kemerdekaan', sub: 'Merah putih yang berani', warna: '#d7384b' },
  { id: 'imlek', nama: 'Imlek', sub: 'Merah dan emas yang meriah', warna: '#c43a32' },
  { id: 'valentine', nama: 'Valentine', sub: 'Pink yang manis', warna: '#e34e84' },
];
export function temaTerpilih(data = {}) { const t = data.tema || {}; if (!t.aktif || !t.id || t.id === 'normal') return null; const now = new Date(); if (t.mulai && new Date(`${t.mulai}T00:00:00`) > now) return null; if (t.selesai && new Date(`${t.selesai}T23:59:59`) < now) return null; return TEMA_HARI_BESAR.find(x => x.id === t.id) || null; }
