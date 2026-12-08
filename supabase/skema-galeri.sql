-- Galeri QR: hasil premium disimpan ke Google Drive lewat Apps Script, diambil pengguna lewat QR.
create table if not exists public.kb_drive (id int primary key default 1 check (id = 1), url text, kunci text, diubah timestamptz not null default now());
insert into public.kb_drive (id) values (1) on conflict (id) do nothing;
alter table public.kb_drive enable row level security;
create table if not exists public.kb_galeri (
  id text primary key, dibuat timestamptz not null default now(), perangkat text, jenis text,
  folder text, files jsonb not null default '[]'::jsonb, dilihat int not null default 0);
alter table public.kb_galeri enable row level security;
create index if not exists kb_galeri_dibuat on public.kb_galeri (dibuat desc);

create or replace function public.kb_galeri_ambil(p_id text) returns jsonb language plpgsql security definer set search_path = public as
$$ declare r kb_galeri; begin update kb_galeri set dilihat = dilihat + 1 where id = p_id returning * into r;
if not found then return null; end if;
return jsonb_build_object('id', r.id, 'dibuat', r.dibuat, 'folder', r.folder, 'files', r.files); end $$;

create or replace function public.kb_galeri_izin(p_kode text, p_perangkat text, p_sandi text) returns boolean language plpgsql security definer set search_path = public as
$$ begin if coalesce(p_sandi, '') <> '' and kb_admin_ok(p_sandi) then return true; end if;
return coalesce(p_kode, '') <> '' and kb_kode_cek(p_kode, p_perangkat); end $$;

create or replace function public.kb_admin_drive(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then (select jsonb_build_object('url', url, 'kunci', kunci is not null, 'diubah', diubah) from kb_drive where id = 1) end $$;

create or replace function public.kb_admin_drive_simpan(p_sandi text, p_url text, p_kunci text) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
if p_url is not null and p_url <> '' and p_url !~ '^https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec$' then return false; end if;
update kb_drive set url = coalesce(nullif(p_url, ''), url), kunci = coalesce(nullif(p_kunci, ''), kunci), diubah = now() where id = 1; return true; end $$;

create or replace function public.kb_admin_galeri(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(to_jsonb(g) - 'perangkat' order by g.dibuat desc) from (select * from kb_galeri order by dibuat desc limit 300) g), '[]'::jsonb) end $$;

create or replace function public.kb_admin_galeri_hapus(p_sandi text, p_id text) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if; delete from kb_galeri where id = p_id; return found; end $$;

revoke all on function public.kb_galeri_izin(text, text, text) from public, anon, authenticated;
grant execute on function public.kb_galeri_izin(text, text, text) to service_role;
grant execute on function public.kb_galeri_ambil(text), public.kb_admin_drive(text), public.kb_admin_drive_simpan(text, text, text), public.kb_admin_galeri(text), public.kb_admin_galeri_hapus(text, text) to anon, authenticated;
grant select, insert, update, delete on public.kb_drive, public.kb_galeri to service_role;
