const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.22, 1, .36, 1)';

export function gerak(elemen, langkah, durasi = 220) {
  if (reducedMotion.matches || !elemen?.animate) return null;
  return elemen.animate(langkah, {duration: durasi, easing: ease});
}

export function getarInput(elemen) {
  gerak(elemen, [
    {translate: '0'}, {translate: '-5px'}, {translate: '4px'},
    {translate: '-2px'}, {translate: '0'},
  ], 280);
}

export async function hapusIsian(input, nilai) {
  if (input.value !== nilai) return;
  const pudar = gerak(input, [{color: getComputedStyle(input).color}, {color: 'transparent'}], 140);
  if (pudar) await pudar.finished.catch(() => {});
  if (input.value === nilai) input.value = '';
}

export function taburKonfeti(host) {
  if (reducedMotion.matches) return;
  const warna = ['#ff82a8', '#ffd176', '#aa9af8'];
  for (let i = 0; i < 8; i++) {
    const partikel = document.createElement('i');
    partikel.className = 'toast-confetti';
    partikel.setAttribute('aria-hidden', 'true');
    partikel.style.backgroundColor = warna[i % warna.length];
    host.append(partikel);
    const x = (i - 3.5) * 19;
    const animasi = gerak(partikel, [
      {opacity: 0, transform: 'translate(-50%,0) scale(.6)'},
      {opacity: 1, transform: `translate(${x * .6}px,${-38 - (i % 3) * 10}px) rotate(${i * 18}deg)`, offset: .48},
      {opacity: 0, transform: `translate(${x}px,${-16 - (i % 3) * 5}px) rotate(${i * 30}deg)`},
    ], 570);
    if (animasi) animasi.finished.then(() => partikel.remove(), () => partikel.remove());
    else partikel.remove();
  }
}
