-- Read-only checks. Run as postgres in Supabase SQL Editor after setup/migrations.
-- Expected: four rows, RLS true; client write privileges false.
select c.relname as table_name, c.relrowsecurity as rls_enabled,
  has_table_privilege('anon', c.oid, 'SELECT') as anon_read,
  has_table_privilege('authenticated', c.oid, 'SELECT') as signed_in_read,
  has_table_privilege('authenticated', c.oid, 'INSERT,UPDATE,DELETE') as client_write,
  has_table_privilege('service_role', c.oid, 'SELECT') as server_read
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relname in
  ('players','achievements','player_achievements','api_rate_limits')
order by c.relname;

-- Expected: all 7 server_execute true; anon_execute and client_execute false.
select p.proname as function_name,
  has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') as client_execute,
  has_function_privilege('service_role',p.oid,'EXECUTE') as server_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in
  ('consume_api_limit','start_player','rename_player','record_unlocks',
   'achievement_stats','online_rankings','online_player')
order by p.proname;

-- Expected policies: players_read_self, unlocks_read_self, achievements_read_enabled.
-- api_rate_limits intentionally has no client policy.
select tablename,policyname,roles,cmd,qual from pg_policies
where schemaname='public' and tablename in
  ('players','achievements','player_achievements','api_rate_limits')
order by tablename,policyname;

-- Expected: enabled_achievements = 228 for the current game.
select count(*) filter (where enabled)::integer as enabled_achievements,
  count(*) filter (where not enabled)::integer as retired_achievements
from public.achievements;
