import { supa } from './rt.js';

export async function recordPageView() {
  if (localStorage.getItem('kb_admin') || /bot|crawl|spider|lighthouse/i.test(navigator.userAgent)) return;
  const storageKey = 'kb_traffic_visitor';
  let visitor = localStorage.getItem(storageKey);
  if (!visitor) {
    visitor = crypto.randomUUID();
    localStorage.setItem(storageKey, visitor);
  }
  // Collect only the page path, never query strings containing photo or room links.
  const path = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  const { error } = await (await supa()).rpc('kb_traffic_view', {
    p_visitor: visitor, p_path: path.slice(0, 160),
  });
  if (error) throw error;
}
