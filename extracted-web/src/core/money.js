// Dinero en centavos enteros, una sola moneda por presupuesto, sin conversión.
const int=(n)=>Math.round(Number(n)||0);
export function calculateQuote(lines,options={}){
  const currency=options.currency||'ARS';
  const out=(lines||[]).map(l=>{
    if(l.currency&&l.currency!==currency)throw new Error(`Moneda mixta: ${l.currency} vs ${currency}`);
    const q=Number(l.quantity)||0,u=int(l.unitPriceCents);
    return{...l,quantity:q,unitPriceCents:u,totalCents:int(q*u)};
  });
  const subtotalCents=out.reduce((a,l)=>a+l.totalCents,0);
  const discountCents=Math.min(int(options.discountCents),subtotalCents);
  const base=subtotalCents-discountCents;
  const marginCents=int(base*(Number(options.marginPercent)||0)/100);
  const laborCents=int(options.laborCents),extraCents=int(options.extraCents);
  const taxable=base+marginCents+laborCents+extraCents;
  const taxCents=int(taxable*(Number(options.taxPercent)||0)/100);
  return{currency,lines:out,subtotalCents,discountCents,marginCents,laborCents,extraCents,taxCents,
    totalCents:taxable+taxCents,order:'subtotal − descuento + margen s/materiales + mano de obra + extras; impuesto s/total'};
}
export function formatMoney(cents,currency='ARS'){
  const v=(Number(cents)||0)/100;
  try{return v.toLocaleString('es-AR',{style:'currency',currency})}catch{return `${currency} ${v.toFixed(2)}`}
}
