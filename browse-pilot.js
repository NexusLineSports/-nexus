(()=>{'use strict';
const by=id=>document.getElementById(id);
const country=by('pilot-country'),category=by('pilot-category'),deals=by('pilot-discounts'),grid=by('pilot-listings'),status=by('pilot-status'),search=by('pilot-search'),sort=by('pilot-sort'),pagination=by('pilot-pagination'),prev=by('pilot-prev'),next=by('pilot-next'),pageSelect=by('pilot-page');
if(!country||!grid||!search||!sort||!pagination||!prev||!next||!pageSelect)return;
const mobile=window.matchMedia('(max-width: 640px)');
let items=[],seq=0,timer,page=1,loading=false;
const groups=['technology','home','sports','tools'];
const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==null)e.textContent=txt;if(cls)e.className=cls;return e};
const money=(v,c)=>new Intl.NumberFormat(country.value==='US'?'en-US':'es',{style:'currency',currency:c,currencyDisplay:'code'}).format(v);
const msg=(en,es)=>country.value==='US'?en:es;
function safe(u,host){try{const a=new URL(u);return a.protocol==='https:'&&(a.hostname===host||a.hostname.endsWith('.'+host))&&!a.username&&!a.password}catch{return false}}
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function order(list,mode){
 const copy=[...list];
 if(mode==='sold')return copy.sort((a,b)=>(b.soldEstimate??-1)-(a.soldEstimate??-1));
 if(mode==='price')return copy.sort((a,b)=>a.currency.localeCompare(b.currency)||a.price-b.price);
 if(mode==='feedback')return copy.sort((a,b)=>b.feedbackPct-a.feedbackPct||b.feedbackCount-a.feedbackCount);
 if(mode==='discount')return copy.sort((a,b)=>(b.discount?.percent||0)-(a.discount?.percent||0));
 const buckets=groups.map(g=>copy.filter(x=>x.category===g));buckets.push(copy.filter(x=>!groups.includes(x.category)));
 const ordered=[];for(let i=0;i<Math.max(0,...buckets.map(b=>b.length));i++)for(const b of buckets)if(b[i])ordered.push(b[i]);return ordered;
}
function cardFor(x){
 const card=make('article',null,'pilot-card');
 const image=make('div',null,'pilot-media'),img=make('img',null,'pilot-image');img.src=x.image;img.alt=x.title;img.loading='lazy';img.decoding='async';image.append(img);
 if(x.discount)image.append(make('span','-'+x.discount.percent+'%','pilot-discount-tag'));
 const name=make('h3',x.title);name.title=x.title;
 const price=make('div',null,'pilot-price-row');price.append(make('span',money(x.price,x.currency),'pilot-price'));
 if(x.discount){const old=make('s',money(x.discount.original,x.currency),'pilot-old-price');price.append(old)}
 const trust=make('p',msg('Seller ','Vendedor ')+x.feedbackPct+'%','pilot-trust');
 card.append(image,name,price,trust);
 const detail=make('details',null,'pilot-detail');detail.append(make('summary',msg('Product details','Ver detalles')));
 detail.append(make('p',x.title),make('p',msg('Condition: ','Estado: ')+x.condition),make('p',msg('Seller: ','Vendedor: ')+x.seller+' / '+x.feedbackPct+'% / '+x.feedbackCount+msg(' feedback points',' puntos de reputaci\u00f3n')));
 if(x.topRated)detail.append(make('p',msg('eBay Top Rated buying experience','Experiencia de compra Top Rated de eBay')));
 if(x.soldEstimate!==null&&x.soldEstimate!==undefined)detail.append(make('p',msg('Estimated sold for this listing: ','Ventas estimadas del anuncio: ')+x.soldEstimate));
 if(x.rating)detail.append(make('p',msg('Product reviews: ','Valoraci\u00f3n del producto: ')+x.rating.value+'/5 ('+x.rating.count+')'));
 if(x.discount)detail.append(make('p',msg('Discount reported by eBay: ','Descuento informado por eBay: ')+x.discount.percent+'%'));
 detail.append(make('p',x.shipping===null||x.shipping===undefined?msg('Check shipping for your address on eBay','Consulta el env\u00edo a tu direcci\u00f3n en eBay'):msg('Indicative shipping: ','Env\u00edo orientativo: ')+money(x.shipping,x.currency)+msg(' (confirm address)',' (confirma tu direcci\u00f3n)')),make('p',x.returnsAccepted?msg('Returns accepted','Acepta devoluciones')+(x.returnDays?' / '+x.returnDays+msg(' days',' d\u00edas'):''):msg('Returns not accepted; see eBay terms','No acepta devoluciones; consulta condiciones de eBay')),make('p',msg('Checked: ','Consultado: ')+new Date(x.checkedAt).toLocaleString()));
 card.append(detail);
 const a=make('a',msg('View on eBay','Ver en eBay'),'pilot-buy');a.href=x.url;a.rel='sponsored noopener noreferrer';a.target='_blank';a.setAttribute('aria-label',msg('View on eBay: ','Ver en eBay: ')+x.title);card.append(a);return card;
}
function render(){
 if(loading)return;
 clearTimeout(timer);grid.replaceChildren();const now=Date.now(),valid=items.filter(x=>x.country===country.value&&x.expiresAt>now&&x.checkedAt<=now&&safe(x.image,'ebayimg.com')&&safe(x.url,'ebay.com')&&new URL(x.url).searchParams.get('campid')==='5339277196');
 const q=normalize(search.value).trim();const selected=order(valid.filter(x=>(category.value==='all'||x.category===category.value)&&(!deals.checked||x.discount)&&(!q||q.split(/\s+/).every(word=>normalize(x.title+' '+x.seller).includes(word)))),sort.value);
 const size=mobile.matches?8:12,total=Math.max(1,Math.ceil(selected.length/size));page=Math.max(1,Math.min(page,total));const start=(page-1)*size,end=Math.min(start+size,selected.length);
 status.textContent=selected.length?msg('Showing '+(start+1)+'-'+end+' of '+selected.length+' products','Mostrando '+(start+1)+'-'+end+' de '+selected.length+' productos'):msg('No current products match. Try another category or clear filters.','No hay productos vigentes para esta selecci\u00f3n. Prueba otra categor\u00eda o borra los filtros.');
 const fragment=document.createDocumentFragment();for(const x of selected.slice(start,end))fragment.append(cardFor(x));grid.append(fragment);
 pagination.hidden=total<=1;prev.disabled=page<=1;next.disabled=page>=total;prev.textContent=msg('Previous','Anterior');next.textContent=msg('Next','Siguiente');by('pilot-page-label').textContent=msg('Page','P\u00e1gina');pageSelect.replaceChildren();
 for(let n=1;n<=total;n++){const opt=make('option',n+' / '+total);opt.value=String(n);pageSelect.append(opt)}pageSelect.value=String(page);
 const expiries=valid.map(x=>x.expiresAt-now);if(expiries.length)timer=setTimeout(render,Math.min(...expiries)+50);
}
function jump(n){page=n;render();by('pilot-toolbar').scrollIntoView({behavior:'auto',block:'start'})}
function reset(){page=1;render()}
async function load(){
 const current=++seq;loading=true;clearTimeout(timer);items=[];page=1;grid.replaceChildren();pagination.hidden=true;
 by('ebayTitle').textContent=msg('Discover eBay products','Descubre productos de eBay');by('pilot-description').textContent=msg('Selected listings from sellers with at least 98% positive feedback and 100 feedback points. This is not an official bestseller or product-quality ranking.','Anuncios seleccionados de vendedores con al menos 98% de reputaci\u00f3n positiva y 100 puntos de valoraci\u00f3n. No es un ranking oficial de ventas ni una certificaci\u00f3n de calidad.');search.placeholder=msg('Search by product or seller','Busca por producto o vendedor');status.textContent=msg('Checking current listings...','Consultando anuncios vigentes...');
 try{const r=await fetch('https://compliance.ready-nexus-pro.workers.dev/catalog?country='+country.value,{cache:'no-store'});if(!r.ok)throw Error('Catalog');const d=await r.json();if(current!==seq)return;items=Array.isArray(d.items)?d.items:[];loading=false;render()}catch{if(current===seq){loading=false;status.textContent=msg('Current catalog is temporarily unavailable. You can browse eBay directly.','El cat\u00e1logo vigente no est\u00e1 disponible temporalmente. Puedes explorar eBay directamente.')}}}
 country.addEventListener('change',load);category.addEventListener('change',reset);deals.addEventListener('change',reset);search.addEventListener('input',reset);sort.addEventListener('change',reset);prev.addEventListener('click',()=>jump(page-1));next.addEventListener('click',()=>jump(page+1));pageSelect.addEventListener('change',()=>jump(Number(pageSelect.value)));mobile.addEventListener('change',reset);load();
})();
