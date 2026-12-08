-- Gallery: hasil premium disimpan ke IDrive e2 (S3), diambil pengguna lewat QR.
create table if not exists public.kb_drive (id int primary key default 1 check (id = 1), endpoint text, region text, bucket text, akses text, rahasia text, diubah timestamptz not null default now());
alter table public.kb_drive drop column if exists url, drop column if exists kunci, add column if not exists endpoint text, add column if not exists region text, add column if not exists bucket text, add column if not exists akses text, add column if not exists rahasia text;
insert into public.kb_drive (id) values (1) on conflict (id) do nothing;
alter table public.kb_drive enable row level security;
create table if not exists public.kb_galeri (
  id text primary key, dibuat timestamptz not null default now(), perangkat text, jenis text,
  files jsonb not null default '[]'::jsonb, dilihat int not null default 0);
alter table public.kb_galeri drop column if exists folder;
alter table public.kb_drive add column if not exists masa int not null default 7;
alter table public.kb_galeri enable row level security;
create index if not exists kb_galeri_dibuat on public.kb_galeri (dibuat desc);

drop function if exists public.kb_galeri_ambil(text);
create or replace function public.kb_galeri_masa() returns int language sql stable security definer set search_path = public as
$$ select greatest(coalesce((select masa from kb_drive where id = 1), 7), 1) $$;
create or replace function public.kb_galeri_ambil(p_id text, p_hitung boolean default true) returns jsonb language plpgsql security definer set search_path = public as
$$ declare r kb_galeri; habis timestamptz; begin select * into r from kb_galeri where id = p_id;
if not found then return null; end if;
habis := r.dibuat + make_interval(days => kb_galeri_masa());
if habis < now() then return jsonb_build_object('id', r.id, 'habis', true); end if;
if p_hitung then update kb_galeri set dilihat = dilihat + 1 where id = p_id; end if;
return jsonb_build_object('id', r.id, 'dibuat', r.dibuat, 'kedaluwarsa', habis, 'jenis', r.jenis, 'files', r.files); end $$;
create or replace function public.kb_galeri_bersihkan() returns jsonb language sql security definer set search_path = public as
$$ with d as (delete from kb_galeri where dibuat + make_interval(days => kb_galeri_masa()) < now() returning id, files) select coalesce(jsonb_agg(jsonb_build_object('id', id, 'files', files)), '[]'::jsonb) from d $$;

create or replace function public.kb_galeri_izin(p_kode text, p_perangkat text, p_sandi text) returns boolean language plpgsql security definer set search_path = public as
$$ begin if coalesce(p_sandi, '') <> '' and kb_admin_ok(p_sandi) then return true; end if;
return coalesce(p_kode, '') <> '' and kb_kode_cek(p_kode, p_perangkat); end $$;

drop function if exists public.kb_admin_drive_simpan(text, text, text);
create or replace function public.kb_admin_drive(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then (select jsonb_build_object('endpoint', endpoint, 'region', region, 'bucket', bucket, 'akses', akses, 'rahasia', rahasia is not null, 'masa', masa, 'diubah', diubah) from kb_drive where id = 1) end $$;

create or replace function public.kb_admin_drive_simpan(p_sandi text, p jsonb) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
update kb_drive set endpoint = coalesce(nullif(regexp_replace(trim(p->>'endpoint'), '^https?://|/+$', '', 'g'), ''), endpoint),
  region = coalesce(nullif(trim(p->>'region'), ''), region, 'us-east-1'), bucket = coalesce(nullif(trim(p->>'bucket'), ''), bucket),
  akses = coalesce(nullif(trim(p->>'akses'), ''), akses), rahasia = coalesce(nullif(p->>'rahasia', ''), rahasia), masa = least(greatest(coalesce(nullif(p->>'masa', '')::int, masa), 1), 365), diubah = now() where id = 1;
return true; end $$;

create or replace function public.kb_admin_galeri(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg((to_jsonb(g) - 'perangkat') || jsonb_build_object('kedaluwarsa', g.dibuat + make_interval(days => kb_galeri_masa())) order by g.dibuat desc) from (select * from kb_galeri order by dibuat desc limit 300) g), '[]'::jsonb) end $$;

create or replace function public.kb_admin_galeri_hapus(p_sandi text, p_id text) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if; delete from kb_galeri where id = p_id; return found; end $$;

revoke all on function public.kb_galeri_izin(text, text, text) from public, anon, authenticated;
revoke all on function public.kb_galeri_ambil(text, boolean), public.kb_galeri_bersihkan() from public, anon, authenticated;
grant execute on function public.kb_galeri_ambil(text, boolean), public.kb_galeri_bersihkan(), public.kb_galeri_izin(text, text, text) to service_role;
grant execute on function public.kb_admin_drive(text), public.kb_admin_drive_simpan(text, jsonb), public.kb_admin_galeri(text), public.kb_admin_galeri_hapus(text, text) to anon, authenticated;
grant select, insert, update, delete on public.kb_drive, public.kb_galeri to service_role;
