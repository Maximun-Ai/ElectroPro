// Cómputo de conductores. Estimativo: no infiere material por cantidad de bocas.
export function computeConductors(circuits,wastePercent=0){
  const waste=Math.max(0,Number(wastePercent)||0)/100;
  const base={},final={};
  for(const c of circuits||[]){
    const section=c.conductorSection??c.section??c.ampacityTable?.[0]?.section??'?';
    const L=Number(c.lengthM)||0;
    const n=(Number(c.loadedConductors)||1)+(c.includePE?1:0);
    base[section]=(base[section]||0)+L*n;
  }
  for(const k of Object.keys(base)){base[k]=Math.round(base[k]*100)/100;final[k]=Math.round(base[k]*(1+waste)*100)/100}
  return{bySection:final,baseBySection:base,wastePercent:waste*100,basis:'longitud × conductores × (1+desperdicio)',estimative:true};
}
