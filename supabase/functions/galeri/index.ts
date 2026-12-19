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
// Hapus galeri yang masa unduhnya habis: baris di database + file di IDrive.
async function bersihkan(c: Cfg) { let n = 0; for (const g of (await rpc('kb_galeri_bersihkan', {})) || []) { await hapusObjek(c, g.files); n++; } return n; }
async function akunDari(req: Request): Promise<string | null> {
  const t = req.headers.get('X-Akun') || ''; if (!t) return null;
  const u = await (await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${t}` } })).json().catch(() => null);
  return u?.id || null;
}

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
      if (q.has('bersih')) { // dipanggil pg_cron tiap jam
        const tk = (await (await db('kb_drive?id=eq.1&select=cron')).json().catch(() => []))?.[0]?.cron;
        const c = await konfigurasi();
        if (!tk || q.get('bersih') !== tk || !c) return json({ error: 'token' }, 403);
        return json({ ok: true, dihapus: await bersihkan(c) });
      }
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
    if (aksi === 'saya') { // galeri cloud milik akun yang login
      const t = req.headers.get('X-Akun') || '', c = await konfigurasi();
      if (!t) return json({ error: 'Login dulu' }, 401);
      const r = await fetch(`${SB}/rest/v1/rpc/kb_galeri_saya`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: '{}' });
      const rows = r.ok ? await r.json() : [];
      return json(await Promise.all((rows || []).map(async (g: { files: Berkas[] }) => {
        const f = g.files.find((x) => x.mime.startsWith('image/')); return { ...g, files: g.files.map(({ nama, mime, ukuran }) => ({ nama, mime, ukuran })), sampul: f && c ? await tautan(c, f) : null };
      })));
    }
    if (aksi !== 'simpan' && !adm) return json({ error: 'Khusus admin' }, 403);
    const c = await konfigurasi();
    if (!c) return json({ error: 'Penyimpanan IDrive belum diatur di admin' }, 503);

    if (aksi === 'tes') {
      const key = `ohsnap/_tes-${acak(6)}.txt`; await kirim(c, key, 'ok', 'text/plain');
      const r = await fetch(await tautan(c, { key, nama: 'tes.txt', mime: 'text/plain', ukuran: 2 }));
      await hapusObjek(c, [{ key } as Berkas]);
      return r.ok ? json({ ok: true }) : json({ error: `Upload jalan, tapi link unduhan gagal (${r.status})` }, 502);
    }
    if (aksi === 'daftar') {
      await bersihkan(c);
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

    const files = fd.getAll('f').filter((x): x is File => x instanceof File), prg = s('perangkat').slice(0, 40);
    if (!files.length || files.length > MAKS_FILE) return json({ error: 'Jumlah file tidak valid' }, 400);
    if (files.reduce((a, f) => a + f.size, 0) > MAKS_TOTAL) return json({ error: 'File terlalu besar' }, 413);
    if (files.some((f) => !MIME.test(f.type.split(';')[0]))) return json({ error: 'Jenis file tidak didukung' }, 415);
    // Masa unduh & batas file ikut paket: admin, kode premium lama, paket akun, atau Free.
    const akun = adm ? null : await akunDari(req);
    const kodeOk = !adm && !!s('kode') && !!(await rpc('kb_galeri_izin', { p_kode: s('kode'), p_perangkat: prg, p_sandi: '' }));
    let hak: { paket: string; unduh: number; maksMB: number; video: boolean };
    if (adm) hak = { paket: 'admin', unduh: 30, maksMB: 0, video: true };
    else if (akun) { const p = await rpc('kb_paket_akun', { p_akun: akun }); hak = { paket: p?.paket || 'free', unduh: +p?.unduh || 1, maksMB: +p?.maksMB || 0, video: (p?.paket || 'free') !== 'free' }; if (kodeOk && hak.paket === 'free') hak = { paket: 'kode', unduh: 7, maksMB: 0, video: true }; }
    else if (kodeOk) hak = { paket: 'kode', unduh: 7, maksMB: 0, video: true };
    else { const f = (await rpc('kb_paket_cfg', {}))?.free || {}; hak = { paket: 'free', unduh: +f.unduh || 1, maksMB: +f.maksMB || 6, video: false }; }
    if (!adm) {
      if (prg.length < 8) return json({ error: 'Perangkat tidak dikenal' }, 400);
      const jam = await (await db(`kb_galeri?perangkat=eq.${encodeURIComponent(prg)}&dibuat=gt.${new Date(Date.now() - 3600_000).toISOString()}&select=id`)).json().catch(() => []);
      if (Array.isArray(jam) && jam.length >= 20) return json({ error: 'Kebanyakan upload. Coba lagi sejam lagi, ya' }, 429);
    }
    if (!hak.video && files.some((f) => !/^image\/(jpeg|png)$/.test(f.type.split(';')[0]))) return json({ error: 'Live & GIF khusus paket Premium/Eksklusif' }, 403);
    if (hak.maksMB > 0 && files.some((f) => f.size > hak.maksMB * 1024 * 1024)) return json({ error: `Maksimal ${hak.maksMB} MB per file di paket Free` }, 413);
    const id = acak(10), bln = new Date().toISOString().slice(0, 7), hasil: Berkas[] = [];
    for (const f of files) {
      const mime = f.type.split(';')[0], nama = f.name.replace(/[^\w.-]/g, '_').slice(0, 60), key = `ohsnap/${bln}/${id}/${nama}`;
      await kirim(c, key, await f.arrayBuffer(), mime); hasil.push({ key, nama, mime, ukuran: f.size });
    }
    const kadaluarsa = new Date(Date.now() + hak.unduh * 86400_000).toISOString();
    const ins = await db('kb_galeri', { method: 'POST', body: JSON.stringify({ id, perangkat: prg, jenis: s('jenis'), files: hasil, akun, paket: hak.paket, kadaluarsa }) });
    if (!ins.ok) { await hapusObjek(c, hasil); return json({ error: 'Gagal mencatat galeri' }, 500); }
    if (kodeOk) await emailSoftfile(id, s('kode'), prg).catch((e) => console.error('email', e));
    return json({ id, kedaluwarsa: kadaluarsa, paket: hak.paket });
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 502);
  }
});
