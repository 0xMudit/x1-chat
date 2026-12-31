-- Enforce retention even on quiet days when nobody opts in.
create extension if not exists pg_cron;
select cron.schedule('x1-metrics-expire','5 0 * * *',$job$
  delete from x1_metrics.login_codes where expires<=now();
  delete from x1_metrics.budget where day<(now() at time zone 'UTC')::date;
  delete from x1_metrics.activity where day<(now() at time zone 'UTC')::date-89;
  delete from x1_metrics.installs where last_day<(now() at time zone 'UTC')::date-364;
$job$);
