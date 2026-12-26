-- Frame Sendiri: admin, setelan pembayaran, dan kode buka. Jalankan setelah skema.sql.
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.kb_setelan (id int primary key default 1 check (id = 1), sandi text, data jsonb not null default '{}'::jsonb);
insert into public.kb_setelan (id, data) values (1, '{"wa":"6281234567890","harga":"Rp10.000","qris":"","catatan":"Akses Frame Sendiri berlaku selamanya di satu perangkat."}') on conflict (id) do nothing;
create table if not exists public.kb_kode (kode text primary key, catatan text, aktif boolean not null default true, perangkat text, dibuat timestamptz not null default now(), dipakai timestamptz);
alter table public.kb_setelan enable row level security;
alter table public.kb_kode enable row level security;
-- Tanpa policy: kedua tabel hanya bisa diakses lewat fungsi di bawah.

create or replace function public.kb_admin_ok(p_sandi text) returns boolean language sql security definer set search_path = public, extensions stable as
$$ select coalesce((select sandi is not null and sandi = crypt(p_sandi, sandi) from kb_setelan where id = 1), false) $$;
create or replace function public.kb_setelan_publik() returns jsonb language sql security definer set search_path = public stable as
$$ select data || jsonb_build_object('siap', sandi is not null) from kb_setelan where id = 1 $$;
-- Hanya berhasil selama sandi admin belum pernah dibuat.
create or replace function public.kb_admin_awal(p_sandi text) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if char_length(p_sandi) < 8 then return false; end if;
update kb_setelan set sandi = crypt(p_sandi, gen_salt('bf')) where id = 1 and sandi is null; return found; end $$;
create or replace function public.kb_admin_sandi(p_sandi text, p_baru text) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if not kb_admin_ok(p_sandi) or char_length(p_baru) < 8 then return false; end if;
update kb_setelan set sandi = crypt(p_baru, gen_salt('bf')) where id = 1; return true; end $$;
create or replace function public.kb_admin_setelan(p_sandi text, p_data jsonb) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if kb_admin_ok(p_sandi) is not true or jsonb_typeof(p_data) is distinct from 'object' or pg_column_size(p_data) > 262144 then return false; end if;
update kb_setelan set data = p_data where id = 1; return found; end $$;
create or replace function public.kb_admin_kode_buat(p_sandi text, p_catatan text) returns text language plpgsql security definer set search_path = public, extensions as
$$ declare k text; begin if not kb_admin_ok(p_sandi) then return null; end if;
k := 'KB-' || upper(substr(translate(encode(gen_random_bytes(9), 'base64'), '+/=O0Il', 'XYZQ8JK'), 1, 8));
insert into kb_kode (kode, catatan) values (k, left(p_catatan, 80)); return k; end $$;
create or replace function public.kb_admin_kode_daftar(p_sandi text) returns jsonb language sql security definer set search_path = public, extensions stable as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(to_jsonb(k) order by k.dibuat desc) from kb_kode k), '[]'::jsonb) end $$;
create or replace function public.kb_admin_kode_ubah(p_sandi text, p_kode text, p_aksi text) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
if p_aksi = 'hapus' then delete from kb_kode where kode = p_kode;
elsif p_aksi = 'cabut' then update kb_kode set aktif = false where kode = p_kode;
elsif p_aksi = 'aktif' then update kb_kode set aktif = true where kode = p_kode;
elsif p_aksi = 'lepas' then update kb_kode set perangkat = null where kode = p_kode; end if; return true; end $$;
-- Kode terikat ke perangkat pertama yang memakainya.
create or replace function public.kb_kode_cek(p_kode text, p_perangkat text) returns boolean language plpgsql security definer set search_path = public as
$$ declare r kb_kode; begin if char_length(coalesce(p_perangkat, '')) < 8 then return false; end if;
select * into r from kb_kode where kode = upper(trim(p_kode)) and aktif; if not found then perform pg_sleep(0.4); return false; end if;
if r.perangkat is null then update kb_kode set perangkat = p_perangkat, dipakai = now() where kode = r.kode; return true; end if;
return r.perangkat = p_perangkat; end $$;
revoke all on function public.kb_admin_ok(text) from public, anon, authenticated;
grant execute on function public.kb_setelan_publik(), public.kb_admin_awal(text), public.kb_admin_sandi(text, text), public.kb_admin_setelan(text, jsonb), public.kb_admin_kode_buat(text, text), public.kb_admin_kode_daftar(text), public.kb_admin_kode_ubah(text, text, text), public.kb_kode_cek(text, text) to anon, authenticated;
