// Auto-scroll the public photo reel while keeping native touch and wheel scrolling.
export function startSpotMarquee(box) {
  if (!box?.querySelector('.ri')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const originals = [...box.querySelectorAll(':scope > .ri')];
  let prepared = false;
  let visible = false;
  let hovered = false;
  let pauseUntil = 0;
  let frame = 0;
  let previous = 0;
  let position = 0;
  let cycle = 0;

  const stop = () => { cancelAnimationFrame(frame); frame = 0; previous = 0; };
  const tick = now => {
    frame = 0;
    if (!visible || document.hidden || reduced.matches || !box.isConnected) return;
    if (!previous) previous = now;
    if (hovered || now < pauseUntil || box.contains(document.activeElement)) {
      position = box.scrollLeft;
    } else if (cycle > 0) {
      position += Math.min(now - previous, 64) * .032;
      if (position >= cycle) position %= cycle;
      box.scrollLeft = position;
    }
    previous = now;
    frame = requestAnimationFrame(tick);
  };
  const resume = () => { if (prepared && visible && !frame && !reduced.matches && !document.hidden) frame = requestAnimationFrame(tick); };
  const pauseBriefly = () => { pauseUntil = performance.now() + 2500; };

  box.addEventListener('pointerenter', () => { hovered = true; });
  box.addEventListener('pointerleave', () => { hovered = false; pauseBriefly(); });
  box.addEventListener('pointerdown', pauseBriefly);
  box.addEventListener('touchstart', pauseBriefly, {passive: true});
  box.addEventListener('wheel', pauseBriefly, {passive: true});
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else resume(); });
  reduced.addEventListener('change', () => { if (reduced.matches) stop(); else prepare(); });

  async function prepare() {
    if (prepared || reduced.matches) return;
    prepared = true;
    await Promise.race([
      Promise.allSettled(originals.map(imgCard => imgCard.querySelector('img')?.decode?.())),
      new Promise(resolve => setTimeout(resolve, 5000)),
    ]);
    if (!box.isConnected) return;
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
      cycle = firstCopy.offsetLeft - originals[0].offsetLeft;
      if (cycle <= 0) return;
      while (box.scrollWidth < cycle + box.clientWidth + 44 && copies < 48) {
        originals.forEach(duplicate);
        copies += originals.length;
      }
      box.classList.add('is-moving');
    };
    resize();
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) resume(); else stop();
      }, {threshold: .05});
      observer.observe(box);
    } else { visible = true; resume(); }
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(resize);
      observer.observe(box);
      observer.observe(firstCopy);
    }
    else addEventListener('resize', resize, {passive: true});
  }

  prepare();
}
