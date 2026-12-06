// Única lógica comercial: toma líneas del cómputo + manuales + catálogo, y usa calculateQuote.
import{calculateQuote}from'./money.js';
import{finalQty,rubroFor}from'./takeoffPlan.js';
export const RUBROS=['Canalización','Cableado','Cajas y accesorios','Protecciones','Tableros','Mano de obra','Adicionales'];
export function buildBudget(project,list){
  const cur=project.currency;
  if(list.currency!==cur)throw new Error(`Lista en ${list.currency}, presupuesto en ${cur}: no se convierte`);
  const lines=[],missing=[];
  for(const l of project.materials?.lines||[]){
    const q=finalQty(l);if(!(q>0))continue;
    const item=list.items[l.sku];
    const price=l.sku==='mano-de-obra'?(list.laborRateCentsPerHour||0):(item&&item.active!==false?item.priceCents:0);
    if(!(price>0))missing.push(l.sku);
    lines.push({id:l.key,sku:l.sku,code:item?.code||l.sku,description:item?.description||l.description,unit:l.unit,quantity:q,unitPriceCents:price,currency:cur,rubro:l.rubro,
      origin:l.override!=null?'calculada con ajuste manual':'calculada',calcQty:l.calcQty,adjusted:l.override!=null});
  }
  for(const m of project.materials?.manual||[]){
    lines.push({id:m.id,sku:m.sku||null,code:m.sku||'',description:m.description,unit:m.unit,quantity:Number(m.quantity)||0,unitPriceCents:Math.round((Number(m.price)||0)*100),currency:cur,rubro:m.rubro||'Adicionales',origin:'manual'});
  }
  const quote=calculateQuote(lines,{currency:cur,discountCents:Math.round((Number(project.discount)||0)*100),marginPercent:project.margin,taxPercent:project.tax,laborCents:0,extraCents:Math.round((Number(project.extra)||0)*100)});
  const rubros=RUBROS.map(name=>{const ls=quote.lines.filter(l=>l.rubro===name);return{name,lines:ls,subtotalCents:ls.reduce((a,l)=>a+l.totalCents,0)}}).filter(r=>r.lines.length);
  return{rubros,quote,missing,currency:cur};
}
export function snapshotQuote(project,list,professional){
  const b=buildBudget(project,list);
  return{version:(project.quotes?.length||0)+1,issuedAt:new Date().toISOString().slice(0,10),priceListId:list.id,priceDate:list.validFrom,
    quote:JSON.parse(JSON.stringify(b.quote)),rubros:JSON.parse(JSON.stringify(b.rubros)),missing:b.missing,
    conditions:project.conditions||'',validityDays:Number(project.validityDays)||15,professional:JSON.parse(JSON.stringify(professional||{})),
    project:{name:project.name||'',client:project.client||'',siteAddress:project.siteAddress||'',zone:project.zone||''},
    materialsPlanHash:project.materials?.planHash||null};
}
