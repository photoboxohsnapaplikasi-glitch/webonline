-- Upload template 4 langkah: deskripsi dan tag opsional untuk frame yang diajukan publik.
alter table public.kb_frame add column if not exists deskripsi text;
alter table public.kb_frame add column if not exists tag text[] not null default '{}';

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
  insert into kb_frame (nama, jenis, kategori, ukuran, orientasi, w, h, bg, atas, slots, aktif, status, pembuat, urutan, deskripsi, tag)
  values (trim(p->>'nama'), array(select x from jsonb_array_elements_text(coalesce(p->'jenis', '[]')) x where x in ('memanjang', 'kartu', 'kolase')),
    '{}', coalesce(p->>'ukuran', '4R'), case when p->>'orientasi' = 'lanskap' then 'lanskap' else 'potret' end, (p->>'w')::int, (p->>'h')::int, p->>'bg',
    coalesce((p->>'atas')::boolean, false), p->'slots', false, 'review', v_uid, coalesce((select min(urutan) - 1 from kb_frame), 0),
    nullif(left(trim(coalesce(p->>'deskripsi', '')), 300), ''),
    array(select distinct left(lower(trim(x)), 24) from jsonb_array_elements_text(case when jsonb_typeof(p->'tag') = 'array' then p->'tag' else '[]' end) x where trim(x) <> '' limit 8))
  returning id into v_id;
  return v_id; end $$;

revoke all on function public.kb_frame_ajukan(jsonb) from public, anon;
grant execute on function public.kb_frame_ajukan(jsonb) to authenticated;
