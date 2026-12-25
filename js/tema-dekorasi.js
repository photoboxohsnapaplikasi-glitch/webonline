const dasar = '/assets/tema/';

const isi = {
  ramadan: {gantung: ['lentera-ramadan', 'bulan-ramadan'], bawah: ['lentera-ramadan', 'bulan-ramadan']},
  lebaran: {gantung: ['ketupat-gantung'], bawah: ['mudik-ketupat', 'ketupat-gantung']},
  kemerdekaan: {gantung: ['pita-merdeka', 'partikel'], bawah: ['merah-putih', 'pita-merdeka']},
  imlek: {gantung: ['lampion-imlek'], bawah: ['barongsai', 'lampion-imlek']},
  valentine: {gantung: ['hati-valentine', 'partikel'], bawah: ['surat-valentine', 'hati-valentine']},
  nyepi: {gantung: ['partikel'], bawah: ['gapura-nyepi', 'bulan-nyepi'], tenang: true},
  waisak: {gantung: ['kuncup-waisak', 'partikel'], bawah: ['teratai-waisak', 'kuncup-waisak'], tenang: true},
  iduladha: {gantung: ['bulan-ramadan', 'partikel'], bawah: ['domba-iduladha', 'bukit-iduladha']},
};

function sumber(kode, nama) {
  return nama === 'partikel' ? `${dasar}${kode}/partikel.webp` : `${dasar}${nama}.webp`;
}

function gambar(src, kelas, style = '') {
  return `<img class="${kelas}" src="${src}" alt="" decoding="async"${style ? ` style="${style}"` : ''}>`;
}

export function pasangDekorasiTema(hero, kode, animasiAktif = true) {
  const tema = isi[kode];
  const area = hero.closest('.hero-area');
  if (!tema || !area) return;
  const lapisan = document.createElement('div');
  lapisan.className = `musim-dekorasi musim-${kode}${tema.tenang ? ' musim-tenang' : ''}`;
  lapisan.setAttribute('aria-hidden', 'true');

  const jumlah = tema.tenang ? 4 : 7;
  const gantungan = sisi => Array.from({length: jumlah}, (_, i) => {
    const nama = tema.gantung[(i + (sisi === 'kanan' ? 1 : 0)) % tema.gantung.length];
    const src = sumber(kode, nama);
    const ukuran = [31, 38, 28, 35, 30, 37, 29][i];
    const atas = [42, 64, 49, 72, 40, 66, 52][i];
    return gambar(src, 'musim-gantung', `--x:${8 + i * (84 / (jumlah - 1))}%;--y:${atas}px;--w:${ukuran}px;--durasi:${5.7 + i * .46}s;--tunda:${-i * .63}s`);
  }).join('');
  const bawah = sisi => {
    const file = sisi === 'kiri' ? 'kiri' : 'kanan';
    const utama = gambar(`${dasar}${kode}/${file}.webp`, 'musim-utama');
    const pelengkap = tema.bawah.map((nama, i) => {
      const khususBendera = kode === 'kemerdekaan' && nama === 'merah-putih';
      return gambar(sumber(kode, nama), `musim-pelengkap musim-pelengkap-${i + 1}${khususBendera ? ' musim-bendera' : ''}`);
    }).join('');
    return `<div class="musim-bawah musim-bawah-${sisi}">${utama}${pelengkap}${gambar(sumber(kode, 'partikel'), 'musim-pelengkap musim-pelengkap-3')}</div>`;
  };
  const pengisi = [18, 29, 42, 57, 72].map((y, i) =>
    gambar(sumber(kode, 'partikel'), `musim-sisi musim-sisi-${i % 2 ? 'kanan' : 'kiri'}`, `--y:${y}%;--w:${13 + (i % 3) * 5}px;--putar:${(i - 2) * 7}deg`)).join('');

  lapisan.innerHTML = `
    <div class="musim-atas musim-atas-kiri">${gambar(`${dasar}${kode}/atas.webp`, 'musim-renteng')}${gantungan('kiri')}</div>
    <div class="musim-atas musim-atas-kanan">${gambar(`${dasar}${kode}/atas.webp`, 'musim-renteng')}${gantungan('kanan')}</div>
    ${bawah('kiri')}${bawah('kanan')}${pengisi}`;
  area.prepend(lapisan);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const gerak = () => lapisan.classList.toggle('musim-bergerak', animasiAktif && !reduced.matches);
  reduced.addEventListener('change', gerak);
  gerak();
  return lapisan;
}
