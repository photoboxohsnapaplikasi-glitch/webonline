// Keep the Indonesian pages as written. Render the public English routes with
// the same dictionary and DOM translator used by interactive content.
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { JSDOM } from 'jsdom';

const origin = 'https://ldp.ohsnap.id';
const read = path => readFileSync(path, 'utf8');
const scripts = ['js/en.js', 'js/i18n.js'].map(file => new Script(read(file), { filename: file }));
const xml = new JSDOM(read('sitemap.xml'), { contentType: 'text/xml' });
const urls = new Set(Array.from(xml.window.document.querySelectorAll('loc'), el => el.textContent));
const out = 'dist';
mkdirSync(out + '/en', { recursive: true });
const publicFiles = ['css', 'js', 'assets', 'favicon.ico', 'ads.txt', 'robots.txt', 'sitemap.xml'];
for (const file of [...publicFiles, ...readdirSync('.').filter(name => name.endsWith('.html'))]) {
  cpSync(file, out + '/' + file, { recursive: true });
}

function localizeSchema(doc, url) {
  const description = doc.querySelector('meta[name="description"]').content;
  const heading = doc.querySelector('h1')?.textContent.trim() || doc.title;
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    const data = JSON.parse(script.textContent);
    // Do not serve untranslated FAQ text on the English pages.
    const graph = (data['@graph'] || [data]).filter(item => item['@type'] !== 'FAQPage');
    for (const item of graph) {
      switch (item['@type']) {
        case 'WebPage':
          Object.assign(item, { '@id': url, url, name: doc.title, description, inLanguage: 'en' });
          break;
        case 'Article':
          Object.assign(item, { mainEntityOfPage: url, headline: heading, description, inLanguage: 'en' });
          break;
        case 'BreadcrumbList':
          for (const step of item.itemListElement) {
            const path = new URL(step.item).pathname;
            step.item = origin + '/en' + (path === '/' ? '' : path);
            step.name = path === '/' ? 'Home' : path === '/cerita' ? 'Tips and guides' : heading;
          }
          break;
        case 'Service':
          item.name = 'Online photo booth and prints in ' + item.areaServed.name;
          item.offers.name = '4R photo print';
          item.url = url;
          break;
        case 'WebApplication':
          Object.assign(item, { url, inLanguage: 'en', description });
          break;
        case 'WebSite':
          item.inLanguage = ['id-ID', 'en'];
          break;
      }
    }
    if (!graph.length) script.remove();
    else script.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
  }
}

for (const url of urls) {
  const path = new URL(url).pathname;
  if (path === '/en' || path.startsWith('/en/')) continue;
  if (!/^\/[a-z0-9-]*$/.test(path) || new URL(url).origin !== origin) throw Error('Invalid sitemap URL ' + url);
  const file = (path.slice(1) || 'index') + '.html';
  const en = origin + '/en' + (path === '/' ? '' : path);
  if (!urls.has(en)) throw Error('Missing translation route for ' + path);
  // No page scripts, network calls, tracking or third-party resources run here.
  const dom = new JSDOM(read(file), { url: en, runScripts: 'outside-only' });
  const doc = dom.window.document;
  if (doc.querySelector('link[rel=canonical]')?.href !== url) throw Error('Incorrect canonical for ' + file);
  if (path === '/') {
    const base = doc.createElement('base');
    base.href = '/en/';
    doc.head.prepend(base);
  }
  doc.documentElement.lang = 'en';
  dom.window.__LDP_STATIC_BUILD__ = true;
  for (const script of scripts) script.runInContext(dom.getInternalVMContext());
  if (doc.querySelector('link[rel=canonical]').href !== en) throw Error('Translation failed for ' + file);
  localizeSchema(doc, en);
  writeFileSync(out + '/en/' + file, dom.serialize());
  dom.window.close();
}
console.log('Built ' + urls.size + ' public sitemap URLs.');
