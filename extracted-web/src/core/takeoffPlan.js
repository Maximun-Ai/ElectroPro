// Cómputo de materiales desde el/los plano(s). Reglas explícitas y configurables (estimaciones, no normativas).
import{dist,pointSegDist,polylineLength,interiorVertices}from'./geometry.js';
import{COMPLEXITY}from'./takeoff.js';
import{floorsOf,FLOOR_BASE}from'./planModel.js';
export const DEFAULT_RULES={
  heights:{wallM:2.6,zocaloM:0.15,interruptor:1.1,tc10:0.3,tc20:0.3,tablero:1.6},
  reservePerBoxM:0.15,fixEveryM:1.0,nearM:0.15,wasteConduitPercent:10,differentialPerBoard:true,
  returnColor:'retorno',defaultConduit:'3/4"',
  hoursPerElement:{ilum:0.5,tc10:0.5,tc20:0.6,interruptor:0.4,caja:0.3,tablero:4,subida:0.5},hoursPerM:0.1
};
const COLOR_DEFAULT={fase:'marron',fase2:'negro',fase3:'rojo',neutro:'celeste',pe:'verde-amarillo'};
export function defaultConductors(c){
  const out=c.system==='three'?[{role:'fase',color:COLOR_DEFAULT.fase},{role:'fase',color:COLOR_DEFAULT.fase2},{role:'fase',color:COLOR_DEFAULT.fase3},{role:'neutro',color:COLOR_DEFAULT.neutro}]
    :[{role:'fase',color:COLOR_DEFAULT.fase},{role:'neutro',color:COLOR_DEFAULT.neutro}];
  if(c.includePE!==false)out.push({role:'pe',color:COLOR_DEFAULT.pe});
  return out;
}
export function rubroFor(sku){
  if(sku.startsWith('cable-'))return'Cableado';
  if(/^(canio|curva|fijaciones)/.test(sku))return'Canalización';
  if(/^(caja|modulo|tapa)/.test(sku))return'Cajas y accesorios';
  if(/^(termica|diferencial)/.test(sku))return'Protecciones';
  if(sku.startsWith('gabinete'))return'Tableros';
  if(sku==='mano-de-obra')return'Mano de obra';
  return'Adicionales';
}
const hash=(s)=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36)};
export function planHash(project){
  const cs=(project.circuits||[]).map(c=>[c.id,c.section,c.protections,c.system,c.includePE,c.poles,c.curve,c.board,c.result?.intermediate?.IzSection,c.result?.intermediate?.protectionCandidate]);
  return hash(JSON.stringify([project.plan,project.upperFloors,cs,project.complexity,project.wastePercent]));
}
const roundBuy=(unit,q)=>unit==='m'?Math.ceil(q-1e-9):unit==='h'?Math.ceil(q*2-1e-9)/2:Math.ceil(q-1e-9);

export function computeMaterials(project,rules=DEFAULT_RULES){
  const R={...DEFAULT_RULES,...rules,heights:{...DEFAULT_RULES.heights,...(rules.heights||{})},hoursPerElement:{...DEFAULT_RULES.hoursPerElement,...(rules.hoursPerElement||{})}};
  const circuits=project.circuits||[];
  const floors=floorsOf(project).map(f=>({...f,H:f.id===FLOOR_BASE?R.heights.wallM:(f.heightM||R.heights.wallM)}));
  const fl=new Map(floors.map(f=>[f.id,f]));
  const els=floors.flatMap(f=>f.plan.elements.map(e=>({...e,floor:f,k:`${f.id}:${e.id}`})));
  const rts=floors.flatMap(f=>f.plan.routes.map(r=>({...r,floor:f,k:`${f.id}:${r.id}`})));
  const map=new Map(),pending=[],issues=[];
  const wasteCable=Number(project.wastePercent)||0;
  const add=(sku,description,unit,qty,waste,ref)=>{
    if(!(qty>0))return;
    let l=map.get(sku);if(!l){l={key:sku,sku,description,unit,rubro:rubroFor(sku),calcQty:0,wastePercent:waste,refs:[],override:null};map.set(sku,l)}
    l.calcQty+=qty;l.refs.push({...ref,qty:Math.round(qty*1000)/1000});
  };
  const levelH=(r)=>r.level==='zocalo'?R.heights.zocaloM:r.floor.H;
  const elH=(e)=>(e.type==='ilum'||e.type==='caja')?e.floor.H:(R.heights[e.type]??e.floor.H);
  const near=(e,r)=>e.floor===r.floor&&r.points.slice(1).some((p,i)=>pointSegDist(e,r.points[i],p)<=R.nearM);
  const dropByRoute=new Map();let totalRouteM=0;
  for(const c of circuits){
    const routes=rts.filter(r=>r.circuitId===c.id);
    const assigned=new Set();
    for(const r of routes)dropByRoute.set(r.k,0);
    const cand=els.filter(e=>e.circuitId===c.id||e.type==='tablero');
    for(const e of cand){
      const host=routes.find(r=>near(e,r));
      if(!host){if(e.type!=='tablero'&&e.type!=='subida')issues.push({level:'aviso',ref:e.id,text:`Elemento ${e.id} (${c.name}, ${e.floor.name}) no toca ningún recorrido del circuito: sin bajada computada`});continue}
      if(assigned.has(e.k))continue;assigned.add(e.k);
      dropByRoute.set(host.k,dropByRoute.get(host.k)+Math.abs(levelH(host)-elH(e)));
    }
    if(!routes.length){pending.push({circuitId:c.id,text:`${c.name}: sin recorrido dibujado; cableado y canalización pendientes`});continue}
    if(!cand.some(e=>e.type==='tablero'&&routes.some(r=>near(e,r))))issues.push({level:'aviso',ref:c.id,text:`${c.name}: el recorrido no llega al tablero`});
    const horiz=routes.reduce((a,r)=>a+polylineLength(r.points),0);
    const drops=routes.reduce((a,r)=>a+dropByRoute.get(r.k),0);
    totalRouteM+=horiz;
    const boxes=els.filter(e=>e.circuitId===c.id&&e.type!=='tablero'&&e.type!=='subida').length;
    const reserve=R.reservePerBoxM*(boxes+1);
    // subidas entre plantas
    let rise=0;const risers=els.filter(e=>e.circuitId===c.id&&e.type==='subida');
    for(const s of risers){const to=fl.get(s.toFloor);
      if(!to){issues.push({level:'aviso',ref:s.id,text:`Subida ${s.id} (${c.name}) sin planta destino`});continue}
      rise+=Math.abs(s.floor.elevationM-to.elevationM)+2*R.reservePerBoxM;
      add(`canio-${R.defaultConduit}`,`Caño corrugado ${R.defaultConduit}`,'m',Math.abs(s.floor.elevationM-to.elevationM),R.wasteConduitPercent,{circuitId:c.id,basis:`subida ${s.id}: ${s.floor.name} -> ${to.name}`});}
    const perConductor=horiz+drops+reserve+rise;
    const section=c.section||c.result?.intermediate?.IzSection||null;
    const basis=`horiz ${horiz.toFixed(2)} + bajadas ${drops.toFixed(2)} + reserva ${reserve.toFixed(2)}${rise?` + subidas ${rise.toFixed(2)}`:''} m`;
    if(!section)pending.push({circuitId:c.id,text:`${c.name}: sin sección definida; cableado pendiente`});
    else{
      for(const k of(c.conductors&&c.conductors.length?c.conductors:defaultConductors(c)))
        add(`cable-${section}-${k.color}`,`Cable ${String(section).replace('.',',')} mm² ${k.color}`,'m',perConductor,wasteCable,{circuitId:c.id,basis:`${k.role}: ${basis}`});
      // retornos de interruptores (distancia Manhattan + bajada; no modela el recorrido real)
      let ret=0;const refs=[];
      for(const sw of els.filter(e=>e.circuitId===c.id&&e.type==='interruptor'&&Array.isArray(e.controls)))
        for(const id of sw.controls){const lamp=els.find(e=>e.floor===sw.floor&&e.id===id);if(!lamp)continue;
          const len=Math.abs(lamp.x-sw.x)+Math.abs(lamp.y-sw.y)+Math.abs(sw.floor.H-R.heights.interruptor);ret+=len;refs.push(`${sw.id}->${lamp.id}`)}
      if(ret>0)add(`cable-${section}-${R.returnColor}`,`Cable ${String(section).replace('.',',')} mm² ${R.returnColor} (retornos)`,'m',ret,wasteCable,{circuitId:c.id,basis:`retornos ${refs.join(', ')} (Manhattan + bajada)`});
    }
    for(const r of routes){
      const len=polylineLength(r.points)+dropByRoute.get(r.k);
      add(`canio-${r.conduit}`,`Caño corrugado ${r.conduit}`,'m',len,R.wasteConduitPercent,{circuitId:c.id,basis:`recorrido ${r.id} (${r.floor.name}): ${polylineLength(r.points).toFixed(2)} + bajadas ${dropByRoute.get(r.k).toFixed(2)} m`});
      add('curva','Curva/accesorio de canalización','u',interiorVertices(r.points),0,{circuitId:c.id,basis:`vértices interiores de ${r.id}`});
      add('fijaciones','Fijaciones/abrazaderas','u',Math.ceil(len/R.fixEveryM),0,{circuitId:c.id,basis:`1 cada ${R.fixEveryM} m`});
    }
    const In=c.result?.intermediate?.protectionCandidate??Number(String(c.protections||'').split(/[,\s;]+/).map(Number).find(x=>x>0));
    if(!(In>0))pending.push({circuitId:c.id,text:`${c.name}: protección sin definir`});
    else{const poles=c.poles||(c.system==='three'?3:1),curve=c.curve||'C';
      add(`termica-${poles}P-${In}A-${curve}`,`Interruptor termomagnético ${poles}P ${In} A curva ${curve}`,'u',1,0,{circuitId:c.id,basis:c.result?.intermediate?.protectionCandidate?'protección candidata del cálculo':'propuesta del usuario (no verificada)'})}
  }
  for(const e of els){
    const ref={elementId:e.id,circuitId:e.circuitId,basis:`elemento ${e.type} (${e.floor.name})`};
    if(e.type==='ilum')add('caja-octogonal','Caja octogonal','u',1,0,ref);
    if(['interruptor','tc10','tc20'].includes(e.type))add('caja-rectangular','Caja rectangular','u',1,0,ref);
    if(e.type==='caja')add('caja-paso','Caja de paso','u',1,0,ref);
    if(e.type==='interruptor')add('modulo-interruptor','Módulo interruptor','u',1,0,ref);
    if(e.type==='tc10')add('modulo-toma-10a','Módulo toma 10 A','u',1,0,ref);
    if(e.type==='tc20')add('modulo-toma-20a','Módulo toma 20 A','u',1,0,ref);
    if(['interruptor','tc10','tc20'].includes(e.type))add('tapa-modulo','Tapa de módulo','u',1,0,ref);
    if(e.type==='tablero')add('gabinete-tablero','Gabinete de tablero','u',1,0,ref);
  }
  if(circuits.length&&!els.some(e=>e.type==='tablero'))issues.push({level:'aviso',ref:'plan',text:'Sin tablero en el plano: gabinete no computado'});
  if(R.differentialPerBoard){const boards=new Set(circuits.filter(c=>rts.some(r=>r.circuitId===c.id)).map(c=>c.board||'TP'));
    if(boards.size)add('diferencial','Interruptor diferencial (calibre y sensibilidad a definir)','u',boards.size,0,{basis:`1 por tablero: ${[...boards].join(', ')}`})}
  const cx=COMPLEXITY[project.complexity]?.hoursFactor??1;
  let hours=0;for(const e of els)hours+=(R.hoursPerElement[e.type]||0);hours=(hours+totalRouteM*R.hoursPerM)*cx;
  add('mano-de-obra','Mano de obra (estimada)','h',hours,0,{basis:`elementos + ${R.hoursPerM} h/m x complejidad ${cx}`});
  const lines=[...map.values()].map(l=>({...l,calcQty:Math.round(l.calcQty*1000)/1000,suggestedQty:roundBuy(l.unit,l.calcQty*(1+l.wastePercent/100))}));
  const order=['Canalización','Cableado','Cajas y accesorios','Protecciones','Tableros','Mano de obra','Adicionales'];
  lines.sort((a,b)=>order.indexOf(a.rubro)-order.indexOf(b.rubro)||a.sku.localeCompare(b.sku));
  return{lines,pending,issues,planHash:planHash(project),rules:R};
}
export const finalQty=(l)=>l.override!=null?Number(l.override):l.suggestedQty;
export function mergeWithManual(prev=[],next=[]){
  const old=new Map(prev.map(l=>[l.key,l]));const seen=new Set();
  const lines=next.map(n=>{seen.add(n.key);const o=old.get(n.key);
    if(o&&o.override!=null)return{...n,override:o.override,stale:o.calcQty!==n.calcQty,prevCalcQty:o.calcQty};
    return{...n,override:null,stale:false}});
  const dropped=prev.filter(l=>!seen.has(l.key)&&l.override!=null);
  return{lines,dropped};
}
