const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function scramble(node, delay = 0, signal) {
  return new Promise(resolve => {
    const target = node.textContent;
    const wrap = document.createElement('span');
    wrap.className = 'scramble-wrap';
    wrap.setAttribute('translate', 'no');
    wrap.setAttribute('aria-hidden', 'true');
    const base = document.createElement('span');
    base.className = 'scramble-base';
    base.textContent = target;
    const live = document.createElement('span');
    live.className = 'scramble-live';
    wrap.append(base, live);
    node.replaceWith(wrap);
    const letters = Array.from(target);
    const start = performance.now() + delay;
    const duration = 1800;
    let lastShuffle = -Infinity;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      wrap.replaceWith(document.createTextNode(target));
      resolve();
    };
    signal?.addEventListener('abort', finish, {once: true});
    const tick = now => {
      if (finished) return;
      const progress = Math.max(0, Math.min(1, (now - start) / duration));
      if (now - lastShuffle >= 45 || progress === 1) {
        const fixed = Math.floor(progress * letters.length);
        live.textContent = letters.map((char, i) => {
          if (!/[a-z]/i.test(char) || i < fixed) return char;
          return chars[(Math.random() * chars.length) | 0];
        }).join('');
        lastShuffle = now;
      }
      if (progress < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
  });
}

function mulai() {
  const title = document.querySelector('.hero h1');
  if (!title) return;
  let running = false;
  let current;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const play = async () => {
    if (running || reduced.matches) return;
    const first = [...title.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const second = title.querySelector('.hand')?.firstChild;
    if (!first || !second || second.nodeType !== Node.TEXT_NODE) return;
    running = true;
    current = new AbortController();
    title.setAttribute('aria-label', [title.querySelector('.kick')?.textContent, first.textContent, second.textContent].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim());
    await Promise.all([scramble(first, 0, current.signal), scramble(second, 240, current.signal)]);
    current = null;
    running = false;
  };
  reduced.addEventListener('change', () => { if (reduced.matches) current?.abort(); });
  if (!('IntersectionObserver' in window)) { play(); return; }
  let armed = true;
  new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .1) { armed = true; current?.abort(); }
    else if (entry.intersectionRatio >= .45 && armed) { armed = false; play(); }
  }, {threshold: [0, .1, .45]}).observe(title);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai, {once: true});
else mulai();
