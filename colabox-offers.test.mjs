import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {colaboxSection,colaboxScript} from './colabox-content.mjs';
const source=fs.readFileSync('colabox-offers.js','utf8');
function run(time){const sale={hidden:true},prices=[262,219].map(p=>({hidden:true,dataset:{colaboxPrice:String(p)}}));class Clock extends Date{static now(){return Date.parse(time)}};vm.runInNewContext(source,{Date:Clock,document:{querySelectorAll:s=>s==='[data-colabox-sale]'?[sale]:prices}});return {sale,prices};}
test('discount and deadline Pacific time',()=>{const {sale,prices}=run('2026-12-28T07:59:59Z');assert.equal(sale.hidden,false);assert.match(prices[0].textContent,/241\.04/);assert.match(prices[1].textContent,/201\.48/);assert.ok(prices.every(p=>!p.hidden));});
test('expired sale is hidden and coupon stays visible',()=>{const {sale,prices}=run('2026-12-28T08:00:00Z');assert.equal(sale.hidden,true);assert.ok(prices.every(p=>p.hidden&&!p.textContent));assert.match(colaboxSection,/COLAAWIN8/);});
test('both pages preserve shared section and sponsored affiliate links',()=>{for(const path of ['index.html','guides/technology/index.html']){const html=fs.readFileSync(path,'utf8');assert.ok(html.includes(colaboxSection));assert.ok(html.includes(colaboxScript));}assert.equal((colaboxSection.match(/rel="sponsored noopener noreferrer"/g)||[]).length,2);assert.equal((colaboxSection.match(/awinmid=131247&amp;awinaffid=3184519/g)||[]).length,2);});
