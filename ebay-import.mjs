import {writeFile,rename,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const markets={US:{id:'EBAY_US',currency:'USD',queries:[['home','home storage'],['tech','computer accessories'],['sports','fitness equipment'],['tools','power tools']]},ES:{id:'EBAY_ES',currency:'EUR',queries:[['home','hogar cocina'],['tech','accesorios informatica'],['sports','fitness deporte'],['tools','herramientas electricas']]}};
const hosts=new Set(['www.ebay.com','www.ebay.es','rover.ebay.com','rover.ebay.es']);
export function normalize(row,market,category,campaign,now=Date.now()){
 const p=Number(row?.price?.value), end=row?.itemEndDate?Date.parse(row.itemEndDate):Infinity;
 if(!row?.itemId||!row.title||!row.condition||!row.image?.imageUrl||!Number.isFinite(p)||p<=0||row.price.currency!==markets[market].currency||!(end>now))return null;
 if(!row.buyingOptions?.includes('FIXED_PRICE'))return null;
 try{const link=new URL(row.itemAffiliateWebUrl),image=new URL(row.image.imageUrl);
 if(link.protocol!=='https:'||!hosts.has(link.hostname)||link.searchParams.get('campid')!==campaign||image.protocol!=='https:'||!image.hostname.endsWith('.ebayimg.com'))return null;
 return {id:row.itemId,title:row.title,category,market,price:p,currency:row.price.currency,condition:row.condition,image:image.href,url:link.href,checkedAt:new Date(now).toISOString(),expiresAt:new Date(Math.min(end,now+5*3600000)).toISOString()};
 }catch{return null}
}
async function json(url,options){const r=await fetch(url,{...options,signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('eBay request failed: HTTP '+r.status);return r.json()}
async function main(){
 throw Error('Legacy keyword import retired: use the curated staging pipeline after API and compliance approval. No catalog changed.');
 const {EBAY_CLIENT_ID,EBAY_CLIENT_SECRET,EBAY_CAMPAIGN_ID,EBAY_PRODUCTION_AUTHORIZED}=process.env;
 if(EBAY_PRODUCTION_AUTHORIZED!=='yes'||!EBAY_CLIENT_ID||!EBAY_CLIENT_SECRET||!/^\d{10}$/.test(EBAY_CAMPAIGN_ID||''))throw Error('Production authorization, developer credentials and verified EPN campaign required. No catalog changed.');
 const market=process.argv[2]||'ES', target=Number(process.argv[3]||1000);
 if(!markets[market]||!Number.isInteger(target)||target<1||target>5000)throw Error('Choose US or ES and 1–5000 listings per category');
 const m=markets[market], auth=await json('https://api.ebay.com/identity/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(EBAY_CLIENT_ID+':'+EBAY_CLIENT_SECRET).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',scope:'https://api.ebay.com/oauth/api_scope'})});
 const out=[],seen=new Set(),counts={};for(const [category,q] of m.queries){counts[category]=0;
 for(let offset=0;offset<10000&&counts[category]<target;offset+=200){const u=new URL('https://api.ebay.com/buy/browse/v1/item_summary/search');u.search=new URLSearchParams({q,limit:'200',offset:String(offset),filter:'buyingOptions:{FIXED_PRICE},deliveryCountry:'+market});
 const response=await json(u,{headers:{Authorization:'Bearer '+auth.access_token,'X-EBAY-C-MARKETPLACE-ID':m.id,'X-EBAY-C-ENDUSERCTX':'affiliateCampaignId='+EBAY_CAMPAIGN_ID}});
 for(const row of response.itemSummaries||[]){if(counts[category]>=target)break;const item=normalize(row,market,category,EBAY_CAMPAIGN_ID);if(item&&!seen.has(item.id)){seen.add(item.id);out.push(item);counts[category]++}}
 if(!response.next)break;
 }}
 if(!out.length)throw Error('No eligible listings; existing catalog unchanged');
 const dir=resolve('catalog');await mkdir(dir,{recursive:true});const dest=resolve(dir,market+'.json');await writeFile(dest+'.tmp',JSON.stringify({source:'eBay Browse API',market,generatedAt:new Date().toISOString(),counts,items:out}));await rename(dest+'.tmp',dest);console.log(JSON.stringify({market,counts,total:out.length}));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main().catch(e=>{console.error(e.message);process.exitCode=1});
