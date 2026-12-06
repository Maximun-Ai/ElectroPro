// Consultas sobre un perfil cargado. Solo devuelve lo que el perfil contiene.
const hasText=(x)=>typeof x==='string'&&x.trim().length>0;
export function ampacityTableFrom(profile,{method,material,insulation,loaded}={}){
  if(!profile||!Array.isArray(profile.rules)||!hasText(method)||!['Cu','Al'].includes(material)||!hasText(insulation)||!Number.isInteger(Number(loaded)))return[];
  return profile.rules.filter(r=>r&&r.key==='ampacity'&&Number.isFinite(r.section_mm2)&&r.section_mm2>0&&Number.isFinite(r.value)&&r.value>0&&
    r.method===method&&r.conditions&&r.conditions.material===material&&r.conditions.insulation===insulation&&Number(r.conditions.loaded)===Number(loaded))
    .map(r=>({section:r.section_mm2,Iz:Number(r.value),ruleId:r.id,source:`${r.standard_id} ${r.edition} ${r.clause_or_table}`.trim()}))
    .sort((a,b)=>a.section-b.section);
}
export function factorOptions(profile,type){
  return(profile?.rules||[]).filter(r=>r.key===(type==='temperature'?'kt':'kg')&&Number.isFinite(r.value)&&r.value>0&&r.value<=1).map(r=>({id:r.id,value:Number(r.value),conditions:r.conditions}));
}
export function dropLimitFrom(profile,circuitType){
  const r=(profile?.rules||[]).find(r=>r.key==='dv_limit'&&Number.isFinite(r.value)&&r.value>0&&r.conditions?.circuit===circuitType);
  return r?Number(r.value):null;
}
export function parseManualAmpacity(text){ // "2.5:21" por línea: tabla manual del usuario (nunca verificada)
  return String(text||'').split(/\n/).map(l=>l.trim()).filter(Boolean).map(l=>{const [s,i]=l.split(/[:;,\s]+/).map(Number);return{section:s,Iz:i,source:'tabla manual del usuario'}}).filter(r=>Number.isFinite(r.section)&&r.section>0&&Number.isFinite(r.Iz)&&r.Iz>0).sort((a,b)=>a.section-b.section);
}
