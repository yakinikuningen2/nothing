(function(root){
  'use strict';
  const QUEUE_KEY='nothing-online.queue.v1',AUTH_KEY='nothing-online.auth.v1';
  function create({storage,fetch:request,achievements,getLocal,onChange=()=>{},now=Date.now,lock=async fn=>fn()}){
    const valid=new Set(achievements.map(a=>a.id));let queue={started:false,pending:{},known:{}},session=null,settings=null,working=null,authWork=null,epoch=0,nextAttempt=0,status='未接続';
    function read(key){try{return JSON.parse(storage?.getItem(key)||'null');}catch{return null;}}
    function write(key,value){try{storage?.setItem(key,JSON.stringify(value));}catch{}}
    const saved=read(QUEUE_KEY);if(saved&&typeof saved==='object'){
      queue.started=saved.started===true;
      for(const [id,row]of Object.entries(saved.pending||{}))if(valid.has(id)&&row&&Number.isFinite(row.unlocked_at)&&row.unlocked_at>0&&['legacy','client_claim'].includes(row.source))queue.pending[id]={...row,achievement_id:id};
      for(const id of Object.keys(saved.known||{}))if(valid.has(id))queue.known[id]=true;
    }
    for(const [id,date]of Object.entries(getLocal().unlocked||{}))if(valid.has(id)&&!queue.known[id]&&!queue.pending[id])queue.pending[id]={achievement_id:id,unlocked_at:date,source:'legacy'};
    function save(){write(QUEUE_KEY,queue);}
    function change(value){status=value;onChange(snapshot());}
    function snapshot(){return {status,started:queue.started,pending:Object.keys(queue.pending).length};}
    async function json(url,options={}){
      const response=await request(url,{...options,cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
      if(!response.ok){const error=new Error(response.status===429?'rate_limited':'request_failed');error.status=response.status;if(response.status===429)nextAttempt=now()+60000;throw error;}return response.json();
    }
    async function authenticate(){
      if(authWork)return authWork;
      authWork=lock(async()=>{
        if(!settings){settings=await json('/api/config');if(!settings.enabled)throw Error('unconfigured');}
        session=read(AUTH_KEY)||session;
        if(session?.access_token&&session.expires_at>now()+60000)return session.access_token;
        const refresh=session?.refresh_token;
        if(session&&!refresh)throw Error('session_invalid');
        const data=await json(settings.url+'/auth/v1/'+(refresh?'token?grant_type=refresh_token':'signup'),{method:'POST',headers:{apikey:settings.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(refresh?{refresh_token:refresh}:{data:{}})});
        if(!data.access_token||!data.refresh_token||!data.user?.id)throw Error('session_invalid');
        session={access_token:data.access_token,refresh_token:data.refresh_token,user_id:data.user.id,expires_at:now()+(Number(data.expires_in)||3600)*1000};write(AUTH_KEY,session);return session.access_token;
      }).finally(()=>{authWork=null;});return authWork;
    }
    async function api(path,method='GET',body){const token=await authenticate();try{return await json(path,{method,headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});}catch(error){if(error.status===401&&session){session.expires_at=0;write(AUTH_KEY,session);}throw error;}}
    function enqueue(id,date){if(!valid.has(id)||!Number.isFinite(date)||date<=0)return;queue.pending[id]={achievement_id:id,unlocked_at:date,source:queue.started?'client_claim':'legacy'};save();onChange(snapshot());}
    async function flush(force=false){
      if(!queue.started)return snapshot();if(working)return working;if(!force&&now()<nextAttempt)return snapshot();
      const version=epoch;change('同期中');
      working=(async()=>{try{
        await api('/api/player/start','POST',{});
        const batch=Object.values(queue.pending).slice(0,100);
        if(batch.length){const result=await api('/api/achievements/unlock','POST',{unlocks:batch});if(version===epoch)for(const id of result.accepted||[]){const sent=batch.find(row=>row.achievement_id===id),current=queue.pending[id];if(sent&&current&&sent.unlocked_at===current.unlocked_at&&sent.source===current.source){delete queue.pending[id];queue.known[id]=true;}}}
        save();nextAttempt=0;change(Object.keys(queue.pending).length?'同期待ち':'同期済み');
      }catch(error){if(error.message==='unconfigured'){settings=null;change('ローカルのみ');}else change('オフライン・同期待ち');nextAttempt=Math.max(nextAttempt,now()+30000);}finally{working=null;}return snapshot();})();return working;
    }
    function start(){const initial=!queue.started;queue.started=true;save();return initial?flush():Promise.resolve(snapshot());}
    function reset(){epoch++;queue.pending={};save();onChange(snapshot());}
    save();
    return {start,enqueue,flush,reset,snapshot,stats:()=>api('/api/achievements/stats'),rankings:metric=>api('/api/rankings?metric='+encodeURIComponent(metric)),player:()=>api('/api/player'),rename:display_name=>api('/api/player','PATCH',{display_name})};
  }
  const api={create,QUEUE_KEY,AUTH_KEY};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NothingOnline=api;
})(typeof globalThis!=='undefined'?globalThis:this);
