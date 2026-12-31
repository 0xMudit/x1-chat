begin;
create table x1_metrics.login_codes (
  digest text primary key,
  expires timestamptz not null
);
alter table x1_metrics.login_codes enable row level security;
-- Only the database owner can issue codes, through the Supabase SQL editor.
create function x1_metrics.owner_code() returns text
language plpgsql security invoker set search_path='' as $$
declare code text := left(replace(gen_random_uuid()::text,'-',''),20);
begin
  delete from x1_metrics.login_codes where expires<=now();
  insert into x1_metrics.login_codes values(encode(sha256(convert_to(code,'UTF8')),'hex'),now()+interval '5 minutes');
  return code;
end $$;
revoke all on function x1_metrics.owner_code() from public, anon, authenticated, service_role;
create function public.x1_redeem(secret text, code_hash text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if not exists (select 1 from x1_metrics.keys where purpose='read' and digest=encode(sha256(convert_to(secret,'UTF8')),'hex'))
    then raise insufficient_privilege; end if;
  delete from x1_metrics.login_codes where digest=code_hash and expires>now();
  return found;
end $$;
revoke all on function public.x1_redeem(text,text) from public, anon, authenticated;
grant execute on function public.x1_redeem(text,text) to anon;
notify pgrst,'reload schema';
commit;
