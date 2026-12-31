-- Break today's active count down by the latest reported platform and release.
-- No installation identifiers or additional client data leave this function.
begin;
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
      'todayVersions',(select jsonb_object_agg(platform||' '||version,n)
        from (select platform,version,count(*) n from recent where last_day=today group by platform,version) v),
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
revoke all on function public.x1_overview(text) from public, anon, authenticated;
grant execute on function public.x1_overview(text) to anon;
notify pgrst, 'reload schema';
commit;
