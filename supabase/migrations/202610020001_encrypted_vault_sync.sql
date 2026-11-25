-- Student content stays client-encrypted. Server metadata is limited to ownership,
-- authenticated device sessions, revisions, timestamps and retry receipts.
begin;

create schema if not exists tutango_private;
revoke all on schema tutango_private from public, anon, authenticated;

create table public.vault_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  label text not null check (length(label) between 1 and 80),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (owner_id, session_id), unique (owner_id, id)
);
create table public.vault_heads (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  vault_id uuid not null unique,
  revision bigint not null check (revision between 1 and 9007199254740991),
  snapshot jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid not null,
  constraint vault_head_device foreign key(owner_id,updated_by) references public.vault_devices(owner_id,id),
  constraint vault_snapshot_size check (octet_length(snapshot::text) <= 8388608)
);
create table tutango_private.vault_receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  vault_id uuid not null,
  expected_revision bigint not null,
  result_revision bigint not null,
  snapshot_digest text not null,
  created_at timestamptz not null default now(),
  primary key(owner_id, operation_id)
);

alter table public.vault_devices enable row level security;
alter table public.vault_heads enable row level security;
alter table tutango_private.vault_receipts enable row level security;
revoke all on public.vault_devices, public.vault_heads from public, anon, authenticated;
revoke all on tutango_private.vault_receipts from public, anon, authenticated;
-- All writes use the constrained RPCs below. A browser cannot reassign ownership,
-- choose an auth session, resurrect a revoked device, or bypass compare-and-swap.
grant select on public.vault_devices, public.vault_heads to authenticated;

create function tutango_private.require_session() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    raise exception using errcode='42501', message='VAULT_AUTH_REQUIRED';
  end if;
  sid := nullif(auth.jwt()->>'session_id','')::uuid;
  if sid is null or not exists (select 1 from auth.sessions s where s.id=sid and s.user_id=uid) then
    raise exception using errcode='42501', message='VAULT_SESSION_ENDED';
  end if;
  return sid;
end $$;

create function tutango_private.current_device() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare result uuid; sid uuid := tutango_private.require_session();
begin
  select d.id into result from public.vault_devices d
    where d.owner_id=auth.uid() and d.session_id=sid and d.revoked_at is null;
  return result;
end $$;

create policy own_active_vault on public.vault_heads for select to authenticated
using (owner_id=(select auth.uid()) and (select tutango_private.current_device()) is not null);
create policy own_device_inventory on public.vault_devices for select to authenticated
using (owner_id=(select auth.uid()) and (select tutango_private.current_device()) is not null);
-- These functions are callable for RLS only, and disclose at most the caller's ID.
grant usage on schema tutango_private to authenticated;
revoke all on function tutango_private.require_session() from public, anon, authenticated;
revoke all on function tutango_private.current_device() from public, anon, authenticated;
grant execute on function tutango_private.current_device() to authenticated;

create function tutango_private.valid_envelope(e jsonb, maximum integer) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(e)='object' and
    e - array['version','algorithm','iv','ciphertext'] = '{}'::jsonb and
    e->'version'='1'::jsonb and e->>'algorithm'='AES-GCM' and
    jsonb_typeof(e->'iv')='string' and e->>'iv' ~ '^[A-Za-z0-9+/]{16}$' and
    jsonb_typeof(e->'ciphertext')='string' and
    length(e->>'ciphertext') between 24 and maximum and
    length(e->>'ciphertext') % 4 = 0 and
    e->>'ciphertext' ~ '^[A-Za-z0-9+/]+={0,2}$', false);
$$;
create function tutango_private.valid_snapshot(s jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare h jsonb := s->'header'; cost integer;
begin
  if not coalesce(jsonb_typeof(s) = 'object' and octet_length(s::text)<=8388608 and
     s - array['format','version','header','payload'] = '{}'::jsonb and
     s->>'format' = 'tutango-cloud-vault' and s->'version' = '1'::jsonb, false) then return false; end if;
  if not coalesce(jsonb_typeof(h)='object' and h - array['version','salt','iterations','wrappedKey','recoveryWrappedKey'] = '{}'::jsonb, false) then return false; end if;
  if not coalesce(jsonb_typeof(h->'iterations')='number' and h->>'iterations' ~ '^[0-9]{6,7}$', false) then return false; end if;
  cost := (h->>'iterations')::integer;
  return coalesce(h->'version'='1'::jsonb and cost between 100000 and 2000000 and
    jsonb_typeof(h->'salt')='string' and h->>'salt' ~ '^[A-Za-z0-9+/]{22}==$' and
    tutango_private.valid_envelope(h->'wrappedKey',1024) and
    tutango_private.valid_envelope(h->'recoveryWrappedKey',1024) and
    tutango_private.valid_envelope(s->'payload',8385000),false);
end $$;
revoke all on function tutango_private.valid_envelope(jsonb,integer), tutango_private.valid_snapshot(jsonb) from public, anon, authenticated;

create function public.enroll_vault_device(p_label text default 'This browser') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare sid uuid := tutango_private.require_session(); d public.vault_devices;
begin
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if p_label is null or length(btrim(p_label)) not between 1 and 80 or p_label ~ '[[:cntrl:]]' then
    raise exception using errcode='22023',message='VAULT_INVALID_DEVICE_LABEL';
  end if;
  select * into d from public.vault_devices where owner_id=auth.uid() and session_id=sid;
  if found then
    if d.revoked_at is not null then raise exception using errcode='42501',message='VAULT_DEVICE_REVOKED'; end if;
    return jsonb_build_object('id',d.id,'label',d.label);
  end if;
  if (select count(*) from public.vault_devices where owner_id=auth.uid() and revoked_at is null)>=20 then
    raise exception using errcode='54000',message='VAULT_DEVICE_LIMIT';
  end if;
  insert into public.vault_devices(owner_id,session_id,label) values(auth.uid(),sid,btrim(p_label)) returning * into d;
  return jsonb_build_object('id',d.id,'label',d.label);
end $$;

create function public.read_vault() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare d uuid := tutango_private.current_device(); h public.vault_heads;
begin
  if d is null then raise exception using errcode='42501',message='VAULT_DEVICE_REQUIRED'; end if;
  select * into h from public.vault_heads where owner_id=auth.uid();
  if not found then return null; end if;
  return jsonb_build_object('ownerId',h.owner_id,'vaultId',h.vault_id,'revision',h.revision,'snapshot',h.snapshot,'updatedAt',h.updated_at);
end $$;

create function public.write_vault(p_device_id uuid,p_vault_id uuid,p_expected_revision bigint,p_operation_id uuid,p_snapshot jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); d uuid; h public.vault_heads; receipt tutango_private.vault_receipts; digest text; next_revision bigint;
begin
  perform tutango_private.require_session();
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  d := tutango_private.current_device();
  if d is null or p_device_id is distinct from d then raise exception using errcode='42501',message='VAULT_DEVICE_REQUIRED'; end if;
  if p_vault_id is null or p_operation_id is null or p_expected_revision is null or p_expected_revision not between 0 and 9007199254740990 or not tutango_private.valid_snapshot(p_snapshot) then
    raise exception using errcode='22023',message='VAULT_INVALID_REQUEST';
  end if;
  digest := encode(sha256(convert_to(p_snapshot::text,'UTF8')),'hex');
  select * into receipt from tutango_private.vault_receipts where owner_id=uid and operation_id=p_operation_id;
  if found then
    if receipt.vault_id<>p_vault_id or receipt.expected_revision<>p_expected_revision or receipt.snapshot_digest<>digest then
      raise exception using errcode='22023',message='VAULT_OPERATION_REUSED';
    end if;
    return jsonb_build_object('revision',receipt.result_revision,'operationId',p_operation_id);
  end if;
  select * into h from public.vault_heads where owner_id=uid for update;
  if found then
    if h.vault_id<>p_vault_id then raise exception using errcode='P0001',message='VAULT_ID_MISMATCH'; end if;
    if h.revision<>p_expected_revision then raise exception using errcode='P0001',message='VAULT_REVISION_CONFLICT'; end if;
  elsif p_expected_revision<>0 then raise exception using errcode='P0001',message='VAULT_REVISION_CONFLICT';
  end if;
  next_revision := p_expected_revision+1;
  insert into public.vault_heads(owner_id,vault_id,revision,snapshot,updated_by)
    values(uid,p_vault_id,next_revision,p_snapshot,d)
    on conflict(owner_id) do update set revision=excluded.revision,snapshot=excluded.snapshot,updated_at=now(),updated_by=d;
  insert into tutango_private.vault_receipts(owner_id,operation_id,vault_id,expected_revision,result_revision,snapshot_digest)
    values(uid,p_operation_id,p_vault_id,p_expected_revision,next_revision,digest);
  -- Bounded retry metadata. Clients retain exact requests and reconcile against
  -- the current head if an acknowledgement is older than the seven-day window.
  delete from tutango_private.vault_receipts where owner_id=uid and created_at<now()-interval '7 days';
  return jsonb_build_object('revision',next_revision,'operationId',p_operation_id);
end $$;

create function public.revoke_vault_device(p_device_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform tutango_private.require_session();
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
  if tutango_private.current_device() is null then raise exception using errcode='42501',message='VAULT_DEVICE_REQUIRED'; end if;
  update public.vault_devices set revoked_at=coalesce(revoked_at,now()) where owner_id=auth.uid() and id=p_device_id;
  if not found then raise exception using errcode='P0002',message='VAULT_DEVICE_NOT_FOUND'; end if;
end $$;

revoke all on function public.enroll_vault_device(text), public.read_vault(), public.write_vault(uuid,uuid,bigint,uuid,jsonb), public.revoke_vault_device(uuid) from public, anon, authenticated;
grant execute on function public.enroll_vault_device(text), public.read_vault(), public.write_vault(uuid,uuid,bigint,uuid,jsonb), public.revoke_vault_device(uuid) to authenticated;
comment on table public.vault_heads is 'Client-encrypted snapshots. Never place student notes, transcripts, model context, or keys in plaintext columns.';
commit;
