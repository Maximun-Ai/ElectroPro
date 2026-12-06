// Esquema versionado de proyectos/exportaciones y migración v2 -> v3. Validación defensiva en importación y persistencia.
import{createPlan,ELEMENT_TYPES,CONDUITS,ROUTE_LEVELS}from'../core/planModel.js';
import{DEFAULT_RULES}from'../core/takeoffPlan.js';
import{validateProfile}from'../core/normative/profile.js';
import{validateImportPayload}from'./validation.js';
export const SCHEMA_VERSION=3;
export const MAX_IMPORT_BYTES=10*1024*1024;
const BAD=new Set(['__proto__','constructor','prototype']);
const LIMITS={projects:200,circuits:500,elements:5000,routes:2000,rooms:500,points:2000,history:500,materials:5000,quotes:1000,str:20000,settings:1000,nodes:150000,depth:24};
const SETTING_KEYS=new Set(['profile','manual','lists','prof']);
const ID_RE=/^[A-Za-z0-9_.:-]{1,128}$/;
const isObj=(x)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const text=(x,max=LIMITS.str,required=false)=>typeof x==='string'&&x.length<=max&&(!required||!!x.trim());
const finite=(x)=>typeof x==='number'&&Number.isFinite(x);
function byteSize(value){return new TextEncoder().encode(JSON.stringify(value)).length}
function scanTree(value,path,errors,state={nodes:0,seen:new WeakSet()},depth=0){
  state.nodes++;if(state.nodes>LIMITS.nodes||depth>LIMITS.depth){errors.push(`${path}: árbol demasiado grande o profundo`);return}
  if(value===null||typeof value==='boolean'||typeof value==='undefined')return;
  if(typeof value==='string'){if(value.length>300000)errors.push(`${path}: texto demasiado largo`);return}
  if(typeof value==='number'){if(!Number.isFinite(value)||Math.abs(value)>1e15)errors.push(`${path}: número no finito o fuera de rango`);return}
  if(typeof value!=='object'){errors.push(`${path}: tipo no serializable`);return}
  if(state.seen.has(value)){errors.push(`${path}: referencia cíclica`);return}state.seen.add(value);
  if(Array.isArray(value)){if(value.length>10000)errors.push(`${path}: lista demasiado grande`);value.slice(0,10000).forEach((v,i)=>scanTree(v,`${path}[${i}]`,errors,state,depth+1));state.seen.delete(value);return}
  if(!isObj(value)){errors.push(`${path}: se esperaba objeto plano`);return}
  const keys=Object.keys(value);if(keys.length>256)errors.push(`${path}: demasiadas propiedades`);
  for(const k of keys.slice(0,256)){if(BAD.has(k))errors.push(`${path}.${k}: clave prohibida`);scanTree(value[k],`${path}.${k}`,errors,state,depth+1)}
  state.seen.delete(value);
}
const LEGACY_CURRENCIES=new Set(['ARS','USD','EUR','CLP','UYU']);
const legacyText=(x,max=200)=>typeof x==='string'?x.slice(0,max):'';
const legacyCents=(x,fallback=0)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?Math.round(x):fallback;
function legacyCurrency(x){const c=typeof x==='string'?x.toUpperCase():'';return LEGACY_CURRENCIES.has(c)?c:'ARS'}
function legacyRubro(x){
  const s=typeof x==='string'?x.toLocaleLowerCase('es-AR'):'';
  if(s.includes('cable')||s.includes('conductor'))return'Cableado';
  if(s.includes('canal')||s.includes('caño')||s.includes('tuber'))return'Canalización';
  if(s.includes('protecc')||s.includes('disyunt')||s.includes('interrupt'))return'Protecciones';
  if(s.includes('tabler'))return'Tableros';
  if(s.includes('caja'))return'Cajas y accesorios';
  if(s.includes('mano')||s.includes('labor'))return'Mano de obra';
  return'Adicionales';
}
export function isLegacyProfessionalProfile(value){
  return isObj(value)&&!Object.hasOwn(value,'id')&&!Array.isArray(value.rules)&&['company','contact','email','phone','license','currency'].some(k=>Object.hasOwn(value,k));
}
export function mapLegacyProfessionalProfile(value){
  if(!isObj(value))return{};
  const company=legacyText(value.company,120),contact=legacyText(value.contact,120);
  const currency=legacyCurrency(value.currency);
  return{name:contact||company,company,license:legacyText(value.license,80),phone:legacyText(value.phone,120),email:legacyText(value.email,254),currency};
}
function migrateLegacyQuote(version,index,fallbackCurrency,profile,defaultTerms,defaultValidity){
  if(!isObj(version))return null;
  const t=isObj(version.totals)?version.totals:{};
  const currency=legacyCurrency(version.currency||t.currency||fallbackCurrency);
  const rows=Array.isArray(t.items)?t.items:Array.isArray(version.items)?version.items:Array.isArray(version.lines)?version.lines:[];
  const lines=rows.filter(isObj).map((line,i)=>{
    const quantity=typeof line.quantity==='number'&&Number.isFinite(line.quantity)&&line.quantity>=0?line.quantity:0;
    const unitPriceCents=legacyCents(line.unitPriceCents);
    return{id:legacyText(line.id,200)||`legacy-${index+1}-${i+1}`,sku:null,code:legacyText(line.id,80),description:legacyText(line.description,1000)||'Ítem histórico',unit:legacyText(line.unit,200)||'u',quantity,unitPriceCents,totalCents:legacyCents(line.lineCents??line.totalCents,Math.round(unitPriceCents*quantity)),currency,rubro:'Adicionales',origin:'Histórico migrado'};
  });
  const sum=lines.reduce((a,l)=>a+l.totalCents,0);
  const subtotalCents=legacyCents(t.subtotalCents,sum),discountCents=legacyCents(t.discountCents),marginCents=legacyCents(t.marginCents),extraCents=legacyCents(t.additionalCents),taxCents=legacyCents(t.taxCents);
  const totalCents=legacyCents(t.totalCents,Math.max(0,subtotalCents-discountCents+marginCents+extraCents+taxCents));
  const validityRaw=legacyText(version.validity,80)||legacyText(defaultValidity,80);
  const parsedValidity=Number.parseInt(validityRaw.match(/\d{1,3}/)?.[0]||'',10);
  const conditions=[legacyText(version.terms,5000)||legacyText(defaultTerms,5000),legacyText(version.notes,5000)].filter(Boolean).join('\n\n');
  const legacyProject=isObj(version.project)?{name:legacyText(version.project.name,200),client:legacyText(version.project.client,200),siteAddress:legacyText(version.project.siteAddress,200)}:undefined;
  return{version:index+1,legacyId:legacyText(version.id,200),issuedAt:legacyText(version.issuedAt,40),priceListId:'legacy-import',priceDate:legacyText(version.issuedAt,40),quote:{currency,lines,subtotalCents,discountCents,marginCents,extraCents,taxCents,totalCents,materialsCents:legacyCents(t.materialsCents),laborCents:legacyCents(t.laborCents),discountPercent:legacyCents(t.discountPercent),marginPercent:legacyCents(t.marginPercent),taxPercent:legacyCents(t.taxPercent)},rubros:lines.length?[{name:'Adicionales',lines,subtotalCents:sum}]:[],missing:[],conditions,validityDays:Number.isInteger(parsedValidity)&&parsedValidity>0?parsedValidity:(Number(defaultValidity)>0?Number(defaultValidity):15),professional:mapLegacyProfessionalProfile(version.profile||profile),project:legacyProject,legacyProjectSnapshot:legacyProject};
}
function migrateLegacyProject(q){
  const oldMaterials=Array.isArray(q.materials)?q.materials:[];
  const oldQuote=isObj(q.quote)?q.quote:{};
  const oldCurrency=legacyCurrency(q.currency??oldQuote.currency??oldMaterials.find(m=>isObj(m)&&m.currency)?.currency);
  if(q.currency===undefined||q.currency===null)q.currency=oldCurrency;
  if(q.zone===undefined||q.zone===null)q.zone='CABA';
  if(q.wastePercent===undefined||q.wastePercent===null)q.wastePercent=10;
  if(q.complexity===undefined||q.complexity===null)q.complexity='mamposteria';
  if(q.discount===undefined||q.discount===null)q.discount=0;
  if(q.margin===undefined||q.margin===null)q.margin=Number.isFinite(oldQuote.marginPercent)?oldQuote.marginPercent:0;
  if(q.tax===undefined||q.tax===null)q.tax=Number.isFinite(oldQuote.taxPercent)?oldQuote.taxPercent:0;
  if(q.extra===undefined||q.extra===null)q.extra=legacyCents(oldQuote.additionalCents)/100;
  if(q.quotes===undefined)q.quotes=(Array.isArray(oldQuote.versions)?oldQuote.versions:[]).map((v,i)=>migrateLegacyQuote(v,i,oldCurrency,null,oldQuote.terms,oldQuote.validity)).filter(Boolean);
  if(Object.keys(oldQuote).length)q.legacyQuoteSettings={currency:oldCurrency,laborCents:legacyCents(oldQuote.laborCents),additionalCents:legacyCents(oldQuote.additionalCents),discountPercent:legacyCents(oldQuote.discountPercent),taxPercent:legacyCents(oldQuote.taxPercent),marginPercent:legacyCents(oldQuote.marginPercent),terms:legacyText(oldQuote.terms,5000),validity:legacyText(oldQuote.validity,80),notes:legacyText(oldQuote.notes,5000)};
  delete q.quote;
  if(Array.isArray(q.materials))q.materials={lines:[],manual:oldMaterials.filter(isObj).map((m,i)=>({id:legacyText(m.id,128)||`legacy-material-${i+1}`,sku:legacyText(m.code,80)||null,description:legacyText(m.description,1000)||'Material histórico',unit:legacyText(m.unit,80)||'u',quantity:typeof m.quantity==='number'&&Number.isFinite(m.quantity)&&m.quantity>=0?m.quantity:0,price:legacyCents(m.unitPriceCents)/100,rubro:legacyRubro(m.category||m.description),source:'histórico migrado'})),rules:JSON.parse(JSON.stringify(DEFAULT_RULES)),planHash:null};
  if(Array.isArray(q.circuits))q.circuits=q.circuits.map(c=>isObj(c)?({...c,material:c.material|| (c.conductorMaterial==='aluminium'?'Al':c.conductorMaterial==='copper'?'Cu':'Cu'),R:c.R??c.resistanceOhmPerKm??'',X:c.X??c.reactanceOhmPerKm??'',dropLimit:c.dropLimit??c.voltageDropLimitPercent??'',protections:c.protections||(Array.isArray(c.protectionRatingsA)?c.protectionRatingsA.join(','):'')}):c);
  if(Array.isArray(q.history))q.history=q.history.map((h,i)=>isObj(h)?({...h,id:legacyText(h.id,128)||`legacy-event-${i+1}`,text:legacyText(h.text,1000)||[legacyText(h.action,80),legacyText(h.message,1000)].filter(Boolean).join(': '),at:legacyText(h.at,40)}):h);
}
export function migrateProject(p){
  if(!isObj(p))throw new TypeError('Proyecto legacy inválido');
  const q=JSON.parse(JSON.stringify(p));
  if(q.schemaVersion===3&&q.plan?.v===3)return q;
  if(q.schemaVersion!==undefined&&![1,2].includes(q.schemaVersion))throw new TypeError('Versión de proyecto no admitida');
  if(!Number.isInteger(q.schemaVersion)&&(Array.isArray(q.materials)||isObj(q.quote)))migrateLegacyProject(q);
  const old=q.plan&&!q.plan.v?q.plan:null;
  q.plan=createPlan();
  if(old){
    q.legacyPlan=old;
    if(old.scale>0){
      const map={ilum:'ilum',tc10:'tc10',tc20:'tc20',dedicada:'tc20',tablero:'tablero'};
      for(const s of old.symbols||[])if(map[s.type]&&Number.isFinite(s.x)&&Number.isFinite(s.y))q.plan.elements.push({id:`e${++q.plan.seq}`,type:map[s.type],x:Math.round(s.x*old.scale*100)/100,y:Math.round(s.y*old.scale*100)/100,circuitId:null});
    }
  }
  if(q.materials===undefined||q.materials===null)q.materials={lines:[],manual:[],rules:JSON.parse(JSON.stringify(DEFAULT_RULES)),planHash:null};
  if(isObj(q.materials)){if(q.materials.lines===undefined)q.materials.lines=[];if(q.materials.manual===undefined)q.materials.manual=[];if(q.materials.rules===undefined)q.materials.rules=JSON.parse(JSON.stringify(DEFAULT_RULES));if(q.materials.planHash===undefined)q.materials.planHash=null}
  if(q.quotes===undefined)q.quotes=[];
  if(q.history===undefined||q.history===null)q.history=[];
  if(q.conditions===undefined||q.conditions===null)q.conditions='';
  if(q.validityDays===undefined||q.validityDays===null)q.validityDays=15;
  if(q.boards===undefined||q.boards===null)q.boards={};
  if(q.points===undefined||q.points===null)q.points={};
  if(q.upperFloors===undefined||q.upperFloors===null)q.upperFloors=[];
  if(q.network===undefined||q.network===null)q.network={};
  if(Array.isArray(q.circuits))q.circuits=q.circuits.map(c=>isObj(c)?({...c,poles:c.poles??(c.system==='three'?3:1),curve:c.curve??'C'}):c);
  q.schemaVersion=3;return q;
}
function checkPlan(pl,label,errors,circuitIds){
  if(!isObj(pl)||!Array.isArray(pl.rooms)||!Array.isArray(pl.elements)||!Array.isArray(pl.routes)){errors.push(`plano inválido (${label})`);return}
  if(pl.elements.length>LIMITS.elements||pl.routes.length>LIMITS.routes||pl.rooms.length>LIMITS.rooms)errors.push(`plano excede límites (${label})`);
  for(const el of pl.elements){
    if(!isObj(el)||!ID_RE.test(el.id||'')||!ELEMENT_TYPES[el.type]||!finite(el.x)||!finite(el.y)||Math.abs(el.x)>1e6||Math.abs(el.y)>1e6||!(el.circuitId==null||typeof el.circuitId==='string')){errors.push(`elemento inválido (${label})`);continue}
    if(el.circuitId&&!circuitIds.has(el.circuitId))errors.push(`elemento ${el.id} referencia un circuito inexistente (${label})`);
    if(el.toFloor!==undefined&&(!text(el.toFloor,128)||!ID_RE.test(el.toFloor)))errors.push(`elemento ${el.id} tiene destino de planta inválido (${label})`);
  }
  for(const r of pl.routes){
    if(!isObj(r)||!ID_RE.test(r.id||'')||!Array.isArray(r.points)||r.points.length<2||r.points.length>LIMITS.points||!(r.circuitId==null||typeof r.circuitId==='string')){errors.push(`recorrido inválido (${label})`);continue}
    if(r.circuitId&&!circuitIds.has(r.circuitId))errors.push(`recorrido ${r.id} referencia un circuito inexistente (${label})`);
    if(!CONDUITS.includes(r.conduit)||!Object.hasOwn(ROUTE_LEVELS,r.level))errors.push(`recorrido ${r.id} tiene canalización o nivel inválido (${label})`);
    if(r.points.some(q=>!isObj(q)||!finite(q.x)||!finite(q.y)||Math.abs(q.x)>1e6||Math.abs(q.y)>1e6))errors.push(`recorrido ${r.id} tiene coordenadas inválidas (${label})`);
  }
  for(const r of pl.rooms)if(!isObj(r)||!ID_RE.test(r.id||'')||!text(r.name,120)||![r.x,r.y,r.w,r.h].every(finite)||r.w<0.3||r.h<0.3||r.w>200||r.h>200||Math.abs(r.x)>1e6||Math.abs(r.y)>1e6)errors.push(`ambiente inválido (${label})`);
}
function checkMaterialLine(line,errors,label){
  if(!isObj(line)||!text(line.key,128,true)||!text(line.sku,128,true)||!text(line.description,1000,true)||!text(line.unit,80,true)||!text(line.rubro,120,true)||!finite(line.calcQty)||line.calcQty<0||!finite(line.wastePercent)||line.wastePercent<0||!Array.isArray(line.refs)||line.refs.length>LIMITS.points||!(line.override===null||line.override===undefined||(finite(line.override)&&line.override>=0))){errors.push(`línea de cómputo inválida (${label})`);return}
  for(const ref of line.refs)if(!isObj(ref)||!text(ref.basis,1000)||!finite(ref.qty)||ref.qty<0||(ref.circuitId!==undefined&&ref.circuitId!==null&&!text(ref.circuitId,128))){errors.push(`referencia de cómputo inválida (${label})`);break}
  if(line.suggestedQty!==undefined&&(!finite(line.suggestedQty)||line.suggestedQty<0))errors.push(`cantidad sugerida inválida (${label})`);
}
function checkMaterials(value,errors){
  if(!isObj(value)){errors.push('materiales inválidos');return}
  if(!Array.isArray(value.lines)||value.lines.length>LIMITS.materials)errors.push('líneas de cómputo inválidas');
  else value.lines.forEach((line,i)=>checkMaterialLine(line,errors,`línea ${i+1}`));
  if(!Array.isArray(value.manual)||value.manual.length>LIMITS.materials)errors.push('líneas manuales inválidas');
  else for(const line of value.manual)if(!isObj(line)||!ID_RE.test(line.id||'')||!text(line.description,1000,true)||!text(line.unit,80,true)||!finite(line.quantity)||line.quantity<0||!finite(line.price)||line.price<0||(line.rubro!==undefined&&!text(line.rubro,120))||(line.sku!==undefined&&line.sku!==null&&!text(line.sku,128)))errors.push('línea manual inválida');
  if(!isObj(value.rules)||!isObj(value.rules.heights))errors.push('reglas de cómputo inválidas');
  if(value.planHash!==undefined&&value.planHash!==null&&!text(value.planHash,512))errors.push('huella del cómputo inválida');
  for(const key of ['pending','issues','dropped'])if(value[key]!==undefined&&(!Array.isArray(value[key])||value[key].length>LIMITS.materials))errors.push(`lista de cómputo ${key} inválida`);
  for(const key of ['pending','issues'])if(Array.isArray(value[key])&&value[key].some(x=>!isObj(x)||!text(x.text,1000)))errors.push(`mensajes de cómputo ${key} inválidos`);
  if(Array.isArray(value.dropped)&&value.dropped.some(x=>!isObj(x)))errors.push('ajustes de cómputo huérfanos inválidos');
}
function checkQuoteRows(rows,currency,errors,label){
  if(!Array.isArray(rows)||rows.length>LIMITS.materials){errors.push(`líneas de presupuesto inválidas (${label})`);return}
  for(const row of rows)if(!isObj(row)||!text(row.description,1000,true)||!text(row.unit,80,true)||!finite(row.quantity)||row.quantity<0||!finite(row.unitPriceCents)||row.unitPriceCents<0||!finite(row.totalCents)||row.totalCents<0||(row.currency!==undefined&&row.currency!==currency))errors.push(`renglón de presupuesto inválido (${label})`);
}
function checkQuoteSnapshots(quotes,errors){
  if(!Array.isArray(quotes)||quotes.length>LIMITS.quotes){errors.push('versiones de presupuesto inválidas');return}
  for(const q of quotes){
    if(!isObj(q)||!isObj(q.quote)||!LEGACY_CURRENCIES.has(q.quote.currency)){errors.push('snapshot de presupuesto inválido');continue}
    checkQuoteRows(q.quote.lines,q.quote.currency,errors,'detalle');
    for(const key of ['subtotalCents','discountCents','marginCents','extraCents','taxCents','totalCents'])if(q.quote[key]!==undefined&&(!finite(q.quote[key])||q.quote[key]<0))errors.push(`total de presupuesto inválido: ${key}`);
    if(q.rubros!==undefined){if(!Array.isArray(q.rubros))errors.push('rubros de presupuesto inválidos');else for(const rubro of q.rubros){if(!isObj(rubro)||!text(rubro.name,120,true)||!finite(rubro.subtotalCents))errors.push('rubro de presupuesto inválido');else checkQuoteRows(rubro.lines,q.quote.currency,errors,'rubro')}}
    if(q.missing!==undefined&&(!Array.isArray(q.missing)||q.missing.some(x=>!text(x,128))))errors.push('faltantes de presupuesto inválidos');
    if(q.professional!==undefined&&!isObj(q.professional))errors.push('perfil profesional del snapshot inválido');
    if(q.project!==undefined&&(!isObj(q.project)||[['name',200],['client',200],['siteAddress',300],['zone',80]].some(([key,max])=>q.project[key]!==undefined&&!text(q.project[key],max))))errors.push('proyecto del snapshot inválido');
    if(q.issuedAt!==undefined&&!text(q.issuedAt,40))errors.push('fecha de snapshot inválida');
  }
}
export function validateProject(p){
  const e=[];
  if(!isObj(p))return['Proyecto inválido'];
  scanTree(p,'proyecto',e);
  if(!text(p.id,128,true)||!ID_RE.test(p.id)||BAD.has(p.id))e.push('id inválido');
  if(!text(p.name,200,true))e.push('nombre inválido');
  if(p.schemaVersion!==SCHEMA_VERSION)e.push('versión de proyecto no admitida');
  for(const [key,max] of [['client',200],['siteAddress',300],['zone',80],['complexity',80],['conditions',5000]])if(p[key]!==undefined&&p[key]!==null&&!text(p[key],max))e.push(`campo de proyecto inválido: ${key}`);
  for(const key of ['wastePercent','discount','margin','tax','extra'])if(p[key]!==undefined&&(!finite(p[key])||p[key]<0||p[key]>1e12))e.push(`valor de presupuesto inválido: ${key}`);
  if(p.validityDays!==undefined&&(!Number.isInteger(p.validityDays)||p.validityDays<1||p.validityDays>3650))e.push('vigencia de presupuesto inválida');
  if(!Array.isArray(p.circuits)||p.circuits.length>LIMITS.circuits)e.push('circuitos inválidos');
  const circuits=Array.isArray(p.circuits)?p.circuits:[];const circuitIds=new Set();
  for(const c of circuits){
    if(!isObj(c)||!ID_RE.test(c.id||'')||BAD.has(c.id)||!text(c.name,120,true)||!['single','three'].includes(c.system)){e.push('circuito inválido');continue}
    if(circuitIds.has(c.id))e.push(`id de circuito duplicado: ${c.id}`);circuitIds.add(c.id);
  }
  if(p.currency!==undefined&&!LEGACY_CURRENCIES.has(p.currency))e.push('moneda de proyecto inválida');
  checkMaterials(p.materials,e);
  checkQuoteSnapshots(p.quotes,e);
  if(p.history!==undefined){if(!Array.isArray(p.history)||p.history.length>LIMITS.history)e.push('historial inválido');else for(const h of p.history)if(!isObj(h)||!text(h.at,40)||!text(h.text,1000))e.push('evento de historial inválido')}
  if(p.boards!==undefined&&!isObj(p.boards))e.push('tableros inválidos');
  if(p.points!==undefined&&!isObj(p.points))e.push('puntos de proyecto inválidos');
  checkPlan(p.plan,'planta baja',e,circuitIds);
  if(p.upperFloors!==undefined){
    if(!Array.isArray(p.upperFloors)||p.upperFloors.length>20)e.push('plantas superiores inválidas');
    else for(const f of p.upperFloors){if(!isObj(f)||!ID_RE.test(f.id||'')||BAD.has(f.id)||!text(f.name,120,true)||!finite(f.elevationM)||f.elevationM<0||!finite(f.heightM)||f.heightM<=0||f.heightM>100)e.push('planta inválida');else checkPlan(f.plan,f.name,e,circuitIds)}
  }
  if(p.network!==undefined){const n=p.network;if(!isObj(n)||[n.IkMaxKA,n.IkMinKA,n.upstream?.In].some(x=>x!==undefined&&x!==''&&(!Number.isFinite(Number(x))||Number(x)<0)))e.push('datos de red inválidos')}
  for(const k of Object.keys(p.boards||{}))if(BAD.has(k))e.push('clave prohibida en tableros');
  try{if(byteSize(p)>MAX_IMPORT_BYTES)e.push('proyecto supera el límite de 10 MiB')}catch{e.push('proyecto no serializable')}
  return[...new Set(e)];
}
export function validateSetting(key,value){
  const e=[];
  if(typeof key!=='string'||!SETTING_KEYS.has(key)||BAD.has(key))return['ajuste no admitido'];
  if(key==='profile'&&value!==null){const check=validateProfile(value);if(!check.ok)e.push(...check.errors.map(x=>`perfil: ${x}`))}
  else if(key==='manual'&&(!text(value,5000)||typeof value!=='string'))e.push('tabla manual inválida');
  else if(key==='lists'&&(!isObj(value)))e.push('catálogos inválidos');
  else if(key==='prof'&&(!isObj(value)))e.push('perfil profesional inválido');
  if(value!==null&&value!==undefined)scanTree(value,`settings.${key}`,e);
  if(key==='prof'&&value?.logo!==undefined&&!isSafeLogo(value.logo))e.push('logo no permitido');
  try{if(value!==null&&byteSize(value)>MAX_IMPORT_BYTES)e.push(`ajuste ${key} supera el límite de 10 MiB`)}catch{e.push(`ajuste ${key} no serializable`)}
  return[...new Set(e)];
}
export function validateExport(data){
  const e=[];
  if(!isObj(data))return['Archivo inválido'];
  const allowed=new Set(['app','schemaVersion','exportedAt','projects','settings']);
  for(const k of Object.keys(data))if(!allowed.has(k)||BAD.has(k))e.push(`campo raíz no admitido: ${k}`);
  scanTree(data,'respaldo',e);
  if(data.app!=='electropro')e.push('No es un respaldo de ElectroPro');
  if(data.schemaVersion!==undefined&&data.schemaVersion!==SCHEMA_VERSION)e.push('Versión de esquema no admitida');
  if(data.exportedAt!==undefined&&(!text(data.exportedAt,40)||!Number.isFinite(Date.parse(data.exportedAt))))e.push('fecha de exportación inválida');
  if(!Array.isArray(data.projects)||data.projects.length>LIMITS.projects)e.push('lista de proyectos inválida');
  else{
    const ids=new Set();
    for(const p of data.projects){
      try{
        const migrated=migrateProject(p);if(ids.has(migrated.id))e.push(`ID de proyecto duplicado: ${migrated.id}`);ids.add(migrated.id);
        e.push(...validateProject(migrated).map(x=>`${p?.name||'?'}: ${x}`));
      }catch{e.push(`proyecto inválido: ${p?.name||'sin nombre'}`)}
    }
  }
  if(data.settings!==undefined){
    if(!Array.isArray(data.settings)||data.settings.length>LIMITS.settings)e.push('lista de ajustes inválida');
    else{const keys=new Set();for(const s of data.settings){if(!isObj(s)||typeof s.key!=='string'){e.push('ajuste inválido');continue}if(keys.has(s.key))e.push(`ajuste duplicado: ${s.key}`);keys.add(s.key);e.push(...validateSetting(s.key,s.value))}}
  }
  try{if(byteSize(data)>MAX_IMPORT_BYTES)e.push('respaldo supera el límite de 10 MiB')}catch{e.push('respaldo no serializable')}
  return[...new Set(e)];
}
export function normalizeImportPayload(data){
  if(isObj(data)&&data.schema==='electropro-export/v1'){
    validateImportPayload(data);
    const profile=mapLegacyProfessionalProfile(data.profile);
    const migrated={app:'electropro',schemaVersion:SCHEMA_VERSION,exportedAt:data.exportedAt,projects:data.projects.map(migrateProject),settings:Object.keys(profile).length?[{key:'prof',value:profile}]:[]};
    const errors=validateExport(migrated);if(errors.length)throw new TypeError(`Respaldo heredado rechazado: ${errors[0]}`);
    return migrated;
  }
  const errors=validateExport(data);if(errors.length)throw new TypeError(`Respaldo rechazado: ${errors[0]}`);
  return data;
}
export const LOGO_RE=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const isSafeLogo=(s)=>typeof s==='string'&&s.length<=300000&&LOGO_RE.test(s);
