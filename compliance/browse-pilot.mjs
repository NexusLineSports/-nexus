import {Buffer} from 'node:buffer';
export const CAMPAIGN='5339277196';
export const GROUPS=Object.freeze({technology:'wireless mouse',home:'desk organizer',sports:'yoga mat',tools:'socket wrench set'});
export const COUNTRIES=['US','CL','MX'];
export const QUERIES=Object.freeze({technology:['wireless mouse','USB C hub','mechanical keyboard'],home:['desk organizer','kitchen storage organizer','desk lamp'],sports:['yoga mat','resistance bands','exercise foam roller'],tools:['socket wrench set','screwdriver set','tape measure']});
export const GROUP_CAP=30;
export const MARKET_CAP=GROUP_CAP*Object.keys(GROUPS).length;
export function scheduledGroup(date){const slot=Math.floor(date.getUTCHours()*60/10+date.getUTCMinutes()/10)%24;if(slot>=12)return null;return {country:COUNTRIES[Math.floor(slot/4)],category:Object.keys(GROUPS)[slot%4]}}
const MAX_AGE=6*3600000;
const ROOT='https://api.ebay.com/buy/browse/v1/';
const numeric=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x));
const urlOK=(u,hosts)=>{try{const x=new URL(u);return x.protocol==='https:'&&hosts.some(h=>x.hostname===h||x.hostname.endsWith('.'+h))&&!x.username&&!x.password}catch{return false}};
const affiliateOK=u=>urlOK(u,['ebay.com'])&&new URL(u).searchParams.get('campid')===CAMPAIGN;
const reputable=s=>numeric(s?.feedbackPercentage)&&Number(s.feedbackPercentage)>=98&&Number(s.feedbackPercentage)<=100&&numeric(s.feedbackScore)&&Number(s.feedbackScore)>=100;
export function selectItem(row,item,country,category,now=Date.now()){
 if(!COUNTRIES.includes(country)||!Object.hasOwn(GROUPS,category)||!row?.itemId||row.itemId!==item?.itemId||!reputable(item.seller)||!item.seller.username||!item.buyingOptions?.includes('FIXED_PRICE'))return null;
 const price=Number(item.price?.value),currency=item.price?.currency,link=item.itemAffiliateWebUrl||row.itemAffiliateWebUrl;
 if(!numeric(item.price?.value)||price<=0||!['USD'].includes(currency)||!affiliateOK(link)||!urlOK(item.image?.imageUrl,['ebayimg.com'])||!item.title||!item.condition||typeof item.returnTerms?.returnsAccepted!=='boolean')return null;
 const avail=item.estimatedAvailabilities||[];
 if(!avail.some(a=>['IN_STOCK','LIMITED_STOCK'].includes(a.estimatedAvailabilityStatus)||numeric(a.estimatedAvailableQuantity)&&Number(a.estimatedAvailableQuantity)>0))return null;
 const end=item.itemEndDate?Date.parse(item.itemEndDate):now+MAX_AGE;
 if(!Number.isFinite(end)||end<=now)return null;
 const ship=(item.shippingOptions||[]).find(s=>numeric(s.shippingCost?.value)&&Number(s.shippingCost.value)>=0&&s.shippingCost.currency===currency&&s.shipToLocationUsedForEstimate?.country===country);
 const sold=avail.map(a=>a.estimatedSoldQuantity).find(x=>numeric(x)&&Number(x)>=0);
 const mp=item.marketingPrice;
 const discount=numeric(mp?.discountPercentage)&&Number(mp.discountPercentage)>0&&Number(mp.discountPercentage)<100&&mp.originalPrice?.currency===currency&&Number(mp.originalPrice.value)>price?{percent:Number(mp.discountPercentage),original:Number(mp.originalPrice.value)}:null;
 const review=item.primaryProductReviewRating;
 const rating=numeric(review?.averageRating)&&numeric(review?.reviewCount)&&Number(review.reviewCount)>0?{value:Number(review.averageRating),count:Number(review.reviewCount)}:null;
 return {id:item.itemId,country,category,title:String(item.title).slice(0,250),image:item.image.imageUrl,url:link,price,currency,condition:String(item.condition),seller:String(item.seller.username),feedbackPct:Number(item.seller.feedbackPercentage),feedbackCount:Number(item.seller.feedbackScore),topRated:item.topRatedBuyingExperience===true,shipping:ship?Number(ship.shippingCost.value):null,shippingEstimateOnly:true,returnsAccepted:item.returnTerms.returnsAccepted,returnDays:item.returnTerms.returnPeriod?.unit==='DAY'?Number(item.returnTerms.returnPeriod.value):null,returnPayer:item.returnTerms.returnShippingCostPayer||null,soldEstimate:sold===undefined?null:Number(sold),rating,discount,checkedAt:now,expiresAt:Math.min(end,now+MAX_AGE)};
}
export async function collect(country,env,fetcher=globalThis.fetch,onlyCategory=null){
 if(!COUNTRIES.includes(country)||onlyCategory!==null&&!Object.hasOwn(GROUPS,onlyCategory))throw Error('Country or category');
 const start=Date.now();
 const res=await fetcher('https://api.ebay.com/identity/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(env.EBAY_CLIENT_ID+':'+env.EBAY_CLIENT_SECRET).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',redirect:'manual',signal:AbortSignal.timeout(10000)});
 if(!res.ok)throw Error('OAuth HTTP '+res.status);
 const token=(await res.json()).access_token;
 if(typeof token!=='string')throw Error('Invalid token');
 const headers={Authorization:'Bearer '+token,'X-EBAY-C-MARKETPLACE-ID':'EBAY_US','X-EBAY-C-ENDUSERCTX':'affiliateCampaignId='+CAMPAIGN+',contextualLocation='+encodeURIComponent('country='+country)};
 const request=async path=>{const r=await fetcher(ROOT+path,{headers,redirect:'manual',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Browse HTTP '+r.status);return r.json()};
 const out=[],seen=new Set();
 for(const category of Object.keys(GROUPS)){
  if(onlyCategory!==null&&category!==onlyCategory)continue;
  for(const q of QUERIES[category]){
   const result=await request('item_summary/search?'+new URLSearchParams({q,limit:'30',filter:'deliveryCountry:'+country+',buyingOptions:{FIXED_PRICE}'}));
   let attempts=0;
   for(const row of result.itemSummaries||[]){
    if(attempts>=10)break;
    if(!row.itemId||seen.has(row.itemId)||!reputable(row.seller))continue;
    attempts++;
    try{const detail=await request('item/'+encodeURIComponent(row.itemId));const item=selectItem(row,detail,country,category,Date.now());if(item){out.push(item);seen.add(item.id)}}catch{}
   }
  }
 }
 return {country,category:onlyCategory,start,items:out};
}
// All inventory prefixes end in ':'; ';' is its immediate ASCII successor.
// A half-open BINARY range uses the existing record_id primary-key index.
function prefixBounds(prefix){return [prefix,prefix.slice(0,-1)+';']}
export async function saveSnapshot(db,{country,category=null,start,items}){
 if(!COUNTRIES.includes(country)||!Number.isFinite(start)||category!==null&&!Object.hasOwn(GROUPS,category)||items.length>(category===null?MARKET_CAP:GROUP_CAP))throw Error('Invalid snapshot');
 const prefix='pilot:'+country+':'+(category===null?'':category+':');
 const since=new Date(start).toISOString();
 const statements=[db.prepare('DELETE FROM ebay_records WHERE record_id >= ? AND record_id < ?').bind(...prefixBounds(prefix))];
 for(const i of items){
  if(i.country!==country||!i.seller||!i.id||category!==null&&i.category!==category)throw Error('Invalid record');
  statements.push(db.prepare("INSERT INTO ebay_records(record_id,username,payload) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM deletion_receipts WHERE completed_at >= ?)").bind('pilot:'+country+':'+i.category+':'+i.id,i.seller,JSON.stringify(i),since));
 }
 await db.batch(statements);
}
export async function publicCatalog(request,env){
 const url=new URL(request.url),country=url.searchParams.get('country')||'US';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'https://rediveza.pages.dev','X-Content-Type-Options':'nosniff'};
 const reply=(s,b)=>new Response(JSON.stringify(b),{status:s,headers});
 if(request.method!=='GET'||!COUNTRIES.includes(country)||!env.DB)return reply(400,{items:[]});
 try{
  const r=await env.DB.prepare('SELECT payload FROM ebay_records WHERE record_id >= ? AND record_id < ? LIMIT 128').bind(...prefixBounds('pilot:'+country+':')).all();
  const now=Date.now(),seen=new Set(),items=r.results.map(r=>JSON.parse(r.payload)).filter(i=>i.country===country&&i.checkedAt<=now&&i.expiresAt>now&&!seen.has(i.id)&&seen.add(i.id));
  return reply(200,{country,selection:'seller-reputation-pilot',items});
 }catch{return reply(503,{items:[]})}
}
