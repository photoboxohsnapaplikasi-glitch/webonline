-- Backend admin: pesanan cetak (dengan foto), log aktivitas, dan nominal kode premium. Jalankan setelah skema-frame.sql.
create table if not exists public.kb_pesanan (
  no text primary key, dibuat timestamptz not null default now(), nama text not null, hp text not null,
  cabang text not null, tgl date, jml int not null default 1, total int not null default 0,
  status text not null default 'baru' check (status in ('baru','lunas','dicetak','diambil','batal')),
  catatan text, foto text, perangkat text);
create index if not exists kb_pesanan_dibuat on public.kb_pesanan (dibuat desc);
create table if not exists public.kb_log (id bigserial primary key, waktu timestamptz not null default now(), jenis text not null, perangkat text);
create index if not exists kb_log_waktu on public.kb_log (waktu desc);
alter table public.kb_kode add column if not exists nominal int not null default 0;
alter table public.kb_pesanan enable row level security;
alter table public.kb_log enable row level security;
-- Tanpa policy: hanya lewat fungsi di bawah.

create or replace function public.kb_pesan_buat(p jsonb, p_foto text) returns jsonb language plpgsql security definer set search_path = public, extensions as
$$ declare n text; j int; h int; begin
  if p_foto is null or not (left(p_foto, 11) = 'data:image/' or p_foto ~ '^e2:cetak/[0-9]{4}-[0-9]{2}/[a-z0-9]{12}\.(png|jpg)$') or length(p_foto) > 6000000 then return null; end if;
  if char_length(coalesce(p->>'nama','')) < 1 or char_length(coalesce(p->>'hp','')) < 8 or char_length(coalesce(p->>'cabang','')) < 1 then return null; end if;
  if (select count(*) from kb_pesanan where perangkat = p->>'perangkat' and dibuat > now() - interval '1 hour') >= 10 then return null; end if;
  j := greatest(1, least(50, coalesce((p->>'jml')::int, 1)));
  h := coalesce((select (data->>'hargaCetak')::int from kb_setelan where id = 1), 15000);
  n := 'OS-' || upper(substr(translate(encode(gen_random_bytes(6), 'base64'), '+/=O0Il', 'XYZQ8JK'), 1, 6));
  insert into kb_pesanan (no, nama, hp, cabang, tgl, jml, total, catatan, foto, perangkat)
  values (n, left(p->>'nama', 60), left(p->>'hp', 20), left(p->>'cabang', 60), nullif(p->>'tgl','')::date, j, j * h, left(p->>'catatan', 200), p_foto, left(p->>'perangkat', 40));
  return jsonb_build_object('no', n, 'total', j * h); end $$;

create or replace function public.kb_pesan_status(p_no text, p_hp text) returns text language sql security definer set search_path = public stable as
$$ select status from kb_pesanan where no = upper(trim(p_no)) and regexp_replace(hp, '\D', '', 'g') = regexp_replace(p_hp, '\D', '', 'g') $$;

create or replace function public.kb_catat(p_jenis text, p_perangkat text) returns void language plpgsql security definer set search_path = public as
$$ begin if p_jenis in ('sesi','unduh','unduh_pro','gif','live','bagikan','cetak') then
  insert into kb_log (jenis, perangkat) values (p_jenis, left(p_perangkat, 40)); end if; end $$;

create or replace function public.kb_admin_pesanan(p_sandi text, p_dari timestamptz, p_sampai timestamptz) returns jsonb language sql security definer set search_path = public, extensions stable as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(to_jsonb(x) - 'foto' - 'perangkat' order by x.dibuat desc) from kb_pesanan x where x.dibuat >= p_dari and x.dibuat < p_sampai), '[]'::jsonb) end $$;
create or replace function public.kb_admin_foto(p_sandi text, p_no text) returns text language sql security definer set search_path = public, extensions stable as
$$ select foto from kb_pesanan where kb_admin_ok(p_sandi) and no = p_no $$;
create or replace function public.kb_admin_pesanan_ubah(p_sandi text, p_no text, p_status text) returns boolean language plpgsql security definer set search_path = public, extensions as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
  if p_status = 'hapus' then delete from kb_pesanan where no = p_no; else update kb_pesanan set status = p_status where no = p_no; end if; return found; end $$;

create or replace function public.kb_admin_statistik(p_sandi text, p_dari timestamptz, p_sampai timestamptz) returns jsonb language sql security definer set search_path = public, extensions stable as
$$ select case when kb_admin_ok(p_sandi) then jsonb_build_object(
  'log', coalesce((select jsonb_object_agg(jenis, n) from (select jenis, count(*) n from kb_log where waktu >= p_dari and waktu < p_sampai group by jenis) a), '{}'::jsonb),
  'harian', coalesce((select jsonb_agg(jsonb_build_object('t', t, 'sesi', s, 'cetak', c, 'premium', pr) order by t) from (
     select (d at time zone 'Asia/Jakarta')::date t,
       (select count(*) from kb_log where jenis = 'sesi' and waktu >= d and waktu < d + interval '1 day') s,
       (select coalesce(sum(total),0) from kb_pesanan where status in ('lunas','dicetak','diambil') and dibuat >= d and dibuat < d + interval '1 day') c,
       (select coalesce(sum(nominal),0) from kb_kode where dibuat >= d and dibuat < d + interval '1 day') pr
     from generate_series(date_trunc('day', p_dari at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta', p_sampai - interval '1 second', interval '1 day') d) b), '[]'::jsonb),
  'premium', (select jsonb_build_object('n', count(*), 'rp', coalesce(sum(nominal),0)) from kb_kode where dibuat >= p_dari and dibuat < p_sampai),
  'kodeAktif', (select count(*) from kb_kode where aktif)) end $$;

create or replace function public.kb_admin_kode_buat(p_sandi text, p_catatan text, p_nominal int) returns text language plpgsql security definer set search_path = public, extensions as
$$ declare k text; begin if not kb_admin_ok(p_sandi) then return null; end if;
k := 'KB-' || upper(substr(translate(encode(gen_random_bytes(9), 'base64'), '+/=O0Il', 'XYZQ8JK'), 1, 8));
insert into kb_kode (kode, catatan, nominal) values (k, left(p_catatan, 80), greatest(0, coalesce(p_nominal, 0))); return k; end $$;

grant execute on function public.kb_pesan_buat(jsonb, text), public.kb_pesan_status(text, text), public.kb_catat(text, text),
  public.kb_admin_pesanan(text, timestamptz, timestamptz), public.kb_admin_foto(text, text), public.kb_admin_pesanan_ubah(text, text, text),
  public.kb_admin_statistik(text, timestamptz, timestamptz), public.kb_admin_kode_buat(text, text, int) to anon, authenticated;
