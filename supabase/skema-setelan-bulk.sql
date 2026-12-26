-- Jalankan di SQL Editor setelah skema-frame.sql. Pengaturan hanya menyimpan
-- metadata dan URL gambar, sedangkan gambar tetap berada di Storage.
create or replace function public.kb_admin_setelan(p_sandi text, p_data jsonb)
returns boolean
language plpgsql security definer set search_path = public, extensions
as $$
begin
  if kb_admin_ok(p_sandi) is not true
     or jsonb_typeof(p_data) is distinct from 'object'
     or pg_column_size(p_data) > 262144 then
    return false;
  end if;
  update kb_setelan set data = p_data where id = 1;
  return found;
end;
$$;
