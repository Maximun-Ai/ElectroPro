// Cortocircuito y selectividad con DATOS DEL USUARIO (red y fabricante). No trae tablas: nada se infiere de internet.
import{estimateResistanceOhmPerKm}from'./electrical.js';
// Constantes IEC de uso general (NO tablas AEA); verificar con la ficha del fabricante y su reglamento.
export const MAG_TRIP_K={B:5,C:10,D:20};
export const K_COND={'Cu-PVC':115,'Cu-XLPE':143,'Al-PVC':76,'Al-XLPE':94};
const num=(x)=>typeof x==='number'&&Number.isFinite(x)&&x>0;
export function insulationKey(material,insulation){
  const m=material==='Al'?'Al':'Cu';const i=/xlpe|xlp|epr|reticul/i.test(insulation||'')?'XLPE':/pvc/i.test(insulation||'')?'PVC':null;
  return i?`${m}-${i}`:null;
}
// Ik mínima al final del circuito: lazo fase-neutro/PE, con suma de módulos de impedancia.
export function ikEnd({voltageV,system,IkSourceA,section,material,lengthM,R,X}){
  if(!num(voltageV)||!['single','three'].includes(system)||!num(IkSourceA)||!num(section)||!Number.isFinite(lengthM)||lengthM<=0)return null;
  if(R!==undefined&&R!==null&&!num(R))return null;
  if(X!==undefined&&X!==null&&(!Number.isFinite(X)||X<0))return null;
  const U=system==='three'?voltageV/Math.sqrt(3):voltageV;
  const Zs=U/IkSourceA;
  const r=num(R)?R:estimateResistanceOhmPerKm(section,material||'Cu',70);
  if(!num(r))return null;
  const Rl=2*r*lengthM/1000,Xl=2*(Number.isFinite(X)?X:0)*lengthM/1000;
  return U/(Zs+Math.hypot(Rl,Xl));
}
export function checkShortCircuit(i){
  const checks=[],missing=[],warnings=[];
  if(!num(i.IkMaxA))missing.push('Ik máx. en el tablero (dato de la distribuidora/medición)');
  if(!num(i.In))missing.push('In de la protección');
  if(!num(i.IcuA))missing.push('Poder de corte de la protección (ficha del fabricante)');
  if(num(i.IkMaxA)&&num(i.IcuA))checks.push({rule:'Icu>=Ik máx',ok:i.IcuA>=i.IkMaxA,expected:`>=${(i.IkMaxA/1000).toFixed(2)} kA`,got:`${(i.IcuA/1000).toFixed(2)} kA`});
  if(num(i.IkMaxA)&&num(i.IkMinA)&&i.IkMinA>i.IkMaxA){missing.push('valores Ik mín./máx. coherentes');warnings.push('Ik mínima de red supera Ik máxima: revise las mediciones')}
  const k=MAG_TRIP_K[i.curve];
  if(!num(i.IkMinA)){
    missing.push('Ik mín. de red en el tablero (medición necesaria para verificar el disparo magnético)');
    warnings.push('Sin Ik mín. de red no se verifica el disparo magnético; no se reemplaza por Ik máx.');
  }else if(num(i.In)&&k){
    if(!Number.isFinite(i.lengthM)||i.lengthM<=0)missing.push('longitud real del circuito para calcular Ik al final');
    else{
      const e=ikEnd({voltageV:i.voltageV,system:i.system,IkSourceA:i.IkMinA,section:i.section,material:i.material,lengthM:i.lengthM,R:i.R,X:i.X});
      if(e==null)missing.push('tensión, sistema, longitud y sección válidos para Ik al final');
      else checks.push({rule:'Ik mín final>=disparo magnético',ok:e>=k*i.In,expected:`>=${(k*i.In).toFixed(0)} A (${k}xIn curva ${i.curve})`,got:`${e.toFixed(0)} A`});
    }
  }else if(num(i.In)&&!k)missing.push('curva de la protección (B/C/D)');
  if(num(i.i2tA2s)){const key=insulationKey(i.material,i.insulation),S=Number(i.section);
    if(!key||!(S>0))missing.push('aislación y sección para k²S²');
    else checks.push({rule:'k²S²>=I²t pasante',ok:K_COND[key]**2*S*S>=i.i2tA2s,expected:`>=${i.i2tA2s.toExponential(2)} A²s`,got:`${(K_COND[key]**2*S*S).toExponential(2)} A²s`});
  }else missing.push('I²t pasante de la protección (fabricante) para verificar el conductor');
  const status=checks.some(c=>!c.ok)?'NO CONFORME':missing.length?'INCOMPLETO':'ADVERTENCIA';
  warnings.push('Verificación preliminar con datos ingresados por el usuario; no reemplaza el cálculo de un profesional.');
  return{status,checks,missing:[...new Set(missing)],warnings};
}
export function checkSelectivity({up,down,IkAtDownA,limitA,reference}){
  const notes=['La selectividad real depende de las tablas/curvas del fabricante para el par exacto de protecciones.'];
  if(!num(up?.In)||!num(down?.In))return{status:'INCOMPLETO',notes:[...notes,'Falta In aguas arriba o abajo']};
  if(up.In<=down.In)return{status:'NO SELECTIVA',notes:[...notes,'In aguas arriba debe ser mayor que aguas abajo']};
  const heuristic=up.In>=1.6*down.In;
  if(!num(limitA))return{status:'NO VERIFICADA',heuristicOk:heuristic,notes:[...notes,`Relación de calibres ${(up.In/down.In).toFixed(2)} (orientativa, no prueba selectividad). Ingrese el límite del fabricante.`]};
  if(typeof reference!=='string'||reference.trim().length<8)return{status:'NO VERIFICADA',heuristicOk:heuristic,notes:[...notes,'Falta referencia trazable con fabricante, modelos, documento y tabla/página; el límite ingresado no se considera prueba.']};
  if(!num(IkAtDownA))return{status:'INCOMPLETO',notes:[...notes,'Falta Ik en el punto de la protección aguas abajo']};
  const declared=`Referencia declarada: ${reference.trim().slice(0,240)}. La app no comprueba autenticidad ni aplicabilidad de la tabla.`;
  return limitA>=IkAtDownA?{status:'CONDICIONAL (dato declarado por usuario)',notes:[...notes,declared]}:{status:'PARCIAL',notes:[...notes,declared,`Selectiva solo hasta ${(limitA/1000).toFixed(2)} kA; Ik en el punto ${(IkAtDownA/1000).toFixed(2)} kA`]};
}
export function analyzeProtections(project,lengths={}){
  const net=project.network||{};const out=[];
  for(const c of project.circuits||[]){
    const listed=String(c.protections||'').split(/[ ,;\t]+/).map(Number).find(x=>Number.isFinite(x)&&x>0);
    const In=c.result?.intermediate?.protectionCandidate??listed??null;
    const plannedLength=Number(lengths[c.id]);const enteredLength=Number(c.lengthM);
    const lengthM=Number.isFinite(enteredLength)&&enteredLength>0?enteredLength:Number.isFinite(plannedLength)&&plannedLength>0?plannedLength:undefined;
    const base={IkMaxA:Number(net.IkMaxKA)*1000||null,IkMinA:Number(net.IkMinKA)*1000||null,In,curve:c.curve||'C',IcuA:Number(c.IcuKA)*1000||null,i2tA2s:Number(c.i2t)||null,
      voltageV:Number(c.voltageV),system:c.system,section:Number(c.section||c.result?.intermediate?.IzSection),material:c.material,insulation:c.insulation,
      lengthM,R:c.R===''||c.R==null?null:Number(c.R),X:c.X===''||c.X==null?null:Number(c.X)};
    const sc=checkShortCircuit(base);
    const up=net.upstream||{};const sel=checkSelectivity({up:{In:Number(up.In)},down:{In},IkAtDownA:base.IkMaxA,limitA:c.selLimitA===''||c.selLimitA==null?null:Number(c.selLimitA),reference:c.selReference});
    out.push({circuitId:c.id,name:c.name,sc,sel});
  }
  return out;
}
