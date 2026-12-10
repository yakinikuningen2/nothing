// @ts-check
// Read-only deployment diagnostics. Never signs up, sends tokens or posts unlocks.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
/** @param {unknown} data @param {{url:string,publishableKey:string}} expected */
function inspectConfig(data,expected){
  const value=data&&typeof data==='object'&&!Array.isArray(data)?/** @type {Record<string,unknown>} */(data):null;
  const checks={enabled:value?.enabled===true,project:value?.url===expected.url,publishableKey:value?.publishableKey===expected.publishableKey,publicFieldsOnly:!!value&&Object.keys(value).every(key=>['enabled','url','publishableKey'].includes(key))};
  return {...checks,ok:Object.values(checks).every(Boolean)};
}
/** @param {string} base */
async function diagnose(base){
  const origin=new URL(base);if(origin.username||origin.password||origin.search||origin.hash||origin.pathname!=='/'||!(origin.protocol==='https:'||(origin.protocol==='http:'&&origin.hostname==='127.0.0.1')))throw Error('Use an HTTPS origin without credentials, query or path.');
  const sample=fs.readFileSync(path.join(root,'.env.example'),'utf8');
  /** @param {string} name */
  const value=name=>sample.match(new RegExp('^'+name+'=(.*)$','m'))?.[1].trim()||'';
  const index=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
  const resources=[...index.matchAll(/(?:<script[^>]*src|<link[^>]*rel="stylesheet"[^>]*href)="([^"]+)"/g)].map(m=>m[1]);
  const files=[{url:'/',file:'index.html'},...resources.map(url=>({url:'/'+url,file:url.split('?')[0]}))];
  let ok=true,publicConfigReady=false;
  await Promise.all(files.map(async item=>{try{
    if(!/^[a-z0-9.-]+\.(?:html|js|css)$/i.test(item.file))throw Error('Invalid asset path');
    const response=await fetch(new URL(item.url,origin),{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)}),text=await response.text(),matchesLocal=response.ok&&text===fs.readFileSync(path.join(root,'dist',item.file),'utf8');
    if(!matchesLocal)ok=false;console.log(JSON.stringify({path:item.url,status:response.status,matchesLocal,sha256:crypto.createHash('sha256').update(text).digest('hex')}));
  }catch{ok=false;console.log(JSON.stringify({path:item.url,error:'asset_check_failed'}));}}));
  for(const endpoint of ['/api/config','/api/player']){try{
    const response=await fetch(new URL(endpoint,origin),{headers:{Origin:origin.origin,'Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)}),data=await response.json();
    const checks=endpoint==='/api/config'?inspectConfig(data,{url:value('SUPABASE_URL'),publishableKey:value('SUPABASE_PUBLISHABLE_KEY')}):{ok:response.status===401&&data?.error==='authentication_required'};
    if(endpoint==='/api/config')publicConfigReady=checks.ok;
    if(!checks.ok)ok=false;console.log(JSON.stringify({path:endpoint,status:response.status,...checks}));
  }catch{ok=false;console.log(JSON.stringify({path:endpoint,error:'api_check_failed'}));}}
  if(publicConfigReady){try{
    const response=await fetch(new URL('/auth/v1/settings',value('SUPABASE_URL')),{headers:{apikey:value('SUPABASE_PUBLISHABLE_KEY')},signal:AbortSignal.timeout(15000)}),data=await response.json(),anonymousEnabled=data?.external?.anonymous_users===true,ready=response.ok&&anonymousEnabled;
    if(!ready)ok=false;console.log(JSON.stringify({path:'/auth/v1/settings',status:response.status,anonymousEnabled,ok:ready}));
  }catch{ok=false;console.log(JSON.stringify({path:'/auth/v1/settings',error:'auth_settings_check_failed'}));}}
  return ok;
}
if(require.main===module)diagnose(process.argv[2]||'https://nothing-black-gamma.vercel.app').then(ok=>{process.exitCode=ok?0:1;}).catch(()=>{console.error('Invalid URL or missing local deployment files.');process.exitCode=1;});
module.exports={inspectConfig};
