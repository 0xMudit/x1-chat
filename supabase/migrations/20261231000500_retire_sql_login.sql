begin;
drop function if exists public.x1_redeem(text,text);
drop function if exists x1_metrics.owner_code();
drop table if exists x1_metrics.login_codes;
select cron.schedule('x1-metrics-expire','5 0 * * *',$job$
  update x1_metrics.owner set challenge=null,pending_hash=null,expires=null where expires<=now();
  delete from x1_metrics.budget where day<(now() at time zone 'UTC')::date;
  delete from x1_metrics.activity where day<(now() at time zone 'UTC')::date-89;
  delete from x1_metrics.installs where last_day<(now() at time zone 'UTC')::date-364;
$job$);
commit;
