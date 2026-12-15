-- Email otomatis lewat Resend: kode premium/custom + invoice, invoice cetak, dan link softfile. Jalankan sesudah skema-bayar.sql.
create table if not exists public.kb_email (id int primary key default 1 check (id = 1), aktif boolean not null default false, api_key text,
  pengirim text not null default 'Oh Snap Photobox <halo@ohsnap.id>', balas text, diubah timestamptz not null default now());
insert into public.kb_email (id) values (1) on conflict (id) do nothing;
create table if not exists public.kb_email_log (kunci text primary key, dikirim timestamptz not null default now(), ke text, jenis text, ok boolean, info text);
create index if not exists kb_email_log_dikirim on public.kb_email_log (dikirim desc);
alter table public.kb_email enable row level security;
alter table public.kb_email_log enable row level security;
revoke all on public.kb_email, public.kb_email_log from anon, authenticated;
grant all on public.kb_email, public.kb_email_log to service_role;

create or replace function public.kb_admin_email(p_sandi text) returns jsonb language sql security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then (select jsonb_build_object('aktif', aktif, 'pengirim', pengirim, 'balas', balas, 'diubah', diubah,
  'api_key', case when api_key is null then null else '••••' || right(api_key, 4) end,
  'log', coalesce((select jsonb_agg(to_jsonb(l) order by l.dikirim desc) from (select * from kb_email_log order by dikirim desc limit 30) l), '[]'::jsonb)) from kb_email where id = 1) end $$;

create or replace function public.kb_admin_email_simpan(p_sandi text, p jsonb) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
update kb_email set aktif = coalesce((p->>'aktif')::boolean, aktif), api_key = coalesce(nullif(trim(p->>'api_key'), ''), api_key),
  pengirim = coalesce(nullif(left(trim(p->>'pengirim'), 120), ''), pengirim), balas = case when p ? 'balas' then nullif(left(trim(p->>'balas'), 120), '') else balas end,
  diubah = now() where id = 1;
return true; end $$;

grant execute on function public.kb_admin_email(text), public.kb_admin_email_simpan(text, jsonb) to anon, authenticated;
grant execute on function public.kb_admin_ok(text) to service_role;
