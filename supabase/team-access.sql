-- HearSay team access
-- ===================
-- Only the signed-in team account can read or change cloud class dictionaries.
-- The public demo is bundled with the application.
--
-- Run this once in Supabase → SQL Editor → New query → Run,
-- AFTER creating the team user (Authentication → Users → Add user).
-- It is safe to run again: it rebuilds the same rules each time.
--

do $$
declare
  team_email constant text := 'dreamscape@hearsay.team';
  t text;
  p record;
begin
  foreach t in array array['classes', 'courses', 'dictionary_rules', 'entries'] loop
    if to_regclass(format('public.%I', t)) is null then
      raise notice 'Skipping %: table not found in this project', t;
      continue;
    end if;

    -- 1. Remove every existing rule on the table, including the old ones that
    --    let anyone holding the public key edit.
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;

    -- 2. Turn on row-level security so only the rules below apply.
    execute format('alter table public.%I enable row level security', t);

    -- 3. Table permissions: only authenticated requests reach the policies.
    execute format('revoke all on public.%I from public, anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    -- 4. Only the team may read private classes and entries.
    execute format('create policy "hearsay team read" on public.%I for select to authenticated using ((auth.jwt() ->> ''email'') = %L)', t, team_email);

    -- 5. EDIT RULES: only the signed-in team account.
    execute format('create policy "hearsay team insert" on public.%I for insert to authenticated with check ((auth.jwt() ->> ''email'') = %L)', t, team_email);
    execute format('create policy "hearsay team update" on public.%I for update to authenticated using ((auth.jwt() ->> ''email'') = %L) with check ((auth.jwt() ->> ''email'') = %L)', t, team_email, team_email);
    execute format('create policy "hearsay team delete" on public.%I for delete to authenticated using ((auth.jwt() ->> ''email'') = %L)', t, team_email);
  end loop;
end $$;

-- New rows may need their id counters.
grant usage, select on all sequences in schema public to authenticated;

-- Check that each table lists four team policies.
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename in ('classes', 'courses', 'dictionary_rules', 'entries')
order by tablename, policyname;
