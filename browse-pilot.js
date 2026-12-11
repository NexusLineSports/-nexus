(()=>{'use strict';
const country=document.getElementById('pilot-country'),category=document.getElementById('pilot-category'),deals=document.getElementById('pilot-discounts'),grid=document.getElementById('pilot-listings'),status=document.getElementById('pilot-status');
if(!country||!grid)return;
let items=[],seq=0,timer;
const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==null)e.textContent=txt;if(cls)e.className=cls;return e};
const money=(v,c)=>new Intl.NumberFormat(country.value==='US'?'en-US':'es',{style:'currency',currency:c,currencyDisplay:'code'}).format(v);
function language(){return country.value!=='US'}
function msg(en,es){return language()?es:en}
function safe(u,host){try{const a=new URL(u);return a.protocol==='https:'&&(a.hostname===host||a.hostname.endsWith('.'+host))}catch{return false}}
function render(){clearTimeout(timer);grid.replaceChildren();const now=Date.now(),valid=items.filter(x=>x.country===country.value&&x.expiresAt>now&&x.checkedAt<=now&&safe(x.image,'ebayimg.com')&&safe(x.url,'ebay.com')&&new URL(x.url).searchParams.get('campid')==='5339277196');
const selected=valid.filter(x=>(category.value==='all'||x.category===category.value)&&(!deals.checked||x.discount));
status.textContent=selected.length?msg(selected.length+' current listings; prices checked by eBay API.',selected.length+' anuncios vigentes; precios consultados mediante API de eBay.'):msg('No current listings match this selection. Explore eBay deals or try another category.','No hay anuncios vigentes para esta selección. Explora las ofertas de eBay o prueba otra categoría.');
for(const x of selected){const card=make('article',null,'ebay-manual-card pilot-card');const img=make('img',null,'pilot-image');img.src=x.image;img.alt=x.title;img.loading='lazy';card.append(img,make('h3',x.title),make('p',money(x.price,x.currency),'pilot-price'),make('p',msg('Condition: ','Estado: ')+x.condition),make('p',msg('Seller: ','Vendedor: ')+x.seller+' · '+x.feedbackPct+'% · '+x.feedbackCount+msg(' feedback points',' puntos de reputación')));
if(x.topRated)card.append(make('p',msg('eBay Top Rated buying experience','Experiencia de compra Top Rated de eBay')));
if(x.soldEstimate!==null)card.append(make('p',msg('Estimated sold for this listing: ','Ventas estimadas del anuncio: ')+x.soldEstimate));
if(x.rating)card.append(make('p',msg('Product reviews: ','Valoración del producto: ')+x.rating.value+'/5 ('+x.rating.count+')'));
if(x.discount)card.append(make('p',msg('eBay-listed discount: ','Descuento informado por eBay: ')+x.discount.percent+'% · '+msg('was ','antes ')+money(x.discount.original,x.currency),'pilot-discount'));
card.append(make('p',x.shipping===null?msg('Check shipping at eBay for your address','Consulta el envío a tu dirección en eBay'):msg('Indicative shipping: ','Envío orientativo: ')+money(x.shipping,x.currency)+msg(' (confirm address)',' (confirma tu dirección)')),make('p',x.returnsAccepted?msg('Returns accepted','Acepta devoluciones')+(x.returnDays?' · '+x.returnDays+msg(' days',' días'):''):msg('Returns not accepted; see eBay terms','No acepta devoluciones; consulta condiciones de eBay')),make('p',msg('Checked: ','Consultado: ')+new Date(x.checkedAt).toLocaleString(),'ebay-note'));
const a=make('a',msg('View offer on eBay','Ver oferta en eBay'),'ebay-buy');a.href=x.url;a.rel='sponsored noopener noreferrer';a.target='_blank';card.append(a);grid.append(card)}
const expiries=valid.map(x=>x.expiresAt-now);if(expiries.length)timer=setTimeout(render,Math.min(...expiries)+50);
}
async function load(){const current=++seq;items=[];grid.replaceChildren();document.getElementById('ebayTitle').textContent=msg('Discover eBay products','Descubre productos de eBay');document.getElementById('pilot-description').textContent=msg('Selected listings from sellers with at least 98% positive feedback and 100 feedback points. This is not an official bestseller or product-quality ranking.','Anuncios seleccionados de vendedores con al menos 98% de reputación positiva y 100 puntos de valoración. No es un ranking oficial de ventas ni una certificación de calidad.');status.textContent=msg('Checking current listings...','Consultando anuncios vigentes...');
try{const r=await fetch('https://compliance.ready-nexus-pro.workers.dev/catalog?country='+country.value,{cache:'no-store'});if(!r.ok)throw Error('Catalog');const d=await r.json();if(current!==seq)return;items=Array.isArray(d.items)?d.items:[];render()}catch{if(current===seq){status.textContent=msg('Current catalog is temporarily unavailable. You can browse eBay directly.','El catálogo vigente no está disponible temporalmente. Puedes explorar eBay directamente.')}}
}
country.addEventListener('change',load);category.addEventListener('change',render);deals.addEventListener('change',render);load();
})();
