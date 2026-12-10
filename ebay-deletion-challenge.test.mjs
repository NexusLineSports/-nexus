import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {challengeResponse} from './ebay-deletion-challenge.mjs';
const token='a'.repeat(32), endpoint='https://example.com/ebay/deletion';
test('challenge matches exact eBay concatenation and SHA-256',()=>{
 const expected=createHash('sha256').update('challenge'+token+endpoint).digest('hex');
 assert.deepEqual(challengeResponse('challenge',token,endpoint),{challengeResponse:expected});
});
test('different registered path changes response',()=>{
 assert.notEqual(challengeResponse('challenge',token,endpoint).challengeResponse,challengeResponse('challenge',token,endpoint+'/').challengeResponse);
});
test('invalid settings fail closed',()=>{
 assert.throws(()=>challengeResponse('',token,endpoint));
 assert.throws(()=>challengeResponse('challenge','short',endpoint));
 assert.throws(()=>challengeResponse('challenge',token,'http://example.com/'));
});
