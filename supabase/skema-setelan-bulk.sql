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

-- Tambahkan background tanpa menimpa pengaturan lain atau menduplikasi
-- item ketika koneksi putus setelah penyimpanan berhasil.
create or replace function public.kb_admin_latar_tambah(
  p_sandi text, p_items jsonb, p_defaults jsonb
) returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare
  config jsonb;
  session_config jsonb;
  backgrounds jsonb;
  item jsonb;
begin
  if kb_admin_ok(p_sandi) is not true then return jsonb_build_object('error', 'AUTH'); end if;
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_typeof(p_defaults) is distinct from 'array'
     or pg_column_size(p_items) + pg_column_size(p_defaults) > 262144 then
    return jsonb_build_object('error', 'INVALID');
  end if;

  select data into config from kb_setelan where id = 1 for update;
  if not found then return jsonb_build_object('error', 'SETTINGS'); end if;
  session_config := coalesce(config->'sesi', '{}'::jsonb);
  backgrounds := coalesce(session_config->'latar', p_defaults);

  for item in select value from jsonb_array_elements(p_items) loop
    if coalesce(item->>'id', '') !~ '^u[a-z0-9]{1,39}$'
       or length(coalesce(item->>'name', '')) not between 1 and 30
       or coalesce(item->>'url', '') !~ '^https://[^[:space:]]+$'
       or length(item->>'url') > 4096 then
      return jsonb_build_object('error', 'INVALID');
    end if;
    if not backgrounds @> jsonb_build_array(jsonb_build_object('id', item->>'id')) then
      backgrounds := backgrounds || jsonb_build_array(item);
    end if;
  end loop;

  session_config := jsonb_set(session_config, '{latar}', backgrounds);
  config := jsonb_set(config, '{sesi}', session_config);
  if pg_column_size(config) > 262144 then return jsonb_build_object('error', 'LIMIT'); end if;
  update kb_setelan set data = config where id = 1;
  return jsonb_build_object('latar', backgrounds);
end;
$$;
revoke all on function public.kb_admin_latar_tambah(text, jsonb, jsonb) from public;
grant execute on function public.kb_admin_latar_tambah(text, jsonb, jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
