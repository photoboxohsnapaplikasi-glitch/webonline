-- Jasa custom frame: pilih paket, isi brief, bayar QRIS, admin kirim frame jadi ke akun pembeli, pembeli bisa minta revisi.
-- Jalankan sesudah skema-paket.sql dan skema-frame-publik.sql.
create table if not exists public.kb_jasa (
  id text primary key default 'J' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 7)),
  dibuat timestamptz not null default now(), diubah timestamptz not null default now(),
  akun uuid not null, nama text not null, email text, hp text,
  paket text not null, paket_nama text, nominal int not null default 0, revisi_max int not null default 1, hari int not null default 3,
  brief jsonb not null default '{}'::jsonb,
  status text not null default 'menunggu_bayar' check (status in ('menunggu_bayar', 'baru', 'dikerjakan', 'revisi', 'selesai', 'batal')),
  inv text, revisi jsonb not null default '[]'::jsonb, hasil jsonb, catatan_admin text);
create index if not exists kb_jasa_akun on public.kb_jasa (akun, dibuat desc);
create index if not exists kb_jasa_dibuat on public.kb_jasa (dibuat desc);
alter table public.kb_jasa enable row level security;
revoke all on public.kb_jasa from anon, authenticated;
grant all on public.kb_jasa to service_role;

-- Paket jasa dari backend (setelan.jasa), dengan cadangan bawaan.
create or replace function public.kb_jasa_paket() returns jsonb language sql stable security definer set search_path = public as
$$ select case when jsonb_typeof(data->'jasa') = 'array' and jsonb_array_length(data->'jasa') > 0 then data->'jasa' else
  '[{"id":"basic","nama":"Basic","harga":25000,"revisi":1,"hari":3,"ket":"1 desain frame sesuai brief"},{"id":"plus","nama":"Plus","harga":45000,"revisi":3,"hari":1,"ket":"Prioritas, jadi lebih cepat"}]'::jsonb end
  from kb_setelan where id = 1 $$;

create or replace function public.kb_jasa_buat(p jsonb) returns text language plpgsql security definer set search_path = public as
$$ declare v_uid uuid := auth.uid(); k jsonb; v_id text; r jsonb; begin
  if v_uid is null then raise exception 'login'; end if;
  if pg_column_size(p) > 20000 then raise exception 'data'; end if;
  select x into k from jsonb_array_elements(kb_jasa_paket()) x where x->>'id' = p->>'paket';
  if k is null or coalesce((k->>'harga')::numeric, 0) < 1 then raise exception 'paket'; end if;
  if char_length(coalesce(trim(p->>'tema'), '')) not between 2 and 120 then raise exception 'tema'; end if;
  if (select count(*) from kb_jasa where akun = v_uid and status = 'menunggu_bayar' and dibuat > now() - interval '1 day') >= 8 then raise exception 'antre'; end if;
  select coalesce(jsonb_agg(u), '[]'::jsonb) into r from (select u from jsonb_array_elements_text(case when jsonb_typeof(p->'ref') = 'array' then p->'ref' else '[]'::jsonb end) u
    where u like 'https://phbvqsxoktrrgkuwnopy.supabase.co/storage/v1/object/public/%' limit 3) t;
  insert into kb_jasa (akun, nama, email, hp, paket, paket_nama, nominal, revisi_max, hari, brief)
  values (v_uid, left(coalesce(nullif(trim(p->>'nama'), ''), 'Pembeli'), 60), (select email from auth.users where id = v_uid), left(regexp_replace(coalesce(p->>'hp', ''), '\D', '', 'g'), 16),
    k->>'id', left(k->>'nama', 40), round((k->>'harga')::numeric)::int, greatest(0, coalesce((k->>'revisi')::int, 1)), greatest(1, coalesce((k->>'hari')::int, 3)),
    jsonb_build_object('tema', left(trim(p->>'tema'), 120), 'teks', left(coalesce(trim(p->>'teks'), ''), 120), 'warna', left(coalesce(trim(p->>'warna'), ''), 80),
      'jenis', case when p->>'jenis' in ('memanjang', 'kartu') then p->>'jenis' else 'memanjang' end, 'catatan', left(coalesce(trim(p->>'catatan'), ''), 800), 'ref', r))
  returning id into v_id;
  return v_id; end $$;

create or replace function public.kb_jasa_saya() returns jsonb language sql stable security definer set search_path = public as
$$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'dibuat', dibuat, 'diubah', diubah, 'paket', paket_nama, 'nominal', nominal, 'status', status, 'hari', hari,
  'revisi_max', revisi_max, 'revisi', revisi, 'brief', brief, 'hasil', hasil, 'catatan', catatan_admin) order by dibuat desc), '[]'::jsonb)
  from kb_jasa where akun = auth.uid() and auth.uid() is not null and status <> 'menunggu_bayar' $$;

create or replace function public.kb_jasa_revisi(p_id text, p_catatan text) returns jsonb language plpgsql security definer set search_path = public as
$$ declare j kb_jasa; begin
  select * into j from kb_jasa where id = p_id and akun = auth.uid() and auth.uid() is not null for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Pesanan nggak ketemu'); end if;
  if j.status <> 'selesai' then return jsonb_build_object('ok', false, 'error', 'Revisi bisa diminta setelah frame dikirim'); end if;
  if jsonb_array_length(j.revisi) >= j.revisi_max then return jsonb_build_object('ok', false, 'error', 'Jatah revisi udah habis'); end if;
  if char_length(coalesce(trim(p_catatan), '')) < 3 then return jsonb_build_object('ok', false, 'error', 'Tulis dulu bagian yang mau diubah'); end if;
  update kb_jasa set status = 'revisi', diubah = now(), revisi = revisi || jsonb_build_array(jsonb_build_object('t', now(), 'catatan', left(trim(p_catatan), 600))) where id = p_id;
  return jsonb_build_object('ok', true); end $$;

create or replace function public.kb_admin_jasa(p_sandi text) returns jsonb language sql stable security definer set search_path = public as
$$ select case when kb_admin_ok(p_sandi) then coalesce((select jsonb_agg(to_jsonb(j) - 'akun' order by j.dibuat desc)
  from (select * from kb_jasa where status <> 'menunggu_bayar' order by dibuat desc limit 300) j), '[]'::jsonb) end $$;

create or replace function public.kb_admin_jasa_ubah(p_sandi text, p_id text, p_status text, p_catatan text default null) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) or p_status not in ('baru', 'dikerjakan', 'revisi', 'selesai', 'batal') then return false; end if;
  update kb_jasa set status = p_status, catatan_admin = coalesce(nullif(trim(coalesce(p_catatan, '')), ''), catatan_admin), diubah = now() where id = p_id and status <> 'menunggu_bayar';
  return found; end $$;

create or replace function public.kb_admin_jasa_kirim(p_sandi text, p_id text, p_hasil jsonb) returns boolean language plpgsql security definer set search_path = public as
$$ begin if not kb_admin_ok(p_sandi) then return false; end if;
  if pg_column_size(p_hasil) > 100000 or jsonb_typeof(p_hasil->'slots') <> 'array' or jsonb_array_length(p_hasil->'slots') not between 1 and 30 then return false; end if;
  if coalesce(p_hasil->>'url', '') not like 'https://phbvqsxoktrrgkuwnopy.supabase.co/storage/v1/object/public/%' then return false; end if;
  update kb_jasa set hasil = jsonb_build_object('nama', left(coalesce(nullif(trim(p_hasil->>'nama'), ''), 'Frame custom'), 30), 'url', p_hasil->>'url', 'w', (p_hasil->>'w')::int, 'h', (p_hasil->>'h')::int,
      'slots', p_hasil->'slots', 'atas', coalesce((p_hasil->>'atas')::boolean, false), 'ukuran', coalesce(p_hasil->>'ukuran', '2R'), 'v', extract(epoch from now())::bigint),
    status = 'selesai', diubah = now() where id = p_id and status not in ('menunggu_bayar', 'batal');
  return found; end $$;

-- Lunas: pesanan jasa pindah ke antrean admin.
create or replace function public.kb_bayar_lunas(p_inv text, p_nominal int, p_info jsonb) returns jsonb language plpgsql security definer set search_path = public, extensions as
$$ declare b kb_bayar; k text; a jsonb; begin
  select * into b from kb_bayar where inv = p_inv for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'invoice tidak dikenal'); end if;
  if b.status = 'lunas' then return jsonb_build_object('ok', true, 'ulang', true); end if;
  if p_nominal <> b.nominal then return jsonb_build_object('ok', false, 'error', 'nominal tidak cocok'); end if;
  if b.produk in ('premium','custom') then
    k := 'KB-' || upper(substr(translate(encode(gen_random_bytes(9), 'base64'), '+/=O0Il', 'XYZQ8JK'), 1, 8));
    insert into kb_kode (kode, catatan, nominal, perangkat, dipakai) values (k, left('DOKU ' || b.produk || ' ' || b.inv || ' ' || b.nama, 80), b.nominal, b.perangkat, now());
  elsif b.produk = 'cetak' then
    update kb_pesanan set status = 'lunas' where no = b.ref and status = 'baru';
  elsif b.produk = 'langganan' and b.akun is not null then
    perform kb_paket_aktifkan(b.akun, coalesce(nullif(b.ref, ''), 'premium'), (kb_paket_cfg()->>'hari')::int);
  elsif b.produk = 'addon' and b.akun is not null then
    select x into a from jsonb_array_elements(kb_paket_cfg()->'addon') x where x->>'id' = b.ref;
    update kb_langganan set bonus = bonus + greatest(0, coalesce((a->>'livegif')::int, 0)), diubah = now() where akun = b.akun;
  elsif b.produk = 'jasa' then
    update kb_jasa set status = 'baru', inv = b.inv, nama = b.nama, email = b.email, hp = b.hp, diubah = now() where id = b.ref and status = 'menunggu_bayar';
  end if;
  update kb_bayar set status = 'lunas', dibayar = now(), kode = k, info = p_info where inv = p_inv;
  return jsonb_build_object('ok', true); end $$;

revoke all on function public.kb_bayar_lunas(text, int, jsonb) from public, anon, authenticated;
grant execute on function public.kb_bayar_lunas(text, int, jsonb) to service_role;
revoke all on function public.kb_jasa_buat(jsonb), public.kb_jasa_saya(), public.kb_jasa_revisi(text, text) from public, anon;
grant execute on function public.kb_jasa_buat(jsonb), public.kb_jasa_saya(), public.kb_jasa_revisi(text, text) to authenticated;
grant execute on function public.kb_jasa_paket(), public.kb_admin_jasa(text), public.kb_admin_jasa_ubah(text, text, text, text), public.kb_admin_jasa_kirim(text, text, jsonb) to anon, authenticated, service_role;
