/** Provider-neutral delta reducer. No network, publication or AI calls.
 * Use for bounded partitions. Input events must be normalized and authorized
 * by the provider-specific adapter. State must retain deletion tombstones.
 */
function stamp(at) {
  if (typeof at !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(at)) throw Error('UTC timestamp required');
  const time=Date.parse(at);
  if (!Number.isFinite(time)) throw Error('Invalid timestamp');
  return time;
}
function canonical(x) {
  if(Array.isArray(x)) return '['+x.map(canonical).join(',')+']';
  if(x && typeof x==='object') return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  return JSON.stringify(x);
}
export function applyCatalogDelta(previous, events) {
  if (!(previous instanceof Map) || !Array.isArray(events)) throw TypeError('Expected Map and array');
  const state=new Map(previous), stats={inserted:0,updated:0,deleted:0,stale:0,replayed:0};
  for(const e of events) {
    if (!e || typeof e.id!=='string' || !e.id.trim() || !['upsert','delete'].includes(e.op)) throw Error('Invalid event');
    const time=stamp(e.at);
    const entry={id:e.id,op:e.op,time};
    if(e.op==='upsert') {
      const p=e.item;
      if(!p || p.id!==e.id || typeof p.title!=='string' || !p.title.trim() || !Number.isFinite(p.price) || p.price<=0 || !/^[A-Z]{3}$/.test(p.currency??'')) throw Error('Invalid normalized listing');
      entry.item=structuredClone(p);
    }
    const old=state.get(e.id);
    if(old && time<old.time){stats.stale++;continue;}
    if(old && time===old.time){
      if(canonical(old)!==canonical(entry)) throw Error('Conflicting event: '+e.id);
      stats.replayed++;continue;
    }
    state.set(e.id,entry);
    if(e.op==='delete')stats.deleted++;
    else if(old?.op==='upsert')stats.updated++;
    else stats.inserted++;
  }
  return {state,stats};
}
export function* activeItems(state){
  for(const e of state.values()) if(e.op==='upsert') yield structuredClone(e.item);
}
