// Motor eléctrico puro (sin DOM). Contrato: calculateCircuit(input) -> CalculationResult
import{validateProfile}from'./normative/profile.js';
export const ENGINE_VERSION='electropro-engine/0.5.0';
const RHO20={Cu:0.0172413,Al:0.028264};   // Ω·mm²/m a 20 °C (constantes físicas, NO tabla normativa)
const ALPHA={Cu:0.00393,Al:0.00403};
const num=(x)=>typeof x==='number'&&Number.isFinite(x);
const positive=(x)=>num(x)&&x>0;

// Estimación física R=ρ(T)/S. Es una ESTIMACIÓN: no reemplaza dato de fabricante.
export function estimateResistanceOhmPerKm(section,material='Cu',tempC=70){
  const s=Number(section);
  if(!(s>0)||!RHO20[material])return null;
  return RHO20[material]*(1+ALPHA[material]*(tempC-20))/s*1000;
}
export function voltageDrop({system,Ib,powerFactor,R,X=0,lengthM,voltageV}){
  if(!['single','three'].includes(system)||!positive(Ib)||!positive(powerFactor)||powerFactor>1||!positive(R)||!num(X)||X<0||!positive(lengthM)||!positive(voltageV))
    throw new RangeError('Caída de tensión requiere sistema, Ib, R>0, X≥0, longitud>0 y tensión válidos');
  const k=system==='single'?2:Math.sqrt(3);
  const phi=Math.acos(powerFactor);
  const dropV=k*Ib*((R/1000)*Math.cos(phi)+(X/1000)*Math.sin(phi))*lengthM;
  return{dropV,dropPct:dropV/voltageV*100};
}

export function calculateCircuit(input){
  const r={inputs:input,formulas:[],intermediate:{},status:'INCOMPLETO',normativeProfile:null,
    engineVersion:ENGINE_VERSION,missing:[],warnings:[],checks:[],errors:[]};
  if(!input||typeof input!=='object'||Array.isArray(input)){r.status='NO CONFORME';r.warnings.push('Entrada inválida');return r}
  const{system,activePowerW,voltageV,powerFactor,efficiency,lengthM,resistanceOhmPerKm,reactanceOhmPerKm,
    correctionFactors,ampacityTable,protectionRatingsA,voltageDropLimitPercent,normativeProfile}=input;
  const profileCheck=normativeProfile?validateProfile(normativeProfile):null;
  const profileVerified=profileCheck?.verified===true;
  r.normativeProfile=normativeProfile?{id:normativeProfile.id,version:normativeProfile.version,status:normativeProfile.status}:null;
  if(normativeProfile?.status==='verified'&&!profileVerified)r.warnings.push('El perfil declara verificación, pero no supera el esquema de validación; no se trata como verificado');
  if(system!=='single'&&system!=='three')r.missing.push('system');
  if(!positive(activePowerW))r.missing.push('activePowerW>0');
  if(!positive(voltageV))r.missing.push('voltageV>0');
  if(!(positive(powerFactor)&&powerFactor<=1))r.missing.push('powerFactor en (0,1]');
  if(r.missing.length)return r;
  // Errores de entrada: valores fuera de todo rango plausible (no son una instalación normal)
  if(voltageV<50||voltageV>1500)r.errors.push(`Tensión implausible: ${voltageV} V`);
  if(powerFactor<0.2)r.errors.push(`Factor de potencia implausible: ${powerFactor}`);
  if(activePowerW>5e6)r.errors.push(`Potencia implausible: ${activePowerW} W`);
  if(r.errors.length){r.status='NO CONFORME';r.warnings.push('Error de entrada: '+r.errors.join('; '));return r}
  if(powerFactor<0.6)r.warnings.push('Factor de potencia muy bajo: verificar dato');
  if(system==='single'&&(voltageV<200||voltageV>240))r.warnings.push('Tensión atípica para monofásico (verificar que sea fase-neutro)');
  if(system==='three'&&(voltageV<360||voltageV>420))r.warnings.push('Tensión atípica para trifásico (verificar que sea fase-fase)');
  if(num(lengthM)&&lengthM>500)r.warnings.push('Longitud mayor a 500 m: verificar unidad');

  const eta=(positive(efficiency)&&efficiency<=1)?efficiency:1;
  const S=activePowerW/powerFactor,Q=Math.sqrt(Math.max(0,S*S-activePowerW*activePowerW));
  r.formulas.push('S=P/cosφ','Q=√(S²-P²)');
  const Ib=system==='single'?activePowerW/(voltageV*powerFactor*eta):activePowerW/(Math.sqrt(3)*voltageV*powerFactor*eta);
  r.formulas.push(system==='single'?'Ib=P/(V·cosφ·η) monofásico':'Ib=P/(√3·V·cosφ·η) trifásico');
  r.intermediate={S,Q,eta,Ib};

  let Kt=1,Kg=1,Ko=1;
  for(const f of correctionFactors||[]){
    if(!positive(f?.value)||f.value>1){r.warnings.push('Factor de corrección fuera de (0,1]; se ignora');continue}
    if(f.type==='temperature')Kt*=f.value;else if(f.type==='grouping')Kg*=f.value;else Ko*=f.value;
  }
  const K=Kt*Kg*Ko;Object.assign(r.intermediate,{Kt,Kg,K});
  r.formulas.push('Iz,ef=Iz·Kt·Kg');

  let rows=Array.isArray(ampacityTable)?ampacityTable.filter(x=>x&&positive(x.section)&&positive(x.Iz)).slice().sort((a,b)=>a.section-b.section):[];
  const fixed=positive(input.section);
  if(input.section!==undefined&&input.section!==null&&input.section!==''&&!fixed)r.missing.push('section>0');
  if(fixed){const f=rows.filter(x=>x.section===input.section);if(!f.length&&rows.length)r.missing.push(`ampacityTable (sección ${input.section})`);rows=f}
  if(!rows.length&&!r.missing.length)r.missing.push('ampacityTable');
  const hasLimit=voltageDropLimitPercent!==undefined&&voltageDropLimitPercent!==null&&voltageDropLimitPercent!=='';
  const limit=positive(voltageDropLimitPercent)?voltageDropLimitPercent:null;
  if(hasLimit&&limit===null)r.missing.push('voltageDropLimitPercent>0');
  const lengthValid=positive(lengthM);
  const dropSourcesValid=rows.some(x=>positive(x.R)||positive(resistanceOhmPerKm));
  const xInvalid=(reactanceOhmPerKm!==undefined&&reactanceOhmPerKm!==null&&reactanceOhmPerKm!==''&&(!num(reactanceOhmPerKm)||reactanceOhmPerKm<0))||rows.some(x=>x.X!==undefined&&x.X!==null&&(!num(x.X)||x.X<0));
  const profileRowsMatch=rows.length>0&&rows.every(row=>(normativeProfile?.rules||[]).some(rule=>rule.key==='ampacity'&&rule.id===row.ruleId&&rule.section_mm2===row.section&&rule.value===row.Iz));
  const profileDropMatch=limit!==null&&(normativeProfile?.rules||[]).some(rule=>rule.key==='dv_limit'&&rule.conditions?.circuit===system&&rule.value===limit);
  const profileDataVerified=profileVerified&&profileRowsMatch&&profileDropMatch;
  if(profileVerified&&!profileDataVerified)r.warnings.push('Las entradas de ampacidad y caída no coinciden con reglas del perfil; el cálculo no se declara VALIDADO');
  if(limit!==null&&!lengthValid)r.missing.push('lengthM>0');
  if(limit!==null&&!dropSourcesValid)r.missing.push('resistanceOhmPerKm>0 o R>0 en la tabla');
  if(limit!==null&&xInvalid)r.missing.push('reactance X debe ser finita y ≥0');
  if(limit===null&&!hasLimit)r.warnings.push('Sin límite de caída configurado: caída no evaluada');

  const finalize=(checks,allOk)=>{
    r.warnings.push('Cortocircuito, poder de corte, diferencial, selectividad y puesta a tierra NO evaluados');
    if(checks.some(c=>!c.ok))r.status='NO CONFORME';
    else if(r.missing.length)r.status='INCOMPLETO';
    else if(profileDataVerified&&allOk&&checks.length>=3)r.status='VALIDADO';
    else{r.status='ADVERTENCIA';if(!profileDataVerified)r.warnings.push('Sin perfil y entradas normativas coincidentes: no se alcanza VALIDADO');}
    return r;
  };
  if(!rows.length)return finalize([],false);

  const prot=Array.isArray(protectionRatingsA)?protectionRatingsA.filter(positive).sort((a,b)=>a-b):[];
  if(!prot.length)r.warnings.push('Sin protecciones ingresadas: Ib≤In≤Iz no evaluado');
  const evalRow=(row)=>{
    const Iz=row.Iz*K,checks=[];let In=null,drop=null;
    checks.push({rule:'Ib≤Iz',ok:Ib<=Iz,expected:`≤${Iz.toFixed(2)} A`,got:`${Ib.toFixed(2)} A`});
    if(prot.length){
      In=prot.find(p=>p>=Ib&&p<=Iz)??null;
      checks.push({rule:'Ib≤In≤Iz',ok:In!==null,expected:`${Ib.toFixed(2)}…${Iz.toFixed(2)} A`,got:In===null?'sin protección que cumpla':`${In} A`});
    }
    const R=positive(row.R)?row.R:(positive(resistanceOhmPerKm)?resistanceOhmPerKm:null);
    const X=row.X!==undefined&&row.X!==null?(num(row.X)&&row.X>=0?row.X:null):(reactanceOhmPerKm===undefined||reactanceOhmPerKm===null||reactanceOhmPerKm===''?0:(num(reactanceOhmPerKm)&&reactanceOhmPerKm>=0?reactanceOhmPerKm:null));
    if(limit!==null&&lengthValid&&R!==null&&X!==null){
      drop=voltageDrop({system,Ib,powerFactor,R,X,lengthM,voltageV});
      checks.push({rule:'caída≤límite',ok:drop.dropPct<=limit,expected:`≤${limit}%`,got:`${drop.dropPct.toFixed(2)}%`});
    }
    return{row,Iz,In,R,drop,checks,ok:checks.every(c=>c.ok)};
  };
  const evals=rows.map(evalRow);
  const pick=evals.find(e=>e.ok)||(fixed?evals[0]:evals[evals.length-1]);
  if(!pick.ok&&!fixed)r.warnings.push('Ninguna sección de la tabla cumple; se muestra la mayor');
  r.checks=pick.checks;
  Object.assign(r.intermediate,{Iz:pick.Iz,IzSection:pick.row.section,protectionCandidate:pick.In,R:pick.R});
  if(pick.drop){r.intermediate.dropV=pick.drop.dropV;r.intermediate.dropPct=pick.drop.dropPct;
    r.formulas.push(system==='single'?'ΔV=2·Ib·(R·cosφ+X·senφ)·L':'ΔV=√3·Ib·(R·cosφ+X·senφ)·L','ΔV%=ΔV/V·100')}
  return finalize(pick.checks,pick.ok);
}
