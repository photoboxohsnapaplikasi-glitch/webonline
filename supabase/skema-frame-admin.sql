-- Frame Oh Snap: frame yang dibuat admin di backend, tampil gratis untuk semua pengunjung.
create table if not exists public.kb_kategori (
  id bigserial primary key,
  nama text not null unique check (char_length(nama) between 1 and 40),
  banner text,
  dibuat timestamptz not null default now()
);
create table if not exists public.kb_frame (
  id text primary key default substr(md5(random()::text), 1, 12),
  nama text not null check (char_length(nama) between 1 and 60),
  jenis text[] not null default '{}',
  kategori bigint[] not null default '{}',
  ukuran text not null default '4R',
  orientasi text not null default 'potret',
  w int not null, h int not null,
  bg text,
  atas boolean not null default false,
  slots jsonb not null default '[]'::jsonb,
  aktif boolean not null default true,
  event boolean not null default false,
  urutan int not null default 0,
  dipakai int not null default 0,
  dibuat timestamptz not null default now(),
  diubah timestamptz not null default now()
);
alter table public.kb_kategori enable row level security;
alter table public.kb_frame enable row level security;

create or replace function public.kb_frame_daftar() returns jsonb language sql security definer set search_path = public stable as
$$ select jsonb_build_object(
  'frame', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nama', f.nama, 'jenis', f.jenis, 'kategori', f.kategori, 'w', f.w, 'h', f.h, 'url', f.bg, 'atas', f.atas, 'slots', f.slots, 'event', f.event, 'ukuran', f.ukuran) order by f.urutan, f.dibuat desc) from kb_frame f where f.aktif and f.bg is not null), '[]'::jsonb),
  'kategori', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nama', k.nama, 'banner', k.banner) order by k.nama) from kb_kategori k), '[]'::jsonb)) $$;

create or replace function public.kb_frame_pakai(p_id text) returns void language sql security definer set search_path = public as
$$ update kb_frame set dipakai = dipakai + 1 where id = p_id and aktif $$;

create or replace function public.kb_admin_frame_semua(p_sandi text) returns jsonb language sql security definer set search_path = public, extensions stable as
$$ select case when kb_admin_ok(p_sandi) then jsonb_build_object(
  'frame', coalesce((select jsonb_agg(to_jsonb(f) order by f.urutan, f.dibuat desc) from kb_frame f), '[]'::jsonb),
  'kategori', coalesce((select jsonb_agg(to_jsonb(k) || jsonb_build_object('jumlah', (select count(*) from kb_frame f where k.id = any(f.kategori))) order by k.nama) from kb_kategori k), '[]'::jsonb)) end $$;

create or replace function public.kb_admin_frame_simpan(p_sandi text, p jsonb) returns text language plpgsql security definer set search_path = public, extensions as
$$ declare v_id text := nullif(p->>'id', ''); begin
  if not kb_admin_ok(p_sandi) then return null; end if;
  if pg_column_size(p) > 200000 or jsonb_typeof(p->'slots') <> 'array' or jsonb_array_length(p->'slots') = 0 then return null; end if;
  if v_id is not null and exists (select 1 from kb_frame where id = v_id) then
    update kb_frame set nama = p->>'nama', jenis = array(select jsonb_array_elements_text(p->'jenis')),
      kategori = array(select jsonb_array_elements_text(coalesce(p->'kategori', '[]'))::bigint), ukuran = coalesce(p->>'ukuran', '4R'),
      orientasi = coalesce(p->>'orientasi', 'potret'), w = (p->>'w')::int, h = (p->>'h')::int, bg = p->>'bg',
      atas = coalesce((p->>'atas')::boolean, false), slots = p->'slots', event = coalesce((p->>'event')::boolean, false), diubah = now()
    where id = v_id;
  else
    insert into kb_frame (nama, jenis, kategori, ukuran, orientasi, w, h, bg, atas, slots, event, urutan)
    values (p->>'nama', array(select jsonb_array_elements_text(p->'jenis')), array(select jsonb_array_elements_text(coalesce(p->'kategori', '[]'))::bigint),
      coalesce(p->>'ukuran', '4R'), coalesce(p->>'orientasi', 'potret'), (p->>'w')::int, (p->>'h')::int, p->>'bg',
      coalesce((p->>'atas')::boolean, false), p->'slots', coalesce((p->>'event')::boolean, false), coalesce((select min(urutan) - 1 from kb_frame), 0))
    returning id into v_id;
  end if;
  return v_id; end $$;

create or replace function public.kb_admin_frame_ubah(p_sandi text, p_id text, p jsonb) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
  update kb_frame set
    aktif = coalesce((p->>'aktif')::boolean, aktif), event = coalesce((p->>'event')::boolean, event),
    jenis = case when p ? 'jenis' then array(select jsonb_array_elements_text(p->'jenis')) else jenis end,
    kategori = case when p ? 'kategori' then array(select jsonb_array_elements_text(p->'kategori')::bigint) else kategori end,
    diubah = now()
  where id = p_id; return found; end $$;

create or replace function public.kb_admin_frame_hapus(p_sandi text, p_id text) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if; delete from kb_frame where id = p_id; return found; end $$;

create or replace function public.kb_admin_frame_urut(p_sandi text, p_ids text[]) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
  update kb_frame f set urutan = x.i from unnest(p_ids) with ordinality as x(id, i) where f.id = x.id; return true; end $$;

create or replace function public.kb_admin_kategori_simpan(p_sandi text, p_id bigint, p_nama text, p_banner text) returns bigint language plpgsql security definer set search_path = public, extensions as
$$ declare v bigint; begin if not kb_admin_ok(p_sandi) or char_length(trim(p_nama)) = 0 then return null; end if;
  if p_id is null then insert into kb_kategori (nama, banner) values (trim(p_nama), nullif(p_banner, '')) returning id into v;
  else update kb_kategori set nama = trim(p_nama), banner = coalesce(nullif(p_banner, ''), banner) where id = p_id returning id into v; end if;
  return v; end $$;

create or replace function public.kb_admin_kategori_hapus(p_sandi text, p_id bigint) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
  update kb_frame set kategori = array_remove(kategori, p_id) where p_id = any(kategori);
  delete from kb_kategori where id = p_id; return found; end $$;

grant execute on function public.kb_frame_daftar(), public.kb_frame_pakai(text), public.kb_admin_frame_semua(text),
  public.kb_admin_frame_simpan(text, jsonb), public.kb_admin_frame_ubah(text, text, jsonb), public.kb_admin_frame_hapus(text, text),
  public.kb_admin_frame_urut(text, text[]), public.kb_admin_kategori_simpan(text, bigint, text, text), public.kb_admin_kategori_hapus(text, bigint)
  to anon, authenticated;
