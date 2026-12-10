// Preliminary fail-closed admission guard. Input forecasts are account-wide,
// include all other workloads and the projected admission, and must be measured.
export const PHASE_ONE_CAP=100_000_000;
export const FREE_LIMITS=Object.freeze({r2Bytes:10_000_000_000,r2ClassA:1_000_000,r2ClassB:10_000_000,d1Bytes:5_000_000_000,d1Writes:100_000,d1Reads:5_000_000,workerRequests:100_000});
export function admitCatalog({projected,activeListings,verifiedDemand,authorized,limits=FREE_LIMITS}={}){
 if(authorized!==true||verifiedDemand!==true)return {ok:false,reason:'authorization-or-demand-missing'};
 if(!Number.isSafeInteger(activeListings)||activeListings<1||activeListings>PHASE_ONE_CAP)return {ok:false,reason:'listing-cap'};
 for(const key of Object.keys(FREE_LIMITS)){
  const n=projected?.[key],limit=limits?.[key];
  if(!Number.isFinite(n)||n<0||!Number.isFinite(limit)||limit<=0||limit>FREE_LIMITS[key])return {ok:false,reason:'unknown-or-invalid-budget',resource:key};
  if(n>Math.floor(limit*0.8))return {ok:false,reason:'free-budget-reserve',resource:key};
 }
 return {ok:true};
}
