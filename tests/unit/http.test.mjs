import {it,expect,beforeEach,afterEach,vi} from 'vitest';
import {createServer} from '../../server.cjs';
import fs from 'node:fs';
beforeEach(()=>{for(const key of ['SUPABASE_URL','SUPABASE_SECRET_KEY','SUPABASE_PUBLISHABLE_KEY','APP_ORIGIN','RATE_LIMIT_SALT'])vi.stubEnv(key,'');});
afterEach(()=>vi.unstubAllEnvs());
it('local HTTP serves game, new scripts and real API routes without configuration',async()=>{const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));try{const origin='http://127.0.0.1:'+server.address().port;for(const path of ['/','/online.js','/online-ui.js'])expect((await fetch(origin+path)).status).toBe(200);const config=await fetch(origin+'/api/config');expect(await config.json()).toEqual({enabled:false});const api=await fetch(origin+'/api/player');expect(api.status).toBe(503);const missing=await fetch(origin+'/api/unknown');expect(missing.status).toBe(404);}finally{await new Promise(resolve=>server.close(resolve));}});
it('static browser output contains no server secret variable or secret key marker',()=>{for(const name of fs.readdirSync(new URL('../../dist',import.meta.url))){if(!/\.(js|html|json)$/.test(name))continue;const text=fs.readFileSync(new URL('../../dist/'+name,import.meta.url),'utf8');expect(text).not.toMatch(/SUPABASE_SECRET_KEY|sb_secret_|service_role/);}});
