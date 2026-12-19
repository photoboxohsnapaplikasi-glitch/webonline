-- Frame buatan pelanggan: Publik wajib direview admin, Pribadi langsung dipakai (disimpan di perangkat).
alter table public.kb_frame add column if not exists status text not null default 'terbit';
alter table public.kb_frame add column if not exists pembuat uuid;
alter table public.kb_frame add column if not exists catatan text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'kb_frame_status_cek') then
    alter table public.kb_frame add constraint kb_frame_status_cek check (status in ('review', 'terbit', 'tolak'));
  end if;
end $$;
create index if not exists kb_frame_pembuat on public.kb_frame (pembuat);

create or replace function public.kb_frame_daftar() returns jsonb language sql security definer set search_path = public stable as
$$ select jsonb_build_object(
  'frame', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nama', f.nama, 'jenis', f.jenis, 'kategori', f.kategori, 'w', f.w, 'h', f.h, 'url', f.bg, 'atas', f.atas, 'slots', f.slots, 'event', f.event, 'premium', f.premium, 'ukuran', f.ukuran, 'komunitas', f.pembuat is not null) order by f.urutan, f.dibuat desc) from kb_frame f where f.aktif and f.status = 'terbit' and f.bg is not null), '[]'::jsonb),
  'kategori', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nama', k.nama, 'banner', k.banner) order by k.nama) from kb_kategori k), '[]'::jsonb)) $$;

create or replace function public.kb_frame_ajukan(p jsonb) returns text language plpgsql security definer set search_path = public as
$$ declare v_uid uuid := auth.uid(); v_id text; v_n int; begin
  if v_uid is null then raise exception 'login'; end if;
  if pg_column_size(p) > 100000 or jsonb_typeof(p->'slots') <> 'array' then raise exception 'data'; end if;
  v_n := jsonb_array_length(p->'slots');
  if v_n < 1 or v_n > 30 then raise exception 'slot'; end if;
  if char_length(coalesce(trim(p->>'nama'), '')) not between 1 and 60 then raise exception 'nama'; end if;
  if (p->>'w')::int not between 200 and 4000 or (p->>'h')::int not between 200 and 4000 then raise exception 'ukuran'; end if;
  if coalesce(p->>'bg', '') not like 'https://phbvqsxoktrrgkuwnopy.supabase.co/storage/v1/object/public/%' then raise exception 'gambar'; end if;
  if (select count(*) from kb_frame where pembuat = v_uid and status = 'review') >= 5 then raise exception 'antre'; end if;
  insert into kb_frame (nama, jenis, kategori, ukuran, orientasi, w, h, bg, atas, slots, aktif, status, pembuat, urutan)
  values (trim(p->>'nama'), array(select x from jsonb_array_elements_text(coalesce(p->'jenis', '[]')) x where x in ('memanjang', 'kartu', 'kolase')),
    '{}', coalesce(p->>'ukuran', '4R'), case when p->>'orientasi' = 'lanskap' then 'lanskap' else 'potret' end, (p->>'w')::int, (p->>'h')::int, p->>'bg',
    coalesce((p->>'atas')::boolean, false), p->'slots', false, 'review', v_uid, coalesce((select min(urutan) - 1 from kb_frame), 0))
  returning id into v_id;
  return v_id; end $$;

create or replace function public.kb_frame_saya() returns jsonb language sql security definer set search_path = public stable as
$$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nama', nama, 'status', status, 'aktif', aktif, 'catatan', catatan, 'dibuat', dibuat) order by dibuat desc), '[]'::jsonb)
   from kb_frame where pembuat = auth.uid() and auth.uid() is not null $$;

create or replace function public.kb_admin_frame_review(p_sandi text, p_id text, p_ok boolean, p_catatan text default null) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
  update kb_frame set status = case when p_ok then 'terbit' else 'tolak' end, aktif = p_ok, catatan = nullif(trim(coalesce(p_catatan, '')), ''), diubah = now() where id = p_id;
  return found; end $$;

create or replace function public.kb_admin_frame_semua(p_sandi text) returns jsonb language sql security definer set search_path = public, extensions stable as
$$ select case when kb_admin_ok(p_sandi) then jsonb_build_object(
  'frame', coalesce((select jsonb_agg(to_jsonb(f) || jsonb_build_object('pembuatEmail', (select c.email from kb_cust c where c.id = f.pembuat)) order by f.urutan, f.dibuat desc) from kb_frame f), '[]'::jsonb),
  'kategori', coalesce((select jsonb_agg(to_jsonb(k) || jsonb_build_object('jumlah', (select count(*) from kb_frame f where k.id = any(f.kategori))) order by k.nama) from kb_kategori k), '[]'::jsonb)) end $$;

revoke all on function public.kb_frame_ajukan(jsonb), public.kb_frame_saya() from public, anon;
grant execute on function public.kb_frame_ajukan(jsonb), public.kb_frame_saya() to authenticated;
grant execute on function public.kb_frame_daftar(), public.kb_admin_frame_review(text, text, boolean, text), public.kb_admin_frame_semua(text) to anon, authenticated;

-- Jasa custom frame: bayar QRIS dulu, lalu chat admin via WhatsApp.
alter table public.kb_bayar drop constraint if exists kb_bayar_produk_check;
alter table public.kb_bayar add constraint kb_bayar_produk_check check (produk in ('premium', 'custom', 'cetak', 'langganan', 'addon', 'jasa'));
