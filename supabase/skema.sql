-- Skema KilasBooth. Jalankan sekali di Supabase > SQL Editor.
create table if not exists public.kb_items (
  id text primary key,
  kind text not null check (kind in ('surat','kaset','radio','sorotan','masukan','rakit')),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 60000),
  created_at timestamptz not null default now()
);
create index if not exists kb_items_kind_idx on public.kb_items (kind, created_at desc);
grant select, insert on public.kb_items to anon, authenticated;
alter table public.kb_items enable row level security;
drop policy if exists kb_insert on public.kb_items;
create policy kb_insert on public.kb_items for insert to anon, authenticated with check (char_length(id) between 8 and 40);
-- Hanya radio & sorotan yang boleh didaftar publik; surat/kaset dibuka lewat kb_get (perlu tahu id-nya).
drop policy if exists kb_select on public.kb_items;
create policy kb_select on public.kb_items for select to anon, authenticated using (kind in ('radio','sorotan'));
create or replace function public.kb_get(p_id text) returns jsonb language sql security definer set search_path = public stable as
$$ select jsonb_build_object('id', id, 'kind', kind, 'data', data, 'created_at', created_at) from public.kb_items where id = p_id and kind in ('surat','kaset','rakit') $$;
grant execute on function public.kb_get(text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kilas-media', 'kilas-media', true, 8388608, array['image/jpeg','image/png','image/webp','audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/wav'])
on conflict (id) do nothing;
drop policy if exists kb_media_insert on storage.objects;
create policy kb_media_insert on storage.objects for insert to anon, authenticated with check (bucket_id = 'kilas-media');
