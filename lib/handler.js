const {createHmac}=require('node:crypto');
const {HttpError,object,only,displayName,unlockBatch}=require('./validation.js');
const {config,createDatabase}=require('./supabase.js');
const {verifyBatch}=require('./verification.js');
function createHandler(route,{env=process.env,request=fetch,database}={}){
  return async function handler(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    try{
      if(route==='config'){if(req.method!=='GET')throw new HttpError(405,'method_not_allowed');let settings;try{settings=config(env);}catch{return res.status(200).json({enabled:false});}return res.status(200).json({enabled:true,url:settings.url,publishableKey:settings.publishable});}
      const methods={stats:['GET'],rankings:['GET'],player:['GET','PATCH'],start:['POST'],unlock:['POST']}[route];
      if(!methods?.includes(req.method)){res.setHeader('Allow',methods?.join(', ')||'');throw new HttpError(405,'method_not_allowed');}
      const settings=config(env),origin=req.headers.origin;
      if(origin&&origin!==settings.origin)throw new HttpError(403,'origin_denied');
      if(['POST','PATCH'].includes(req.method)&&!String(req.headers['content-type']||'').startsWith('application/json'))throw new HttpError(415,'json_required');
      const db=database||createDatabase(settings,request);
      const ip=env.VERCEL?String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0]:req.socket?.remoteAddress||'local';
      const hash=createHmac('sha256',settings.salt).update(ip).digest('hex');
      if(!await db.rpc('consume_api_limit',{p_key:'ip:'+hash,p_limit:240}))throw new HttpError(429,'rate_limited');
      const auth=String(req.headers.authorization||''),match=/^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(auth);if(!match)throw new HttpError(401,'authentication_required');
      const user=await db.user(match[1]);
      if(!await db.rpc('consume_api_limit',{p_key:user.id+':'+(req.method==='GET'?'read':'write'),p_limit:req.method==='GET'?120:30}))throw new HttpError(429,'rate_limited');
      if(route==='stats')return res.status(200).json(await db.rpc('achievement_stats',{}));
      if(route==='rankings'){const params=new URL(req.url,'http://localhost').searchParams,metric=params.get('metric')||'points';if(!['points','count'].includes(metric))throw new HttpError(400,'invalid_metric');return res.status(200).json(await db.rpc('online_rankings',{p_user_id:user.id,p_metric:metric,p_include_legacy:settings.includeLegacy}));}
      if(route==='player'&&req.method==='GET')return res.status(200).json(await db.rpc('online_player',{p_user_id:user.id,p_include_legacy:settings.includeLegacy}));
      let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{throw new HttpError(400,'invalid_json');}
      if(Buffer.byteLength(JSON.stringify(body??null))>32768)throw new HttpError(413,'body_too_large');
      if(route==='start'){const value=object(body);only(value,[]);return res.status(200).json(await db.rpc('start_player',{p_user_id:user.id}));}
      if(route==='player'){const value=object(body);only(value,['display_name']);return res.status(200).json(await db.rpc('rename_player',{p_user_id:user.id,p_name:displayName(value.display_name)}));}
      const rows=await verifyBatch(unlockBatch(body),{user,db});
      return res.status(200).json(await db.rpc('record_unlocks',{p_user_id:user.id,p_unlocks:rows}));
    }catch(error){const known=error instanceof HttpError,status=known?error.status:503;if(status===429)res.setHeader('Retry-After','60');return res.status(status).json({error:known?error.code:'online_unavailable'});}
  };
}
module.exports={createHandler};
