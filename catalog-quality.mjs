// Deterministic selection of listings; evidence must come from an authorized adapter.
// No claims of authenticity, safety or physical inspection are implied.
export const DEFAULT_QUALITY_POLICY=Object.freeze({minSellerFeedbackPct:98,minSellerFeedbackCount:100,maxDemandAgeDays:30});
export function evaluateListing(item,evidence,{now=Date.now(),policy=DEFAULT_QUALITY_POLICY}={}){
 const reasons=[];
 const recent=at=>{const t=Date.parse(at);return Number.isFinite(t)&&t<=now&&now-t<=policy.maxDemandAgeDays*86400000};
 if(!item?.id||!item?.market||!item?.category||!Number.isFinite(item.price)||item.price<=0||!(Date.parse(item.expiresAt)>now))reasons.push('invalid-or-expired-listing');
 if(!evidence||evidence.itemId!==item?.id||evidence.market!==item?.market||evidence.category!==item?.category)reasons.push('evidence-mismatch');
 const demand=evidence?.demand,seller=evidence?.seller,product=evidence?.product,offer=evidence?.offer;
 if(!recent(demand?.checkedAt)||!((demand?.source==='ebay-marketing-best-selling'&&Number.isInteger(demand.rank)&&demand.rank>0)||(demand?.source==='ebay-product-research'&&Number.isInteger(demand.unitsSold)&&demand.unitsSold>0)))reasons.push('demand-unverified');
 if(!recent(seller?.checkedAt)||!Number.isFinite(seller?.feedbackPercent)||seller.feedbackPercent<policy.minSellerFeedbackPct||seller.feedbackPercent>100||!Number.isInteger(seller?.feedbackCount)||seller.feedbackCount<policy.minSellerFeedbackCount)reasons.push('seller-evidence-insufficient');
 if(!product?.identity||!product?.manufacturerOrBrand||product?.condition!==item?.condition||product?.riskReview!=='clear')reasons.push('product-identity-or-risk-unresolved');
 if(offer?.availability!=='available'||!recent(offer?.checkedAt)||!Number.isFinite(offer?.shippingCost)||offer.shippingCost<0||!offer?.deliveryTerms||!offer?.returnTerms)reasons.push('offer-terms-unverified');
 if(reasons.length)return {accepted:false,reasons};
 return {accepted:true,reasons:[],selection:{standard:'rediveza-curated-v1',demandSource:demand.source,sellerFeedbackPct:seller.feedbackPercent,sellerFeedbackCount:seller.feedbackCount,totalCost:item.price+offer.shippingCost}};
}
