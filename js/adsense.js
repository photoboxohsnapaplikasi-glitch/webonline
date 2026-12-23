import { hakSaya, statusAkun } from './frameku.js';
import { supa } from './rt.js';

const publisher = 'ca-pub-3229836274679295';
const slot = '1474276768';
const path = location.pathname.replace(/^\/en(?=\/|$)/, '').replace(/\.html$/, '');
const isGuide = /^\/tips-[a-z-]+$/.test(path) || path === '/cerita';

async function showGuideAd() {
  if (!isGuide || new URLSearchParams(location.search).has('a')) return;
  const { data, error } = await (await supa()).auth.getSession();
  if (error) return;
  if (data.session) {
    const account = await statusAkun();
    if (!account || account.iklan !== true || ['premium', 'eksklusif'].includes(account.paket)) return;
  }
  const rights = await hakSaya();
  if ((localStorage.getItem('kb_kode') || localStorage.getItem('kb_admin')) && !rights.kode) return;
  if (rights.iklan !== true || rights.kode || ['premium', 'eksklusif', 'admin'].includes(rights.paket)) return;

  const main = document.querySelector('main');
  if (!main || document.querySelector('[data-guide-ad]')) return;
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
  main.append(section);

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher;
  script.onerror = () => section.remove();
  document.head.append(script);
  (window.adsbygoogle = window.adsbygoogle || []).push({});
  new MutationObserver((_, observer) => {
    if (ad.dataset.adStatus === 'unfilled') {
      section.remove();
      observer.disconnect();
    }
  }).observe(ad, { attributes: true, attributeFilter: ['data-ad-status'] });
}

// Jika hak akun gagal dipastikan, halaman panduan tetap bisa dibaca.
showGuideAd().catch(() => {});
