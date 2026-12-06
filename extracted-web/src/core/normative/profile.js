// Perfiles normativos versionados. La app NO trae tablas AEA/IRAM: el usuario carga los suyos.
export const RULE_FIELDS=['id','key','value','unit','standard_id','edition','clause_or_table','verified_at','validation_state','license_note'];
const RULE_KEYS=new Set(['ampacity','kt','kg','dv_limit']);
const isRecord=(x)=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const isText=(x,max=500)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const isDate=(x)=>typeof x==='string'&&x.length<=40&&Number.isFinite(Date.parse(x));

export function validateProfile(p){
  const errors=[];
  if(!isRecord(p))return{ok:false,errors:['Perfil inválido'],verified:false};
  for(const [f,max] of Object.entries({id:120,name:200,jurisdiction:80,version:80,status:20}))
    if(!isText(p[f],max))errors.push(`Falta o es inválido ${f}`);
  if(p.status&&!['draft','verified'].includes(p.status))errors.push('status debe ser draft o verified');
  if(p.rules!==undefined&&!Array.isArray(p.rules))errors.push('rules debe ser una lista');
  const rules=Array.isArray(p.rules)?p.rules:[];
  if(rules.length>5000)errors.push('rules excede el límite de 5000 reglas');
  const ids=new Set();
  for(const [i,r] of rules.entries()){
    if(!isRecord(r)){errors.push(`rules[${i}] debe ser un objeto`);continue}
    for(const f of RULE_FIELDS){
      if(f==='value')continue;
      if(!isText(r[f],f==='license_note'?500:300))errors.push(`rules[${i}] falta o es inválido ${f}`);
    }
    if(!RULE_KEYS.has(r.key))errors.push(`rules[${i}] key no admitida`);
    if(!Number.isFinite(r.value)||r.value<=0)errors.push(`rules[${i}] value debe ser finito y mayor que cero`);
    if(r.key==='kt'||r.key==='kg')if(!(r.value>0&&r.value<=1))errors.push(`rules[${i}] factor ${r.key} debe estar en (0,1]`);
    if(r.key==='dv_limit')if(!(r.value>0&&r.value<=100))errors.push(`rules[${i}] límite de caída debe estar en (0,100] %`);
    if(!['pending','verified'].includes(r.validation_state))errors.push(`rules[${i}] validation_state inválido`);
    if(r.verified_at&&!isDate(r.verified_at))errors.push(`rules[${i}] verified_at inválido`);
    if(r.id){if(ids.has(r.id))errors.push(`rules[${i}] id duplicado`);ids.add(r.id)}
    if(r.key==='ampacity'){
      if(!Number.isFinite(r.section_mm2)||r.section_mm2<=0)errors.push(`rules[${i}] section_mm2 debe ser mayor que cero`);
      if(!isText(r.method,120))errors.push(`rules[${i}] ampacity requiere método de instalación`);
      if(!isRecord(r.conditions))errors.push(`rules[${i}] ampacity requiere condiciones de instalación`);
      else{
        if(!['Cu','Al'].includes(r.conditions.material))errors.push(`rules[${i}] ampacity requiere material Cu o Al`);
        if(!isText(r.conditions.insulation,80))errors.push(`rules[${i}] ampacity requiere aislación`);
        const loaded=Number(r.conditions.loaded);
        if(!Number.isInteger(loaded)||loaded<1||loaded>30)errors.push(`rules[${i}] ampacity requiere conductores cargados entre 1 y 30`);
      }
    }
  }
  if(p.source_refs!==undefined&&(!Array.isArray(p.source_refs)||p.source_refs.length>500||p.source_refs.some(x=>typeof x!=='string'||x.length>1000)))errors.push('source_refs inválido');
  if(p.reviewed_by!==undefined&&(typeof p.reviewed_by!=='string'||p.reviewed_by.length>160))errors.push('reviewed_by inválido');
  if(p.reviewed_at!==undefined&&p.reviewed_at!==''&&!isDate(p.reviewed_at))errors.push('reviewed_at inválido');
  const allVerified=rules.length>0&&rules.every(r=>isRecord(r)&&r.validation_state==='verified');
  const verified=errors.length===0&&p.status==='verified'&&allVerified&&isText(p.reviewed_by,160)&&isDate(p.reviewed_at);
  if(p.status==='verified'&&!verified&&errors.length===0)errors.push('status=verified exige reglas verified y metadatos de revisión válidos');
  return{ok:errors.length===0,errors,verified:verified&&errors.length===0};
}
export function freezeProfile(p){
  const copy=JSON.parse(JSON.stringify(p));
  const deep=(o)=>{Object.values(o).forEach(v=>{if(v&&typeof v==='object')deep(v)});return Object.freeze(o)};
  return deep(copy);
}
export const PROFILE_TEMPLATE={id:'mi-perfil',name:'Perfil propio (completar)',jurisdiction:'',purpose:'',version:'0.0.1',status:'draft',source_refs:[],reviewed_by:'',reviewed_at:'',rules:[
  {id:'amp-ejemplo',key:'ampacity',value:0,unit:'A',section_mm2:2.5,standard_id:'',edition:'',corrigenda:[],clause_or_table:'',method:'',conditions:{material:'Cu',insulation:'',loaded:2},verified_at:'',validation_state:'pending',limitations:'',license_note:'Uso personal; no redistribuir'}]};
