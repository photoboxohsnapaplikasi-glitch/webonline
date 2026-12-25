-- Jalankan setelah skema-paket.sql. Dua unduhan lengkap gratis per akun Google, berlaku seumur akun.
create table if not exists public.kb_hd_gratis (
  akun uuid primary key references auth.users(id) on delete cascade,
  pakai int not null default 0 check (pakai between 0 and 2),
  diubah timestamptz not null default now()
);
alter table public.kb_hd_gratis enable row level security;

create or replace function public.kb_hd_gratis_status() returns jsonb
language plpgsql stable security definer set search_path = public as
$$ declare u uuid := auth.uid(); n int; begin
  if u is null then return jsonb_build_object('login', false, 'sisa', 0); end if;
  select pakai into n from kb_hd_gratis where akun = u;
  return jsonb_build_object('login', true, 'batas', 2, 'pakai', coalesce(n, 0), 'sisa', 2 - coalesce(n, 0));
end $$;

create or replace function public.kb_hd_gratis_pakai() returns jsonb
language plpgsql security definer set search_path = public as
$$ declare u uuid := auth.uid(); n int; begin
  if u is null then return jsonb_build_object('ok', false, 'login', false); end if;
  if kb_paket_akun(u)->>'paket' <> 'free' then return jsonb_build_object('ok', false, 'paket', true); end if;
  insert into kb_hd_gratis (akun, pakai) values (u, 1)
  on conflict (akun) do update set pakai = kb_hd_gratis.pakai + 1, diubah = now()
    where kb_hd_gratis.pakai < 2
  returning pakai into n;
  if n is null then return jsonb_build_object('ok', false, 'sisa', 0); end if;
  return jsonb_build_object('ok', true, 'sisa', 2 - n);
end $$;

revoke all on public.kb_hd_gratis from public, anon, authenticated;
revoke all on function public.kb_hd_gratis_status(), public.kb_hd_gratis_pakai() from public, anon;
grant execute on function public.kb_hd_gratis_status(), public.kb_hd_gratis_pakai() to authenticated;
