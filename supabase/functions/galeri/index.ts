// Terima hasil premium dari browser, simpan ke Google Drive lewat Apps Script, catat di kb_galeri.
const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const MAKS_FILE = 14, MAKS_TOTAL = 45 * 1024 * 1024;
const MIME = /^(image\/(jpeg|png|gif|webp)|video\/(webm|mp4))$/;

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const rpc = async (fn: string, args: unknown) => { const r = await db(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) }); return r.ok ? r.json() : null; };
const acak = (n = 10) => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => a[x % a.length]).join(''); };

function b64(buf: Uint8Array) {
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
async function kirim(url: string, body: unknown) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), redirect: 'follow' });
  const t = await r.text(); try { return JSON.parse(t); } catch { return { ok: false, error: 'Apps Script tidak membalas JSON (cek izin Web app: Anyone)' }; }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'metode' }, 405);
  let fd: FormData; try { fd = await req.formData(); } catch { return json({ error: 'form' }, 400); }
  const s = (k: string) => String(fd.get(k) || '');
  if (!(await rpc('kb_galeri_izin', { p_kode: s('kode'), p_perangkat: s('perangkat'), p_sandi: s('sandi') }))) return json({ error: 'Belum premium' }, 403);
  const cfg = (await (await db('kb_drive?id=eq.1&select=url,kunci')).json())?.[0];
  if (!cfg?.url || !cfg?.kunci) return json({ error: 'Google Drive belum disambungkan di admin' }, 503);

  if (s('aksi') === 'tes') return json(await kirim(cfg.url, { kunci: cfg.kunci, aksi: 'tes' }));

  const files = fd.getAll('f').filter((x): x is File => x instanceof File);
  if (!files.length || files.length > MAKS_FILE) return json({ error: 'Jumlah file tidak valid' }, 400);
  if (files.reduce((a, f) => a + f.size, 0) > MAKS_TOTAL) return json({ error: 'File terlalu besar' }, 413);
  if (files.some((f) => !MIME.test(f.type.split(';')[0]))) return json({ error: 'Jenis file tidak didukung' }, 415);

  const id = acak(10), tgl = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).slice(0, 16);
  let folderId = '', hasil: unknown[] = [];
  for (const f of files) {
    const mime = f.type.split(';')[0];
    const r = await kirim(cfg.url, { kunci: cfg.kunci, aksi: 'simpan', folder: `${tgl} · ${id}`, folderId, nama: f.name, mime, data: b64(new Uint8Array(await f.arrayBuffer())) });
    if (!r?.ok) return json({ error: 'Gagal menyimpan ke Drive: ' + (r?.error || '') }, 502);
    folderId = r.folderId; hasil.push({ id: r.id, nama: f.name, mime, ukuran: f.size });
  }
  const ins = await db('kb_galeri', { method: 'POST', body: JSON.stringify({ id, perangkat: s('perangkat'), jenis: s('jenis'), folder: folderId, files: hasil }) });
  if (!ins.ok) return json({ error: 'Gagal mencatat galeri' }, 500);
  return json({ id, folder: folderId, files: hasil });
});
