-- Jalankan sekali di SQL Editor Supabase untuk mengaktifkan menu Trafik web.
create table if not exists public.kb_traffic (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor uuid not null,
  path text not null
);
create index if not exists kb_traffic_time on public.kb_traffic(created_at);
create index if not exists kb_traffic_visitor_time on public.kb_traffic(visitor, created_at);
alter table public.kb_traffic enable row level security;

create or replace function public.kb_traffic_view(p_visitor uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_visitor is null or p_path is null or length(p_path) > 160
     or p_path !~ '^/[a-zA-Z0-9/_-]*$'
     or p_path ~ '^/(en/)?(admin|frame-builder)(/|$)' then return; end if;
  perform pg_advisory_xact_lock(hashtext(p_visitor::text));
  if (select count(*) from kb_traffic where visitor = p_visitor and created_at > now() - interval '1 minute') >= 30 then return; end if;
  if exists (select 1 from kb_traffic where visitor = p_visitor and path = p_path and created_at > now() - interval '5 seconds') then return; end if;
  insert into kb_traffic(visitor, path) values (p_visitor, p_path);
end $$;

create or replace function public.kb_admin_trafik(p_sandi text, p_dari timestamptz, p_sampai timestamptz)
returns jsonb language plpgsql security definer set search_path = public, extensions stable as $$
declare result jsonb;
begin
  if kb_admin_ok(p_sandi) is not true then return null; end if;
  if p_dari is null or p_sampai is null or p_sampai <= p_dari
     or p_sampai - p_dari > interval '367 days' then return null; end if;
  with visits as (
    select * from kb_traffic where created_at >= p_dari and created_at < p_sampai
  ), daily as (
    select (created_at at time zone 'Asia/Jakarta')::date as "day",
           count(*) as views, count(distinct visitor) as visitors
    from visits group by 1
  ), hourly as (
    select extract(hour from created_at at time zone 'Asia/Jakarta')::int as hour,
           count(*) as views, count(distinct visitor) as visitors
    from visits
    where (p_dari at time zone 'Asia/Jakarta')::date =
          ((p_sampai - interval '1 microsecond') at time zone 'Asia/Jakarta')::date
    group by 1
  ), pages as (
    select path, count(*) as views from visits group by path order by views desc, path limit 30
  )
  select jsonb_build_object(
    'views', (select count(*) from visits),
    'visitors', (select count(distinct visitor) from visits),
    'daily', coalesce((select jsonb_agg(to_jsonb(daily) order by daily."day") from daily), '[]'::jsonb),
    'hourly', coalesce((select jsonb_agg(to_jsonb(hourly) order by hour) from hourly), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(to_jsonb(pages) order by views desc, path) from pages), '[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on public.kb_traffic from anon, authenticated;
revoke all on function public.kb_traffic_view(uuid, text) from public;
revoke all on function public.kb_admin_trafik(text, timestamptz, timestamptz) from public;
grant execute on function public.kb_traffic_view(uuid, text) to anon, authenticated;
grant execute on function public.kb_admin_trafik(text, timestamptz, timestamptz) to anon, authenticated;
