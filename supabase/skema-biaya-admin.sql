-- Jalankan sekali setelah skema-backend.sql dan skema-bayar.sql, sebelum deploy fungsi bayar.
begin;

-- Tarif terpisah dari data agar penyimpanan menu admin lain tidak menimpa tarif.
alter table public.kb_setelan add column if not exists biaya_admin int not null default 0 check (biaya_admin >= 0);
-- nominal dan total selalu mencakup biaya. Invoice lama tetap bernilai sama.
alter table public.kb_bayar add column if not exists biaya_admin int not null default 0 check (biaya_admin >= 0 and biaya_admin < nominal);
alter table public.kb_pesanan add column if not exists biaya_admin int not null default 0 check (biaya_admin >= 0 and biaya_admin <= total);

create or replace function public.kb_setelan_publik() returns jsonb language sql security definer set search_path = public stable as
$$ select data || jsonb_build_object('siap', sandi is not null, 'biayaAdmin', biaya_admin,
  'doku', coalesce((select aktif and client_id is not null and rahasia is not null from kb_doku where id = 1), false)) from kb_setelan where id = 1 $$;

-- Hanya fungsi bayar yang sudah mendukung biaya admin bisa mengaktifkan tarif.
create or replace function public.kb_admin_biaya(p_sandi text, p_biaya int) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if kb_admin_ok(p_sandi) is not true or p_biaya is null or p_biaya < 0 then return false; end if;
  update kb_setelan set biaya_admin = p_biaya where id = 1;
  return found;
end $$;
revoke all on function public.kb_admin_biaya(text, int) from public, anon, authenticated;
grant execute on function public.kb_admin_biaya(text, int) to service_role;

create or replace function public.kb_bayar_cek(p_inv text, p_perangkat text) returns jsonb language sql security definer set search_path = public stable as
$$ select jsonb_build_object('inv', inv, 'produk', produk, 'ref', ref, 'nominal', nominal, 'biayaAdmin', biaya_admin,
  'status', status, 'dibayar', dibayar, 'kode', case when status = 'lunas' and perangkat = p_perangkat then kode end)
  from kb_bayar where inv = p_inv $$;

-- Kunci harga cetak saat pesanan dibuat, termasuk untuk QRIS manual.
create or replace function public.kb_pesan_buat(p jsonb, p_foto text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare n text; j int; h int; biaya int; subtotal bigint;
begin
  if p_foto is null or not (left(p_foto, 11) = 'data:image/' or p_foto ~ '^e2:cetak/[0-9]{4}-[0-9]{2}/[a-z0-9]{12}\.(png|jpg)$') or length(p_foto) > 6000000 then return null; end if;
  if char_length(coalesce(p->>'nama','')) < 1 or char_length(coalesce(p->>'hp','')) < 8 or char_length(coalesce(p->>'cabang','')) < 1 then return null; end if;
  if (select count(*) from kb_pesanan where perangkat = p->>'perangkat' and dibuat > now() - interval '1 hour') >= 10 then return null; end if;
  j := greatest(1, least(50, coalesce((p->>'jml')::int, 1)));
  select coalesce((data->>'hargaCetak')::int, 15000), biaya_admin into strict h, biaya from kb_setelan where id = 1;
  subtotal := j::bigint * h;
  if subtotal < 1 or subtotal + biaya > 2147483647 then return jsonb_build_object('error', 'nominal'); end if;
  if coalesce((p->>'biayaAdmin')::int, 0) <> biaya or (p->>'hargaCetak')::int <> h then
    return jsonb_build_object('error', 'harga', 'hargaCetak', h, 'biayaAdmin', biaya);
  end if;
  n := 'OS-' || upper(substr(translate(encode(gen_random_bytes(6), 'base64'), '+/=O0Il', 'XYZQ8JK'), 1, 6));
  insert into kb_pesanan (no, nama, hp, cabang, tgl, jml, total, biaya_admin, catatan, foto, perangkat)
  values (n, left(p->>'nama', 60), left(p->>'hp', 20), left(p->>'cabang', 60), nullif(p->>'tgl','')::date,
    j, subtotal + biaya, biaya, left(p->>'catatan', 200), p_foto, left(p->>'perangkat', 40));
  return jsonb_build_object('no', n, 'total', subtotal + biaya, 'biayaAdmin', biaya);
end $$;

notify pgrst, 'reload schema';
commit;
