const asset = '/assets/tema/natal/';
const bundel = 'https://cdn.jsdelivr.net/npm/@tsparticles/slim@3.9.1/tsparticles.slim.bundle.min.js';
let pustaka;

function gambar(nama, kelas) {
  return `<picture class="${kelas}"><source type="image/webp" srcset="${asset}${nama}.webp"><img alt="" src="${asset}${nama}.png" decoding="async"></picture>`;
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
  dekorasi.innerHTML = `
    <div class="natal-partikel-statis">${titik.map(([x,y]) =>
      `<img alt="" src="${asset}partikel.webp" style="--x:${x}%;--y:${y}%">`).join('')}</div>
    <div id="natal-partikel" class="natal-partikel"></div>
    <div class="natal-gantungan">${Array.from({length: 5}, (_, i) => gambar('atas', `natal-atas natal-atas-${i + 1}`)).join('')}</div>
    ${gambar('kiri', 'natal-kiri')}
    ${gambar('kanan', 'natal-kanan')}
    ${gambar('kiri', 'natal-kiri natal-kiri-lapis')}
    ${gambar('kanan', 'natal-kanan natal-kanan-lapis')}`;
  area.prepend(dekorasi);
  const tombol = hero.querySelector('.row .btn.pri');
  if (tombol) tombol.insertAdjacentHTML('beforeend', gambar('partikel', 'natal-aksen'));
  const judul = hero.querySelector('.kick');
  const intro = judul?.closest('[data-enter]');
  const ukurRuangAtas = () => {
    if (!judul) return;
    const offsetAnimasi = intro ? Number.parseFloat(getComputedStyle(intro).translate.split(' ')[1]) || 0 : 0;
    const ruang = judul.getBoundingClientRect().top - area.getBoundingClientRect().top - offsetAnimasi;
    dekorasi.style.setProperty('--ruang-gantungan', Math.max(14, Math.floor(ruang) - 3) + 'px');
  };
  ukurRuangAtas();
  if ('ResizeObserver' in window) {
    const ukuran = new ResizeObserver(ukurRuangAtas);
    ukuran.observe(area);
    if (intro) ukuran.observe(intro);
  }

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
            shape: {type: 'image', options: {image: {src: asset + 'partikel.webp', width: 1, height: 1}}},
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
