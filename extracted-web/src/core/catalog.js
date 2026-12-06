// Catálogo editable por lista (zona|moneda). Sin precios externos.
import{rubroFor}from'./takeoffPlan.js';
const BAD=new Set(['__proto__','constructor','prototype']);
export const safeKey=(k)=>typeof k==='string'&&k.length>0&&k.length<=80&&!BAD.has(k);
export function upsertItem(list,sku,fields={}){
  if(!safeKey(sku))throw new Error('Código de material inválido');
  const prev=list.items[sku]||{};
  const item={code:sku,description:'',category:rubroFor(sku),unit:'u',priceCents:0,supplier:'',notes:'',active:true,demo:false,...prev,...fields,updatedAt:new Date().toISOString().slice(0,10)};
  if(!Number.isFinite(item.priceCents)||item.priceCents<0)throw new Error('Precio inválido');
  list.items[sku]=item;return item;
}
export function setActive(list,sku,active){if(list.items[sku])list.items[sku].active=!!active}
export function searchItems(list,q='',category=''){
  const s=q.trim().toLowerCase();
  return Object.entries(list.items).filter(([k,i])=>(!category||i.category===category)&&(!s||k.toLowerCase().includes(s)||(i.description||'').toLowerCase().includes(s))).sort((a,b)=>a[0].localeCompare(b[0]));
}
export function ensureSkus(list,lines){for(const l of lines)if(!list.items[l.sku])upsertItem(list,l.sku,{description:l.description,unit:l.unit,category:l.rubro})}
