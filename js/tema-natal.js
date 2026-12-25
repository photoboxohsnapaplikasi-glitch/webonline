const asset = '/assets/tema/natal/';
const bundel = 'https://cdn.jsdelivr.net/npm/@tsparticles/slim@3.9.1/tsparticles.slim.bundle.min.js';
let pustaka;

function gambar(nama, kelas) {
  return `<img class="${kelas}" alt="" src="${asset}${nama}.webp" decoding="async">`;
}

function tahunBaruJakarta() {
  const bagian = new Intl.DateTimeFormat('en', {timeZone: 'Asia/Jakarta', month: '2-digit', day: '2-digit'}).formatToParts(new Date());
  const bulan = bagian.find(item => item.type === 'month')?.value;
  const hari = bagian.find(item => item.type === 'day')?.value;
  return (bulan === '12' && hari === '31') || (bulan === '01' && hari === '01');
}

async function muatPartikel() {
  if (!pustaka) {
    pustaka = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = bundel;
      script.integrity = 'sha384-5kcDJ+ffJMa++kaV4PRkP1XvsEfY8/TRo+szgO3MHfkufilpbHEAT0t2V2nPK14E';
      script.crossOrigin = 'anonymous';
      script.onload = async () => {
        try {
          await window.loadSlim(window.tsParticles, false);
          resolve(window.tsParticles);
        } catch (error) { reject(error); }
      };
      script.onerror = reject;
      document.head.append(script);
    });
  }
  return pustaka;
}

export function pasangNatal(hero, animasiAktif) {
  const area = hero.closest('.hero-area');
  if (!area) return;
  const dekorasi = document.createElement('div');
  dekorasi.className = 'natal-dekorasi';
  dekorasi.setAttribute('aria-hidden', 'true');
  const titik = [[3,31], [8,46], [12,20], [16,39], [18,67], [82,37], [86,19], [89,56], [94,26], [97,48]];
  const gantung = (sisi, nama, x, y, ukuran, durasi) => gambar(nama, `natal-gantung natal-gantung-${sisi} natal-gantung-${nama}`)
    .replace('class="', `style="--x:${x}%;--y:${y}px;--ukuran:${ukuran}px;--durasi:${durasi}s" class="`);
  const kiri = [['bola-merah',8,42,38,5.7],['bintang',22,64,39,7.3],['lonceng',37,37,35,6.3],['bola-hijau',51,68,37,8.1],['permen-tongkat',66,47,42,6.7],['bola-emas',78,62,36,7.6],['bintang',91,41,33,8.4]];
  const kanan = [['bola-hijau',8,56,37,6.9],['bola-emas',22,40,36,5.3],['lonceng',37,62,35,7.8],['bintang',51,43,39,6.1],['bola-merah',66,66,37,8.3],['permen-tongkat',78,49,42,7.2],['lonceng',91,36,32,5.9]];
  dekorasi.innerHTML = `
    <div class="natal-partikel-statis">${titik.map(([x,y]) =>
      `<img alt="" src="${asset}kepingan-salju.webp" style="--x:${x}%;--y:${y}%">`).join('')}</div>
    <div id="natal-partikel" class="natal-partikel"></div>
    <div class="natal-sudut-atas natal-sudut-kiri">${gambar('ranting-kiri','natal-ranting')}
      ${kiri.map(a => gantung('kiri', ...a)).join('')}</div>
    <div class="natal-sudut-atas natal-sudut-kanan">${gambar('ranting-kanan','natal-ranting')}
      ${kanan.map(a => gantung('kanan', ...a)).join('')}</div>
    <div class="natal-sudut-bawah natal-bawah-kiri">${gambar('pohon-cemara','natal-lapis-kiri')}${gambar('kado','natal-lapis-kado')}${gambar('pohon-cemara','natal-cemara')}${gambar('manusia-salju','natal-salju')}</div>
    <div class="natal-sudut-bawah natal-bawah-kanan">${gambar('pohon-cemara','natal-lapis-kanan')}${gambar('pohon-natal','natal-pohon')}${gambar('kado','natal-kado')}${gambar('terompet','natal-terompet')}</div>
    <div class="natal-sisi">${[[5,22,'bintang'],[9,39,'bola-merah'],[4,56,'kepingan-salju'],[94,24,'bintang'],[91,43,'bola-emas'],[96,58,'kepingan-salju']].map(([x,y,nama]) => gambar(nama,'natal-isi-sisi').replace('class="',`style="--x:${x}%;--y:${y}%" class="`)).join('')}</div>
    ${tahunBaruJakarta() ? `<div class="natal-kembang-api">${gambar('kembang-api','natal-api natal-api-satu')}${gambar('kembang-api','natal-api natal-api-dua')}</div>` : ''}`;
  area.prepend(dekorasi);
  const tombol = hero.querySelector('.row .btn.pri');
  if (tombol) tombol.insertAdjacentHTML('beforeend', gambar('topi-santa', 'natal-aksen'));

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let partikel;
  let revisi = 0;
  let dijeda = false;
  const pause = (paused) => {
    dijeda = paused;
    dekorasi.classList.toggle('natal-dijeda', paused);
    if (paused) partikel?.pause();
    else partikel?.play();
  };
  const aturGerak = async () => {
    const nomor = ++revisi;
    const bergerak = animasiAktif && !reduced.matches;
    dekorasi.classList.remove('natal-bergerak');
    void dekorasi.offsetWidth;
    if (bergerak) dekorasi.classList.add('natal-bergerak');
    partikel?.destroy();
    partikel = undefined;
    dekorasi.classList.remove('natal-keping-aktif');
    if (!bergerak) return;
    try {
      const engine = await muatPartikel();
      if (nomor !== revisi) return;
      const instance = await engine.load({
        id: 'natal-partikel',
        options: {
          fullScreen: {enable: false},
          fpsLimit: 30,
          detectRetina: false,
          pauseOnBlur: true,
          pauseOnOutsideViewport: true,
          interactivity: {events: {onHover: {enable: false}, onClick: {enable: false}}},
          particles: {
            number: {value: 40, density: {enable: false}},
            shape: {type: 'image', options: {image: {src: asset + 'kepingan-salju.webp', width: 1, height: 1}}},
            opacity: {value: {min: .24, max: .68}},
            size: {value: {min: 4, max: 13}},
            move: {enable: true, direction: 'bottom', speed: {min: .45, max: 1.7}, outModes: {default: 'out'}},
          },
          responsive: [{maxWidth: 600, options: {particles: {number: {value: 14}, size: {value: {min: 2, max: 7}}}}}],
        },
      });
      if (nomor !== revisi) { instance?.destroy(); return; }
      partikel = instance;
      if (dijeda) partikel?.pause();
      dekorasi.classList.toggle('natal-keping-aktif', Boolean(instance));
    } catch {
      // Keep the still decorations and the rest of the page usable if the CDN fails.
    }
  };
  reduced.addEventListener('change', aturGerak);
  aturGerak();
  return {name: 'dekorasi Natal', en: 'Christmas decorations', pause, replay: aturGerak};
}
