/* Bahasa web: Indonesia (default) dan English di bawah /en. Kamus ada di js/en.js. */
(function () {
  var P = location.pathname, EN = P === '/en' || P.indexOf('/en/') === 0;
  var KEY = 'ldp_lang', bot = /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent);
  var SKIP = /^\/(en|admin|assets|js|css|api)(\/|$)/;
  function alt(l) {
    var p = location.pathname, s = location.search + location.hash;
    if (l === 'en') return (p === '/' ? '/en' : EN ? p : '/en' + p) + s;
    return (EN ? (p.slice(3) || '/') : p) + s;
  }
  function pilih(l) { try { localStorage.setItem(KEY, l); } catch (e) {} }
  window.LDP = { lang: EN ? 'en' : 'id', alt: alt, pilih: pilih, t: function (s) { return s; } };
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[data-lang]'); if (a) pilih(a.getAttribute('data-lang')); }, true);
  if (!EN) {
    try { if (!bot && localStorage.getItem(KEY) === 'en' && !/^(backend|admin)\./.test(location.hostname) && !SKIP.test(P) && !/[?&]asli\b/.test(location.search)) location.replace(alt('en')); } catch (e) {}
    return;
  }
  try { localStorage.setItem(KEY, 'en'); } catch (e) {}
  var translated = document.documentElement.lang === 'en';
  document.documentElement.lang = 'en';
  if (P === '/en' && !document.querySelector('base')) document.write('<base href="/en/">');
  if (!translated) document.write('<style id="i18nW">body{visibility:hidden}</style>');
  if (!window.LDP_EN) document.write('<script src="/js/en.js"><\/script>');

  var D = null, PAT = [], C = new Map();
  var norm = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); };
  var esc = function (s) { return s.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&'); };
  function siap() {
    if (D) return true;
    if (!window.LDP_EN) return false;
    D = window.LDP_EN;
    for (var k in D) if (/\{#?\d+\}/.test(k)) {
      var ph = k.match(/\{#?\d+\}/g), lit = k.split(/\{#?\d+\}/), src = '^';
      lit.forEach(function (x, i) { src += esc(x); if (i < ph.length) src += ph[i][1] === '#' ? '([\\d.,:+\\-%\u00b0]+)' : '([^<>]{1,60}?)'; });
      PAT.push([new RegExp(src + '$'), ph.map(function (x) { return +x.replace(/\D/g, ''); }), D[k], lit.join('').length]);
    }
    PAT.sort(function (a, b) { return b[3] - a[3]; });
    return true;
  }
  function tr(s) {
    if (!siap()) return null;
    var k = norm(s);
    if (!k || k.length > 3000) return null;
    if (C.has(k)) return C.get(k);
    var v = Object.prototype.hasOwnProperty.call(D, k) ? D[k] : null;
    if (v == null) for (var i = 0; i < PAT.length; i++) {
      var m = PAT[i][0].exec(k);
      if (!m) continue;
      var a = [];
      PAT[i][1].forEach(function (n, j) { var x = m[j + 1], y = Object.prototype.hasOwnProperty.call(D, x) && x.indexOf('<') < 0 ? D[x] : null; a[n] = y == null ? x : y; });
      v = PAT[i][2].replace(/\{(\d+)\}/g, function (_, n) { return a[+n] != null ? a[+n] : ''; });
      break;
    }
    C.set(k, v);
    return v;
  }
  window.LDP.t = function (s) { var v = tr(s); return v == null ? s : v; };

  var LEWATI = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, TEXTAREA: 1, CODE: 1, PRE: 1, svg: 1, SVG: 1, CANVAS: 1, VIDEO: 1, IFRAME: 1, SELECT: 0 };
  var INLINE = { A: 1, B: 1, STRONG: 1, I: 1, EM: 1, SPAN: 1, SMALL: 1, U: 1, MARK: 1, SUP: 1, SUB: 1, ABBR: 1, TIME: 1, S: 1, Q: 1, BR: 2, IMG: 2, SVG: 2, svg: 2, INPUT: 2, WBR: 2 };
  var done = new WeakMap();
  function lewati(e) { return LEWATI[e.nodeName] === 1 || e.isContentEditable || e.getAttribute('translate') === 'no' || (e.classList && e.classList.contains('notranslate')); }
  function inlineSaja(e) {
    for (var c = e.firstElementChild; c; c = c.nextElementSibling) {
      var t = INLINE[c.nodeName];
      if (!t || (c.getAttribute && c.getAttribute('translate') === 'no')) return false;
      if (t === 1 && !inlineSaja(c)) return false;
    }
    return true;
  }
  function langsung(e) { for (var c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && /[a-z0-9]/i.test(c.nodeValue)) return true; return false; }
  function segmen(e) { var n = 0, w = document.createTreeWalker(e, 4); while (w.nextNode()) if (w.currentNode.nodeValue.trim()) n++; return n; }
  function ser(e, els) {
    var s = '';
    for (var c = e.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) s += c.nodeValue.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      else if (c.nodeType === 1) {
        var i = els.push(c) - 1;
        if (INLINE[c.nodeName] === 2 || !c.textContent.trim()) s += '<' + i + '/>';
        else s += '<' + i + '>' + ser(c, els) + '</' + i + '>';
      }
    }
    return s;
  }
  function bangun(v, els) {
    var root = document.createDocumentFragment(), st = [root], pakai = {}, re = /<(\d+)\/>|<(\d+)>|<\/(\d+)>/g, last = 0, m;
    var teks = function (t) { if (t) st[st.length - 1].appendChild(document.createTextNode(t.replace(/&lt;/g, '<').replace(/&amp;/g, '&'))); };
    var ambil = function (i, dalam) { var o = els[i]; if (!o) return document.createElement('span'); if (pakai[i]) return o.cloneNode(!dalam); pakai[i] = 1; if (dalam) while (o.firstChild) o.removeChild(o.firstChild); return o; };
    while ((m = re.exec(v))) {
      teks(v.slice(last, m.index)); last = re.lastIndex;
      if (m[1] != null) st[st.length - 1].appendChild(ambil(+m[1], false));
      else if (m[2] != null) { var x = ambil(+m[2], true); st[st.length - 1].appendChild(x); st.push(x); }
      else if (st.length > 1) st.pop();
    }
    teks(v.slice(last));
    return root;
  }
  function elemen(e) {
    if (e === document.body || e === document.documentElement || !e.firstElementChild || !langsung(e) || !inlineSaja(e) || segmen(e) < 2) return false;
    var els = [], k = norm(ser(e, els));
    if (done.get(e) === k) return true;
    var v = tr(k);
    if (v == null) return false;
    if (norm(v) !== k) { var f = bangun(v, els); while (e.firstChild) e.removeChild(e.firstChild); e.appendChild(f); }
    var e2 = []; done.set(e, norm(ser(e, e2)));
    return true;
  }
  function teks(n) {
    var o = n.nodeValue, k = norm(o);
    if (!k || !/[a-z]/i.test(k)) return;
    var v = tr(k);
    if (v != null && v !== k) n.nodeValue = o.match(/^\s*/)[0] + v + o.match(/\s*$/)[0];
  }
  var ATR = ['placeholder', 'title', 'aria-label', 'alt', 'data-tip', 'data-label'];
  function atribut(e) {
    for (var i = 0; i < ATR.length; i++) {
      var a = ATR[i]; if (!e.hasAttribute(a)) continue;
      var v = tr(e.getAttribute(a)); if (v != null && v !== e.getAttribute(a)) e.setAttribute(a, v);
    }
    if (e.nodeName === 'INPUT' && /^(button|submit|reset)$/i.test(e.type) && e.value) { var w = tr(e.value); if (w != null && w !== e.value) e.value = w; }
    if (e.nodeName === 'META' && /^(description|og:title|og:description|twitter:title|twitter:description)$/.test(e.getAttribute('name') || e.getAttribute('property') || '')) { var z = tr(e.content); if (z != null && z !== e.content) e.content = z; }
    if (e.nodeName === 'A' && !e.hasAttribute('data-lang')) {
      var h = e.getAttribute('href') || '', m = /^(?:https:\/\/ldp\.ohsnap\.id)?(\/[^\/].*|\/)$/.exec(h);
      if (m && !SKIP.test(m[1]) && !/\.(\w{2,4})(\?|#|$)/.test(m[1])) e.setAttribute('href', m[1] === '/' ? '/en' : '/en' + m[1]);
    }
  }
  function jalan(n) {
    if (n.nodeType === 3) { var p = n.parentNode; if (p && p.nodeType === 1 && !lewati(p) && !(p.closest && p.closest('[translate=no],.notranslate,svg'))) { if (!elemen(p)) teks(n); } return; }
    if (n.nodeType !== 1 || lewati(n) || (n.closest && n.closest('[translate=no],.notranslate,svg,[contenteditable=true]'))) return;
    rek(n);
  }
  function rek(n) {
    if (lewati(n)) return;
    atribut(n);
    if (elemen(n)) return;
    for (var c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) teks(c); else if (c.nodeType === 1) rek(c);
    }
  }
  // The build translates a complete document once. Only the browser needs observers.
  if (window.__LDP_STATIC_BUILD__) {
    seo();
    jalan(document.documentElement);
    return;
  }
  var antre = new Set(), jadwal = false;
  function proses() {
    jadwal = false; if (!siap()) return;
    var a = antre; antre = new Set();
    a.forEach(function (n) { if (n.isConnected) jalan(n); });
  }
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], t = m.target;
      if (m.type === 'childList') {
        if (t.nodeType === 1 && t !== document.body && t !== document.documentElement && t !== document.head && t.nodeName !== 'MAIN') antre.add(t);
        else for (var j = 0; j < m.addedNodes.length; j++) antre.add(m.addedNodes[j]);
      } else if (m.type === 'characterData') antre.add(t.parentNode && t.parentNode.nodeType === 1 ? t.parentNode : t);
      else antre.add(t);
    }
    if (!jadwal) { jadwal = true; Promise.resolve().then(proses); }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATR.concat(['href', 'content', 'value']) });

  ['alert', 'confirm', 'prompt'].forEach(function (f) { var o = window[f]; window[f] = function (m, d) { return o.call(window, m == null ? m : window.LDP.t(String(m)), d); }; });
  if (navigator.share) { var sh = navigator.share.bind(navigator); navigator.share = function (d) { d = Object.assign({}, d); if (d.title) d.title = window.LDP.t(d.title); if (d.text) d.text = window.LDP.t(d.text); return sh(d); }; }
  ['toLocaleDateString', 'toLocaleString', 'toLocaleTimeString'].forEach(function (f) { var o = Date.prototype[f]; Date.prototype[f] = function (l, op) { return o.call(this, l === 'id-ID' ? 'en-GB' : l, op); }; });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && document.querySelector('base') && a.getAttribute('href').length > 1) { e.preventDefault(); var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) { t.scrollIntoView(); if (t.tabIndex < 0 && !/^(A|BUTTON|INPUT)$/.test(t.nodeName)) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); } history.replaceState(null, '', location.pathname + location.search + a.getAttribute('href')); }
  }, true);
  function seo() {
    var u = 'https://ldp.ohsnap.id' + (P === '/en' || P === '/en/' ? '/en' : P.replace(/\/$/, ''));
    var c = document.querySelector('link[rel=canonical]'); if (c) c.href = u;
    var o = document.querySelector('meta[property="og:url"]'); if (o) o.content = u;
    var l = document.querySelector('meta[property="og:locale"]'); if (l) l.content = 'en_US';
  }
  function buka() { proses(); jalan(document.documentElement); var s = document.getElementById('i18nW'); if (s) s.remove(); }
  document.addEventListener('DOMContentLoaded', function () { seo(); siap(); jalan(document.documentElement); setTimeout(buka, 0); });
  setTimeout(function () { var s = document.getElementById('i18nW'); if (s) s.remove(); }, 2500);
})();
