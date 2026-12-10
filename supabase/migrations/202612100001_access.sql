-- Explicit privileges, including projects with automatic Data API grants OFF.
-- No player records, unlocks, policies or catalog entries are removed.
begin;
grant usage on schema public to authenticated, service_role;
revoke all on table public.players, public.achievements,
  public.player_achievements, public.api_rate_limits
  from public, anon, authenticated, service_role;

-- Anonymous Auth sessions use authenticated. RLS limits these reads to oneself.
grant select on table public.players, public.achievements,
  public.player_achievements to authenticated;

-- Invoker RPCs need these explicit table privileges even with BYPASSRLS.
grant select, insert, update on table public.players,
  public.player_achievements, public.api_rate_limits to service_role;
grant select on table public.achievements to service_role;

alter table public.players enable row level security;
alter table public.achievements enable row level security;
alter table public.player_achievements enable row level security;
alter table public.api_rate_limits enable row level security;

-- PostgreSQL grants function execution to PUBLIC by default; remove it explicitly.
revoke execute on function public.consume_api_limit(text,integer),
  public.start_player(uuid), public.rename_player(uuid,text),
  public.record_unlocks(uuid,jsonb), public.achievement_stats(),
  public.online_rankings(uuid,text,boolean), public.online_player(uuid,boolean)
  from public, anon, authenticated;
grant execute on function public.consume_api_limit(text,integer),
  public.start_player(uuid), public.rename_player(uuid,text),
  public.record_unlocks(uuid,jsonb), public.achievement_stats(),
  public.online_rankings(uuid,text,boolean), public.online_player(uuid,boolean)
  to service_role;
commit;
