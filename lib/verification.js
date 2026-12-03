// Only a server-side verifier may return server_verified. Beta claims remain labelled.
const verifiers=new Map();
async function verifyBatch(rows,context){const out=[];for(const row of rows){const verify=verifiers.get(row.achievement_id);out.push({...row,source:row.source==='client_claim'&&verify&&await verify(context,row)?'server_verified':row.source});}return out;}
module.exports={verifyBatch};
