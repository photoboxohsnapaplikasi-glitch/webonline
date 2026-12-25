// Auto-scroll the public photo reel while keeping native touch and wheel scrolling.
export function startSpotMarquee(box) {
  if (!box?.querySelector('.ri')) return () => {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const originals = [...box.querySelectorAll(':scope > .ri')];
  const controls = new AbortController();
  let disposed = false;
  let intersectionObserver;
  let resizeObserver;
  let prepared = false;
  let visible = false;
  let pauseUntil = 0;
  let frame = 0;
  let previous = 0;
  let position = 0;
  let cycle = 0;
  let featured = null;
  let featuredUntil = 0;
  let nextFeature = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    featured?.classList.remove('is-featured');
    featured = null;
  };
  const tick = now => {
    frame = 0;
    if (disposed || !visible || document.hidden || reduced.matches || !box.isConnected) return;
    if (!previous) previous = now;
    const interacting = now < pauseUntil || box.contains(document.activeElement);
    if (interacting) {
      position = box.scrollLeft;
    } else if (cycle > 0) {
      position += Math.min(now - previous, 64) * .038;
      if (position >= cycle) position %= cycle;
      box.scrollLeft = position;
    }
    if (featured && (now >= featuredUntil || interacting)) {
      featured.classList.remove('is-featured');
      featured = null;
    }
    if (!featured && !interacting && now >= nextFeature) {
      const center = box.getBoundingClientRect().left + box.clientWidth / 2;
      const cards = [...box.querySelectorAll(':scope > .ri')];
      featured = cards.reduce((best, card) =>
        Math.abs(card.getBoundingClientRect().left + card.clientWidth / 2 - center) <
        Math.abs(best.getBoundingClientRect().left + best.clientWidth / 2 - center) ? card : best, cards[0]);
      featured?.classList.add('is-featured');
      featuredUntil = now + 1550;
      nextFeature = now + 4900;
    }
    previous = now;
    frame = requestAnimationFrame(tick);
  };
  const resume = () => { if (!disposed && prepared && visible && !frame && !reduced.matches && !document.hidden) frame = requestAnimationFrame(tick); };
  const pauseBriefly = () => { pauseUntil = performance.now() + 1800; };

  box.addEventListener('pointerdown', pauseBriefly, {signal: controls.signal});
  box.addEventListener('touchstart', pauseBriefly, {passive: true, signal: controls.signal});
  box.addEventListener('wheel', event => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) pauseBriefly(); }, {passive: true, signal: controls.signal});
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else resume(); }, {signal: controls.signal});
  reduced.addEventListener('change', () => { if (reduced.matches) stop(); else prepare(); }, {signal: controls.signal});

  async function prepare() {
    if (prepared || reduced.matches) return;
    prepared = true;
    await Promise.race([
      originals[0].querySelector('img')?.decode?.().catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 1200)),
    ]);
    if (disposed || !box.isConnected) return;
    if (reduced.matches) { prepared = false; return; }

    const duplicate = card => {
      const copy = card.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      box.append(copy);
      return copy;
    };
    const firstCopy = duplicate(originals[0]);
    originals.slice(1).forEach(duplicate);
    let copies = originals.length;
    const resize = () => {
      if (disposed || !box.isConnected) return;
      position = box.scrollLeft;
      cycle = firstCopy.offsetLeft - originals[0].offsetLeft;
      if (cycle <= 0) return;
      if (position >= cycle) position %= cycle;
      while (box.scrollWidth < cycle + box.clientWidth + 44 && copies < 48) {
        originals.forEach(duplicate);
        copies += originals.length;
      }
      box.classList.add('is-moving');
    };
    resize();
    if ('IntersectionObserver' in window) {
      intersectionObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) resume(); else stop();
      }, {threshold: .05});
      intersectionObserver.observe(box);
    } else { visible = true; resume(); }
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(box);
      resizeObserver.observe(firstCopy);
      originals.forEach(card => resizeObserver.observe(card));
    }
    else addEventListener('resize', resize, {passive: true, signal: controls.signal});
  }

  prepare();
  return () => {
    disposed = true;
    stop();
    controls.abort();
    intersectionObserver?.disconnect();
    resizeObserver?.disconnect();
    box.classList.remove('is-moving');
  };
}
