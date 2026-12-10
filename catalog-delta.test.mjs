import test from 'node:test';
import assert from 'node:assert/strict';
import {applyCatalogDelta,activeItems} from './catalog-delta.mjs';
const up=(id,price,day=1)=>({id,op:'upsert',at:'2026-12-0'+day+'T00:00:00Z',item:{id,title:'Product '+id,price,currency:'USD'}});
const del=(id,day)=>({id,op:'delete',at:'2026-12-0'+day+'T00:00:00Z'});
test('only affected items change',()=>{
 const a=applyCatalogDelta(new Map(),[up('a',10),up('b',20)]).state;
 const {state,stats}=applyCatalogDelta(a,[up('a',8,2)]);
 assert.equal(state.get('b'),a.get('b'));assert.equal(a.get('a').item.price,10);
 assert.equal(state.get('a').item.price,8);assert.equal(stats.updated,1);
});
test('replay and stale updates do not alter state',()=>{
 const e=up('a',8,2),a=applyCatalogDelta(new Map(),[e]).state;
 const {state,stats}=applyCatalogDelta(a,[e,up('a',10)]);
 assert.deepEqual(state,a);assert.equal(stats.replayed,1);assert.equal(stats.stale,1);
});
test('tombstones prevent stale resurrection',()=>{
 const a=applyCatalogDelta(new Map(),[up('a',10),del('a',3)]).state;
 assert.deepEqual([...activeItems(applyCatalogDelta(a,[up('a',8,2)]).state)],[]);
 assert.equal([...activeItems(applyCatalogDelta(a,[up('a',7,4)]).state)][0].price,7);
});
test('invalid batch is atomic with respect to input',()=>{
 const a=applyCatalogDelta(new Map(),[up('a',10)]).state;
 assert.throws(()=>applyCatalogDelta(a,[up('a',8,2),up('b',-1)]));
 assert.equal(a.get('a').item.price,10);assert.equal(a.size,1);
});
test('conflicting events rejected',()=>{
 const a=applyCatalogDelta(new Map(),[up('a',10)]).state;
 assert.throws(()=>applyCatalogDelta(a,[up('a',11)]),/Conflicting/);
});
test('export cannot mutate internal state',()=>{
 const a=applyCatalogDelta(new Map(),[up('a',10)]).state;
 const item=[...activeItems(a)][0];item.price=99;
 assert.equal(a.get('a').item.price,10);
});
