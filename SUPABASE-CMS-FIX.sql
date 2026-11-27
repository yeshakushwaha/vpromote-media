-- VPromote CMS: allow a signed-in user to read ONLY their own CMS profile.
-- Run this in Supabase Dashboard > SQL Editor.
-- Assumes public.profiles has: id (UUID, matching auth.users.id), email, role.

alter table public.profiles enable row level security;

grant select on table public.profiles to authenticated;

drop policy if exists "cms_users_read_own_profile" on public.profiles;

create policy "cms_users_read_own_profile"
on public.profiles
for select
to authenticated
using (id = (select auth.uid()));

-- If the user can sign in but has no profile row, an administrator must add one.
-- Replace the values below with the real Auth user's UUID and email, then run
-- separately. Do NOT assign admin to an untrusted account.
--
-- insert into public.profiles (id, email, role)
-- values ('AUTH_USER_UUID_HERE', 'admin@example.com', 'admin')
-- on conflict (id) do update
-- set email = excluded.email, role = excluded.role;
