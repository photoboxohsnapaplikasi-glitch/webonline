// Kirim email lewat Resend. Kunci API dibaca dari tabel kb_email (hanya service role). Tiap email punya `kunci` unik supaya tidak terkirim dobel.
type Db = (path: string, init?: RequestInit) => Promise<Response>;
export const SITUS = 'https://ldp.ohsnap.id';
const PINK = '#cc2c64', INK = '#2b1220';
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const rupiah = (n: number) => 'Rp' + Math.round(+n || 0).toLocaleString('id-ID');

export function bingkai(judul: string, isi: string, wa = '') {
  const bantu = wa ? `Ada kendala? Chat admin di <a href="https://wa.me/${esc(wa)}" style="color:${PINK};font-weight:700">WhatsApp ${esc(wa.replace(/^62/, '0'))}</a>.` : '';
  return `<!doctype html><html lang="id"><body style="margin:0;background:#fff4f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff4f7;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;border:1px solid #f6d3df">
<tr><td style="padding:22px 28px;border-bottom:1px solid #f6d3df"><b style="font-size:15px;letter-spacing:.06em">OHSNAP PHOTOBOX</b><br><span style="font-size:12px;color:#8a6476">Long Distance Photobox</span></td></tr>
<tr><td style="padding:26px 28px 8px"><h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">${judul}</h1>${isi}</td></tr>
<tr><td style="padding:18px 28px 26px;font-size:13px;line-height:1.6;color:#8a6476">${bantu}<br>Email ini dikirim otomatis dari <a href="${SITUS}" style="color:${PINK}">ldp.ohsnap.id</a>.</td></tr>
</table></td></tr></table></body></html>`;
}
export const rincian = (baris: [string, string][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;font-size:14px;border-top:1px solid #f6d3df">${
  baris.map(([a, b]) => `<tr><td style="padding:9px 0;color:#8a6476;border-bottom:1px solid #f6d3df">${esc(a)}</td><td align="right" style="padding:9px 0;font-weight:700;border-bottom:1px solid #f6d3df">${esc(b)}</td></tr>`).join('')}</table>`;
export const tombol = (url: string, teks: string) => `<p style="margin:20px 0"><a href="${esc(url)}" style="display:inline-block;background:${PINK};color:#fff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:999px">${esc(teks)}</a></p>`;

type Tiket = { judul: string; sub: string; label: string; nilai: string; kanan: [string, string]; waktu: string; nama: string; kontak: string; baris: [string, string][]; tombol?: [string, string]; catatan?: string; wa?: string };
const BG = '#fde8f0', ROSE = '#e8467c', DEEP = '#b0195a', GARIS = '#f3d5e1', MUTE = '#8f6b7d';
const garisPutus = `<tr><td style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="14" style="width:14px;height:28px;background:${BG};border-radius:0 14px 14px 0;font-size:0;line-height:0">&nbsp;</td>
<td style="padding:0 10px"><div style="border-top:2px dashed ${GARIS};height:0;line-height:0;font-size:0">&nbsp;</div></td>
<td width="14" style="width:14px;height:28px;background:${BG};border-radius:14px 0 0 14px;font-size:0;line-height:0">&nbsp;</td>
</tr></table></td></tr>`;
function barcode(teks: string) {
  let h = 2166136261, sel = '';
  const lebar = [1, 2, 1, 3, 1, 1, 2, 4];
  for (let i = 0; i < 56; i++) {
    h = Math.imul(h ^ teks.charCodeAt(i % teks.length) ^ i, 16777619) >>> 0;
    const w = i < 2 || i > 53 ? 2 : lebar[h % lebar.length];
    sel += `<td width="${w}" style="width:${w}px;height:54px;background:${i % 2 ? '#ffffff' : '#2b1220'};font-size:0;line-height:0">&nbsp;</td>`;
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto"><tr>${sel}</tr></table>`;
}
export function tiket(t: Tiket) {
  const bantu = t.wa ? `Ada kendala? Chat admin di <a href="https://wa.me/${esc(t.wa)}" style="color:${DEEP};font-weight:700;text-decoration:none">WhatsApp ${esc(t.wa.replace(/^62/, '0'))}</a><br>` : '';
  const rows = t.baris.map(([a, b]) => `<tr><td style="padding:7px 0;font-size:13px;color:${MUTE}">${esc(a)}</td><td align="right" style="padding:7px 0;font-size:13px;font-weight:700;color:${INK}">${esc(b)}</td></tr>`).join('');
  return `<!doctype html><html lang="id"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;background:${BG};font-family:'Plus Jakarta Sans',-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${BG}" style="background:${BG};background-image:linear-gradient(180deg,#ffd3e3 0%,${BG} 45%,#fff6f9 100%);padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:420px">
<tr><td align="center" style="padding:0 0 16px;font-size:12px;font-weight:800;letter-spacing:.18em;color:${DEEP}">OHSNAP PHOTOBOX</td></tr>
<tr><td style="background:#ffffff;border-radius:26px;box-shadow:0 18px 40px rgba(176,25,90,.12)">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td align="center" style="padding:34px 28px 6px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:10px;color:#f7a8c4;padding:0 10px 22px 0">&#10022;</td>
<td align="center" width="64" height="64" bgcolor="${ROSE}" style="width:64px;height:64px;border-radius:32px;background:${ROSE};background-image:linear-gradient(135deg,#ff7aa8,${DEEP});color:#ffffff;font-size:30px;font-weight:800;line-height:64px;box-shadow:0 0 0 8px #ffe3ee">&#10003;</td>
<td style="font-size:14px;color:#f7a8c4;padding:24px 0 0 10px">&#10022;</td></tr></table>
<h1 style="margin:20px 0 6px;font-size:23px;line-height:1.25;font-weight:800;color:${INK}">${esc(t.judul)}</h1>
<p style="margin:0;font-size:14px;line-height:1.55;color:${MUTE}">${t.sub}</p></td></tr>
${garisPutus}
<tr><td style="padding:2px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td valign="top"><div style="font-size:11px;font-weight:700;letter-spacing:.08em;color:${MUTE}">${esc(t.label)}</div>
<div style="margin-top:6px;font:800 24px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:.06em;color:${DEEP}">${esc(t.nilai)}</div></td>
<td valign="top" align="right"><div style="font-size:11px;font-weight:700;letter-spacing:.08em;color:${MUTE}">${esc(t.kanan[0])}</div>
<div style="margin-top:6px;font-size:20px;font-weight:800;color:${INK}">${esc(t.kanan[1])}</div></td></tr></table></td></tr>
<tr><td style="padding:16px 28px 0"><div style="font-size:11px;font-weight:700;letter-spacing:.08em;color:${MUTE}">DIBAYAR</div>
<div style="margin-top:5px;font-size:15px;font-weight:700">${esc(t.waktu)}</div></td></tr>
<tr><td style="padding:18px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff3f7;border-radius:16px"><tr>
<td width="40" style="padding:14px 0 14px 14px"><div style="width:36px;height:36px;border-radius:18px;background:${ROSE};background-image:linear-gradient(135deg,#ff9cbf,${ROSE});color:#fff;font-weight:800;font-size:15px;line-height:36px;text-align:center">${esc((t.nama || '?').trim().charAt(0).toUpperCase())}</div></td>
<td style="padding:14px 14px 14px 12px"><div style="font-size:14px;font-weight:800">${esc(t.nama)}</div><div style="font-size:12px;color:${MUTE};margin-top:2px">${esc(t.kontak)}</div></td></tr></table></td></tr>
<tr><td style="padding:10px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>
${t.tombol ? `<tr><td align="center" style="padding:18px 28px 0"><a href="${esc(t.tombol[0])}" style="display:block;background:${ROSE};background-image:linear-gradient(135deg,#ff6f9f,${DEEP});color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:15px 20px;border-radius:14px">${esc(t.tombol[1])}</a></td></tr>` : ''}
${t.catatan ? `<tr><td style="padding:12px 28px 0;font-size:12px;line-height:1.55;color:${MUTE};text-align:center">${t.catatan}</td></tr>` : ''}
<tr><td style="padding:14px 0 0"></td></tr>
${garisPutus}
<tr><td align="center" style="padding:6px 28px 26px">${barcode(t.nilai)}
<div style="margin-top:8px;font:600 11px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.32em;color:${MUTE}">${esc(t.nilai)}</div></td></tr>
</table></td></tr>
<tr><td align="center" style="padding:20px 16px 0;font-size:12px;line-height:1.7;color:${MUTE}">${bantu}Email ini dikirim otomatis dari <a href="${SITUS}" style="color:${DEEP};text-decoration:none">ldp.ohsnap.id</a></td></tr>
</table></td></tr></table></body></html>`;
}

export async function kirimEmail(db: Db, o: { kunci: string; ke: string; jenis: string; subjek: string; html: string; paksa?: boolean }) {
  const c = (await (await db('kb_email?id=eq.1&select=aktif,api_key,pengirim,balas')).json().catch(() => []))?.[0];
  if (!c?.api_key || (!c.aktif && !o.paksa)) return { ok: false, info: 'Email otomatis belum aktif' };
  const ins = await db('kb_email_log', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ kunci: o.kunci, ke: o.ke, jenis: o.jenis }) });
  const baru = await ins.json().catch(() => []);
  if (!ins.ok || !Array.isArray(baru) || !baru.length) {
    const lama = (await (await db(`kb_email_log?kunci=eq.${encodeURIComponent(o.kunci)}&select=ok,dikirim`)).json().catch(() => []))?.[0];
    if (!lama || lama.ok !== false) return { ok: true, info: 'sudah terkirim' };
  }
  let ok = false, info = '';
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${c.api_key}`, 'Content-Type': 'application/json', 'Idempotency-Key': o.kunci.slice(0, 256) },
      body: JSON.stringify({ from: c.pengirim, to: [o.ke], subject: o.subjek, html: o.html, ...(c.balas ? { reply_to: c.balas } : {}) }) });
    const j = await r.json().catch(() => ({}));
    ok = r.ok; info = ok ? String(j.id || '') : String(j.message || j.name || `HTTP ${r.status}`).slice(0, 200);
  } catch (e) { info = String((e as Error).message || e).slice(0, 200); }
  await db(`kb_email_log?kunci=eq.${encodeURIComponent(o.kunci)}`, { method: 'PATCH', body: JSON.stringify({ ok, info }) });
  if (!ok) console.error('email gagal', o.kunci, info);
  return { ok, info };
}
