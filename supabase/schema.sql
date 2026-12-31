-- LifeOS account storage. Run once in Supabase > SQL editor.
create sequence if not exists public.records_seq;
create table if not exists public.records (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  key text not null check (length(key) <= 200),
  data jsonb not null check (octet_length(data::text) <= 262144),
  t bigint not null,
  seq bigint not null default nextval('public.records_seq'),
  primary key (user_id, key)
);
create index if not exists records_seq_idx on public.records (user_id, seq);
alter table public.records enable row level security;
drop policy if exists own_rows on public.records;
create policy own_rows on public.records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.records from anon;
revoke all on sequence public.records_seq from anon;
grant select, insert, update, delete on public.records to authenticated;
grant usage on sequence public.records_seq to authenticated;

-- a late, older write never replaces a newer one; every accepted write gets a new cursor value
create or replace function public.records_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.t < old.t then return null; end if;
  new.seq := nextval('public.records_seq');
  return new;
end $$;
revoke all on function public.records_guard() from public, anon, authenticated;
drop trigger if exists records_guard on public.records;
create trigger records_guard before update on public.records for each row execute function public.records_guard();

-- the signed-in user can delete their own account; their rows go with it
create or replace function public.delete_me() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
