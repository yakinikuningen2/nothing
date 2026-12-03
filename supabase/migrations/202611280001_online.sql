begin;
grant usage on schema public to authenticated,service_role;
create table public.players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '名無し' check(char_length(display_name) between 1 and 20 and display_name !~ '[[:cntrl:]<>/\\]'),
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  started_at timestamptz not null default now()
);
create table public.achievements (
  achievement_id text primary key,
  name text not null,
  points integer not null check(points>=0),
  category text not null,
  enabled boolean not null default true
);
create table public.player_achievements (
  user_id uuid not null references public.players(user_id) on delete cascade,
  achievement_id text not null references public.achievements(achievement_id),
  unlocked_at timestamptz not null,
  received_at timestamptz not null default now(),
  source text not null check(source in ('legacy','client_claim','server_verified')),
  primary key(user_id,achievement_id)
);
create index player_achievements_achievement_idx on public.player_achievements(achievement_id);
create table public.api_rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);
create index api_rate_limits_window_idx on public.api_rate_limits(window_start);
alter table public.players enable row level security;
alter table public.achievements enable row level security;
alter table public.player_achievements enable row level security;
alter table public.api_rate_limits enable row level security;
revoke all on public.players,public.achievements,public.player_achievements,public.api_rate_limits from anon,authenticated;
grant select on public.players,public.achievements,public.player_achievements to authenticated;
grant all on public.players,public.achievements,public.player_achievements,public.api_rate_limits to service_role;
create policy players_read_self on public.players for select to authenticated using ((select auth.uid())=user_id);
create policy unlocks_read_self on public.player_achievements for select to authenticated using ((select auth.uid())=user_id);
create policy achievements_read_enabled on public.achievements for select to authenticated using(enabled);

create function public.consume_api_limit(p_key text,p_limit integer) returns boolean language plpgsql set search_path='' as $$
declare hits_now integer;
begin
  if length(p_key)>160 or p_limit<1 or p_limit>1000 then return false; end if;
  insert into public.api_rate_limits(key,window_start,hits) values(p_key,date_trunc('minute',clock_timestamp()),1)
  on conflict(key) do update set
    window_start=date_trunc('minute',clock_timestamp()),
    hits=case when api_rate_limits.window_start=date_trunc('minute',clock_timestamp()) then least(api_rate_limits.hits+1,1001) else 1 end
  returning hits into hits_now;
  return hits_now<=p_limit;
end $$;
create function public.start_player(p_user_id uuid) returns jsonb language plpgsql set search_path='' as $$
begin
  insert into public.players(user_id) values(p_user_id) on conflict(user_id) do update set last_active_at=now();
  return jsonb_build_object('started',true);
end $$;
create function public.rename_player(p_user_id uuid,p_name text) returns jsonb language plpgsql set search_path='' as $$
begin
  if char_length(p_name) not between 1 and 20 or p_name ~ '[[:cntrl:]<>/\\]' then raise exception 'invalid_name'; end if;
  update public.players set display_name=p_name,last_active_at=now() where user_id=p_user_id;
  if not found then raise exception 'player_not_started'; end if;
  return jsonb_build_object('display_name',p_name);
end $$;
create function public.record_unlocks(p_user_id uuid,p_unlocks jsonb) returns jsonb language plpgsql set search_path='' as $$
declare item jsonb; accepted jsonb='[]'; item_id text; item_source text; item_time timestamptz;
begin
  if jsonb_typeof(p_unlocks)<>'array' or jsonb_array_length(p_unlocks) not between 1 and 100 then raise exception 'invalid_unlocks'; end if;
  if not exists(select 1 from public.players where user_id=p_user_id) then raise exception 'player_not_started'; end if;
  for item in select * from jsonb_array_elements(p_unlocks) loop
    item_id=item->>'achievement_id';item_source=item->>'source';item_time=(item->>'unlocked_at')::timestamptz;
    if not exists(select 1 from public.achievements where achievement_id=item_id and enabled) or item_source not in ('legacy','client_claim','server_verified') or item_time is null or item_time>now()+interval '5 minutes' then raise exception 'invalid_unlock'; end if;
    insert into public.player_achievements(user_id,achievement_id,unlocked_at,source) values(p_user_id,item_id,least(item_time,now()),item_source)
    on conflict(user_id,achievement_id) do update set source=case
      when excluded.source='server_verified' then 'server_verified'
      when player_achievements.source='legacy' and excluded.source='client_claim' then 'client_claim'
      else player_achievements.source end;
    accepted=accepted||jsonb_build_array(item_id);
  end loop;
  update public.players set last_active_at=now() where user_id=p_user_id;
  return jsonb_build_object('accepted',accepted);
end $$;
create function public.achievement_stats() returns jsonb language sql stable set search_path='' as $$
  with total as (select count(*) as n from public.players), stats as (
    select a.achievement_id,count(pa.user_id) as unlocked from public.achievements a
    left join public.player_achievements pa on pa.achievement_id=a.achievement_id
    where a.enabled group by a.achievement_id
  ) select jsonb_build_object('players',t.n,'achievements',coalesce(jsonb_agg(jsonb_build_object(
    'achievement_id',s.achievement_id,'unlocked',s.unlocked,'players',t.n,
    'rate',case when t.n=0 then 0 else round(s.unlocked*100.0/t.n,1) end
  ) order by s.achievement_id),'[]'::jsonb)) from total t left join stats s on true group by t.n;
$$;
create function public.online_rankings(p_user_id uuid,p_metric text default 'points',p_include_legacy boolean default false) returns jsonb language sql stable set search_path='' as $$
  with scores as (
    select p.user_id,p.display_name,p.created_at,coalesce(sum(a.points),0)::integer as points,count(a.achievement_id)::integer as count
    from public.players p left join public.player_achievements pa on pa.user_id=p.user_id and (p_include_legacy or pa.source<>'legacy')
    left join public.achievements a on a.achievement_id=pa.achievement_id and a.enabled group by p.user_id
  ), ranked as (
    select *,rank() over(order by case when p_metric='count' then count else points end desc,case when p_metric='count' then points else count end desc) as rank from scores
  ), rows as (
    select *,jsonb_build_object('rank',rank,'display_name',display_name,'points',points,'count',count,'is_me',user_id=p_user_id) as entry from ranked
  ), top_rows as (select * from rows order by rank,created_at,user_id limit 100)
  select jsonb_build_object('beta',true,'metric',p_metric,'include_legacy',p_include_legacy,
    'entries',(select coalesce(jsonb_agg(entry order by rank,created_at,user_id),'[]'::jsonb) from top_rows),
    'me',(select entry from rows where user_id=p_user_id));
$$;
create function public.online_player(p_user_id uuid,p_include_legacy boolean default false) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('player',(select jsonb_build_object('display_name',display_name,'created_at',created_at,'last_active_at',last_active_at) from public.players where user_id=p_user_id),
    'unlocks',(select coalesce(jsonb_agg(jsonb_build_object('achievement_id',achievement_id,'unlocked_at',unlocked_at,'source',source) order by unlocked_at),'[]'::jsonb) from public.player_achievements where user_id=p_user_id),
    'ranking',(public.online_rankings(p_user_id,'points',p_include_legacy)->'me'));
$$;
revoke execute on function public.consume_api_limit(text,integer),public.start_player(uuid),public.rename_player(uuid,text),public.record_unlocks(uuid,jsonb),public.achievement_stats(),public.online_rankings(uuid,text,boolean),public.online_player(uuid,boolean) from public,anon,authenticated;
grant execute on function public.consume_api_limit(text,integer),public.start_player(uuid),public.rename_player(uuid,text),public.record_unlocks(uuid,jsonb),public.achievement_stats(),public.online_rankings(uuid,text,boolean),public.online_player(uuid,boolean) to service_role;
commit;
