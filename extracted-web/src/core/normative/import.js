// Asistente para cargar SUS tablas (de normas adquiridas) como reglas. Nada se verifica automáticamente.
import{validateProfile}from'./profile.js';
const today=()=>new Date().toISOString().slice(0,10);
export function parseTable(text){
  return String(text||'').split(/\n/).map((l,i)=>({l:l.trim(),i:i+1})).filter(x=>x.l).map(({l,i})=>{
    const p=l.split(/[;\t]/).map(s=>s.trim());if(p.length<2)throw new Error(`Línea ${i}: use "campo;valor"`);
    const v=Number(p[1].replace(',','.'));if(!Number.isFinite(v)||v<=0)throw new Error(`Línea ${i}: valor debe ser finito y mayor que cero`);
    return{label:p[0],value:v,line:i};
  });
}
export function buildRules({key,text,meta,existingIds=new Set()}){
  if(!['ampacity','kt','kg','dv_limit'].includes(key))throw new Error('Clave de regla desconocida');
  for(const f of['standard_id','edition','clause_or_table'])if(!String(meta?.[f]||'').trim())throw new Error(`Falta ${f}: toda tabla debe citar su fuente`);
  if(key==='ampacity'){
    for(const f of['method','material','insulation','loaded'])if(!String(meta?.[f]??'').trim())throw new Error(`Ampacidad requiere contexto: falta ${f}`);
    if(!['Cu','Al'].includes(meta.material))throw new Error('Material de ampacidad debe ser Cu o Al');
    if(!Number.isInteger(Number(meta.loaded))||Number(meta.loaded)<1||Number(meta.loaded)>30)throw new Error('Conductores cargados debe estar entre 1 y 30');
  }
  const rows=parseTable(text);if(!rows.length)throw new Error('Tabla vacía');
  const used=new Set(existingIds);const out=[];
  for(const r of rows){
    const id=`${key}-${meta.method||'x'}-${meta.material||'x'}-${r.label}`.replace(/[^\w.\-]/g,'_');let n=1;const base=id;let unique=id;while(used.has(unique))unique=`${base}~${n++}`;used.add(unique);
    if((key==='kt'||key==='kg')&&r.value>1)throw new Error(`Línea ${r.line}: el factor ${key} debe estar en (0,1]`);
    if(key==='dv_limit'&&r.value>100)throw new Error(`Línea ${r.line}: límite de caída debe ser ≤100 %`);
    const rule={id:unique,key,value:r.value,unit:key==='ampacity'?'A':key==='dv_limit'?'%':'adimensional',standard_id:meta.standard_id.trim(),edition:meta.edition.trim(),corrigenda:meta.corrigenda?String(meta.corrigenda).split(',').map(s=>s.trim()):[],clause_or_table:meta.clause_or_table.trim(),
      method:meta.method||'',conditions:{material:meta.material||'',insulation:meta.insulation||'',loaded:meta.loaded?Number(meta.loaded):undefined},verified_at:today(),validation_state:'pending',limitations:meta.limitations||'',license_note:'Uso personal; no redistribuir'};
    if(key==='ampacity'){const s=Number(r.label.replace(',','.'));if(!(s>0))throw new Error(`Línea ${r.line}: sección inválida "${r.label}"`);rule.section_mm2=s}
    else if(key==='dv_limit')rule.conditions={circuit:r.label};
    else rule.conditions={...rule.conditions,label:r.label};
    out.push(rule);
  }
  return out;
}
export function addRulesToProfile(profile,rules){
  const p=profile?JSON.parse(JSON.stringify(profile)):{id:'perfil-usuario',name:'Perfil del usuario (borrador)',jurisdiction:'',purpose:'',version:'0.0.1',status:'draft',source_refs:[],reviewed_by:'',reviewed_at:'',rules:[]};
  p.rules.push(...rules);p.status='draft';p.reviewed_by='';p.reviewed_at='';return p; // cualquier cambio invalida la verificación previa
}
export function markVerified(profile,reviewer){
  if(!profile||!Array.isArray(profile.rules)||!profile.rules.length)throw new Error('Perfil vacío');
  if(String(reviewer||'').trim().length<3)throw new Error('Indique quién revisó (nombre y matrícula)');
  const p=JSON.parse(JSON.stringify(profile));
  p.rules.forEach(r=>{r.validation_state='verified';r.verified_at=today()});p.status='verified';p.reviewed_by=String(reviewer).trim().slice(0,160);p.reviewed_at=today();p.version=String(p.version||'0.0.1').replace(/-rev.*/,'')+'-rev'+today().replace(/-/g,'');
  const check=validateProfile(p);if(!check.ok||!check.verified)throw new Error(`Perfil no verificable: ${check.errors.join('; ')||'revise las reglas y su contexto'}`);
  return p;
}
