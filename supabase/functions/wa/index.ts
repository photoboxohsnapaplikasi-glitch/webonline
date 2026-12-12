// Kirim notifikasi masukan pengunjung ke WhatsApp admin lewat WhatsApp Cloud API (pesan template).
const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const MAKS_PER_JAM = 30, UMUR_MAKS = 15 * 60 * 1000;

type Cfg = { aktif: boolean; phone_id: string | null; token: string | null; tujuan: string | null; template: string; bahasa: string; jatah: number };

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const rpc = async (fn: string, args: unknown) => { const r = await db(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) }); return r.ok ? r.json() : null; };
// Parameter template WA tidak boleh berisi baris baru, tab, atau lebih dari 4 spasi berurutan.
const rapi = (s: unknown, n: number) => (String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {4,}/g, '   ').trim().slice(0, n)) || '-';

async function kirim(c: Cfg, p: string[]) {
  const r = await fetch(`https://graph.facebook.com/v21.0/${c.phone_id}/messages`, {
    method: 'POST', headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: c.tujuan, type: 'template',
      template: { name: c.template, language: { code: c.bahasa }, components: [{ type: 'body', parameters: p.map((text) => ({ type: 'text', text })) }] } }),
  });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { ok: true, info: j.messages?.[0]?.id || '' } : { ok: false, info: j.error?.error_data?.details || j.error?.error_user_msg || j.error?.message || `HTTP ${r.status}` };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'Metode tidak didukung' }, 405);
  const b = await req.json().catch(() => ({}));
  const c = (await rpc('kb_wa_cfg', {})) as Cfg | null;
  const siap = !!(c && c.phone_id && c.token && c.tujuan && c.template);

  if (b.aksi === 'tes') {
    if (!(await rpc('kb_admin_ok', { p_sandi: String(b.sandi || '') }))) return json({ ok: false, error: 'Sandi admin salah' }, 401);
    if (!siap) return json({ ok: false, error: 'Lengkapi Phone number ID, token, dan nomor admin dulu' }, 400);
    const r = await kirim(c!, ['Tes dari backend', '-', 'Notifikasi masukan sudah tersambung']);
    return json(r.ok ? { ok: true } : { ok: false, error: r.info }, r.ok ? 200 : 400);
  }

  if (b.aksi === 'masukan') {
    const id = String(b.id || '');
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) return json({ ok: false, error: 'ID tidak valid' }, 400);
    if (!siap || !c!.aktif) return json({ ok: false, error: 'Notifikasi WA belum aktif' });
    if (c!.jatah >= MAKS_PER_JAM) return json({ ok: false, error: 'Batas notifikasi per jam tercapai' }, 429);
    const rows = await (await db(`kb_items?id=eq.${id}&kind=eq.masukan&select=id,data,created_at`)).json().catch(() => []);
    const it = Array.isArray(rows) ? rows[0] : null;
    if (!it || Date.now() - new Date(it.created_at).getTime() > UMUR_MAKS) return json({ ok: false, error: 'Masukan tidak ditemukan' }, 404);
    // Satu masukan hanya dikirim sekali: baris log dibuat dulu, kalau sudah ada berarti sudah pernah dikirim.
    const ins = await db('kb_wa_log', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ item_id: id }) });
    if (!ins.ok) return json({ ok: false, error: 'Sudah dikirim' }, 409);
    const d = it.data || {};
    const isi = [d.bintang ? `${d.bintang}/5 bintang.` : '', d.topik ? `[${d.topik}]` : '', d.pesan || ''].filter(Boolean).join(' ');
    const r = await kirim(c!, [rapi(d.nama || 'Tanpa nama', 60), rapi(d.kontak, 80), rapi(isi, 900)]);
    await db(`kb_wa_log?item_id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ ok: r.ok, info: r.info.slice(0, 300) }) });
    return json(r.ok ? { ok: true } : { ok: false, error: r.info });
  }
  return json({ ok: false, error: 'Aksi tidak dikenal' }, 400);
});
