import {normalize} from './ebay-import.mjs';
import {evaluateListing} from './catalog-quality.mjs';
import {admitCatalog} from './catalog-policy.mjs';
import {destinations} from './ebay-destinations.mjs';
/** Trusted adapter input only: data must be from permitted eBay APIs plus real risk review.
 * A destination is not a marketplace. The US bestseller signal is not local Chile/Mexico sales.
 * Returns an in-memory staging result, not a public export.
 */
export function stageCatalog({destination,campaign,authorized,projected,activeListings,records,now=Date.now()}={}){
 if(!destinations[destination]||!/^\d{10}$/.test(campaign||'')||!Array.isArray(records)||authorized!==true)throw Error('Authorized destination and campaign required');
 const items=[],rejected={},seen=new Set();
 const reject=reason=>{rejected[reason]=(rejected[reason]||0)+1};
 for(const record of records){
  if(!record?.row||record.destination!==destination||record.sourceMarketplace!=='EBAY_US'||record.deliveryCountryVerified!==destination){reject('destination-unverified');continue}
  const item=normalize(record.row,'US',record.category,campaign,now);
  if(!item){reject('invalid-listing');continue}
  item.market=destination;
  if(seen.has(item.id)){reject('duplicate');continue}
  const evidence=record.evidence;
  if(evidence?.demand?.sourceMarketplace!=='EBAY_US'||evidence?.offer?.deliveryCountry!==destination||evidence?.offer?.shippingCurrency!==item.currency){reject('market-evidence-mismatch');continue}
  const q=evaluateListing(item,evidence,{now});
  if(!q.accepted){for(const reason of q.reasons)reject(reason);continue}
  items.push({...item,selection:q.selection,demandMarket:'US',deliveryCountry:destination,shippingCost:evidence.offer.shippingCost});seen.add(item.id);
 }
 if(!items.length)return {items:[],rejected,admitted:false,reason:'no-eligible-listings'};
 const gate=admitCatalog({projected,activeListings,verifiedDemand:true,authorized});
 if(!gate.ok)return {items:[],rejected,admitted:false,reason:gate.reason};
 if(activeListings<items.length)return {items:[],rejected,admitted:false,reason:'invalid-projected-count'};
 return {items,rejected,admitted:true};
}
