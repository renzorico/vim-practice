# Accounts: the design for the paid version

Status: a draft for Renzo to read. Nothing here exists yet: no Supabase project, no table, no payment.

## What an account is for

| Feature | Today, without an account | With an account |
| --- | --- | --- |
| Saved game | in this browser; "Your save" on the title moves it as a file | the same game on every computer |
| Review | the Copybook picks the keys that are due | the same, with its history on every computer |
| Today's page | made from the date; result kept in this browser, shared as text | days in a row that survive a new computer, and a table of friends |
| Competitions | none | the same page for everybody in a group, for one week |

The free game stays whole and needs no account. An account adds memory and other people. That is what costs money to run, so that is what can be sold.

## Rules

1. **The browser keeps working alone.** The save in the browser is the game; the server holds a copy. No connection, no problem.
2. **Little is known about a player.** An email address to sign in, and a name they choose. No analytics tied to a person.
3. **Every table has row level security**, and a player reads and writes only their own rows. What others may see goes through functions that return only a name and a score.
4. **A score is not believed because a browser says so.** The game replays from its keys alone, so a competition sends keys, and the server replays them.

## Signing in

A link by email. There is no password to lose or to leak. GitHub can come second: many players will have it.

## Tables

```sql
-- Safe to run again.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 24),
  created_at timestamptz not null default now()
);

-- One row for each part of the game (the keys of saveFile.ts), so that a drill does not overwrite the story.
create table if not exists public.saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  part text not null check (part in ('progress', 'drills', 'daily', 'keys-seen', 'practised')),
  data jsonb not null check (pg_column_size(data) < 500000),
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, part)
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- An invitation is a secret of its own table, so that listing a group never shows it.
create table if not exists public.group_invites (
  code_hash bytea primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  expires_at timestamptz not null
);

-- Written by the server alone, after it has replayed the keys.
create table if not exists public.daily_results (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  world text not null,
  clean smallint not null check (clean between 0 and 5),
  seconds integer not null check (seconds between 1 and 86400),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists group_members_by_user on public.group_members (user_id);
```

## Who may do what

```sql
alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.daily_results enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own saves" on public.saves;
create policy "own saves" on public.saves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own membership" on public.group_members;
create policy "own membership" on public.group_members for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "leave a group" on public.group_members;
create policy "leave a group" on public.group_members for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "groups I am in" on public.groups;
create policy "groups I am in" on public.groups for select to authenticated
  using (exists (select 1 from public.group_members as member
    where member.group_id = id and member.user_id = (select auth.uid())));

drop policy if exists "own results" on public.daily_results;
create policy "own results" on public.daily_results for select to authenticated
  using ((select auth.uid()) = user_id);

-- group_invites has no policy on purpose: only the server reads it.
-- No one inserts a group, a member or a result directly: those go through the server.

-- The table of one group for one day: names and scores, and only for somebody in the group.
create or replace function public.group_day(wanted_group uuid, wanted_day date)
returns table (display_name text, clean smallint, seconds integer)
language sql stable security definer set search_path = '' as $$
  select profile.display_name, result.clean, result.seconds
  from public.group_members as member
  join public.daily_results as result on result.user_id = member.user_id and result.day = wanted_day
  join public.profiles as profile on profile.user_id = member.user_id
  where member.group_id = wanted_group
    and exists (select 1 from public.group_members as me
      where me.group_id = wanted_group and me.user_id = (select auth.uid()))
  order by result.clean desc, result.seconds asc;
$$;
revoke all on function public.group_day(uuid, date) from public, anon;
grant execute on function public.group_day(uuid, date) to authenticated;

notify pgrst, 'reload schema';
```

## Two computers, one game

Each part has a revision. The browser sends the revision it started from; the server writes only if it is still the last one. When it is not, the parts are joined, and nothing earned is lost:

- **progress:** stages cleared in either; for each stage the better result; the story of the one that is further.
- **drills:** for each key, the record that was practised last.
- **daily:** the first result of each day.
- **keys-seen, practised:** everything in either.

If the two stories chose different endings, the player is asked. The first time somebody signs in with a game in the browser, the same joining is used.

## Keys and secrets

- The browser gets the project's address and its publishable key, from `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Both are public by design: the policies above are the protection.
- The service key lives only in the settings of the server functions. It never has a `VITE_` name, because those are copied into the page.
- Deleting an account deletes the row in `auth.users`, and every table follows.

## In what order

1. Sign in and the saved game. The file format of "Your save" is already the format of `saves`.
2. Today's page with days in a row, results checked by the server.
3. Groups and their table.
4. Payment, when Renzo decides what is sold and for how much.

New dependency when step 1 starts: `@supabase/supabase-js`.

## For Renzo to decide

1. Is an account free, with groups paid? Recommended: yes. Losing a save makes people leave; competing makes them stay.
2. Which region holds the data? Recommended: the EU, because of the law and where you are.
3. Is there an age limit? A game is played by children, and a consent form is needed below 14 in Spain.
