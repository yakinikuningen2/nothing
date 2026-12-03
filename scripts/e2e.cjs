// Own the single Node server directly; avoid Windows shell process-tree teardown.
const {fork,spawn}=require('node:child_process'),path=require('node:path');
async function main(){
  const server=fork(path.join(__dirname,'../server.cjs'),[],{env:{...process.env,PORT:'4173',GAME_TEST_MODE:'1',SUPABASE_URL:'',SUPABASE_PUBLISHABLE_KEY:'',SUPABASE_SECRET_KEY:'',APP_ORIGIN:'',RATE_LIMIT_SALT:''}});
  let code=1;
  try{
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Test server did not start')),15000);server.once('message',()=>{clearTimeout(timer);resolve();});server.once('exit',value=>{clearTimeout(timer);reject(Error('Test server exited: '+value));});server.once('error',reject);});
    const runner=spawn(process.execPath,[path.join(__dirname,'../node_modules/@playwright/test/cli.js'),'test',...process.argv.slice(2)],{env:{...process.env,PW_EXTERNAL_SERVER:'1'},stdio:'inherit'});
    code=await new Promise((resolve,reject)=>{runner.once('exit',value=>resolve(value??1));runner.once('error',reject);});
  }finally{if(server.exitCode===null){const closed=new Promise(resolve=>server.once('exit',resolve));server.kill();await closed;}}
  process.exitCode=code;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
