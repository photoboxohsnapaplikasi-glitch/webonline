const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export async function enableDemo(paper, button, light) {
  if (reducedMotion.matches) return;
  const [{ gsap }, motion] = await Promise.all([
    import('https://esm.sh/gsap@3.13.0'),
    import('https://esm.sh/motion@12.23.24/mini').catch(() => null)
  ]);
  if (reducedMotion.matches) return;
  const camera = paper.closest('.booth-machine');
  let cameraMotion;
  let printTimeline;

  if (motion) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (reducedMotion.matches || printTimeline?.isActive()) return;
      cameraMotion = motion.animate(camera, {
        transform: [
          'translateY(0) rotate(0deg)',
          'translateY(-8px) rotate(-3deg)',
          'translateY(-4px) rotate(2deg)',
          'translateY(0) rotate(0deg)'
        ]
      }, { duration: 2.1, repeat: 1, ease: 'easeInOut' });
    }, { threshold: .4 });
    observer.observe(camera);
  }

  button.hidden = false;
  button.addEventListener('click', () => {
    if (reducedMotion.matches || printTimeline?.isActive()) return;
    cameraMotion?.cancel();
    cameraMotion = motion?.animate(camera, {
      transform: ['rotate(0deg)', 'rotate(-2deg)', 'rotate(1deg)', 'rotate(0deg)']
    }, { duration: .44, ease: 'easeOut' });
    motion?.animate(button, { transform: ['scale(1)', 'scale(.95)', 'scale(1)'] }, { duration: .25 });
    button.setAttribute('aria-disabled', 'true');
    printTimeline = gsap.timeline({ onComplete: () => button.removeAttribute('aria-disabled') });
    printTimeline
      .set(paper, { yPercent: -100 })
      .fromTo(light, { opacity: .45 }, { opacity: 1, duration: .18 }, 0)
      .to(paper, { yPercent: 0, duration: .85, ease: 'power2.out', clearProps: 'transform' }, .14);
  });

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      cameraMotion?.cancel();
      printTimeline?.progress(1);
    }
    button.hidden = reducedMotion.matches;
  });
}

const howLink = document.querySelector('.hero a[href="#alur"]');
const howSection = document.getElementById('alur');
let scroller;
let navigating = false;
let navigationVersion = 0;

function cancelScroll() {
  navigationVersion++;
  navigating = false;
  scroller?.destroy();
  scroller = undefined;
}

howLink.addEventListener('click', async event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches) return;
  event.preventDefault();
  if (navigating) return;
  navigating = true;
  const version = ++navigationVersion;
  if (location.hash !== '#alur') history.pushState(null, '', '#alur');
  try {
    const { default: Lenis } = await import('https://esm.sh/lenis@1.3.17');
    if (version !== navigationVersion) return;
    scroller = new Lenis({ autoRaf: true, smoothWheel: false });
    scroller.scrollTo(howSection, { offset: -75, duration: .75, onComplete: () => requestAnimationFrame(cancelScroll) });
  } catch {
    if (version !== navigationVersion) return;
    cancelScroll();
    howSection.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
});

addEventListener('hashchange', cancelScroll);
addEventListener('popstate', cancelScroll);
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches || !navigating) return;
  cancelScroll();
  howSection.scrollIntoView({ behavior: 'instant' });
});
