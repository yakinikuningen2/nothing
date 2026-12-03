// Static files are already in dist. Nothing from .env/lib/api is copied to the browser.
const {execFileSync}=require('node:child_process');
execFileSync(process.execPath,[require('node:path').join(__dirname,'catalog.cjs'),'--check'],{stdio:'inherit'});
const fs=require('node:fs');for(const file of fs.readdirSync('dist'))if(/\.env|secret/i.test(file))throw Error('Private file in dist');
