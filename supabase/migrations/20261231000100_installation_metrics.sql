-- Only the two guarded functions are exposed to PostgREST. Provision key hashes separately.
begin;
create schema if not exists x1_metrics;
revoke all on schema x1_metrics from public, anon, authenticated;
create table x1_metrics.keys (purpose text primary key, digest text not null);
create table x1_metrics.installs (
  id text primary key, platform text not null, version text not null,
  first_day date not null, last_day date not null
);
create table x1_metrics.activity (
  day date not null, id text references x1_metrics.installs on delete cascade,
  models text[] not null default '{}', yuri boolean not null, upgraded boolean not null,
  failed boolean not null, crashed boolean not null, startup integer,
  primary key(day,id)
);
create table x1_metrics.budget (bucket text primary key, day date not null, requests int not null);
alter table x1_metrics.keys enable row level security;
alter table x1_metrics.installs enable row level security;
alter table x1_metrics.activity enable row level security;
alter table x1_metrics.budget enable row level security;
create index last_seen_idx on x1_metrics.installs(last_day);
create index activity_install_idx on x1_metrics.activity(id,day);
create or replace function public.x1_report(secret text, bucket_id text, installation text, payload jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  if not exists (select 1 from x1_metrics.keys where purpose='write' and digest=encode(sha256(convert_to(secret,'UTF8')),'hex'))
    then raise insufficient_privilege; end if;
  if installation !~ '^[a-f0-9]{64}$' or bucket_id !~ '^[a-f0-9]{64}$' then raise invalid_parameter_value; end if;
  insert into x1_metrics.budget as b values(bucket_id,today,1)
    on conflict (bucket) do update set requests=b.requests+1 where b.requests<1000;
  if not found then return false; end if;
  insert into x1_metrics.installs as i values(installation,payload->>'platform',payload->>'version',today,today)
    on conflict(id) do update set version=excluded.version,last_day=today where i.platform=excluded.platform;
  if not found then return false; end if;
  insert into x1_metrics.activity as a values(today,installation,
    array(select jsonb_array_elements_text(payload->'models')), (payload->>'yuri')::boolean,
    (payload->>'upgraded')::boolean,(payload->>'failed')::boolean,(payload->>'crashed')::boolean,
    (payload->>'startup')::int)
    on conflict(day,id) do update set
      models=array(select distinct unnest(a.models || excluded.models)), yuri=a.yuri or excluded.yuri,
      upgraded=a.upgraded or excluded.upgraded, failed=a.failed or excluded.failed,
      crashed=a.crashed or excluded.crashed, startup=coalesce(a.startup,excluded.startup);
  delete from x1_metrics.budget where day<today;
  delete from x1_metrics.activity where day<today-89;
  delete from x1_metrics.installs where last_day<today-364;
  return true;
end $$;

create or replace function public.x1_overview(secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  if not exists (select 1 from x1_metrics.keys where purpose='read' and digest=encode(sha256(convert_to(secret,'UTF8')),'hex'))
    then raise insufficient_privilege; end if;
  return (with base as (select * from x1_metrics.installs where last_day>=today-364),
    recent as (select * from base where last_day>=today-29),
    usage as (select * from x1_metrics.activity where day>=today-29),
    trend as (select today-n as day from generate_series(0,29) as n),
    cohort as (select * from base where first_day between today-36 and today-7)
    select jsonb_build_object(
      'day',today, 'total',(select count(*) from base),
      'daily',(select count(*) from recent where last_day=today),
      'weekly',(select count(*) from recent where last_day>=today-6),
      'monthly',(select count(*) from recent),
      'newCount',(select count(*) from recent where first_day>=today-29),
      'platforms',(select jsonb_object_agg(platform,n) from (select platform,count(*) n from recent group by platform) p),
      'versions',(select jsonb_object_agg(platform||' '||version,n) from (select platform,version,count(*) n from recent group by platform,version) v),
      'models',(select jsonb_object_agg(model,n) from (select model,count(distinct id) n from usage cross join lateral unnest(models) as model group by model) m),
      'yuri',(select count(distinct id) from usage where yuri),
      'upgraded',(select count(distinct id) from usage where upgraded),
      'failed',(select count(distinct id) from usage where failed),
      'crashed',(select count(distinct id) from usage where crashed),
      'startup',(select percentile_disc(0.5) within group(order by startup) from usage),
      'cohort',(select count(*) from cohort),
      'returned',(select count(*) from cohort c where exists (select 1 from x1_metrics.activity a where a.id=c.id and a.day=c.first_day+7)),
      'trend',(select jsonb_agg(jsonb_build_object('day',t.day,'active',(select count(*) from usage a where a.day=t.day),
        'fresh',(select count(*) from recent r where r.first_day=t.day)) order by t.day) from trend t)
    ));
end $$;
revoke all on function public.x1_report(text,text,text,jsonb), public.x1_overview(text) from public, anon, authenticated;
grant execute on function public.x1_report(text,text,text,jsonb), public.x1_overview(text) to anon;
notify pgrst, 'reload schema';
commit;
