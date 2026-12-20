-- Customer yang login Google (Supabase Auth). Jalankan setelah skema-frame.sql dan skema-bayar.sql.
create table if not exists public.kb_cust (
  id uuid primary key references auth.users on delete cascade,
  email text, nama text, foto text, perangkat text,
  dibuat timestamptz not null default now(),
  terakhir timestamptz not null default now(),
  sesi int not null default 0
);
alter table public.kb_cust enable row level security;
-- Tanpa policy: hanya bisa diakses lewat fungsi di bawah.

create or replace function public.kb_cust_sinkron(p_perangkat text, p_sesi boolean default false) returns boolean
language plpgsql security definer set search_path = public as
$$ declare u uuid := auth.uid(); m jsonb := coalesce(auth.jwt()->'user_metadata', '{}'::jsonb); n int := case when p_sesi then 1 else 0 end;
begin if u is null then return false; end if;
insert into kb_cust (id, email, nama, foto, perangkat, sesi)
values (u, auth.jwt()->>'email', left(coalesce(m->>'full_name', m->>'name'), 80), left(m->>'avatar_url', 500), nullif(left(coalesce(p_perangkat, ''), 40), ''), n)
on conflict (id) do update set email = excluded.email, nama = coalesce(excluded.nama, kb_cust.nama), foto = coalesce(excluded.foto, kb_cust.foto),
  perangkat = coalesce(excluded.perangkat, kb_cust.perangkat), terakhir = now(), sesi = kb_cust.sesi + n;
return true; end $$;

create or replace function public.kb_admin_cust(p_sandi text) returns jsonb language sql security definer set search_path = public stable as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(x order by x.terakhir desc) from (
  select c.id, c.email, c.nama, c.foto, c.dibuat, c.terakhir, c.sesi,
    (exists (select 1 from kb_kode k where k.aktif and k.perangkat is not null and k.perangkat = c.perangkat)
      or exists (select 1 from kb_bayar b where b.status = 'lunas' and b.produk in ('premium', 'custom') and lower(b.email) = lower(c.email))) as premium,
    (select coalesce(sum(b.nominal), 0) from kb_bayar b where b.status = 'lunas' and lower(b.email) = lower(c.email)) as belanja
  from kb_cust c order by c.terakhir desc limit 2000) x), '[]'::jsonb) end $$;

revoke all on function public.kb_cust_sinkron(text, boolean) from public, anon;
grant execute on function public.kb_cust_sinkron(text, boolean) to authenticated;
grant execute on function public.kb_admin_cust(text) to anon, authenticated;

-- Login: foto yang disimpan sebelum login (perangkat sama) ikut masuk Gallery akun.
create or replace function public.kb_cust_sinkron(p_perangkat text, p_sesi boolean default false)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); m jsonb := coalesce(auth.jwt()->'user_metadata', '{}'::jsonb); n int := case when p_sesi then 1 else 0 end;
begin if u is null then return false; end if;
insert into kb_cust (id, email, nama, foto, perangkat, sesi)
values (u, auth.jwt()->>'email', left(coalesce(m->>'full_name', m->>'name'), 80), left(m->>'avatar_url', 500), nullif(left(coalesce(p_perangkat, ''), 40), ''), n)
on conflict (id) do update set email = excluded.email, nama = coalesce(excluded.nama, kb_cust.nama), foto = coalesce(excluded.foto, kb_cust.foto),
  perangkat = coalesce(excluded.perangkat, kb_cust.perangkat), terakhir = now(), sesi = kb_cust.sesi + n;
if length(coalesce(p_perangkat, '')) >= 8 then
  update kb_galeri set akun = u where akun is null and perangkat = p_perangkat and kadaluarsa > now();
end if;
return true; end $$;
