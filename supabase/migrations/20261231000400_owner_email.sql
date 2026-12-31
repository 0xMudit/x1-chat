begin;
-- The verified project owner is provisioned out of band. No address in source or public metadata.
create table x1_metrics.owner (
  singleton boolean primary key default true check(singleton), email text not null,
  salt uuid not null default gen_random_uuid(), password_hash text,
  attempts integer not null default 0, since timestamptz not null default now(),
  challenge text, pending_hash text, expires timestamptz, sent_at timestamptz, guesses int not null default 0
);
alter table x1_metrics.owner enable row level security;
revoke all on x1_metrics.owner from public, anon, authenticated, service_role;
create function public.x1_owner_gate(secret text, op text, address text default '', proof text default '', ticket text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare o x1_metrics.owner;
begin
  if not exists (select 1 from x1_metrics.keys where purpose='read' and digest=encode(sha256(convert_to(secret,'UTF8')),'hex'))
    then raise insufficient_privilege; end if;
  select * into strict o from x1_metrics.owner where singleton for update;
  if op='start' then
    if address is distinct from o.email then return 'false'; end if;
    if o.since < now()-interval '10 minutes' then
      update x1_metrics.owner set attempts=0,since=now();
      o.attempts:=0;
    end if;
    if o.attempts>=10 then return '"limited"'; end if;
    update x1_metrics.owner set attempts=attempts+1;
    return jsonb_build_object('salt',o.salt,'setup',o.password_hash is null);
  end if;
  if ticket is null or ticket !~ '^[a-f0-9]{64}$' then return 'false'; end if;
  if op='reserve' then
    if address is distinct from o.email or proof is null or proof !~ '^[a-f0-9]{64}$' or
      (o.password_hash is not null and proof<>o.password_hash) then return 'false'; end if;
    if o.sent_at>now()-interval '60 seconds' then return '"limited"'; end if;
    update x1_metrics.owner set challenge=ticket, pending_hash=proof, sent_at=now(),
      expires=now()+interval '10 minutes',guesses=0;
    return 'true';
  end if;
  if o.challenge is distinct from ticket or o.expires<=now() then return 'false'; end if;
  if op='verify' and o.guesses<5 then
    update x1_metrics.owner set guesses=guesses+1;
    return to_jsonb(o.email);
  end if;
  if op='finish' and o.guesses>0 and address=o.email then
    update x1_metrics.owner set password_hash=coalesce(password_hash,pending_hash),
      attempts=0,challenge=null,pending_hash=null,expires=null,guesses=0;
    return 'true';
  end if;
  if op='cancel' then
    update x1_metrics.owner set challenge=null,pending_hash=null,expires=null;
  end if;
  return 'false';
end $$;
revoke all on function public.x1_owner_gate(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.x1_owner_gate(text,text,text,text,text) to anon;
notify pgrst,'reload schema';
commit;
