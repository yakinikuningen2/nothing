import {beforeAll,afterAll,beforeEach,it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs';
import Setup from '../../scripts/supabase-setup.cjs';
import C from '../../dist/core.js';
const sql=fs.readFileSync(new URL('../../supabase/setup.sql',import.meta.url),'utf8');
const u1='11111111-1111-4111-8111-111111111111',u2='22222222-2222-4222-8222-222222222222';
let db;
beforeAll(async()=>{
  db=new PGlite();
  // No automatic table access: mirrors the owner's opt-in Data API settings.
  await db.exec(`create schema auth;create table auth.users(id uuid primary key);
    create role anon;create role authenticated;create role service_role bypassrls;
    alter default privileges revoke all on tables from anon,authenticated,service_role;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  await db.exec(sql);
  await db.query('insert into auth.users(id) values($1),($2)',[u1,u2]);
});
afterAll(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('reset role;truncate public.players cascade;truncate public.api_rate_limits;');});
async function rpc(name,args=[]){return (await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as data',args)).rows[0].data;}
it('keeps the single setup SQL reproducible from all versioned migrations',()=>{expect(sql).toBe(Setup.buildSetup());expect(sql.match(/^begin;$/gm)).toHaveLength(1);expect(sql.match(/^commit;$/gm)).toHaveLength(1);expect(sql).not.toMatch(/sb_(?:secret|publishable)_/);});
it('creates the current catalog, four RLS tables and three read-only policies without automatic grants',async()=>{
  expect((await db.query('select count(*)::int as n from public.achievements where enabled')).rows[0].n).toBe(C.achievements.length);
  const rls=await db.query("select relrowsecurity from pg_class where oid in ('public.players'::regclass,'public.achievements'::regclass,'public.player_achievements'::regclass,'public.api_rate_limits'::regclass)");expect(rls.rows).toHaveLength(4);expect(rls.rows.every(r=>r.relrowsecurity)).toBe(true);
  const policies=await db.query("select policyname from pg_policies where schemaname='public' order by policyname");expect(policies.rows.map(r=>r.policyname)).toEqual(['achievements_read_enabled','players_read_self','unlocks_read_self']);
});
it('lets the server execute the complete RPC flow with only explicit least privileges',async()=>{
  await db.exec('set role service_role');await rpc('start_player',[u1]);await rpc('rename_player',[u1,'テスト']);
  const batch=JSON.stringify([{achievement_id:'letterA',source:'client_claim',unlocked_at:'2026-12-01T00:00:00Z'}]);
  for(let i=0;i<2;i++)await rpc('record_unlocks',[u1,batch]);
  const player=await rpc('online_player',[u1,false]);expect(player.player.display_name).toBe('テスト');expect(player.unlocks).toHaveLength(1);
  expect((await rpc('achievement_stats')).achievements.find(a=>a.achievement_id==='letterA')).toMatchObject({players:1,unlocked:1,rate:100});
  expect((await rpc('online_rankings',[u1,'count',false])).me.count).toBe(1);
  expect(await rpc('consume_api_limit',['setup-test',1])).toBe(true);expect(await rpc('consume_api_limit',['setup-test',1])).toBe(false);
  for(const table of ['players','player_achievements','api_rate_limits'])expect((await db.query("select has_table_privilege('service_role',$1,'DELETE,TRUNCATE') as allowed",['public.'+table])).rows[0].allowed).toBe(false);
});
it('denies every service RPC and table writes to both client roles, including PUBLIC inheritance',async()=>{
  for(const role of ['anon','authenticated'])for(const signature of ['start_player(uuid)','rename_player(uuid,text)','record_unlocks(uuid,jsonb)','consume_api_limit(text,integer)','achievement_stats()','online_rankings(uuid,text,boolean)','online_player(uuid,boolean)'])expect((await db.query('select has_function_privilege($1,$2,\'EXECUTE\') as allowed',[role,'public.'+signature])).rows[0].allowed,role+' '+signature).toBe(false);
  for(const role of ['anon','authenticated'])for(const table of ['players','achievements','player_achievements','api_rate_limits'])expect((await db.query("select has_table_privilege($1,$2,'INSERT,UPDATE,DELETE,TRUNCATE') as allowed",[role,'public.'+table])).rows[0].allowed,role+' '+table).toBe(false);
  await db.exec('set role anon');await expect(db.query('select * from public.players')).rejects.toThrow();await expect(rpc('start_player',[u1])).rejects.toThrow();
});
it('allows signed-in players to read only their own rows while the rate-limit table stays private',async()=>{
  await db.exec('set role service_role');for(const user of [u1,u2]){await rpc('start_player',[user]);await rpc('record_unlocks',[user,JSON.stringify([{achievement_id:'first',source:'client_claim',unlocked_at:'2026-12-01T00:00:00Z'}])]);}
  await db.exec("set role authenticated;set request.jwt.claim.sub='"+u1+"'");
  expect((await db.query('select user_id from public.players')).rows).toEqual([{user_id:u1}]);expect((await db.query('select user_id from public.player_achievements')).rows).toEqual([{user_id:u1}]);
  expect((await db.query('select count(*)::int as n from public.achievements')).rows[0].n).toBe(C.achievements.length);
  await expect(db.query('select * from public.api_rate_limits')).rejects.toThrow();await expect(db.query("update public.players set display_name='no' where user_id=$1",[u2])).rejects.toThrow();
});
it('rejects setup reruns atomically instead of replacing existing player records',async()=>{
  await rpc('start_player',[u1]);await expect(db.exec(sql)).rejects.toThrow(/Game tables already exist/);await db.exec('rollback');
  expect((await db.query('select user_id from public.players')).rows).toEqual([{user_id:u1}]);expect((await db.query('select count(*)::int as n from public.achievements where enabled')).rows[0].n).toBe(C.achievements.length);
});
it('provides executable read-only verification queries for the dashboard',async()=>{
  const results=await db.exec(fs.readFileSync(new URL('../../supabase/verify.sql',import.meta.url),'utf8'));
  expect(results).toHaveLength(4);expect(results[0].rows).toHaveLength(4);expect(results[0].rows.every(r=>r.rls_enabled&&!r.anon_read&&!r.client_write&&r.server_read)).toBe(true);
  expect(Object.fromEntries(results[0].rows.map(r=>[r.table_name,r.signed_in_read]))).toEqual({players:true,achievements:true,player_achievements:true,api_rate_limits:false});
  expect(results[1].rows).toHaveLength(7);expect(results[1].rows.every(r=>!r.anon_execute&&!r.client_execute&&r.server_execute)).toBe(true);
  expect(results[3].rows[0].enabled_achievements).toBe(C.achievements.length);
});
