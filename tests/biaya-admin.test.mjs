// Node 24: node --test tests/biaya-admin.test.mjs
// Jalankan handler asli dengan Supabase, DOKU, dan pengiriman email lokal tiruan.
import test from 'node:test';
import assert from 'node:assert/strict';

test('biaya admin per transaksi', async (t) => {
  const sb = 'https://db.test', tagihan = [], invoice = [], email = [];
  let handler, tarif = 500, mode = 'normal';
  const asli = globalThis.fetch;
  t.after(() => { globalThis.fetch = asli; delete globalThis.Deno; });
  globalThis.Deno = {
    env: { get: k => k === 'SUPABASE_URL' ? sb : 'test' },
    serve: fn => { handler = fn; },
  };
  await import('../supabase/functions/bayar/index.ts');
  const pembeli = { nama: 'Tes', hp: '081234567890', email: 'tes@example.org', asal: 'http://localhost', perangkat: 'tes-bayar' };
  const kirim = async data => {
    const req = new Request(sb + '/functions/v1/bayar', {
      method: 'POST', headers: { 'X-Akun': 'akun-tes' }, body: JSON.stringify({ aksi: 'buat', ...pembeli, ...data }),
    });
    const r = await handler(req);
    return { status: r.status, ...await r.json() };
  };
  const json = data => Response.json(data);
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url), path = u.pathname.replace('/rest/v1/', '');
    const body = init.body && JSON.parse(init.body);
    if (u.host === 'api-sandbox.doku.com' && path === '/checkout/v1/payment') {
      tagihan.push(body.order);
      return json({ response: { payment: { url: 'https://doku.test/bayar' } } });
    }
    if (url === 'https://api.resend.com/emails') { email.push(body.html); return json({ id: 'tes' }); }
    if (u.origin !== sb) throw new Error('URL tak terduga ' + url);
    switch (path) {
      case '/auth/v1/user': return json({ id: 'akun' });
      case 'kb_doku': return json([{ aktif: true, mode: 'sandbox', client_id: 'id', rahasia: 'tes' }]);
      case 'kb_setelan': return mode === 'offline' ? new Response(null, { status: 503 })
        : json([{ hargaPremium: 9000, hargaCustom: 14000, biaya_admin: tarif }]);
      case 'kb_bayar':
        if (init.method === 'POST') { invoice.push(body); return new Response(null, { status: 201 }); }
        return json(invoice.filter(x => 'eq.' + x.inv === u.searchParams.get('inv')));
      case 'kb_pesanan': return json([{ perangkat: pembeli.perangkat, status: 'baru', total: 36500, biaya_admin: 500 }]);
      case 'kb_jasa': return json([{ akun: 'akun', status: 'menunggu_bayar', nominal: 25000 }]);
      case 'rpc/kb_paket_cfg': return json({ premium: { harga: 14999 }, addon: [{ id: 'lg10', harga: 5000 }] });
      case 'rpc/kb_paket_akun': return json({ paket: 'premium' });
      case 'rpc/kb_admin_ok': return json(true);
      case 'rpc/kb_admin_biaya':
        if (body.p_sandi !== 'tes') return json(false);
        tarif = body.p_biaya;
        return json(true);
      case 'kb_email': return json([{ aktif: true, api_key: 'test', pengirim: 'tes@example.org' }]);
      case 'kb_email_log': return json([{ ok: true }]);
      default: throw new Error('Endpoint tak terduga ' + url);
    }
  };

  const ganti = (biayaAdmin, sandi = 'tes') => kirim({ aksi: 'simpan_biaya', biayaAdmin, sandi });
  for (const nilai of [-1, 0.5, '500', 2147483648]) assert.equal((await ganti(nilai)).status, 400);
  assert.equal((await ganti(0, 'salah')).status, 401);
  for (const data of [{}, { subtotal: 1, biayaAdmin: 500 }, { subtotal: 9000, biayaAdmin: 0 }]) {
    const r = await kirim({ produk: 'premium', ...data });
    assert.equal(r.status, 409);
    assert.equal(r.nominal, 9500);
  }
  mode = 'offline';
  assert.equal((await kirim({ produk: 'premium' })).status, 503);
  mode = 'normal';
  assert.equal(tagihan.length, 0);
  for (const [produk, ref, subtotal] of [
    ['premium', null, 9000], ['custom', null, 14000], ['langganan', 'premium', 14999],
    ['addon', 'lg10', 5000], ['jasa', 'J123ABCD', 25000], ['cetak', 'OS-ABC123', 36000],
  ]) {
    // Cetak sudah punya tarif sendiri sejak pesan, walaupun tarif umum berubah.
    if (produk === 'cetak') assert.equal((await ganti(1000)).ok, true);
    const r = await kirim({ produk, ref, subtotal, biayaAdmin: 500, nominal: 1 });
    assert.equal(r.ok, true, r.error);
    const order = tagihan.at(-1), row = invoice.at(-1);
    assert.equal(order.amount, subtotal + 500);
    assert.deepEqual(order.line_items.map(x => x.price * x.quantity), [subtotal, 500]);
    assert.equal(r.nominal, order.amount);
    assert.equal(row.nominal, order.amount);
    assert.equal(row.biaya_admin, 500);
    assert.equal(row.inv, order.invoice_number);
  }
  assert.equal((await ganti(0)).ok, true);
  Object.assign(invoice[0], { status: 'lunas', kode: 'KB-TEST' });
  await kirim({ aksi: 'email_ulang', inv: invoice[0].inv, sandi: 'tes' });
  for (const teks of ['Subtotal', 'Biaya admin', 'Rp9.000', 'Rp500', 'Rp9.500']) assert.ok(email[0]?.includes(teks), teks);
  assert.equal((await kirim({ produk: 'premium' })).nominal, 9000);
  assert.equal(tagihan.at(-1).line_items.length, 1);
  assert.equal((await ganti(2147483647)).ok, true);
  assert.equal((await kirim({ produk: 'premium' })).status, 400);
  assert.equal(tagihan.length, 7);
});
