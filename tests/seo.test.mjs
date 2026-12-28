import { readFileSync, existsSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import test from 'node:test';
import assert from 'node:assert/strict';

const origin = 'https://ldp.ohsnap.id';
const read = path => readFileSync('dist/' + path, 'utf8');
const xml = new JSDOM(read('sitemap.xml'), { contentType: 'text/xml' }).window.document;
const pages = new Map();
for (const entry of xml.querySelectorAll('url')) {
  const url = entry.querySelector('loc').textContent;
  const path = new URL(url).pathname;
  const file = path === '/' ? 'index' : path === '/en' ? 'en/index' : path.slice(1);
  const doc = new JSDOM(read(file + '.html'), { url }).window.document;
  pages.set(path, { entry, doc });
}

test('each public URL has a self-canonical, language pair, rendered copy and indexable metadata', () => {
  assert.equal(pages.size, xml.querySelectorAll('loc').length);
  for (const path of ['/paket', '/en/paket', '/photobooth-online', '/en/photobooth-online']) assert.ok(pages.has(path));
  for (const [path, { entry, doc }] of pages) {
    const en = /^\/en(?:\/|$)/.test(path);
    const idPath = en ? path.slice(3) || '/' : path;
    const enPath = '/en' + (idPath === '/' ? '' : idPath);
    assert.equal(doc.documentElement.lang, en ? 'en' : 'id', path);
    assert.equal(doc.querySelectorAll('link[rel=canonical]').length, 1, path);
    assert.equal(doc.querySelector('link[rel=canonical]').href, origin + path);
    assert.equal(doc.querySelector('meta[property="og:url"]').content, origin + path);
    assert.ok(doc.title && doc.querySelector('meta[name=description]')?.content, path);
    assert.doesNotMatch(doc.querySelector('meta[name=robots]')?.content || '', /noindex/i);
    for (const [lang, target] of [['id', idPath], ['en', enPath]]) {
      assert.ok(pages.has(target), target);
      assert.equal(doc.querySelector('link[hreflang="' + lang + '"]').href, origin + target);
      assert.equal(entry.querySelector('[hreflang="' + lang + '"]').getAttribute('href'), origin + target);
    }
    assert.equal(doc.querySelector('link[hreflang="x-default"]').href, origin + idPath);
    if (en) {
      assert.notEqual(doc.querySelector('meta[name=description]').content, pages.get(idPath).doc.querySelector('meta[name=description]').content, path);
      assert.doesNotMatch(doc.body.textContent.replace(/\s+/g, ' '), /Plaza (Cilacap Lt\.3|Pekalongan Lt\.2)/);
    }
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      const data = JSON.parse(script.textContent);
      for (const entity of data['@graph'] || [data]) {
        if (entity['@type'] === 'Article') assert.equal(entity.mainEntityOfPage, origin + path);
        if (entity['@type'] === 'WebPage') assert.equal(entity.url, origin + path);
      }
    }
  }
});

test('service, camera, guides and plan links are present before JavaScript', () => {
  for (const prefix of ['', '/en']) {
    function links(page) {
      return Array.from(pages.get(prefix + '/' + page).doc.querySelectorAll('main a[href]'), a => new URL(a.href).pathname);
    }
    assert.equal(links('cerita')[0], prefix + '/tips-foto-jarak-jauh');
    assert.ok(links('tips-photobox-online-gratis').includes(prefix + '/photobooth-online'));
    assert.ok(links('photobooth-online').includes(prefix + '/tips-foto-jarak-jauh'));
    assert.ok(links('photobooth-online').includes(prefix + '/bilik'));
    assert.ok(links('paket').includes(prefix + '/photobooth-online'));
    for (const city of ['cilacap', 'kediri', 'majenang', 'pemalang', 'pekalongan']) {
      assert.ok(links('photobox-' + city).includes(prefix + '/paket'));
    }
  }
  assert.match(pages.get('/en/photobox-pekalongan').doc.body.textContent, /first floor of Plaza Pekalongan/);
  assert.match(pages.get('/en/photobox-cilacap').doc.body.textContent, /top floor of Plaza Cilacap/);
  assert.match(pages.get('/en/tips-foto-jarak-jauh').doc.body.textContent, /two phones/);
});

test('private flows are kept out of sitemap and server code stays outside public output', () => {
  for (const path of ['admin', 'bayar', 'kamera', 'ambil', 'profil', 'cetak', 'frame-builder']) {
    assert.ok(existsSync('dist/' + path + '.html'));
    assert.ok(!pages.has('/' + path) && !pages.has('/en/' + path));
  }
  for (const dir of ['node_modules', 'supabase', 'tests', 'scripts']) assert.ok(!existsSync('dist/' + dir));
});
