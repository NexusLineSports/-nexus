import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createSign,createHash} from 'node:crypto';
import {createHandler} from './worker.mjs';
const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const endpoint='https://example.com/ebay/deletion';
const env={EBAY_ENDPOINT:endpoint,EBAY_VERIFICATION_TOKEN:'v'.repeat(40),EBAY_CLIENT_ID:'test',EBAY_CLIENT_SECRET:'test'};
const message={metadata:{topic:'MARKETPLACE_ACCOUNT_DELETION'},notification:{notificationId:'test-1',data:{username:'test-user',userId:'test-id'}}};
function signed(payload=message, mutate=false){
 const body=JSON.stringify(payload),sign=createSign('SHA256');sign.update(body);sign.end();
 const header=Buffer.from(JSON.stringify({kid:'test-key',digest:'SHA256',signature:sign.sign(privateKey).toString('base64')})).toString('base64');
 return new Request(endpoint,{method:'POST',headers:{'x-ebay-signature':header},body:mutate?body.replace('test-user','other-user'):body});
}
function fixture(fail=false){
 const calls=[];
 const DB={prepare(sql){return {bind(...params){return {sql,params}}}},async batch(stmts){calls.push(stmts);if(fail)throw Error('DB failed')}};
 const handle=createHandler({lookupKey:async()=>publicKey});
 return {calls,handle,env:{...env,DB}};
}
test('GET challenge matches eBay hash and wrong path is rejected',async()=>{
 const {handle,env}=fixture();
 const r=await handle(new Request(endpoint+'?challenge_code=abc'),env);
 assert.equal(r.status,200);
 assert.equal((await r.json()).challengeResponse,createHash('sha256').update('abc'+env.EBAY_VERIFICATION_TOKEN+endpoint).digest('hex'));
 assert.equal((await handle(new Request('https://example.com/no'),env)).status,404);
});
test('signed deletion commits atomic delete and hashed receipt',async()=>{
 const {handle,env,calls}=fixture();assert.equal((await handle(signed(),env)).status,204);
 assert.equal(calls.length,1);assert.equal(calls[0].length,2);assert.deepEqual(calls[0][0].params,['test-user','test-id',null]);
 assert.equal(calls[0][1].params[0],createHash('sha256').update('test-1').digest('hex'));
});
test('missing signature rejected without write',async()=>{
 const {handle,env,calls}=fixture();assert.equal((await handle(new Request(endpoint,{method:'POST',body:'{}'}),env)).status,412);assert.equal(calls.length,0);
});
test('tampered payload rejected without write',async()=>{
 const {handle,env,calls}=fixture();assert.equal((await handle(signed(message,true),env)).status,412);assert.equal(calls.length,0);
});
test('wrong topic rejected',async()=>{
 const {handle,env,calls}=fixture();assert.equal((await handle(signed({...message,metadata:{topic:'OTHER'}}),env)).status,400);assert.equal(calls.length,0);
});
test('storage failure does not acknowledge notification',async()=>{
 const {handle,env}=fixture(true);assert.equal((await handle(signed(),env)).status,503);
});
test('missing bindings fail closed',async()=>{
 const {handle}=fixture();assert.equal((await handle(signed(),env)).status,503);
});
