import {collect,saveSnapshot,publicCatalog,scheduledGroup} from './browse-pilot.mjs';
import {createHash,createVerify,createPublicKey} from 'node:crypto';
import {challengeResponse} from '../ebay-deletion-challenge.mjs';
const TOPIC='MARKETPLACE_ACCOUNT_DELETION';
const KEYS='https://api.ebay.com/commerce/notification/v1/public_key/';
const cache=new Map();
let tokenCache;
const reply=(status,body=null)=>new Response(body===null?null:JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function getKey(kid,env,fetcher){
 let step='cache';try{
 const hit=cache.get(kid);
 if(hit&&hit.until>Date.now())return hit.key;
 if(!tokenCache||tokenCache.until<Date.now()){
  step='oauth-fetch';const res=await fetcher('https://api.ebay.com/identity/v1/oauth2/token',{
   method:'POST',headers:{Authorization:'Basic '+Buffer.from(env.EBAY_CLIENT_ID+':'+env.EBAY_CLIENT_SECRET).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},
   body:'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',redirect:'manual',signal:AbortSignal.timeout(8000)});
  if(!res.ok){console.warn('EBAY_DIAG OAuth HTTP '+res.status);throw Error('OAuth unavailable');}
  step='oauth-json';const data=await res.json();
  if(typeof data.access_token!=='string'||!Number.isFinite(Number(data.expires_in)))throw Error('Invalid OAuth response');
  tokenCache={token:data.access_token,until:Date.now()+Math.max(0,Number(data.expires_in)-60)*1000};
 }
 step='key-fetch';const res=await fetcher(KEYS+encodeURIComponent(kid),{headers:{Authorization:'Bearer '+tokenCache.token},redirect:'manual',signal:AbortSignal.timeout(8000)});
 if(!res.ok){console.warn('EBAY_DIAG public key HTTP '+res.status);throw Error('Public key unavailable');}
 step='key-json';const data=await res.json();
 if(typeof data.key!=='string')throw Error('Missing public key');
 const pem=data.key.replace(/-----BEGIN PUBLIC KEY-----\s*/,'-----BEGIN PUBLIC KEY-----\n').replace(/\s*-----END PUBLIC KEY-----/,'\n-----END PUBLIC KEY-----');
 step="key-parse";const key=createPublicKey({key:pem,format:"pem",type:"spki"});
 if(key.asymmetricKeyType!=='ec')throw Error('Unexpected key type');
 if(cache.size>=100)cache.delete(cache.keys().next().value);
 cache.set(kid,{key,until:Date.now()+3600000});return key;}catch(e){console.warn("EBAY_DIAG key-step="+step);throw e}
}
function parseHeader(value){
 if(typeof value!=='string'||value.length>8192||!value)return null;
 try{
  const h=JSON.parse(Buffer.from(value,'base64').toString('utf8'));
  if(typeof h.kid!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(h.kid)||typeof h.signature!=='string'||!h.signature||h.signature.length>4096)return null;
  const digest=String(h.digest||'SHA1').toUpperCase().replace(/-/g,'');
  if(!['SHA1','SHA256'].includes(digest))return null;
  return {...h,digest};
 }catch{return null}
}
function verify(body,message,header,key){
 const sig=Buffer.from(header.signature,'base64');
 const verifyOne=payload=>{const v=createVerify(header.digest);v.update(payload);v.end();return v.verify(key,sig)};
 // eBay's Node SDK verifies JSON.stringify(message); also accept the original signed bytes.
 return verifyOne(body)||verifyOne(JSON.stringify(message));
}
function deletion(message){
 if(message?.metadata?.topic!==TOPIC)return null;
 const n=message.notification,d=n?.data;
 if(typeof n?.notificationId!=='string'||!n.notificationId||n.notificationId.length>256||!d)return null;
 const ids=[d.username,d.userId,d.eiasToken].map(x=>typeof x==='string'&&x.length>0&&x.length<=1024?x:null);
 if(ids.every(x=>x===null))return null;
 return {event:createHash('sha256').update(n.notificationId).digest('hex'),ids};
}
export function createHandler({fetcher=(...args)=>globalThis.fetch(...args),lookupKey=getKey}={}){
 return async function handle(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/ebay/deletion')return reply(404);
  if(!env.EBAY_ENDPOINT||new URL(env.EBAY_ENDPOINT).origin!==url.origin)return reply(503);
  if(request.method==='GET'){
   const challenge=url.searchParams.get('challenge_code');
   if(!challenge)return reply(400);
   try{return reply(200,challengeResponse(challenge,env.EBAY_VERIFICATION_TOKEN,env.EBAY_ENDPOINT))}catch{return reply(503)}
  }
  if(request.method!=='POST')return reply(405);
  if(!env.DB||!env.EBAY_CLIENT_ID||!env.EBAY_CLIENT_SECRET)return reply(503);
  const header=parseHeader(request.headers.get('x-ebay-signature'));
  if(!header)return reply(412);
  if(Number(request.headers.get('content-length'))>65536)return reply(413);
  let body,msg;
  try{body=await request.text();if(Buffer.byteLength(body)>65536)return reply(413);msg=JSON.parse(body)}catch{return reply(400)}
  let stage='key';
  try{
   const key=await lookupKey(header.kid,env,fetcher);
   stage="verify"; if(!verify(body,msg,header,key))return reply(412);
   const job=deletion(msg);
   if(!job)return reply(400);
   // All persisted eBay records must be in this inventory. Never store raw notification IDs or payloads.
   // D1 batch is transactional: acknowledge only if deletion and receipt succeed.
   stage="database"; await env.DB.batch([
    env.DB.prepare('DELETE FROM ebay_records WHERE username = ? OR user_id = ? OR eias_token = ?').bind(...job.ids),
    env.DB.prepare('INSERT OR IGNORE INTO deletion_receipts(event_hash,completed_at) VALUES (?,?)').bind(job.event,new Date().toISOString())
   ]);
   return reply(204);
  }catch(e){console.warn("EBAY_DIAG stage="+stage+" type="+(e instanceof Error?e.name:"unknown")+" class="+(/illegal invocation/i.test(e?.message)?"invocation":/timeout/i.test(e?.message)?"timeout":/key|pem|decoder/i.test(e?.message)?"key-format":/not implemented|not supported/i.test(e?.message)?"runtime-support":"other"));return reply(503)}
 };
}
const deletionHandler=createHandler();
export default {
 fetch(request,env){return new URL(request.url).pathname==='/catalog'?publicCatalog(request,env):deletionHandler(request,env)},
 async scheduled(event,env){const group=scheduledGroup(new Date(event.scheduledTime));if(!group)return;try{const snapshot=await collect(group.country,env,(...a)=>globalThis.fetch(...a),group.category);await saveSnapshot(env.DB,snapshot);console.log('CATALOG '+group.country+' '+group.category+' '+snapshot.items.length)}catch{console.warn('CATALOG refresh failed '+group.country+' '+group.category)}}
};