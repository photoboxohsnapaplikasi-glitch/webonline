// Keep the heading's text intact while its letter spacing settles into place.
function mulai() {
  const title = document.querySelector('.hero h1');
  if (!title) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let running = false;
  let cancelCurrent = () => {};
  let armed = true;

  async function play() {
    if (running || reduced.matches) return;
    const first = [...title.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const second = title.querySelector('.hand');
    if (!first || !second) return;

    const firstSpan = document.createElement('span');
    firstSpan.textContent = first.textContent;
    first.replaceWith(firstSpan);
    running = true;
    const animations = [firstSpan, second].map((element, index) => {
      const finalSpacing = getComputedStyle(element).letterSpacing;
      return element.animate([
        {letterSpacing: '.055em', opacity: .72},
        {letterSpacing: finalSpacing, opacity: 1},
      ], {
        duration: 1250,
        delay: index * 180,
        easing: 'cubic-bezier(.22, 1, .36, 1)',
      });
    });
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      animations.forEach(animation => animation.cancel());
      firstSpan.replaceWith(document.createTextNode(firstSpan.textContent));
      running = false;
      cancelCurrent = () => {};
    };
    cancelCurrent = finish;
    await Promise.allSettled(animations.map(animation => animation.finished));
    finish();
  }

  reduced.addEventListener('change', () => { if (reduced.matches) cancelCurrent(); });
  if (!('IntersectionObserver' in window)) { play(); return; }
  new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .1) { armed = true; cancelCurrent(); }
    else if (entry.intersectionRatio >= .45 && armed) { armed = false; play(); }
  }, {threshold: [0, .1, .45]}).observe(title);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai, {once: true});
else mulai();
