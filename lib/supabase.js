const {HttpError}=require('./validation.js');
function config(env=process.env){
  const url=env.SUPABASE_URL,publishable=env.SUPABASE_PUBLISHABLE_KEY,secret=env.SUPABASE_SECRET_KEY;
  if(!url||!publishable||!secret||!env.RATE_LIMIT_SALT||env.RATE_LIMIT_SALT.length<32||!env.APP_ORIGIN)throw new HttpError(503,'online_unconfigured');
  let publicKey=publishable.startsWith('sb_publishable_');
  if(publishable.startsWith('eyJ')){try{publicKey=JSON.parse(Buffer.from(publishable.split('.')[1],'base64url').toString()).role==='anon';}catch{}}
  if(!publicKey||publishable===secret)throw new HttpError(503,'online_unconfigured');
  const parsed=new URL(url);if(parsed.protocol!=='https:'&&!(env.NODE_ENV!=='production'&&parsed.hostname==='127.0.0.1'))throw new HttpError(503,'online_unconfigured');
  return {url:parsed.origin,publishable,secret,origin:new URL(env.APP_ORIGIN).origin,salt:env.RATE_LIMIT_SALT,includeLegacy:env.RANK_INCLUDE_LEGACY==='true'};
}
function createDatabase(settings,request=fetch){
  async function call(path,body,headers){let response;try{response=await request(settings.url+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});}catch{throw new HttpError(503,'online_unavailable');}if(!response.ok)throw new HttpError(response.status===429?429:503,'online_unavailable');return response.json();}
  return {async user(token){let response;try{response=await request(settings.url+'/auth/v1/user',{headers:{apikey:settings.publishable,Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});}catch{throw new HttpError(503,'online_unavailable');}if(response.status===401||response.status===403)throw new HttpError(401,'invalid_session');if(!response.ok)throw new HttpError(503,'online_unavailable');const user=await response.json();if(!/^[0-9a-f-]{36}$/i.test(user.id||''))throw new HttpError(401,'invalid_session');return user;},rpc(name,args){return call('/rest/v1/rpc/'+name,args,{apikey:settings.secret,...(settings.secret.startsWith('eyJ')?{Authorization:'Bearer '+settings.secret}:{})});}};
}
module.exports={config,createDatabase};
