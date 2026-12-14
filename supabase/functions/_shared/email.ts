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
