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
  dekorasi.innerHTML = `
    <div class="natal-partikel-statis">${titik.map(([x,y]) =>
      `<img alt="" src="${asset}kepingan-salju.webp" style="--x:${x}%;--y:${y}%">`).join('')}</div>
    <div id="natal-partikel" class="natal-partikel"></div>
    <div class="natal-sudut-atas natal-sudut-kiri">${gambar('ranting-kiri','natal-ranting')}
      ${gantung('kiri','bola-merah',14,38,43,5.7)}${gantung('kiri','bintang',35,64,46,7.3)}${gantung('kiri','lonceng',58,35,43,6.3)}${gantung('kiri','permen-tongkat',79,55,49,8.1)}</div>
    <div class="natal-sudut-atas natal-sudut-kanan">${gambar('ranting-kanan','natal-ranting')}
      ${gantung('kanan','bola-hijau',16,53,44,6.9)}${gantung('kanan','bola-emas',38,38,43,5.3)}${gantung('kanan','lonceng',61,61,43,7.8)}${gantung('kanan','bintang',81,40,46,6.1)}</div>
    <div class="natal-sudut-bawah natal-bawah-kiri">${gambar('pohon-cemara','natal-cemara')}${gambar('manusia-salju','natal-salju')}</div>
    <div class="natal-sudut-bawah natal-bawah-kanan">${gambar('pohon-natal','natal-pohon')}${gambar('kado','natal-kado')}${gambar('terompet','natal-terompet')}</div>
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
