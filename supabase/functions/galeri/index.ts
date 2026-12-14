// Gallery: terima hasil premium, simpan ke IDrive e2 (S3), catat di kb_galeri, dan bagikan link unduhan bertanda tangan.
import { kirimEmail, bingkai, tombol, esc, SITUS } from '../_shared/email.ts';
import { AwsClient } from 'https://esm.sh/aws4fetch@1.0.20';
import { zipSync } from 'https://esm.sh/fflate@0.8.2';

const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const MAKS_FILE = 14, MAKS_TOTAL = 100 * 1024 * 1024, MAKS_CETAK = 40 * 1024 * 1024, BERLAKU = 6 * 3600;
const MIME = /^(image\/(jpeg|png|gif|webp)|video\/(webm|mp4))$/;

type Cfg = { endpoint: string; region: string; bucket: string; akses: string; rahasia: string };
type Berkas = { key: string; nama: string; mime: string; ukuran: number };

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const rpc = async (fn: string, args: unknown) => { const r = await db(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) }); return r.ok ? r.json() : null; };
const acak = (n = 10) => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => a[x % a.length]).join(''); };

async function konfigurasi(): Promise<Cfg | null> {
  const c = (await (await db('kb_drive?id=eq.1&select=endpoint,region,bucket,akses,rahasia')).json())?.[0];
  return c?.endpoint && c?.bucket && c?.akses && c?.rahasia ? { ...c, region: c.region || 'us-east-1' } : null;
}
const s3 = (c: Cfg) => new AwsClient({ accessKeyId: c.akses, secretAccessKey: c.rahasia, service: 's3', region: c.region });
const alamat = (c: Cfg, key: string) => `https://${c.endpoint}/${encodeURIComponent(c.bucket)}/${key.split('/').map(encodeURIComponent).join('/')}`;
async function tautan(c: Cfg, f: Berkas, unduh = false) {
  const u = new URL(alamat(c, f.key)); u.searchParams.set('X-Amz-Expires', String(BERLAKU));
  if (unduh) u.searchParams.set('response-content-disposition', `attachment; filename="${f.nama}"`);
  return (await s3(c).sign(u.toString(), { method: 'GET', aws: { signQuery: true } })).url;
}
const lengkapi = (c: Cfg, files: Berkas[]) => Promise.all(files.map(async (f) => ({ nama: f.nama, mime: f.mime, ukuran: f.ukuran, url: await tautan(c, f), unduh: await tautan(c, f, true) })));
async function kirim(c: Cfg, key: string, body: ArrayBuffer | string, mime: string) {
  const r = await s3(c).fetch(alamat(c, key), { method: 'PUT', body, headers: { 'Content-Type': mime } });
  if (!r.ok) throw new Error(`IDrive menolak (${r.status}): ${(await r.text()).slice(0, 160)}`);
}
const hapusObjek = (c: Cfg, files: Berkas[]) => Promise.all(files.map((f) => s3(c).fetch(alamat(c, f.key), { method: 'DELETE' }).catch(() => null)));

async function emailSoftfile(id: string, kode: string, perangkat: string) {
  const b = (await (await db(`kb_bayar?kode=eq.${encodeURIComponent(kode.toUpperCase())}&status=eq.lunas&select=inv,nama,email,perangkat&limit=1`)).json().catch(() => []))?.[0];
  if (!b?.email || (b.perangkat && b.perangkat !== perangkat)) return;
  const url = `${SITUS}/ambil?g=${id}`;
  const isi = `<p style="margin:0;font-size:15px;line-height:1.6">Hai ${esc(b.nama)}, hasil fotomu udah jadi. Frame, GIF, live mode, dan foto satuannya bisa diunduh dari link ini:</p>${tombol(url, 'Buka softfile')}
<p style="margin:0;font-size:13px;line-height:1.6;color:#8a6476">Link: <a href="${url}" style="color:#cc2c64">${url}</a><br>Invoice: ${esc(b.inv)}. Simpan filenya ke HP, ya. Galeri bisa dihapus berkala.</p>`;
  const wa = String(((await (await db('kb_setelan?id=eq.1&select=data')).json().catch(() => []))?.[0]?.data || {}).wa || '6285117548242').replace(/\D/g, '');
  await kirimEmail(db, { kunci: 'soft:' + id, ke: b.email, jenis: 'softfile', subjek: 'Softfile foto kamu udah siap', html: bingkai('Softfile kamu udah siap', isi, wa) });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url).searchParams, id = q.get('g') || '', zip = q.has('zip');
      const g = /^[a-z0-9]{6,16}$/.test(id) ? await rpc('kb_galeri_ambil', { p_id: id, p_hitung: !zip }) : null;
      if (g?.habis) return json({ error: 'Link sudah kedaluwarsa', habis: true }, 410);
      const c = g && await konfigurasi();
      if (!g || !c) return json({ error: 'Galeri tidak ditemukan' }, 404);
      if (!zip) return json({ ...g, files: await lengkapi(c, g.files) });
      const isi: Record<string, [Uint8Array, { level: 0 }]> = {};
      for (const f of g.files as Berkas[]) {
        const r = await s3(c).fetch(alamat(c, f.key));
        if (r.ok) isi[f.nama] = [new Uint8Array(await r.arrayBuffer()), { level: 0 }];
      }
      return new Response(zipSync(isi) as unknown as BodyInit, { headers: { ...CORS, 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="ohsnap-${id}.zip"` } });
    }
    if (req.method !== 'POST') return json({ error: 'metode' }, 405);
    const fd = await req.formData(), s = (k: string) => String(fd.get(k) || ''), aksi = s('aksi') || 'simpan';
    const adm = !!s('sandi') && await rpc('kb_galeri_izin', { p_kode: '', p_perangkat: '', p_sandi: s('sandi') });
    if (aksi === 'cetak') { // foto pesanan cetak resolusi penuh (boleh tanpa premium)
      const c = await konfigurasi(), f = fd.get('f'), mime = f instanceof File ? f.type.split(';')[0] : '';
      if (!c) return json({ error: 'Penyimpanan IDrive belum diatur di admin' }, 503);
      if (!(f instanceof File) || f.size > MAKS_CETAK || !/^image\/(png|jpeg)$/.test(mime)) return json({ error: 'Foto cetak tidak valid' }, 400);
      const key = `cetak/${new Date().toISOString().slice(0, 7)}/${acak(12)}.${mime === 'image/png' ? 'png' : 'jpg'}`;
      await kirim(c, key, await f.arrayBuffer(), mime); return json({ key });
    }
    if (aksi === 'cetak_url') {
      const c = await konfigurasi(), key = s('key');
      if (!adm) return json({ error: 'Khusus admin' }, 403);
      if (!c || !/^cetak\/\d{4}-\d{2}\/[a-z0-9]{12}\.(png|jpg)$/.test(key)) return json({ error: 'Foto tidak ditemukan' }, 404);
      const f = { key, nama: (s('nama') || key.split('/').pop()!).replace(/[^\w.-]/g, '_').slice(0, 80), mime: '', ukuran: 0 };
      return json({ url: await tautan(c, f), unduh: await tautan(c, f, true) });
    }
    if (aksi !== 'simpan' && !adm) return json({ error: 'Khusus admin' }, 403);
    if (!adm && !(await rpc('kb_galeri_izin', { p_kode: s('kode'), p_perangkat: s('perangkat'), p_sandi: '' }))) return json({ error: 'Belum premium' }, 403);
    const c = await konfigurasi();
    if (!c) return json({ error: 'Penyimpanan IDrive belum diatur di admin' }, 503);

    if (aksi === 'tes') {
      const key = `ohsnap/_tes-${acak(6)}.txt`; await kirim(c, key, 'ok', 'text/plain');
      const r = await fetch(await tautan(c, { key, nama: 'tes.txt', mime: 'text/plain', ukuran: 2 }));
      await hapusObjek(c, [{ key } as Berkas]);
      return r.ok ? json({ ok: true }) : json({ error: `Upload jalan, tapi link unduhan gagal (${r.status})` }, 502);
    }
    if (aksi === 'daftar') {
      for (const g of (await rpc('kb_galeri_bersihkan', {})) || []) await hapusObjek(c, g.files);
      const rows = (await rpc('kb_admin_galeri', { p_sandi: s('sandi') })) || [];
      return json(await Promise.all(rows.map(async (g: { files: Berkas[] }) => {
        const f = g.files.find((x) => x.mime.startsWith('image/')); return { ...g, files: g.files.map(({ nama, mime, ukuran }) => ({ nama, mime, ukuran })), sampul: f ? await tautan(c, f) : null };
      })));
    }
    if (aksi === 'hapus') {
      const g = await rpc('kb_galeri_ambil', { p_id: s('id'), p_hitung: false });
      if (g?.files) await hapusObjek(c, g.files);
      return json({ ok: !!(await rpc('kb_admin_galeri_hapus', { p_sandi: s('sandi'), p_id: s('id') })) });
    }

    const files = fd.getAll('f').filter((x): x is File => x instanceof File);
    if (!files.length || files.length > MAKS_FILE) return json({ error: 'Jumlah file tidak valid' }, 400);
    if (files.reduce((a, f) => a + f.size, 0) > MAKS_TOTAL) return json({ error: 'File terlalu besar' }, 413);
    if (files.some((f) => !MIME.test(f.type.split(';')[0]))) return json({ error: 'Jenis file tidak didukung' }, 415);
    const id = acak(10), bln = new Date().toISOString().slice(0, 7), hasil: Berkas[] = [];
    for (const f of files) {
      const mime = f.type.split(';')[0], nama = f.name.replace(/[^\w.-]/g, '_').slice(0, 60), key = `ohsnap/${bln}/${id}/${nama}`;
      await kirim(c, key, await f.arrayBuffer(), mime); hasil.push({ key, nama, mime, ukuran: f.size });
    }
    const ins = await db('kb_galeri', { method: 'POST', body: JSON.stringify({ id, perangkat: s('perangkat'), jenis: s('jenis'), files: hasil }) });
    if (!ins.ok) { await hapusObjek(c, hasil); return json({ error: 'Gagal mencatat galeri' }, 500); }
    if (!adm && s('kode')) await emailSoftfile(id, s('kode'), s('perangkat')).catch((e) => console.error('email', e));
    return json({ id });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 502);
  }
});
