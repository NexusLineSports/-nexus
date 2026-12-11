import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const script=fs.readFileSync(new URL('./browse-pilot.js',import.meta.url),'utf8');
class Element{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.events={};this.value='';this.checked=false;this.hidden=false;}
 append(...nodes){for(const n of nodes){if(n.tagName==='fragment')this.children.push(...n.children);else this.children.push(n)}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 addEventListener(n,f){this.events[n]=f}
 setAttribute(n,v){this[n]=v}
 scrollIntoView(){}
 fire(n){this.events[n]?.()}
}
async function setup(isMobile=true){
 const ids=['pilot-country','pilot-category','pilot-discounts','pilot-listings','pilot-status','pilot-search','pilot-sort','pilot-pagination','pilot-prev','pilot-next','pilot-page','pilot-page-label','pilot-toolbar','ebayTitle','pilot-description'];
 const el=Object.fromEntries(ids.map(id=>[id,new Element()]));
 el['pilot-country'].value='US';el['pilot-category'].value='all';el['pilot-sort'].value='featured';
 const categories=['technology','home','sports','tools'];
 const data=Array.from({length:118},(_,i)=>({id:String(i),country:'US',category:categories[i%4],title:'Product '+i,seller:'Seller '+i,price:i+1,currency:'USD',image:'https://i.ebayimg.com/x.jpg',url:'https://www.ebay.com/itm/'+i+'?campid=5339277196',feedbackPct:99,feedbackCount:1000,soldEstimate:i,discount:i%2===0?{percent:20,original:i+10}:null,checkedAt:Date.now()-1000,expiresAt:Date.now()+100000,shipping:null,returnsAccepted:true}));
 data.push({...data[0],id:'expired',title:'Expired',expiresAt:Date.now()-100});
 const doc={getElementById:id=>el[id],createElement:tag=>new Element(tag),createDocumentFragment:()=>new Element('fragment')};
 vm.runInNewContext(script,{document:doc,window:{matchMedia:()=>({matches:isMobile,addEventListener(){}})},URL,Intl,Date,setTimeout:()=>0,clearTimeout(){},fetch:async()=>({ok:true,json:async()=>({items:data})})});
 await new Promise(resolve=>setImmediate(resolve));return el;
}
test('mobile limits to eight, displays next page, excludes expired listings',async()=>{const e=await setup();assert.equal(e['pilot-listings'].children.length,8);assert.match(e['pilot-status'].textContent,/1-8 of 118/);e['pilot-next'].fire('click');assert.match(e['pilot-status'].textContent,/9-16 of 118/);e['pilot-page'].value='15';e['pilot-page'].fire('change');assert.equal(e['pilot-listings'].children.length,6);assert.equal(e['pilot-next'].disabled,true)});
test('desktop twelve; category, search, offers and sorting reset pages',async()=>{const e=await setup(false);assert.equal(e['pilot-listings'].children.length,12);e['pilot-category'].value='home';e['pilot-category'].fire('change');assert.match(e['pilot-status'].textContent,/of 30/);e['pilot-category'].value='all';e['pilot-category'].fire('change');e['pilot-discounts'].checked=true;e['pilot-discounts'].fire('change');assert.match(e['pilot-status'].textContent,/of 59/);e['pilot-discounts'].checked=false;e['pilot-discounts'].fire('change');e['pilot-sort'].value='sold';e['pilot-sort'].fire('change');assert.equal(e['pilot-listings'].children[0].children[1].textContent,'Product 117');e['pilot-search'].value='Seller 117';e['pilot-search'].fire('input');assert.equal(e['pilot-listings'].children.length,1);assert.equal(e['pilot-pagination'].hidden,true);assert.equal(e['pilot-listings'].children[0].children.at(-1).rel,'sponsored noopener noreferrer')});
