// Checkout otomatis DOKU (QRIS): buat link bayar, terima notifikasi DOKU (dicek tanda tangannya), dan cek status pesanan.
import { kirimEmail, bingkai, rincian, tombol, rupiah, esc, tiket, SITUS } from '../_shared/email.ts';
const SB = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const PATH_NOTIF = '/functions/v1/bayar', NOTIF_URL = `${SB}${PATH_NOTIF}`;
const ASAL = /^https:\/\/(ldp\.ohsnap\.id|[a-z0-9-]+\.vercel\.app)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const NAMA_PRODUK: Record<string, string> = { premium: 'Premium hasil foto', custom: 'Custom frame', cetak: 'Cetak foto', langganan: 'Paket langganan LDP', addon: 'Addon Live & GIF', jasa: 'Jasa custom frame' };

type Cfg = { aktif: boolean; mode: string; client_id: string; rahasia: string };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${SB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const rpc = async (fn: string, args: unknown) => { const r = await db(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) }); return r.ok ? r.json() : null; };
const satu = async (path: string) => (await (await db(path)).json().catch(() => []))?.[0] ?? null;
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const sha = async (s: string) => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(rahasia: string, s: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(rahasia), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return 'HMACSHA256=' + b64(await crypto.subtle.sign('HMAC', k, enc.encode(s)));
}
const sama = (a: string, b: string) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const tanda = async (c: Cfg, id: string, ts: string, target: string, body?: string) =>
  hmac(c.rahasia, `Client-Id:${c.client_id}\nRequest-Id:${id}\nRequest-Timestamp:${ts}\nRequest-Target:${target}` + (body === undefined ? '' : `\nDigest:${await sha(body)}`));
const host = (c: Cfg) => (c.mode === 'production' ? 'https://api.doku.com' : 'https://api-sandbox.doku.com');
const waktu = () => new Date().toISOString().slice(0, 19) + 'Z';

async function cfg(): Promise<Cfg | null> {
  const c = await satu('kb_doku?id=eq.1&select=aktif,mode,client_id,rahasia');
  return c?.client_id && c?.rahasia ? c : null;
}

async function doku(c: Cfg, method: 'GET' | 'POST', target: string, body?: unknown) {
  const id = crypto.randomUUID(), ts = waktu(), raw = body === undefined ? undefined : JSON.stringify(body);
  const r = await fetch(host(c) + target, { method, body: raw, headers: { 'Client-Id': c.client_id, 'Request-Id': id, 'Request-Timestamp': ts,
    Signature: await tanda(c, id, ts, target, raw), ...(raw ? { 'Content-Type': 'application/json' } : {}) } });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}

async function buatLink(c: Cfg, inv: string, subtotal: number, produk: string, p: { nama: string; email: string; hp: string }, kembali: string, biayaAdmin = 0) {
  const items = [{ id: produk, name: NAMA_PRODUK[produk], price: subtotal, quantity: 1 }];
  if (biayaAdmin) items.push({ id: 'admin', name: 'Biaya admin', price: biayaAdmin, quantity: 1 });
  const isi = (metode?: string[]) => ({
    order: { amount: subtotal + biayaAdmin, invoice_number: inv, currency: 'IDR', callback_url: kembali, callback_url_result: kembali, auto_redirect: true, language: 'ID',
      line_items: items },
    payment: { payment_due_date: 30, ...(metode ? { payment_method_types: metode } : {}) },
    customer: { id: p.hp, name: p.nama, email: p.email, phone: p.hp },
    additional_info: { override_notification_url: NOTIF_URL },
  });
  let r = await doku(c, 'POST', '/checkout/v1/payment', isi(['QRIS']));
  if (!r.ok && /CHANNEL IS INACTIVE/i.test(JSON.stringify(r.j || ''))) r = await doku(c, 'POST', '/checkout/v1/payment', isi());
  const url = r.j?.response?.payment?.url;
  if (!r.ok || !url) throw new Error('DOKU menolak: ' + ([].concat(r.j?.message || r.j?.error?.message || `HTTP ${r.status}`).join(', ')).slice(0, 200));
  return url as string;
}

const terakhirCek = new Map<string, number>();
async function sinkron(c: Cfg, b: { inv: string; status: string; dibuat: string }) {
  if (b.status !== 'menunggu' || Date.now() - new Date(b.dibuat).getTime() < 45_000) return;
  if (Date.now() - (terakhirCek.get(b.inv) || 0) < 15_000) return;
  terakhirCek.set(b.inv, Date.now());
  const r = await doku(c, 'GET', `/orders/v1/status/${encodeURIComponent(b.inv)}`).catch(() => null);
  const st = r?.j?.transaction?.status;
  if (st === 'SUCCESS') {
    const x = await rpc('kb_bayar_lunas', { p_inv: b.inv, p_nominal: Math.round(+r!.j.order?.amount || 0), p_info: { sumber: 'cek', channel: r!.j.channel?.id || null } });
    if (x?.ok) await emailLunas(b.inv).catch((e) => console.error('email', e));
  }
  else if (st === 'EXPIRED' || st === 'FAILED') await db(`kb_bayar?inv=eq.${b.inv}&status=eq.menunggu`, { method: 'PATCH', body: JSON.stringify({ status: st === 'EXPIRED' ? 'kedaluwarsa' : 'gagal' }) });
}

async function emailLunas(inv: string, ulang = '') {
  const b = await satu(`kb_bayar?inv=eq.${encodeURIComponent(inv)}&status=eq.lunas&select=inv,produk,nominal,biaya_admin,nama,email,hp,ref,kode,dibayar`);
  if (!b || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email || '')) return;
  const st = (await satu('kb_setelan?id=eq.1&select=data'))?.data || {};
  const wa = String(st.wa || '6285117548242').replace(/\D/g, '');
  const tgl = new Date(b.dibayar || Date.now()).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB';
  const produk = NAMA_PRODUK[b.produk] || b.produk;
  const biaya: [string, string][] = b.biaya_admin > 0
    ? [['Subtotal', rupiah(b.nominal - b.biaya_admin)], ['Biaya admin', rupiah(b.biaya_admin)]] : [];
  const kontak = [b.email, b.hp].filter(Boolean).join(' \u00b7 ');
  let subjek = '', html = '';
  if (b.kode) {
    const jenis = b.produk === 'custom' ? 'custom frame' : 'premium';
    subjek = `Orderan kamu berhasil, ini kode ${jenis}-mu: ${b.kode}`;
    html = tiket({
      judul: 'Orderan Berhasil!', sub: `Hai ${esc(b.nama)}, pembayaranmu udah masuk dan kode ${jenis}-mu udah siap dipakai.`,
      label: `KODE ${jenis.toUpperCase()}`, nilai: b.kode, kanan: ['LUNAS', rupiah(b.nominal)], waktu: tgl, nama: b.nama, kontak,
      baris: [['Invoice', b.inv], ['Produk', produk], ...biaya, ['Status', 'Lunas']],
      tombol: [`${SITUS}/gaya?kode=${encodeURIComponent(b.kode)}`, 'Masukin kode sekarang'],
      catatan: 'Kodenya udah otomatis aktif di HP yang dipakai buat bayar. Kalau belum kebuka, tekan tombol di atas.', wa,
    });
  } else if (b.produk === 'langganan' || b.produk === 'addon') {
    const l = await satu(`kb_bayar?inv=eq.${encodeURIComponent(inv)}&select=akun,ref`);
    const lg = l?.akun ? await satu(`kb_langganan?akun=eq.${l.akun}&select=sampai,paket`) : null;
    const cfg = await rpc('kb_paket_cfg', {}), nm = cfg?.[lg?.paket || l?.ref]?.nama || 'Premium';
    const sampai = lg?.sampai ? new Date(lg.sampai).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }) : '-';
    const addon = b.produk === 'addon' ? (cfg?.addon || []).find((x: { id: string }) => x.id === l?.ref) : null;
    subjek = addon ? `Addon ${addon.nama} udah masuk` : `Paket ${nm} kamu aktif sampai ${sampai}`;
    html = tiket({
      judul: addon ? 'Addon Masuk!' : `Paket ${nm} Aktif!`,
      sub: addon ? `Hai ${esc(b.nama)}, jatah ${esc(addon.nama)} udah ditambahin ke akunmu. Berlaku sampai paketmu habis.` : `Hai ${esc(b.nama)}, pembayaranmu udah masuk. Semua fitur ${esc(nm)} kebuka selama paket aktif, cukup login pakai akun Google yang sama.`,
      label: 'AKTIF SAMPAI', nilai: sampai, kanan: ['LUNAS', rupiah(b.nominal)], waktu: tgl, nama: b.nama, kontak,
      baris: [['Invoice', b.inv], ['Produk', addon ? `Addon ${addon.nama}` : `Paket ${nm}`], ...biaya, ['Status', 'Lunas']],
      tombol: [`${SITUS}/profil`, 'Buka dashboard'], wa,
    });
  } else if (b.produk === 'cetak') {
    const o = await satu(`kb_pesanan?no=eq.${encodeURIComponent(b.ref || '')}&select=no,cabang,tgl,jml,total`);
    const cab = (Array.isArray(st.cabang) ? st.cabang : []).find((x: { kode: string }) => x.kode === o?.cabang)?.nama || o?.cabang || '-';
    const no = o?.no || b.inv;
    subjek = `Orderan cetak kamu berhasil (${no})`;
    html = tiket({
      judul: 'Orderan Cetak Berhasil!', sub: `Hai ${esc(b.nama)}, orderan cetakmu udah lunas. Tunjukin email ini pas ambil fotonya di booth Oh Snap, ya.`,
      label: 'NO. PESANAN', nilai: no, kanan: ['LUNAS', rupiah(b.nominal)], waktu: tgl, nama: b.nama, kontak,
      baris: [['Invoice', b.inv], ['Cabang ambil', cab], ['Tanggal ambil', o?.tgl ? new Date(o.tgl + 'T00:00:00').toLocaleDateString('id-ID', { dateStyle: 'long' }) : '-'], ['Jumlah', `${o?.jml || 1} lembar 6\u00d74`], ...biaya],
      wa,
    });
  } else if (b.produk === 'jasa') {
    const j = await satu(`kb_jasa?id=eq.${encodeURIComponent(b.ref || '')}&select=id,paket_nama,hari,revisi_max,brief`);
    subjek = `Pesanan jasa custom frame kamu masuk (${b.inv})`;
    html = tiket({
      judul: 'Orderan Berhasil!', sub: `Hai ${esc(b.nama)}, pembayaran dan brief kamu udah kami terima. Tim Oh Snap mulai ngerjain frame-nya. Begitu jadi, frame langsung masuk ke akunmu dan kamu dapet email lagi.`,
      label: 'NO. PESANAN', nilai: j?.id || b.inv, kanan: ['LUNAS', rupiah(b.nominal)], waktu: tgl, nama: b.nama, kontak,
      baris: [['Invoice', b.inv], ['Paket', `Jasa ${j?.paket_nama || 'custom frame'}`], ['Tema', String(j?.brief?.tema || '-').slice(0, 60)], ['Estimasi', `${j?.hari || 3} hari kerja`], ['Jatah revisi', `${j?.revisi_max ?? 1}x`], ...biaya],
      tombol: [`${SITUS}/profil#custom`, 'Pantau pesanan di dashboard'], wa,
    });
  } else return;
  await kirimEmail(db, { kunci: 'bayar:' + b.inv + ulang, ke: b.email, jenis: b.produk, subjek, html });
}

async function notifikasi(req: Request, raw: string) {
  const c = await cfg();
  if (!c) return json({ ok: false }, 503);
  const h = (k: string) => req.headers.get(k) || '';
  if (h('Client-Id') !== c.client_id) return json({ ok: false, error: 'client' }, 401);
  const sig = h('Signature'), targets = [...new Set([PATH_NOTIF, new URL(req.url).pathname])];
  let sah = false;
  for (const t of targets) if (sama(await tanda(c, h('Request-Id'), h('Request-Timestamp'), t, raw), sig)) sah = true;
  if (!sah) return json({ ok: false, error: 'signature' }, 401);
  const b = JSON.parse(raw || '{}'), inv = String(b.order?.invoice_number || ''), st = b.transaction?.status;
  if (st === 'SUCCESS') {
    const r = await rpc('kb_bayar_lunas', { p_inv: inv, p_nominal: Math.round(+b.order?.amount || 0), p_info: { sumber: 'notif', channel: b.channel?.id || null, waktu: b.transaction?.date || null } });
    if (!r?.ok) console.error('lunas gagal', inv, r);
    else await emailLunas(inv).catch((e) => console.error('email', e));
  } else if (st === 'EXPIRED' || st === 'FAILED') {
    await db(`kb_bayar?inv=eq.${encodeURIComponent(inv)}&status=eq.menunggu`, { method: 'PATCH', body: JSON.stringify({ status: st === 'EXPIRED' ? 'kedaluwarsa' : 'gagal' }) });
  }
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'Metode tidak didukung' }, 405);
  try {
    const raw = await req.text();
    if (req.headers.get('Signature') && req.headers.get('Client-Id')) return await notifikasi(req, raw);
    const b = JSON.parse(raw || '{}');
    const perangkat = String(b.perangkat || '').slice(0, 40);

    if (b.aksi === 'simpan_biaya') {
      if (!Number.isInteger(b.biayaAdmin) || b.biayaAdmin < 0 || b.biayaAdmin > 2147483647)
        return json({ ok: false, error: 'Isi biaya admin dalam rupiah bulat, minimal Rp0' }, 400);
      const ok = await rpc('kb_admin_biaya', { p_sandi: String(b.sandi || ''), p_biaya: b.biayaAdmin });
      if (ok === null) return json({ ok: false, error: 'Gagal menyimpan. Pastikan skema-biaya-admin.sql sudah dijalankan.' }, 503);
      return ok ? json({ ok: true }) : json({ ok: false, error: 'Sandi admin salah' }, 401);
    }

    if (b.aksi === 'buat') {
      const c = await cfg();
      if (!c || !c.aktif) return json({ ok: false, error: 'Pembayaran otomatis belum aktif' }, 503);
      const produk = String(b.produk || '');
      if (!Object.hasOwn(NAMA_PRODUK, produk)) return json({ ok: false, error: 'Produk tidak dikenal' }, 400);
      const nama = String(b.nama || '').trim().slice(0, 60), email = String(b.email || '').trim().toLowerCase().slice(0, 80);
      let hp = String(b.hp || '').replace(/\D/g, ''); if (hp.startsWith('0')) hp = '62' + hp.slice(1); else if (hp.startsWith('8')) hp = '62' + hp;
      if (!nama || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !/^62\d{8,13}$/.test(hp) || perangkat.length < 8) return json({ ok: false, error: 'Cek lagi nama, email, dan nomor HP-nya' }, 400);
      const asal = String(b.asal || '');
      if (!ASAL.test(asal)) return json({ ok: false, error: 'Asal halaman tidak diizinkan' }, 400);
      const jam = await (await db(`kb_bayar?perangkat=eq.${encodeURIComponent(perangkat)}&dibuat=gt.${new Date(Date.now() - 3600_000).toISOString()}&select=inv`)).json().catch(() => []);
      if (Array.isArray(jam) && jam.length >= 10) return json({ ok: false, error: 'Kebanyakan percobaan bayar. Coba lagi sejam lagi, ya' }, 429);
      let subtotal = 0, ref: string | null = null, akun: string | null = null;
      const setelan = produk === 'cetak' ? null : await satu('kb_setelan?id=eq.1&select=biaya_admin,data->hargaPremium,data->hargaCustom');
      let biayaAdmin = setelan?.biaya_admin;
      if (produk === 'langganan' || produk === 'addon') {
        const t = req.headers.get('X-Akun') || '';
        const u = t ? await (await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${t}` } })).json().catch(() => null) : null;
        if (!u?.id) return json({ ok: false, error: 'Login dulu buat beli paket' }, 401);
        akun = u.id; ref = String(b.ref || '');
        const P = await rpc('kb_paket_cfg', {});
        if (produk === 'langganan') {
          if (!['premium', 'eksklusif'].includes(ref)) return json({ ok: false, error: 'Paket tidak dikenal' }, 400);
          subtotal = Math.round(+P?.[ref]?.harga || 0);
        } else {
          const a = (P?.addon || []).find((x: { id: string }) => x.id === ref);
          if (!a) return json({ ok: false, error: 'Addon tidak dikenal' }, 400);
          const st = await rpc('kb_paket_akun', { p_akun: akun });
          if (st?.paket !== 'premium') return json({ ok: false, error: 'Addon cuma buat paket Premium yang lagi aktif' }, 400);
          subtotal = Math.round(+a.harga || 0);
        }
      } else if (produk === 'jasa') {
        const t = req.headers.get('X-Akun') || '';
        const u = t ? await (await fetch(`${SB}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${t}` } })).json().catch(() => null) : null;
        if (!u?.id) return json({ ok: false, error: 'Login dulu buat pesan jasa' }, 401);
        ref = String(b.ref || '').toUpperCase();
        if (!/^J[0-9A-F]{7}$/.test(ref)) return json({ ok: false, error: 'Pesanan jasa tidak valid' }, 400);
        const j = await satu(`kb_jasa?id=eq.${ref}&select=akun,nominal,status`);
        if (!j || j.akun !== u.id) return json({ ok: false, error: 'Pesanan jasa tidak ditemukan' }, 404);
        if (j.status !== 'menunggu_bayar') return json({ ok: false, error: 'Pesanan ini sudah dibayar' }, 409);
        akun = u.id; subtotal = j.nominal;
      } else if (produk === 'cetak') {
        ref = String(b.ref || '').toUpperCase();
        const p = await satu(`kb_pesanan?no=eq.${encodeURIComponent(ref)}&select=total,biaya_admin,status,perangkat`);
        if (!p || p.perangkat !== perangkat) return json({ ok: false, error: 'Pesanan cetak tidak ditemukan' }, 404);
        if (p.status !== 'baru') return json({ ok: false, error: 'Pesanan ini sudah dibayar' }, 409);
        biayaAdmin = p.biaya_admin;
        subtotal = p.total - biayaAdmin;
      } else {
        subtotal = Math.round(+setelan?.[produk === 'custom' ? 'hargaCustom' : 'hargaPremium'] || 0);
      }
      if (!Number.isInteger(biayaAdmin) || biayaAdmin < 0) return json({ ok: false, error: 'Biaya admin belum bisa dimuat. Coba lagi, ya.' }, 503);
      if (!Number.isSafeInteger(subtotal) || subtotal < 1) return json({ ok: false, error: 'Harganya belum diatur admin' }, 400);
      const nominal = subtotal + biayaAdmin;
      if (nominal > 2147483647) return json({ ok: false, error: 'Total melebihi batas pembayaran' }, 400);
      // Angka dari browser hanya untuk konfirmasi. Klien lama hanya bisa membayar tanpa biaya.
      if ((b.biayaAdmin ?? 0) !== biayaAdmin || ((biayaAdmin > 0 || b.subtotal != null) && b.subtotal !== subtotal)) {
        return json({ ok: false, error: 'Harga berubah. Cek lagi totalnya sebelum bayar.', subtotal, biayaAdmin, nominal }, 409);
      }
      const inv = 'LDP' + Date.now().toString(36).toUpperCase() + crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0, 4);
      const kembali = `${asal}/bayar?inv=${inv}`;
      const url = await buatLink(c, inv, subtotal, produk, { nama, email, hp }, kembali, biayaAdmin);
      const ins = await db('kb_bayar', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ inv, produk, ref, nominal, biaya_admin: biayaAdmin, nama, email, hp, perangkat, url, akun }) });
      if (!ins.ok) throw new Error('Gagal mencatat pesanan');
      return json({ ok: true, inv, url, nominal, subtotal, biayaAdmin });
    }

    if (b.aksi === 'cek') {
      const inv = String(b.inv || '');
      if (!/^LDP[A-Z0-9]{6,20}$/.test(inv)) return json({ ok: false, error: 'Invoice tidak valid' }, 400);
      const row = await satu(`kb_bayar?inv=eq.${inv}&select=inv,status,dibuat`);
      if (!row) return json({ ok: false, error: 'Invoice tidak ditemukan' }, 404);
      const c = await cfg(); if (c) await sinkron(c, row).catch(() => {});
      return json({ ok: true, ...(await rpc('kb_bayar_cek', { p_inv: inv, p_perangkat: perangkat })) });
    }

    if (b.aksi === 'tes') {
      if (!(await rpc('kb_admin_ok', { p_sandi: String(b.sandi || '') }))) return json({ ok: false, error: 'Sandi admin salah' }, 401);
      const c = await cfg();
      if (!c) return json({ ok: false, error: 'Isi Client ID dan Secret Key dulu' }, 400);
      const url = await buatLink(c, 'TES' + Date.now(), 10000, 'premium', { nama: 'Tes Backend', email: 'tes@ohsnap.id', hp: '6285117548242' }, 'https://ldp.ohsnap.id/bayar');
      return json({ ok: true, url, mode: c.mode });
    }
    if (b.aksi === 'email_tes') {
      if (!(await rpc('kb_admin_ok', { p_sandi: String(b.sandi || '') }))) return json({ ok: false, error: 'Sandi admin salah' }, 401);
      const ke = String(b.ke || '').trim().slice(0, 120);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ke)) return json({ ok: false, error: 'Email tujuan tidak valid' }, 400);
      const html = bingkai('Tes email berhasil', `<p style="margin:0;font-size:15px;line-height:1.6">Kalau email ini masuk, email otomatis LDP udah siap kirim kode premium, invoice, dan softfile.</p>${rincian([['Dikirim', new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB']])}`);
      const r = await kirimEmail(db, { kunci: 'tes:' + Date.now(), ke, jenis: 'tes', subjek: 'Tes email Oh Snap Photobox', html, paksa: true });
      return json(r.ok ? { ok: true } : { ok: false, error: r.info || 'Gagal kirim' }, r.ok ? 200 : 400);
    }
    if (b.aksi === 'jasa_email') {
      if (!(await rpc('kb_admin_ok', { p_sandi: String(b.sandi || '') }))) return json({ ok: false, error: 'Sandi admin salah' }, 401);
      const id = String(b.id || '').toUpperCase();
      const j = /^J[0-9A-F]{7}$/.test(id) ? await satu(`kb_jasa?id=eq.${id}&select=id,nama,email,hp,inv,paket_nama,status,revisi,revisi_max,hasil`) : null;
      if (!j || j.status !== 'selesai' || !j.hasil) return json({ ok: false, error: 'Pesanan belum selesai' }, 400);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(j.email || '')) return json({ ok: false, error: 'Email pembeli kosong' }, 400);
      const st = (await satu('kb_setelan?id=eq.1&select=data'))?.data || {};
      const wa = String(st.wa || '6285117548242').replace(/\D/g, '');
      const n = (j.revisi || []).length, sisa = Math.max(0, (j.revisi_max ?? 1) - n);
      const html = tiket({
        judul: n ? 'Revisi Frame Udah Jadi!' : 'Frame Kamu Udah Jadi!', sub: `Hai ${esc(j.nama)}, frame "${esc(j.hasil.nama || 'Frame custom')}" udah masuk ke Frame-ku di akunmu. Login pakai akun Google yang sama, terus langsung pakai buat foto.`,
        label: 'NO. PESANAN', nilai: j.id, kanan: ['SELESAI', `Jasa ${j.paket_nama || ''}`.trim()], waktu: new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB',
        nama: j.nama, kontak: [j.email, j.hp].filter(Boolean).join(' \u00b7 '),
        baris: [['Invoice', j.inv || '-'], ['Frame', String(j.hasil.nama || 'Frame custom')], ['Sisa revisi', `${sisa}x`]],
        tombol: [`${SITUS}/frame`, 'Buka Frame-ku'], wa,
      });
      const r = await kirimEmail(db, { kunci: `jasa:${j.id}:${n}:${Date.now()}`, ke: j.email, jenis: 'jasa', subjek: n ? `Revisi frame kamu udah jadi (${j.id})` : `Frame custom kamu udah jadi (${j.id})`, html });
      return json(r.ok ? { ok: true } : { ok: false, error: r.info || 'Gagal kirim' }, r.ok ? 200 : 400);
    }
    if (b.aksi === 'email_ulang') {
      const svc = req.headers.get('Authorization') === 'Bearer ' + (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '-');
      if (!svc && !(await rpc('kb_admin_ok', { p_sandi: String(b.sandi || '') }))) return json({ ok: false, error: 'Sandi admin salah' }, 401);
      const inv = String(b.inv || '');
      if (!/^LDP[A-Z0-9]{6,20}$/.test(inv)) return json({ ok: false, error: 'Invoice tidak valid' }, 400);
      const ulang = ':ulang' + Date.now();
      await emailLunas(inv, ulang);
      return json({ ok: true, log: await satu(`kb_email_log?kunci=eq.bayar:${inv}${ulang}&select=ok,info,dikirim`) });
    }
    return json({ ok: false, error: 'Aksi tidak dikenal' }, 400);
  } catch (e) {
    return json({ ok: false, error: (e as Error).message || 'Server error' }, 500);
  }
});
