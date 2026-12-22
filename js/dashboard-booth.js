const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lenis;
let scrollRequest;

export function scrollDashboard(target, hash) {
  cancelAnimationFrame(scrollRequest);
  lenis?.destroy();
  lenis = undefined;
  scrollRequest = requestAnimationFrame(() => {
    if (location.hash !== hash || target.hidden) return;
    if (target.id !== 'galeri' || reducedMotion.matches) {
      target.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      return;
    }
    slideToGallery(target, hash);
  });
}

async function slideToGallery(target, hash) {
  let Lenis;
  try {
    ({ default: Lenis } = await import('https://esm.sh/lenis@1.3.17'));
  } catch {
    if (location.hash === hash) target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    return;
  }
  if (location.hash !== hash || document.querySelector('#sesi').hidden) return;
  if (reducedMotion.matches) {
    target.scrollIntoView({ behavior: 'instant' });
    return;
  }

  const scroller = new Lenis({ autoRaf: true, smoothWheel: false });
  lenis = scroller;
  scroller.scrollTo(target, {
    offset: -90,
    duration: .75,
    onComplete: () => {
      if (lenis === scroller) lenis = undefined;
      requestAnimationFrame(() => scroller.destroy());
    }
  });
}

document.querySelector('.dash-gallery').addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== '#galeri') history.pushState(null, '', '#galeri');
  scrollDashboard(document.getElementById('galeri'), '#galeri');
});

addEventListener('hashchange', () => {
  if (location.hash !== '#galeri' && lenis) {
    lenis.destroy();
    lenis = undefined;
  }
});

const booth = document.querySelector('.dash-print');
const button = booth.querySelector('.booth-demo');
const paper = booth.querySelector('.dash-contact-sheet');
const light = booth.querySelector('.booth-light');
let printTimeline;

async function enableDemo() {
  const [{ gsap }, motion] = await Promise.all([
    import('https://esm.sh/gsap@3.13.0'),
    import('https://esm.sh/motion@12.23.24/mini').catch(() => null)
  ]);
  if (reducedMotion.matches) return;
  button.hidden = false;
  button.addEventListener('click', () => {
    if (reducedMotion.matches || printTimeline?.isActive()) return;
    motion?.animate(button, { transform: ['scale(1)', 'scale(.95)', 'scale(1)'] }, { duration: .25 });
    button.setAttribute('aria-disabled', 'true');
    printTimeline = gsap.timeline({
      onComplete: () => button.removeAttribute('aria-disabled')
    });
    printTimeline
      .set(paper, { yPercent: -100 })
      .fromTo(light, { opacity: .45 }, { opacity: 1, duration: .18 }, 0)
      .to(paper, { yPercent: 0, duration: .85, ease: 'power2.out', clearProps: 'transform' }, .14);
  });
}

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    printTimeline?.progress(1);
    button.hidden = true;
    lenis?.destroy();
    lenis = undefined;
  }
});

if (!reducedMotion.matches) enableDemo().catch(() => {});
