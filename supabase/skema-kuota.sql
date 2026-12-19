-- Kuota bulanan per akun Google (+ cadangan per perangkat) dan langganan Premium bulanan.
-- Angka diatur di backend: setelan.sesi.kuotaStandar, setelan.sesi.kuotaPremium, setelan.hargaLangganan, setelan.hariLangganan.
create table if not exists public.kb_kuota (
  kunci text not null, bulan text not null, jenis text not null check (jenis in ('standar','premium')),
  pakai int not null default 0, diubah timestamptz not null default now(),
  primary key (kunci, bulan, jenis)
);
alter table public.kb_kuota enable row level security;

create table if not exists public.kb_langganan (
  akun uuid primary key references auth.users on delete cascade,
  sampai timestamptz not null, diubah timestamptz not null default now()
);
alter table public.kb_langganan enable row level security;

alter table public.kb_bayar add column if not exists akun uuid;
alter table public.kb_bayar drop constraint if exists kb_bayar_produk_check;
alter table public.kb_bayar add constraint kb_bayar_produk_check check (produk in ('premium','custom','cetak','langganan'));

create or replace function public.kb_bulan() returns text language sql stable as
$$ select to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM') $$;

create or replace function public.kb_kuota_batas(p_jenis text) returns int language sql stable security definer set search_path = public as
$$ select greatest(0, coalesce(nullif(data->'sesi'->>(case p_jenis when 'premium' then 'kuotaPremium' else 'kuotaStandar' end), '')::int,
  case p_jenis when 'premium' then 2 else 10 end)) from kb_setelan where id = 1 $$;

create or replace function public.kb_kuota_status() returns jsonb language plpgsql stable security definer set search_path = public as
$$ declare u uuid := auth.uid(); b text := kb_bulan(); s timestamptz; begin
  if u is null then return null; end if;
  select sampai into s from kb_langganan where akun = u;
  return jsonb_build_object(
    'langganan', coalesce(s > now(), false), 'sampai', s, 'bulan', b,
    'standar', jsonb_build_object('batas', kb_kuota_batas('standar'), 'pakai', coalesce((select pakai from kb_kuota where kunci = 'u:' || u and bulan = b and jenis = 'standar'), 0)),
    'premium', jsonb_build_object('batas', kb_kuota_batas('premium'), 'pakai', coalesce((select pakai from kb_kuota where kunci = 'u:' || u and bulan = b and jenis = 'premium'), 0)));
end $$;

-- Pakai satu jatah. Perangkat dihitung juga (maks. 2x batas per bulan) biar satu HP nggak gonta-ganti akun buat nambah jatah.
create or replace function public.kb_kuota_pakai(p_jenis text, p_perangkat text) returns jsonb language plpgsql security definer set search_path = public as
$$ declare u uuid := auth.uid(); b text := kb_bulan(); s timestamptz; n int; pu int; pd int;
  d text := nullif(left(coalesce(p_perangkat, ''), 40), ''); begin
  if u is null then return jsonb_build_object('ok', false, 'login', true); end if;
  if p_jenis not in ('standar','premium') then return jsonb_build_object('ok', false); end if;
  select sampai into s from kb_langganan where akun = u;
  if s > now() then return jsonb_build_object('ok', true, 'langganan', true, 'sampai', s); end if;
  n := kb_kuota_batas(p_jenis);
  if p_jenis = 'standar' and n = 0 then return jsonb_build_object('ok', true, 'batas', 0); end if;
  insert into kb_kuota (kunci, bulan, jenis) values ('u:' || u, b, p_jenis) on conflict do nothing;
  select pakai into pu from kb_kuota where kunci = 'u:' || u and bulan = b and jenis = p_jenis for update;
  pd := 0;
  if d is not null then
    insert into kb_kuota (kunci, bulan, jenis) values ('d:' || d, b, p_jenis) on conflict do nothing;
    select pakai into pd from kb_kuota where kunci = 'd:' || d and bulan = b and jenis = p_jenis for update;
  end if;
  if pu >= n or pd >= n * 2 then return jsonb_build_object('ok', false, 'batas', n, 'sisa', 0); end if;
  update kb_kuota set pakai = pakai + 1, diubah = now() where kunci = 'u:' || u and bulan = b and jenis = p_jenis;
  if d is not null then update kb_kuota set pakai = pakai + 1, diubah = now() where kunci = 'd:' || d and bulan = b and jenis = p_jenis; end if;
  return jsonb_build_object('ok', true, 'batas', n, 'sisa', n - pu - 1);
end $$;

create or replace function public.kb_bayar_lunas(p_inv text, p_nominal int, p_info jsonb) returns jsonb language plpgsql security definer set search_path = public, extensions as
$$ declare b kb_bayar; k text; h int; begin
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
    h := greatest(1, coalesce((select nullif(data->>'hariLangganan', '')::int from kb_setelan where id = 1), 30));
    insert into kb_langganan (akun, sampai) values (b.akun, now() + make_interval(days => h))
    on conflict (akun) do update set sampai = greatest(kb_langganan.sampai, now()) + make_interval(days => h), diubah = now();
  end if;
  update kb_bayar set status = 'lunas', dibayar = now(), kode = k, info = p_info where inv = p_inv;
  return jsonb_build_object('ok', true); end $$;

create or replace function public.kb_admin_cust(p_sandi text) returns jsonb language sql security definer set search_path = public stable as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(x order by x.terakhir desc) from (
  select c.id, c.email, c.nama, c.foto, c.dibuat, c.terakhir, c.sesi,
    (exists (select 1 from kb_kode k where k.aktif and k.perangkat is not null and k.perangkat = c.perangkat)
      or exists (select 1 from kb_bayar b where b.status = 'lunas' and b.produk in ('premium', 'custom') and lower(b.email) = lower(c.email))) as premium,
    (select sampai from kb_langganan l where l.akun = c.id) as langganan,
    coalesce((select pakai from kb_kuota q where q.kunci = 'u:' || c.id and q.bulan = kb_bulan() and q.jenis = 'standar'), 0) as std,
    coalesce((select pakai from kb_kuota q where q.kunci = 'u:' || c.id and q.bulan = kb_bulan() and q.jenis = 'premium'), 0) as pro,
    (select coalesce(sum(b.nominal), 0) from kb_bayar b where b.status = 'lunas' and lower(b.email) = lower(c.email)) as belanja
  from kb_cust c order by c.terakhir desc limit 2000) x), '[]'::jsonb) end $$;

-- Admin: perpanjang / hentikan langganan manual (hari <= 0 = hentikan).
create or replace function public.kb_admin_langganan(p_sandi text, p_akun uuid, p_hari int) returns timestamptz language plpgsql security definer set search_path = public as
$$ declare s timestamptz; begin
  if not kb_admin_ok(p_sandi) then return null; end if;
  if p_hari <= 0 then update kb_langganan set sampai = now(), diubah = now() where akun = p_akun returning sampai into s; return s; end if;
  insert into kb_langganan (akun, sampai) values (p_akun, now() + make_interval(days => p_hari))
  on conflict (akun) do update set sampai = greatest(kb_langganan.sampai, now()) + make_interval(days => p_hari), diubah = now() returning sampai into s;
  return s; end $$;

revoke all on function public.kb_kuota_pakai(text, text), public.kb_kuota_status(), public.kb_kuota_batas(text) from public, anon;
grant execute on function public.kb_kuota_pakai(text, text), public.kb_kuota_status() to authenticated;
revoke all on function public.kb_bayar_lunas(text, int, jsonb) from public, anon, authenticated;
grant execute on function public.kb_bayar_lunas(text, int, jsonb) to service_role;
grant execute on function public.kb_admin_cust(text), public.kb_admin_langganan(text, uuid, int) to anon, authenticated;
grant select, insert, update on public.kb_bayar to service_role;
