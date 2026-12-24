const scenes = {
  nataru: { image: 'santa-express', name: 'Kereta Santa', en: 'Santa Express', cue: '·' },
  ramadan: { image: 'lentera-ramadan', name: 'Pawai lentera', en: 'Lantern parade', cue: '✦' },
  lebaran: { image: 'mudik-ketupat', name: 'Koper mudik', en: 'Homeward suitcase', cue: '◇' },
  kemerdekaan: { image: 'merah-putih', name: 'Merah Putih berkibar', en: 'Flying the Red and White', cue: '▰' },
  imlek: { image: 'barongsai', name: 'Tarian barongsai', en: 'Lion dance', cue: '✦' },
  valentine: { image: 'surat-valentine', name: 'Surat cinta', en: 'Love letter', cue: '♥' },
  nyepi: { image: 'bulan-nyepi', name: 'Bulan di langit hening', en: 'Moon over quiet hills', cue: '✧' },
  waisak: { image: 'teratai-waisak', name: 'Teratai di atas air', en: 'Lotus on the water', cue: '' },
  iduladha: { image: 'domba-iduladha', name: 'Domba di perbukitan', en: 'Sheep in the hills', cue: '·' },
  batik: { image: 'kain-batik', name: 'Bentang kain kawung', en: 'Unfolding kawung cloth', cue: '◇' },
};

export function buatAdegan(theme, stage, scenery) {
  const scene = scenes[theme.id];
  const track = document.createElement('div');
  track.className = 'season-act';
  const actor = document.createElement('div');
  actor.className = 'season-actor';
  const image = document.createElement('img');
  image.src = `/assets/tema/${scene.image}.webp`;
  image.alt = '';
  image.decoding = 'async';
  actor.append(image);
  const effects = [0, 1, 2].map(index => {
    const effect = document.createElement('i');
    effect.className = 'season-action-effect';
    effect.style.setProperty('--effect-index', index);
    effect.textContent = scene.cue;
    return effect;
  });
  track.append(...effects, actor);
  scenery.append(track);
  track.setAttribute('aria-hidden', 'true');

  // Start the scene when its lower rail enters the viewport, particularly on phones.
  let observer;
  const start = () => {
    observer?.disconnect();
    observer = null;
    stage.removeAttribute('data-season-playing');
    void track.offsetWidth;
    stage.setAttribute('data-season-playing', '');
  };
  const startInView = () => {
    observer?.disconnect();
    if (!('IntersectionObserver' in window)) return start();
    observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) start();
    }, {threshold: .6});
    observer.observe(track);
  };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    image.decode().then(() => {
      if (!stage.hasAttribute('data-season-playing')) startInView();
    }).catch(() => {});
  }
  const replay = () => {
    const rect = track.getBoundingClientRect();
    if (rect.top >= 0 && rect.bottom <= window.innerHeight) return start();
    stage.removeAttribute('data-season-playing');
    startInView();
    track.scrollIntoView({behavior: 'smooth', block: 'center'});
  };
  return {...scene, replay};
}
