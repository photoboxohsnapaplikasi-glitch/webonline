-- Pajang foto customer: masuk antrean 'pajang', tampil publik (kind 'sorotan') setelah disetujui admin.
alter table public.kb_items drop constraint if exists kb_items_kind_check;
alter table public.kb_items add constraint kb_items_kind_check check (kind in ('surat','kaset','radio','sorotan','masukan','rakit','pajang'));
drop policy if exists kb_insert on public.kb_items;
create policy kb_insert on public.kb_items for insert to anon, authenticated with check (char_length(id) between 8 and 40 and kind <> 'sorotan');

create or replace function public.kb_admin_pajang(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'status', case when i.kind = 'sorotan' then 'tayang' else 'baru' end, 'data', i.data, 'dibuat', i.created_at) order by i.created_at desc)
  from (select * from kb_items where kind in ('pajang', 'sorotan') order by created_at desc limit 300) i), '[]'::jsonb) end $$;

create or replace function public.kb_admin_pajang_atur(p_sandi text, p_id text, p_aksi text) returns boolean language plpgsql security definer set search_path = public as
$$ begin
  if not kb_admin_ok(p_sandi) then return false; end if;
  if p_aksi = 'terima' then update kb_items set kind = 'sorotan' where id = p_id and kind = 'pajang';
  elsif p_aksi = 'turunkan' then update kb_items set kind = 'pajang' where id = p_id and kind = 'sorotan';
  elsif p_aksi = 'hapus' then delete from kb_items where id = p_id and kind in ('pajang', 'sorotan');
  else return false; end if;
  return found;
end $$;

revoke all on function public.kb_admin_pajang(text), public.kb_admin_pajang_atur(text, text, text) from public;
grant execute on function public.kb_admin_pajang(text), public.kb_admin_pajang_atur(text, text, text) to anon, authenticated;
