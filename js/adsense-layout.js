import { showFreeAd } from './adsense.js';

const page = location.pathname.split('/').pop().replace(/\.html$/, '');
if (!new URLSearchParams(location.search).has('a') || page !== 'cerita') {
  const layouts = {
    bilik: ['main', 'hero-right'],
    ritme: ['main', 'both'],
    kamera: ['#editV', 'both'],
    paket: ['.faqs', 'both'],
    karya: ['main', 'mid-list'],
    cerita: ['#list', 'mid-grid'],
    hubungi: ['main > div', 'both'],
  };
  const [selector, mode] = layouts[page] || [];
  const anchor = selector && document.querySelector(selector);
  if (anchor) {
    anchor.classList.add('ad-layout-anchor');
    const slots = [];
    const addSlot = (kind, parent, side) => {
      const slot = document.createElement('div');
      slot.className = `ad-slot ad-${kind}${side ? ` ad-${side}` : ''}`;
      slot.hidden = true;
      if (kind === 'inline') parent.after(slot);
      else parent.append(slot);
      slots.push(slot);
      return slot;
    };
    const inline = addSlot('inline', anchor);
    if (mode === 'both') {
      addSlot('rail', anchor, 'left');
      addSlot('rail', anchor, 'right');
    } else if (mode === 'hero-right') addSlot('hero', anchor, 'right');
    const midHost = mode === 'mid-list' ? anchor.querySelector('.col > :nth-child(2)')
      : mode === 'mid-grid' ? anchor.querySelector('.grid.g3 > :nth-child(3)') : null;
    const mid = midHost && document.createElement('div');
    if (mid) {
      mid.className = 'ad-slot ad-mid';
      mid.hidden = true;
      midHost.after(mid);
      slots.push(mid);
    }
    const nearby = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && !entry.target.hidden) showFreeAd(entry.target).catch(() => {});
      }
    }, { rootMargin: '300px' }) : null;
    slots.forEach(slot => nearby?.observe(slot));
    const visible = () => {
      for (let node = anchor; node; node = node.parentElement) {
        if (node.classList.contains('hide') || getComputedStyle(node).display === 'none') return false;
      }
      return true;
    };
    const update = () => {
      const box = anchor.getBoundingClientRect();
      const mobile = matchMedia('(max-width:860px) and (pointer:coarse)').matches;
      const enoughRoom = mode === 'hero-right'
        ? !mobile && box.width >= 850 && innerWidth >= 1120
        : !mobile && mode === 'both' && box.left >= 174 && innerWidth - box.right >= 174;
      const useSide = visible() && enoughRoom;
      const useMid = visible() && !!mid && !mobile && innerWidth >= 1000;
      for (const slot of slots) {
        const active = visible() && (slot === inline ? !useSide && !useMid : slot === mid ? useMid : useSide);
        slot.hidden = !active;
        if (active && !nearby) showFreeAd(slot).catch(() => {});
      }
    };
    addEventListener('resize', update, { passive: true });
    const observer = new MutationObserver(update);
    observer.observe(anchor, { attributes: true, attributeFilter: ['class'] });
    for (let parent = anchor.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      observer.observe(parent, { attributes: true, attributeFilter: ['class'] });
    }
    update();
  }
}
