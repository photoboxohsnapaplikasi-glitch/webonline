-- Masukan pengunjung + notifikasi ke WhatsApp admin (WhatsApp Cloud API). Jalankan sesudah skema.sql dan skema-frame.sql.
create table if not exists public.kb_wa (id int primary key default 1 check (id = 1), aktif boolean not null default false, phone_id text, token text, tujuan text,
  template text not null default 'masukan_baru', bahasa text not null default 'id', diubah timestamptz not null default now());
insert into public.kb_wa (id) values (1) on conflict (id) do nothing;
create table if not exists public.kb_wa_log (item_id text primary key, dikirim timestamptz not null default now(), ok boolean, info text);
alter table public.kb_wa enable row level security;
alter table public.kb_wa_log enable row level security;
revoke all on public.kb_wa, public.kb_wa_log from anon, authenticated;

create or replace function public.kb_wa_nomor(t text) returns text language sql immutable as
$$ select case when d like '0%' then '62' || substr(d, 2) when d like '8%' then '62' || d else d end from (select regexp_replace(coalesce(t, ''), '\D', '', 'g') d) x $$;

create or replace function public.kb_admin_wa(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then (select jsonb_build_object('aktif', aktif, 'phone_id', phone_id, 'token', token is not null, 'tujuan', tujuan, 'template', template, 'bahasa', bahasa, 'diubah', diubah,
  'terakhir', (select to_jsonb(l) from kb_wa_log l order by dikirim desc limit 1)) from kb_wa where id = 1) end $$;

create or replace function public.kb_admin_wa_simpan(p_sandi text, p jsonb) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
update kb_wa set aktif = coalesce((p->>'aktif')::boolean, aktif), phone_id = coalesce(nullif(regexp_replace(coalesce(p->>'phone_id', ''), '\D', '', 'g'), ''), phone_id),
  token = coalesce(nullif(trim(p->>'token'), ''), token), tujuan = coalesce(nullif(kb_wa_nomor(p->>'tujuan'), ''), tujuan),
  template = coalesce(nullif(trim(p->>'template'), ''), template), bahasa = coalesce(nullif(trim(p->>'bahasa'), ''), bahasa), diubah = now() where id = 1;
return true; end $$;

create or replace function public.kb_admin_masukan(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'data', i.data, 'dibuat', i.created_at, 'wa', l.ok, 'wa_info', l.info) order by i.created_at desc)
  from (select * from kb_items where kind = 'masukan' order by created_at desc limit 500) i left join kb_wa_log l on l.item_id = i.id), '[]'::jsonb) end $$;

create or replace function public.kb_admin_masukan_hapus(p_sandi text, p_id text) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if; delete from kb_items where id = p_id and kind = 'masukan'; delete from kb_wa_log where item_id = p_id; return found; end $$;

-- Hanya untuk fungsi server `wa`.
create or replace function public.kb_wa_cfg() returns jsonb language sql security definer set search_path = public stable as
$$ select to_jsonb(w) || jsonb_build_object('jatah', (select count(*) from kb_wa_log where dikirim > now() - interval '1 hour')) from kb_wa w where id = 1 $$;

revoke all on function public.kb_wa_cfg() from public, anon, authenticated;
grant execute on function public.kb_wa_cfg() to service_role;
grant all on public.kb_wa, public.kb_wa_log to service_role;
grant execute on function public.kb_admin_wa(text), public.kb_admin_wa_simpan(text, jsonb), public.kb_admin_masukan(text), public.kb_admin_masukan_hapus(text, text) to anon, authenticated;
