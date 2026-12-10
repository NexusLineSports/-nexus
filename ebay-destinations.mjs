export const destinations=Object.freeze({
 US:{sourceMarketplace:'EBAY_US',currency:'USD',language:'en-US'},
 CL:{sourceMarketplace:'EBAY_US',currency:'USD',language:'es-CL'},
 MX:{sourceMarketplace:'EBAY_US',currency:'USD',language:'es-MX'}
});
export function browseRequest(destination,epid,campaign){
 const m=destinations[destination];
 if(!m||!/^\d+$/.test(epid)||!/^\d{10}$/.test(campaign))throw Error('Invalid destination, product ID or campaign');
 const url=new URL('https://api.ebay.com/buy/browse/v1/item_summary/search');
 url.search=new URLSearchParams({epid,limit:'50',filter:'buyingOptions:{FIXED_PRICE},deliveryCountry:'+destination});
 return {url:url.href,headers:{'X-EBAY-C-MARKETPLACE-ID':m.sourceMarketplace,'X-EBAY-C-ENDUSERCTX':'affiliateCampaignId='+campaign+',contextualLocation=country%3D'+destination}};
}
