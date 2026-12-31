begin;
-- Supabase REST enforces safe updates. Scope every write to the single owner row.
create or replace function public.x1_owner_gate(secret text, op text, address text default '', proof text default '', ticket text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare o x1_metrics.owner;
begin
  if not exists (select 1 from x1_metrics.keys where purpose='read' and digest=encode(sha256(convert_to(secret,'UTF8')),'hex'))
    then raise insufficient_privilege; end if;
  select * into strict o from x1_metrics.owner where singleton for update;
  if op='start' then
    if address is distinct from o.email then return 'false'; end if;
    if o.since < now()-interval '10 minutes' then
      update x1_metrics.owner set attempts=0,since=now() where singleton;
      o.attempts:=0;
    end if;
    if o.attempts>=10 then return '"limited"'; end if;
    update x1_metrics.owner set attempts=attempts+1 where singleton;
    return jsonb_build_object('salt',o.salt,'setup',o.password_hash is null);
  end if;
  if ticket is null or ticket !~ '^[a-f0-9]{64}$' then return 'false'; end if;
  if op='reserve' then
    if address is distinct from o.email or proof is null or proof !~ '^[a-f0-9]{64}$' or
      (o.password_hash is not null and proof<>o.password_hash) then return 'false'; end if;
    if o.sent_at>now()-interval '60 seconds' then return '"limited"'; end if;
    update x1_metrics.owner set challenge=ticket, pending_hash=proof, sent_at=now(),
      expires=now()+interval '10 minutes',guesses=0 where singleton;
    return 'true';
  end if;
  if o.challenge is distinct from ticket or o.expires<=now() then return 'false'; end if;
  if op='verify' and o.guesses<5 then
    update x1_metrics.owner set guesses=guesses+1 where singleton;
    return to_jsonb(o.email);
  end if;
  if op='finish' and o.guesses>0 and address=o.email then
    update x1_metrics.owner set password_hash=coalesce(password_hash,pending_hash),
      attempts=0,challenge=null,pending_hash=null,expires=null,guesses=0 where singleton;
    return 'true';
  end if;
  if op='cancel' then
    update x1_metrics.owner set challenge=null,pending_hash=null,expires=null where singleton;
  end if;
  return 'false';
end $$;
revoke all on function public.x1_owner_gate(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.x1_owner_gate(text,text,text,text,text) to anon;
notify pgrst,'reload schema';
commit;
