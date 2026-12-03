// @ts-check
const {ids}=require('./catalog.js');
class HttpError extends Error {
  /** @param {number} status @param {string} code */
  constructor(status,code){super(code);this.status=status;this.code=code;}
}
/** @param {unknown} value */
function object(value){if(!value||typeof value!=='object'||Array.isArray(value))throw new HttpError(400,'invalid_body');return /** @type {Record<string,unknown>} */(value);}
/** @param {Record<string,unknown>} value @param {string[]} allowed */
function only(value,allowed){if(Object.keys(value).some(k=>!allowed.includes(k)))throw new HttpError(400,'unknown_field');}
/** @param {unknown} input */
function displayName(input){if(typeof input!=='string')throw new HttpError(400,'invalid_name');const name=input.normalize('NFKC').trim();if([...name].length<1||[...name].length>20||/[\p{Cc}\p{Cf}<>\\/]/u.test(name))throw new HttpError(400,'invalid_name');return name;}
/** @param {unknown} input @param {number} [now] */
function unlockBatch(input,now=Date.now()){
  const body=object(input);only(body,['unlocks']);if(!Array.isArray(body.unlocks)||body.unlocks.length<1||body.unlocks.length>100)throw new HttpError(400,'invalid_unlocks');
  const seen=new Set();return body.unlocks.map(value=>{const row=object(value);only(row,['achievement_id','unlocked_at','source']);if(typeof row.achievement_id!=='string'||!ids.has(row.achievement_id)||seen.has(row.achievement_id))throw new HttpError(400,'invalid_achievement');seen.add(row.achievement_id);if(!['legacy','client_claim'].includes(String(row.source)))throw new HttpError(400,'invalid_source');if(typeof row.unlocked_at!=='number'||!Number.isFinite(row.unlocked_at)||row.unlocked_at<=0||row.unlocked_at>now+300000)throw new HttpError(400,'invalid_date');return {achievement_id:row.achievement_id,unlocked_at:new Date(Math.min(now,row.unlocked_at)).toISOString(),source:String(row.source)};});
}
module.exports={HttpError,object,only,displayName,unlockBatch};
