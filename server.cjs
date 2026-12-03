const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'dist');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.svg':'image/svg+xml'};
const routes={'/api/config':require('./api/config.js'),'/api/achievements/stats':require('./api/achievements/stats.js'),'/api/achievements/unlock':require('./api/achievements/unlock.js'),'/api/rankings':require('./api/rankings.js'),'/api/player':require('./api/player/index.js'),'/api/player/start':require('./api/player/start.js')};
function createServer(){return http.createServer(async(req,res)=>{let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
  if(pathname.startsWith('/api/')){
    res.status=code=>{res.statusCode=code;return res;};res.json=body=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(body));};
    const route=routes[pathname];if(!route){res.status(404).json({error:'not_found'});return;}
    let body='';try{for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>32768){res.status(413).json({error:'body_too_large'});return;}}}catch{res.status(400).json({error:'invalid_body'});return;}req.body=body||undefined;await route(req,res);return;
  }
  const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end('Not found');return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(data);});
});}
if(require.main===module){if(process.env.GAME_TEST_MODE!=='1')for(const file of ['.env.local','.env'])if(fs.existsSync(file))process.loadEnvFile(file);const port=Number(process.env.PORT)||4173;createServer().listen(port,'127.0.0.1',()=>{console.log('Local: http://127.0.0.1:'+port);if(process.send)process.send({ready:true});});}
module.exports={createServer};
