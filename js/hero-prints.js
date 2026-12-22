import { jumlahFoto, muat, renderKustom } from './frameku.js';
import { renderInstant } from './frames.js';

export const jumlahCetakan = 6;
const cadangan = [
  ['Klasik', {}],
  ['Piknik', { bg: '#ed889f', pattern: 'piknik' }],
  ['Hitam Putih', { bg: '#282329', filter: 'hitamputih' }],
  ['Bunga', { bg: '#c3cfff', pattern: 'bunga' }],
  ['Hati', { bg: '#ffe1ed', pattern: 'hati' }],
  ['Mint', { bg: '#cef0e2' }],
];

export function daftarFrameCetakan(data) {
  if (!Array.isArray(data?.frame)) return [];
  return data.frame.filter(f =>
    !f.komunitas && !f.event && typeof f.id === 'string' && f.url &&
    f.w > 0 && f.h > 0 && Array.isArray(f.slots) && f.slots.length &&
    Number.isInteger(jumlahFoto(f)) && jumlahFoto(f) <= 30
  );
}

export function pilihanCetakan(pilihan, daftar) {
  const ids = Array.isArray(pilihan) ? pilihan.slice(0, jumlahCetakan) : [];
  const frames = new Map(daftar.map(frame => [frame.id, frame]));
  const terpilih = new Set();
  const slot = Array.from({ length: jumlahCetakan }, (_, i) => {
    const id = ids[i];
    if (!frames.has(id) || terpilih.has(id)) return null;
    terpilih.add(id);
    return frames.get(id);
  });
  const otomatis = daftar.filter(frame => !terpilih.has(frame.id));
  return slot.map(frame => frame || otomatis.shift() || null);
}

function muatDenganBatas(frame) {
  let timer;
  return Promise.race([
    muat(frame),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Frame terlalu lama dimuat')), 2800);
    })
  ]).finally(() => clearTimeout(timer));
}

export async function buatCetakan(pilihan, daftar, shots) {
  return Promise.all(pilihanCetakan(pilihan, daftar).map(async (frame, i) => {
    if (frame) {
      try {
        const image = await muatDenganBatas(frame);
        const scale = Math.min(600 / frame.w, 750 / frame.h, 1);
        const foto = Array.from({ length: jumlahFoto(frame) }, (_, n) => shots[n % shots.length]);
        return { nama: frame.nama, gambar: renderKustom(frame, image, foto, { scale }) };
      } catch {}
    }
    const [nama, look] = cadangan[i];
    return { nama: nama + ' (bawaan)', gambar: renderInstant('kolase', shots, { scale: .5, ...look }) };
  }));
}

export function taruhCetakan(paper, gambar) {
  const context = paper.getContext('2d');
  const scale = Math.min(paper.width / gambar.width, paper.height / gambar.height);
  const width = gambar.width * scale;
  const height = gambar.height * scale;
  context.fillStyle = '#fffdf8';
  context.fillRect(0, 0, paper.width, paper.height);
  context.drawImage(gambar, (paper.width - width) / 2, (paper.height - height) / 2, width, height);
}
