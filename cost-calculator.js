(function(){
"use strict";
const form=document.getElementById('cost-form');
if(!form)return;
const result=document.getElementById('cost-result');
const sum=(d,o)=>Math.round((Number(d.get(o+'0'))+Number(d.get(o+'1'))+Number(d.get(o+'2'))+Number(d.get(o+'3')))*Number(d.get(o+'4'))*100)/100;
form.addEventListener('submit',e=>{
 e.preventDefault();
 if(!form.reportValidity())return;
 const d=new FormData(form),cur=String(d.get('currency')).toUpperCase();
 const a=sum(d,'A'),b=sum(d,'B');
 if(!Number.isFinite(a)||!Number.isFinite(b))return;
 let fmt;try{fmt=new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:cur,currencyDisplay:'code',maximumFractionDigits:2});}catch{return;}
 document.getElementById('cost-a').textContent='A — '+form.dataset.total+': '+fmt.format(a);
 document.getElementById('cost-b').textContent='B — '+form.dataset.total+': '+fmt.format(b);
 document.getElementById('cost-difference').textContent=a===b?form.dataset.equal:form.dataset.cheaper+(a<b?'A':'B')+' — '+form.dataset.difference+': '+fmt.format(Math.abs(a-b));
 document.getElementById('cost-warning').textContent=d.has('Aconfirmed')&&d.has('Bconfirmed')?'':form.dataset.warning;
 result.hidden=false;
});
})();
