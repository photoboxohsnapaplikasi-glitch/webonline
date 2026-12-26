import { hakSaya, statusAkun } from './frameku.js';
import { supa } from './rt.js';

const publisher = 'ca-pub-3229836274679295';
const slot = '1474276768';
const path = location.pathname.replace(/^\/en(?=\/|$)/, '').replace(/\.html$/, '');
const isGuide = /^\/tips-[a-z-]+$/.test(path);
const requestedTargets = new WeakSet();
const pendingTargets = new WeakSet();

async function allowsAds() {
  const { data, error } = await (await supa()).auth.getSession();
  if (error) return;
  if (data.session) {
    const account = await statusAkun();
    if (!account || account.iklan !== true || ['premium', 'eksklusif'].includes(account.paket)) return false;
  }
  const rights = await hakSaya();
  if ((localStorage.getItem('kb_kode') || localStorage.getItem('kb_admin')) && !rights.kode) return false;
  return rights.iklan === true && !rights.kode && rights.paket === 'free';
}

export async function showFreeAd(target) {
  if (!target || pendingTargets.has(target)) return;
  pendingTargets.add(target);
  let allowed = false;
  try { allowed = await allowsAds(); } catch {}
  pendingTargets.delete(target);
  if (!allowed) {
    target.querySelector('[data-guide-ad]')?.remove();
    requestedTargets.delete(target);
    if (target.classList.contains('ad-slot')) target.classList.add('ad-denied');
    return;
  }
  target.classList.remove('ad-denied');
  if (!target.isConnected || !target.getClientRects().length || requestedTargets.has(target)) return;
  requestedTargets.add(target);
  const section = document.createElement('aside');
  section.className = 'guide-ad';
  section.dataset.guideAd = '';
  section.setAttribute('aria-label', window.LDP?.lang === 'en' ? 'Advertisement' : 'Iklan');
  const label = document.createElement('small');
  label.textContent = window.LDP?.lang === 'en' ? 'Advertisement' : 'Iklan';
  const ad = document.createElement('ins');
  ad.className = 'adsbygoogle';
  ad.style.display = 'block';
  ad.dataset.adClient = publisher;
  ad.dataset.adSlot = slot;
  ad.dataset.adFormat = 'auto';
  ad.dataset.fullWidthResponsive = 'true';
  section.append(label, ad);
  target.append(section);

  if (!document.querySelector('script[src*=' + JSON.stringify(publisher) + ']')) {
    const script = document.createElement('script');
    script.dataset.ohsnapAdsense = '';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher;
    script.onerror = () => {
      document.querySelectorAll('[data-guide-ad]').forEach(node => {
        if (node.parentElement?.classList.contains('ad-slot')) node.parentElement.classList.add('ad-denied');
        node.remove();
      });
      script.remove();
    };
    document.head.append(script);
  }
  (window.adsbygoogle = window.adsbygoogle || []).push({});
  new MutationObserver((_, observer) => {
    if (ad.dataset.adStatus === 'unfilled') {
      section.remove();
      if (target.classList.contains('ad-slot')) target.classList.add('ad-denied');
      observer.disconnect();
    }
  }).observe(ad, { attributes: true, attributeFilter: ['data-ad-status'] });
}

if (isGuide && !new URLSearchParams(location.search).has('a')) {
  showFreeAd(document.querySelector('main')).catch(() => {});
}
