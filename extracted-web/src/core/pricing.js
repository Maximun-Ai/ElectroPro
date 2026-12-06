// Listas de precios por zona/moneda. Sin precios precargados: los carga el usuario.
export const ZONES=['CABA','GBA','Interior','Costa Atlántica','Córdoba','Otra'];
export const CURRENCIES=['ARS','USD'];
export const priceListId=(zone,currency)=>`${zone}|${currency}`;
export function newPriceList({zone='CABA',currency='ARS',validFrom=new Date().toISOString().slice(0,10)}={}){
  return{id:priceListId(zone,currency),zone,currency,validFrom,laborRateCentsPerHour:0,items:{}};
}
export function priceLines(takeoff,conductorsBySection,list,currency){
  if(list.currency!==currency)throw new Error(`Lista en ${list.currency}, presupuesto en ${currency}: no se convierte`);
  const lines=[],missing=[];
  const push=(sku,description,quantity,unit)=>{
    const p=list.items[sku];const ok=p&&Number.isFinite(p.priceCents)&&p.priceCents>0;
    if(!ok)missing.push(sku);
    lines.push({sku,description,quantity,unit,unitPriceCents:ok?p.priceCents:0,currency,priceListId:list.id,priceDate:list.validFrom});
  };
  for(const [sku,e] of Object.entries(takeoff?.items||{}))push(sku,e.description,e.qty,e.unit);
  for(const [sec,m] of Object.entries(conductorsBySection||{}))push(`cable-${sec}`,`Cable ${sec} mm²`,m,'m');
  const hours=takeoff?.hours||0;
  const laborCents=Math.round(hours*(list.laborRateCentsPerHour||0));
  if(!(list.laborRateCentsPerHour>0)&&hours>0)missing.push('mano-de-obra/h');
  return{lines,missing,laborCents,hours};
}
