-- Pembayaran otomatis DOKU Checkout (QRIS) untuk premium, custom frame, dan cetak. Jalankan sesudah skema-frame.sql dan skema-backend.sql.
create table if not exists public.kb_doku (id int primary key default 1 check (id = 1), aktif boolean not null default false,
  mode text not null default 'sandbox' check (mode in ('sandbox','production')), client_id text, rahasia text, diubah timestamptz not null default now());
insert into public.kb_doku (id) values (1) on conflict (id) do nothing;
create table if not exists public.kb_bayar (inv text primary key, dibuat timestamptz not null default now(), produk text not null check (produk in ('premium','custom','cetak')),
  ref text, nominal int not null check (nominal > 0), nama text not null, email text not null, hp text not null, perangkat text,
  status text not null default 'menunggu' check (status in ('menunggu','lunas','gagal','kedaluwarsa')), url text, kode text, dibayar timestamptz, info jsonb);
create index if not exists kb_bayar_dibuat on public.kb_bayar (dibuat desc);
alter table public.kb_doku enable row level security;
alter table public.kb_bayar enable row level security;
revoke all on public.kb_doku, public.kb_bayar from anon, authenticated;
grant all on public.kb_doku, public.kb_bayar to service_role;
grant select on public.kb_setelan, public.kb_pesanan to service_role;

-- Setelan publik + penanda checkout otomatis aktif (tanpa membuka kunci apa pun).
create or replace function public.kb_setelan_publik() returns jsonb language sql security definer set search_path = public stable as
$$ select data || jsonb_build_object('siap', sandi is not null,
  'doku', coalesce((select aktif and client_id is not null and rahasia is not null from kb_doku where id = 1), false)) from kb_setelan where id = 1 $$;

-- Status pesanan untuk pembeli. Kode premium hanya dibuka untuk perangkat yang membeli.
create or replace function public.kb_bayar_cek(p_inv text, p_perangkat text) returns jsonb language sql security definer set search_path = public stable as
$$ select jsonb_build_object('inv', inv, 'produk', produk, 'ref', ref, 'nominal', nominal, 'status', status, 'dibayar', dibayar,
  'kode', case when status = 'lunas' and perangkat = p_perangkat then kode end) from kb_bayar where inv = p_inv $$;

-- Dipanggil fungsi server `bayar` setelah notifikasi DOKU lolos cek tanda tangan. Aman dipanggil berulang.
create or replace function public.kb_bayar_lunas(p_inv text, p_nominal int, p_info jsonb) returns jsonb language plpgsql security definer set search_path = public, extensions as
$$ declare b kb_bayar; k text; begin
  select * into b from kb_bayar where inv = p_inv for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'invoice tidak dikenal'); end if;
  if b.status = 'lunas' then return jsonb_build_object('ok', true, 'ulang', true); end if;
  if p_nominal <> b.nominal then return jsonb_build_object('ok', false, 'error', 'nominal tidak cocok'); end if;
  if b.produk in ('premium','custom') then
    k := 'KB-' || upper(substr(translate(encode(gen_random_bytes(9), 'base64'), '+/=O0Il', 'XYZQ8JK'), 1, 8));
    insert into kb_kode (kode, catatan, nominal, perangkat, dipakai) values (k, left('DOKU ' || b.produk || ' ' || b.inv || ' ' || b.nama, 80), b.nominal, b.perangkat, now());
  elsif b.produk = 'cetak' then
    update kb_pesanan set status = 'lunas' where no = b.ref and status = 'baru';
  end if;
  update kb_bayar set status = 'lunas', dibayar = now(), kode = k, info = p_info where inv = p_inv;
  return jsonb_build_object('ok', true); end $$;

create or replace function public.kb_admin_doku(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then (select jsonb_build_object('aktif', aktif, 'mode', mode, 'client_id', client_id,
  'rahasia', case when rahasia is null then null else '••••' || right(rahasia, 4) end, 'diubah', diubah) from kb_doku where id = 1) end $$;

create or replace function public.kb_admin_doku_simpan(p_sandi text, p jsonb) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
update kb_doku set aktif = coalesce((p->>'aktif')::boolean, aktif), mode = case when p->>'mode' in ('sandbox','production') then p->>'mode' else mode end,
  client_id = coalesce(nullif(trim(p->>'client_id'), ''), client_id), rahasia = coalesce(nullif(trim(p->>'rahasia'), ''), rahasia), diubah = now() where id = 1;
return true; end $$;

create or replace function public.kb_admin_bayar(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(to_jsonb(b) - 'url' - 'perangkat' - 'info' order by b.dibuat desc)
  from (select * from kb_bayar order by dibuat desc limit 300) b), '[]'::jsonb) end $$;

revoke all on function public.kb_bayar_lunas(text, int, jsonb) from public, anon, authenticated;
grant execute on function public.kb_bayar_lunas(text, int, jsonb) to service_role;
grant execute on function public.kb_setelan_publik(), public.kb_bayar_cek(text, text), public.kb_admin_doku(text), public.kb_admin_doku_simpan(text, jsonb), public.kb_admin_bayar(text) to anon, authenticated;
