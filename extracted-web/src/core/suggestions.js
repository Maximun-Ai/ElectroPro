// Advertencias heurísticas ORIENTATIVAS. No son verificación normativa.
import{estimateResistanceOhmPerKm,voltageDrop}from'./electrical.js';
export const COMMERCIAL_SECTIONS=[1.5,2.5,4,6,10,16,25,35,50,70,95];
export function suggestSection({system,Ib,powerFactor,lengthM,voltageV,limitPercent,material='Cu',tempC=70}){
  for(const s of COMMERCIAL_SECTIONS){
    const R=estimateResistanceOhmPerKm(s,material,tempC);
    const d=voltageDrop({system,Ib,powerFactor,R,lengthM,voltageV});
    if(d.dropPct<=limitPercent)return{section:s,dropPct:d.dropPct,estimated:true};
  }
  return null;
}
export function analyzeCircuit(circuit,result,loads=[]){
  const out=[];const inter=result?.intermediate||{};
  const add=(level,code,text)=>out.push({level,code,text});
  const dropCheck=(result?.checks||[]).find(c=>c.rule==='caída≤límite');
  if(dropCheck&&!dropCheck.ok&&inter.Ib&&circuit.lengthM>0){
    const lim=parseFloat(String(dropCheck.expected).replace(/[^\d.]/g,''));
    const s=suggestSection({system:circuit.system,Ib:inter.Ib,powerFactor:circuit.powerFactor,lengthM:circuit.lengthM,voltageV:circuit.voltageV,limitPercent:lim,material:circuit.material||'Cu'});
    add('aviso','DROP',`Caída ${dropCheck.got} supera ${dropCheck.expected} en ${circuit.lengthM} m.`+(s?` Con ${s.section} mm² la caída estimada (R física, no tabla) sería ≈${s.dropPct.toFixed(2)}%. Verificar con su tabla.`:' Ninguna sección comercial estimada alcanza; revisar recorrido/tensión.'));
  }
  if(inter.Iz&&inter.protectionCandidate){
    const u=inter.protectionCandidate/inter.Iz;
    if(u>0.9)add('aviso','MARGIN',`La protección (${inter.protectionCandidate} A) usa ${(u*100).toFixed(0)}% de Iz efectiva: margen escaso.`);
  }
  if(inter.protectionCandidate&&inter.Ib&&inter.Ib/inter.protectionCandidate>0.8)add('info','LOADED',`Ib es ${(inter.Ib/inter.protectionCandidate*100).toFixed(0)}% de In: circuito muy cargado.`);
  const big=loads.filter(l=>l.P>=1500);
  if(big.length>=2)add('aviso','HEAVY',`Hay ${big.length} cargas ≥1500 W en el mismo circuito (${big.map(b=>b.name).join(', ')}): considerar líneas dedicadas.`);
  const motor=loads.find(l=>l.start>=3);
  if(motor)add('info','START',`${motor.name}: arranque ≈${motor.start}× nominal; verificar curva de protección y caída en arranque.`);
  if(result?.status==='INCOMPLETO')add('info','INCOMPLETE','Faltan datos: '+(result.missing||[]).join(', '));
  return out;
}
