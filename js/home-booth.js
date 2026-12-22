const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export async function enableDemo(paper, button, light, autoButton) {
  if (reducedMotion.matches) return;
  const [{ gsap }, motion] = await Promise.all([
    import('https://esm.sh/gsap@3.13.0'),
    import('https://esm.sh/motion@12.23.24/mini').catch(() => null)
  ]);
  if (reducedMotion.matches) return;
  const camera = paper.closest('.booth-machine');
  const stowed = -108;
  let printTimeline;
  let buttonMotion;
  let timer;
  let inView = false;
  let printsLeft = 3;
  let nextPrintAt = 0;
  let printedOnce = false;
  let autoEnabled = true;

  function setAuto(enabled) {
    autoEnabled = enabled;
    autoButton.setAttribute('aria-pressed', String(enabled));
    if (!enabled) clearTimeout(timer);
  }

  function schedulePrint() {
    clearTimeout(timer);
    if (!autoEnabled || !inView || document.hidden || reducedMotion.matches) return;
    timer = setTimeout(() => {
      if (printTimeline?.isActive()) {
        nextPrintAt = performance.now() + 5000;
        schedulePrint();
        return;
      }

      printSample({ retract: printedOnce });
      printsLeft--;
      nextPrintAt = performance.now() + 5000;
      if (printsLeft > 0) schedulePrint();
      else setAuto(false);
    }, Math.max(0, nextPrintAt - performance.now()));
  }

  function printSample({ retract = false } = {}) {
    if (reducedMotion.matches || printTimeline?.isActive()) return;
    printedOnce = true;
    button.setAttribute('aria-disabled', 'true');
    if (retract) {
      buttonMotion = motion?.animate(button, {
        transform: ['scale(1)', 'scale(.95)', 'scale(1)']
      }, { duration: .25 });
    }

    printTimeline = gsap.timeline({ onComplete: () => button.removeAttribute('aria-disabled') });
    if (retract) printTimeline.to(paper, { yPercent: stowed, duration: .28, ease: 'power2.in' });
    else printTimeline.set(paper, { yPercent: stowed });
    printTimeline
      .fromTo(light, { opacity: .5 }, { opacity: 1, duration: .16 })
      .to(paper, { yPercent: -34, duration: .68, ease: 'none' }, '+=.08')
      .to(paper, { yPercent: 0, duration: .4, ease: 'power1.out', clearProps: 'transform' }, '+=.1');
  }

  button.hidden = false;
  autoButton.hidden = false;
  setAuto(true);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedulePrint();
  }, { threshold: .45 });
  observer.observe(camera);
  document.addEventListener('visibilitychange', () => schedulePrint());

  button.addEventListener('click', () => {
    setAuto(false);
    printSample({ retract: true });
  });
  autoButton.addEventListener('click', () => {
    if (autoEnabled) {
      setAuto(false);
      printTimeline?.progress(1);
      return;
    }

    printsLeft = 3;
    nextPrintAt = 0;
    setAuto(true);
    schedulePrint();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      setAuto(false);
      buttonMotion?.cancel();
      printTimeline?.progress(1);
    }
    button.hidden = reducedMotion.matches;
    autoButton.hidden = reducedMotion.matches;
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
