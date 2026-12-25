import { listPublicSpots } from './awan.js';
import { startSpotMarquee } from './spot-marquee.js';

export function startSpotGallery(box) {
  if (!box) return;
  let rows = [];
  let signature = '';
  let inFlight = null;
  let stopMarquee = () => {};
  const broken = new Set();

  const message = text => {
    const p = document.createElement('p');
    p.className = 'mute';
    p.textContent = text;
    box.replaceChildren(p);
  };
  const render = () => {
    box.querySelectorAll('img').forEach(image => { image.onerror = null; });
    stopMarquee();
    box.scrollLeft = 0;
    const visible = rows.filter(item => item.data?.url && !broken.has(item.id));
    if (!visible.length) {
      message('Masih sepi nih. Jadi yang pertama mejeng di sini, yuk.');
      return;
    }
    const cards = visible.map((item, index) => {
      const card = document.createElement('div');
      card.className = 'ri';
      const image = new Image();
      image.loading = index < 4 ? 'eager' : 'lazy';
      image.decoding = 'async';
      image.alt = 'Foto kiriman ' + (item.data.nama || 'anak Snap');
      image.onerror = () => {
        broken.add(item.id);
        render();
      };
      image.src = item.data.url;
      const name = document.createElement('b');
      name.textContent = item.data.nama || 'Tanpa nama';
      card.append(image, name);
      return card;
    });
    box.replaceChildren(...cards);
    stopMarquee = startSpotMarquee(box);
  };
  const refresh = () => {
    if (document.hidden || inFlight) return inFlight;
    inFlight = (async () => {
      try {
        const next = await listPublicSpots(12);
        const nextSignature = JSON.stringify(next.map(item => [item.id, item.data?.url, item.data?.nama]));
        if (nextSignature !== signature) {
          rows = next;
          signature = nextSignature;
          render();
        }
      } catch {
        if (!signature) message('Dinding Snap sedang tidak bisa dibuka.');
      } finally { inFlight = null; }
    })();
    return inFlight;
  };

  refresh();
  addEventListener('focus', refresh);
  addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(refresh, 20000);
}
