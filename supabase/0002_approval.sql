-- Paper Nest: new accounts wait for Eric's approval before anything syncs, shares or uses AI.
-- Every account that exists today is approved. Approving is a secret link emailed to Eric (worker.js /api/approve).

create table if not exists public.pn_approval (
  user_id     uuid primary key references auth.users on delete cascade,
  email       text,
  approved    boolean not null default false,
  token       uuid not null default gen_random_uuid(),
  notified_at timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.pn_approval enable row level security;
drop policy if exists "see own approval" on public.pn_approval;
create policy "see own approval" on public.pn_approval for select using (user_id = auth.uid());

insert into public.pn_approval (user_id, email, approved)
  select id, email, true from auth.users
  on conflict (user_id) do nothing;

-- every new sign-up gets a row, waiting
create or replace function public.pn_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.pn_approval (user_id, email) values (new.id, new.email) on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists pn_new_user on auth.users;
create trigger pn_new_user after insert on auth.users for each row execute function public.pn_new_user();

-- is the person asking approved?
create or replace function public.pn_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select approved from public.pn_approval where user_id = auth.uid()), false)
$$;
grant execute on function public.pn_ok() to authenticated;

-- first call after a sign-up hands the worker the approve token once, so Eric gets one email per person
create or replace function public.pn_request_approval() returns table (token uuid, email text)
language sql security definer set search_path = public as $$
  update public.pn_approval set notified_at = now()
   where user_id = auth.uid() and not approved and notified_at is null
  returning pn_approval.token, pn_approval.email
$$;
grant execute on function public.pn_request_approval() to authenticated;

-- the link in Eric's email
create or replace function public.pn_approve(t uuid) returns text
language sql security definer set search_path = public as $$
  update public.pn_approval set approved = true where token = t returning email
$$;
grant execute on function public.pn_approve(uuid) to anon, authenticated;

-- only approved accounts can save lists or share squares
drop policy if exists "own nest" on public.paper_nest;
create policy "own nest" on public.paper_nest for all
  using (auth.uid() = user_id and public.pn_ok())
  with check (auth.uid() = user_id and public.pn_ok());

drop policy if exists "owner creates" on public.paper_nest_squares;
create policy "owner creates" on public.paper_nest_squares for insert
  with check (owner = auth.uid() and public.pn_ok());

drop policy if exists "members write" on public.paper_nest_squares;
create policy "members write" on public.paper_nest_squares for update
  using (public.pn_is_member(id) and public.pn_ok())
  with check (public.pn_is_member(id) and public.pn_ok());
