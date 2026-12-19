-- Paket Free / Premium / Eksklusif + addon. Jalankan setelah skema-kuota.sql dan skema-galeri.sql.
-- Isi paket diatur di backend (kb_setelan.data.paket). Nilai di kb_paket_bawaan() jadi cadangan.
alter table public.kb_langganan add column if not exists paket text not null default 'premium',
  add column if not exists mulai timestamptz not null default now(),
  add column if not exists livegif int not null default 0,
  add column if not exists bonus int not null default 0;
alter table public.kb_kuota drop constraint if exists kb_kuota_jenis_check;
alter table public.kb_kuota add constraint kb_kuota_jenis_check check (jenis in ('standar','premium','frame'));
alter table public.kb_bayar drop constraint if exists kb_bayar_produk_check;
alter table public.kb_bayar add constraint kb_bayar_produk_check check (produk in ('premium','custom','cetak','langganan','addon'));
alter table public.kb_galeri add column if not exists akun uuid, add column if not exists kadaluarsa timestamptz, add column if not exists paket text;
create index if not exists kb_galeri_akun on public.kb_galeri (akun, dibuat desc);
alter table public.kb_frame add column if not exists premium boolean not null default false;
alter table public.kb_cust add column if not exists hp text, add column if not exists kota text, add column if not exists lahir date, add column if not exists ig text;
alter table public.kb_drive add column if not exists cron text not null default md5(random()::text || clock_timestamp()::text);

create or replace function public.kb_paket_bawaan() returns jsonb language sql immutable as
$$ select '{"hari":30,
  "free":{"nama":"Free","harga":0,"unduh":1,"livegif":0,"frame":1,"iklan":true,"hd":false,"framePremium":false,"maksMB":6},
  "premium":{"nama":"Premium","harga":14999,"unduh":7,"livegif":10,"frame":-1,"iklan":false,"hd":true,"framePremium":true,"maksMB":0},
  "eksklusif":{"nama":"Eksklusif","harga":19999,"unduh":30,"livegif":-1,"frame":-1,"iklan":false,"hd":true,"framePremium":true,"maksMB":0},
  "addon":[{"id":"lg10","nama":"+10 Live & GIF","livegif":10,"harga":5000}]}'::jsonb $$;

create or replace function public.kb_paket_cfg() returns jsonb language sql stable security definer set search_path = public as
$$ with d as (select kb_paket_bawaan() b), s as (select coalesce((select data->'paket' from kb_setelan where id = 1), '{}'::jsonb) p)
  select jsonb_build_object(
    'hari', greatest(1, coalesce(nullif(s.p->>'hari', '')::int, (d.b->>'hari')::int)),
    'free', (d.b->'free') || coalesce(s.p->'free', '{}'::jsonb),
    'premium', (d.b->'premium') || coalesce(s.p->'premium', '{}'::jsonb),
    'eksklusif', (d.b->'eksklusif') || coalesce(s.p->'eksklusif', '{}'::jsonb),
    'addon', case when jsonb_typeof(s.p->'addon') = 'array' then s.p->'addon' else d.b->'addon' end)
  from d, s $$;

-- Status paket satu akun: paket aktif, sisa hari, jatah Live/GIF (masa paket), upload frame (bulanan).
create or replace function public.kb_paket_akun(p_akun uuid) returns jsonb language plpgsql stable security definer set search_path = public as
$$ declare c jsonb := kb_paket_cfg(); l kb_langganan; p text := 'free'; q jsonb; lg int; fr int; begin
  select * into l from kb_langganan where akun = p_akun;
  if found and l.sampai > now() and l.paket in ('premium','eksklusif') then p := l.paket; end if;
  q := c->p; lg := coalesce((q->>'livegif')::int, 0); fr := coalesce((q->>'frame')::int, 0);
  return jsonb_build_object('paket', p, 'nama', q->>'nama', 'sampai', case when p <> 'free' then l.sampai end, 'mulai', case when p <> 'free' then l.mulai end,
    'unduh', greatest(1, coalesce((q->>'unduh')::int, 1)), 'iklan', coalesce((q->>'iklan')::boolean, true), 'hd', coalesce((q->>'hd')::boolean, false),
    'framePremium', coalesce((q->>'framePremium')::boolean, false), 'maksMB', coalesce((q->>'maksMB')::numeric, 0),
    'livegif', jsonb_build_object('batas', case when lg < 0 then -1 else lg + case when p <> 'free' then coalesce(l.bonus, 0) else 0 end end, 'pakai', case when p <> 'free' then coalesce(l.livegif, 0) else 0 end),
    'frame', jsonb_build_object('batas', fr, 'pakai', coalesce((select pakai from kb_kuota where kunci = 'u:' || p_akun and bulan = kb_bulan() and jenis = 'frame'), 0)));
end $$;

create or replace function public.kb_akun_status() returns jsonb language plpgsql stable security definer set search_path = public as
$$ declare u uuid := auth.uid(); c kb_cust; begin
  if u is null then return null; end if;
  select * into c from kb_cust where id = u;
  return kb_paket_akun(u) || jsonb_build_object('profil', jsonb_build_object('nama', c.nama, 'email', c.email, 'hp', c.hp, 'kota', c.kota, 'lahir', c.lahir, 'ig', c.ig, 'sesi', coalesce(c.sesi, 0), 'dibuat', c.dibuat));
end $$;

create or replace function public.kb_profil_simpan(p jsonb) returns boolean language plpgsql security definer set search_path = public as
$$ declare u uuid := auth.uid(); begin
  if u is null then return false; end if;
  update kb_cust set nama = coalesce(nullif(left(trim(p->>'nama'), 80), ''), nama), hp = nullif(left(regexp_replace(coalesce(p->>'hp', ''), '[^0-9+]', '', 'g'), 16), ''),
    kota = nullif(left(trim(coalesce(p->>'kota', '')), 60), ''), ig = nullif(left(trim(coalesce(p->>'ig', '')), 40), ''),
    lahir = case when coalesce(p->>'lahir', '') ~ '^\d{4}-\d{2}-\d{2}$' then (p->>'lahir')::date end, terakhir = now()
  where id = u;
  return found; end $$;

-- Pakai satu jatah: 'livegif' (sekali per hasil foto, selama masa paket) atau 'frame' (upload frame, per bulan).
create or replace function public.kb_paket_pakai(p_jenis text, p_perangkat text default null) returns jsonb language plpgsql security definer set search_path = public as
$$ declare u uuid := auth.uid(); s jsonb; n int; pu int; pd int; b text := kb_bulan(); d text := nullif(left(coalesce(p_perangkat, ''), 40), ''); begin
  if u is null then return jsonb_build_object('ok', false, 'login', true); end if;
  s := kb_paket_akun(u);
  if p_jenis = 'livegif' then
    n := (s->'livegif'->>'batas')::int;
    if n < 0 then return jsonb_build_object('ok', true, 'batas', -1, 'paket', s->>'paket'); end if;
    update kb_langganan set livegif = livegif + 1, diubah = now() where akun = u and paket = s->>'paket' and sampai > now() and livegif < n returning livegif into pu;
    if pu is null then return jsonb_build_object('ok', false, 'batas', n, 'sisa', 0, 'paket', s->>'paket'); end if;
    return jsonb_build_object('ok', true, 'batas', n, 'sisa', n - pu, 'paket', s->>'paket');
  elsif p_jenis = 'frame' then
    n := (s->'frame'->>'batas')::int;
    if n < 0 then return jsonb_build_object('ok', true, 'batas', -1, 'paket', s->>'paket'); end if;
    insert into kb_kuota (kunci, bulan, jenis) values ('u:' || u, b, 'frame') on conflict do nothing;
    select pakai into pu from kb_kuota where kunci = 'u:' || u and bulan = b and jenis = 'frame' for update;
    pd := 0;
    if d is not null and s->>'paket' = 'free' then
      insert into kb_kuota (kunci, bulan, jenis) values ('d:' || d, b, 'frame') on conflict do nothing;
      select pakai into pd from kb_kuota where kunci = 'd:' || d and bulan = b and jenis = 'frame' for update;
    end if;
    if pu >= n or pd >= greatest(n, 1) * 2 then return jsonb_build_object('ok', false, 'batas', n, 'sisa', 0, 'paket', s->>'paket'); end if;
    update kb_kuota set pakai = pakai + 1, diubah = now() where kunci = 'u:' || u and bulan = b and jenis = 'frame';
    if d is not null and s->>'paket' = 'free' then update kb_kuota set pakai = pakai + 1, diubah = now() where kunci = 'd:' || d and bulan = b and jenis = 'frame'; end if;
    return jsonb_build_object('ok', true, 'batas', n, 'sisa', n - pu - 1, 'paket', s->>'paket');
  end if;
  return jsonb_build_object('ok', false);
end $$;

-- Beli paket: paket sama dan masih aktif = diperpanjang; paket beda / sudah habis = mulai baru (jatah Live/GIF reset).
create or replace function public.kb_paket_aktifkan(p_akun uuid, p_paket text, p_hari int) returns timestamptz language plpgsql security definer set search_path = public as
$$ declare s timestamptz; begin
  if p_paket not in ('premium','eksklusif') then return null; end if;
  insert into kb_langganan (akun, paket, mulai, sampai, livegif, bonus) values (p_akun, p_paket, now(), now() + make_interval(days => p_hari), 0, 0)
  on conflict (akun) do update set
    sampai = case when kb_langganan.paket = excluded.paket and kb_langganan.sampai > now() then kb_langganan.sampai + make_interval(days => p_hari) else excluded.sampai end,
    mulai = case when kb_langganan.paket = excluded.paket and kb_langganan.sampai > now() then kb_langganan.mulai else now() end,
    livegif = case when kb_langganan.paket = excluded.paket and kb_langganan.sampai > now() then kb_langganan.livegif else 0 end,
    bonus = case when kb_langganan.paket = excluded.paket and kb_langganan.sampai > now() then kb_langganan.bonus else 0 end,
    paket = excluded.paket, diubah = now()
  returning sampai into s;
  return s; end $$;

create or replace function public.kb_bayar_lunas(p_inv text, p_nominal int, p_info jsonb) returns jsonb language plpgsql security definer set search_path = public, extensions as
$$ declare b kb_bayar; k text; a jsonb; begin
  select * into b from kb_bayar where inv = p_inv for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'invoice tidak dikenal'); end if;
  if b.status = 'lunas' then return jsonb_build_object('ok', true, 'ulang', true); end if;
  if p_nominal <> b.nominal then return jsonb_build_object('ok', false, 'error', 'nominal tidak cocok'); end if;
  if b.produk in ('premium','custom') then
    k := 'KB-' || upper(substr(translate(encode(gen_random_bytes(9), 'base64'), '+/=O0Il', 'XYZQ8JK'), 1, 8));
    insert into kb_kode (kode, catatan, nominal, perangkat, dipakai) values (k, left('DOKU ' || b.produk || ' ' || b.inv || ' ' || b.nama, 80), b.nominal, b.perangkat, now());
  elsif b.produk = 'cetak' then
    update kb_pesanan set status = 'lunas' where no = b.ref and status = 'baru';
  elsif b.produk = 'langganan' and b.akun is not null then
    perform kb_paket_aktifkan(b.akun, coalesce(nullif(b.ref, ''), 'premium'), (kb_paket_cfg()->>'hari')::int);
  elsif b.produk = 'addon' and b.akun is not null then
    select x into a from jsonb_array_elements(kb_paket_cfg()->'addon') x where x->>'id' = b.ref;
    update kb_langganan set bonus = bonus + greatest(0, coalesce((a->>'livegif')::int, 0)), diubah = now() where akun = b.akun;
  end if;
  update kb_bayar set status = 'lunas', dibayar = now(), kode = k, info = p_info where inv = p_inv;
  return jsonb_build_object('ok', true); end $$;

-- Galeri: masa unduh disimpan per galeri saat upload (kadaluarsa). Galeri lama tetap pakai masa global.
create or replace function public.kb_galeri_ambil(p_id text, p_hitung boolean default true) returns jsonb language plpgsql security definer set search_path = public as
$$ declare r kb_galeri; habis timestamptz; begin
  select * into r from kb_galeri where id = p_id;
  if not found then return null; end if;
  habis := coalesce(r.kadaluarsa, r.dibuat + make_interval(days => kb_galeri_masa()));
  if habis < now() then return jsonb_build_object('id', r.id, 'habis', true); end if;
  if p_hitung then update kb_galeri set dilihat = dilihat + 1 where id = p_id; end if;
  return jsonb_build_object('id', r.id, 'dibuat', r.dibuat, 'kedaluwarsa', habis, 'jenis', r.jenis, 'paket', r.paket, 'files', r.files);
end $$;

create or replace function public.kb_galeri_bersihkan() returns jsonb language sql security definer set search_path = public as
$$ with d as (delete from kb_galeri where coalesce(kadaluarsa, dibuat + make_interval(days => kb_galeri_masa())) < now() returning id, files)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'files', files)), '[]'::jsonb) from d $$;

create or replace function public.kb_galeri_saya() returns jsonb language sql stable security definer set search_path = public as
$$ select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'dibuat', g.dibuat, 'jenis', g.jenis, 'paket', g.paket,
    'kedaluwarsa', coalesce(g.kadaluarsa, g.dibuat + make_interval(days => kb_galeri_masa())), 'files', g.files) order by g.dibuat desc), '[]'::jsonb)
  from (select * from kb_galeri where akun = auth.uid() and coalesce(kadaluarsa, dibuat + make_interval(days => kb_galeri_masa())) > now() order by dibuat desc limit 60) g $$;

create or replace function public.kb_frame_daftar() returns jsonb language sql security definer set search_path = public stable as
$$ select jsonb_build_object(
  'frame', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nama', f.nama, 'jenis', f.jenis, 'kategori', f.kategori, 'w', f.w, 'h', f.h, 'url', f.bg, 'atas', f.atas, 'slots', f.slots, 'event', f.event, 'premium', f.premium, 'ukuran', f.ukuran) order by f.urutan, f.dibuat desc) from kb_frame f where f.aktif and f.bg is not null), '[]'::jsonb),
  'kategori', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nama', k.nama, 'banner', k.banner) order by k.nama) from kb_kategori k), '[]'::jsonb)) $$;

create or replace function public.kb_admin_frame_premium(p_sandi text, p_id text, p_on boolean) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
  update kb_frame set premium = p_on, diubah = now() where id = p_id; return found; end $$;

create or replace function public.kb_admin_cust(p_sandi text) returns jsonb language sql security definer set search_path = public stable as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(x order by x.terakhir desc) from (
  select c.id, c.email, c.nama, c.foto, c.hp, c.kota, c.dibuat, c.terakhir, c.sesi,
    (exists (select 1 from kb_kode k where k.aktif and k.perangkat is not null and k.perangkat = c.perangkat)
      or exists (select 1 from kb_bayar b where b.status = 'lunas' and b.produk in ('premium', 'custom') and lower(b.email) = lower(c.email))) as premium,
    kb_paket_akun(c.id) as paket,
    (select coalesce(sum(b.nominal), 0) from kb_bayar b where b.status = 'lunas' and lower(b.email) = lower(c.email)) as belanja
  from kb_cust c order by c.terakhir desc limit 2000) x), '[]'::jsonb) end $$;

-- Admin: aktifkan / perpanjang paket manual (hari <= 0 = hentikan).
create or replace function public.kb_admin_paket(p_sandi text, p_akun uuid, p_paket text, p_hari int) returns timestamptz language plpgsql security definer set search_path = public as
$$ declare s timestamptz; begin
  if not kb_admin_ok(p_sandi) then return null; end if;
  if p_hari <= 0 then update kb_langganan set sampai = now(), diubah = now() where akun = p_akun returning sampai into s; return s; end if;
  return kb_paket_aktifkan(p_akun, p_paket, p_hari); end $$;


revoke all on function public.kb_paket_akun(uuid), public.kb_paket_aktifkan(uuid, text, int), public.kb_paket_cfg() from public, anon, authenticated;
grant execute on function public.kb_paket_akun(uuid), public.kb_paket_cfg() to service_role;
revoke all on function public.kb_akun_status(), public.kb_profil_simpan(jsonb), public.kb_paket_pakai(text, text), public.kb_galeri_saya() from public, anon;
grant execute on function public.kb_akun_status(), public.kb_profil_simpan(jsonb), public.kb_paket_pakai(text, text), public.kb_galeri_saya() to authenticated;
revoke all on function public.kb_bayar_lunas(text, int, jsonb) from public, anon, authenticated;
grant execute on function public.kb_bayar_lunas(text, int, jsonb) to service_role;
grant execute on function public.kb_admin_cust(text), public.kb_admin_paket(text, uuid, text, int), public.kb_admin_frame_premium(text, text, boolean), public.kb_frame_daftar() to anon, authenticated;

-- Pembersihan otomatis tiap jam: file IDrive + baris galeri yang masa unduhnya habis.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobid) from cron.job where jobname = 'ldp-galeri-bersih';
select cron.schedule('ldp-galeri-bersih', '7 * * * *',
  $$select net.http_get('https://phbvqsxoktrrgkuwnopy.supabase.co/functions/v1/galeri?bersih=' || (select cron from public.kb_drive where id = 1))$$);
