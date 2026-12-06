// Modelo del plano (v3): ambientes, elementos y recorridos en metros. Independiente de la UI.
import{dist,pointSegDist,pointInRect,polylineLength,dedupePoints,bounds}from'./geometry.js';
export const ELEMENT_TYPES={
  ilum:{label:'Boca de iluminación',short:'L'},
  tc10:{label:'Tomacorriente 10 A',short:'T'},
  tc20:{label:'Tomacorriente 20 A',short:'T20'},
  interruptor:{label:'Interruptor',short:'I'},
  caja:{label:'Caja de paso',short:'C'},
  subida:{label:'Subida/bajada entre plantas',short:'S'},
  tablero:{label:'Tablero',short:'TP'}
};
export const CONDUITS=['5/8"','3/4"','1"','1 1/4"'];
export const ROUTE_LEVELS={techo:'Por techo',zocalo:'Por zócalo/piso'};
export const CIRCUIT_COLORS=['#ef4444','#3b82f6','#a855f7','#22c55e','#f59e0b','#06b6d4','#ec4899','#84cc16'];
export const circuitColor=(i)=>CIRCUIT_COLORS[((i%CIRCUIT_COLORS.length)+CIRCUIT_COLORS.length)%CIRCUIT_COLORS.length];

export const createPlan=()=>({v:3,seq:0,rooms:[],elements:[],routes:[],settings:{snapM:0.1,wallHeightM:2.6}});
const nid=(plan,p)=>`${p}${++plan.seq}`;
export function addRoom(plan,rect,name){
  if(!(rect.w>=0.3&&rect.h>=0.3))throw new Error('Ambiente demasiado pequeño (mín. 0,3 m)');
  const r={id:nid(plan,'a'),name:name||`Ambiente ${plan.rooms.length+1}`,x:rect.x,y:rect.y,w:rect.w,h:rect.h};plan.rooms.push(r);return r;
}
export function addElement(plan,type,pos,circuitId=null){
  if(!ELEMENT_TYPES[type])throw new Error('Tipo de elemento desconocido: '+type);
  const e={id:nid(plan,'e'),type,x:pos.x,y:pos.y,circuitId:type==='tablero'?null:circuitId};plan.elements.push(e);return e;
}
export function addRoute(plan,points,circuitId,props={}){
  const pts=dedupePoints(points);
  if(pts.length<2)throw new Error('Un recorrido necesita al menos 2 puntos distintos');
  const r={id:nid(plan,'r'),circuitId:circuitId||null,points:pts,conduit:props.conduit||'3/4"',level:props.level||'techo'};plan.routes.push(r);return r;
}
export function removeById(plan,id){
  for(const k of['rooms','elements','routes']){const i=plan[k].findIndex(x=>x.id===id);if(i>=0){plan[k].splice(i,1);return k}}
  return null;
}
export function findById(plan,id){for(const k of['rooms','elements','routes']){const x=plan[k].find(x=>x.id===id);if(x)return{kind:k,item:x}}return null}
export function hitTest(plan,p,tolM=0.25){
  let best=null,bd=tolM;
  for(const e of plan.elements){const d=dist(p,e);if(d<=bd){bd=d;best={kind:'elements',id:e.id}}}
  if(best)return best;
  for(const r of plan.routes)for(let i=1;i<r.points.length;i++){const d=pointSegDist(p,r.points[i-1],r.points[i]);if(d<=bd){bd=d;best={kind:'routes',id:r.id}}}
  if(best)return best;
  for(let i=plan.rooms.length-1;i>=0;i--)if(pointInRect(p,plan.rooms[i]))return{kind:'rooms',id:plan.rooms[i].id};
  return null;
}
export const routeLengthM=(r)=>polylineLength(r.points);
export function lengthsByCircuit(plan){const o={};for(const r of plan.routes){const k=r.circuitId||'(sin circuito)';o[k]=Math.round(((o[k]||0)+routeLengthM(r))*1000)/1000}return o}
export function planBounds(plan){
  const pts=[];for(const r of plan.rooms){pts.push({x:r.x,y:r.y},{x:r.x+r.w,y:r.y+r.h})}
  for(const e of plan.elements)pts.push(e);for(const r of plan.routes)pts.push(...r.points);
  return bounds(pts);
}
export function validatePlan(plan,circuitIds=[]){
  const issues=[];const ids=new Set(circuitIds);
  for(const e of plan.elements){
    if(e.type!=='tablero'&&!e.circuitId)issues.push({level:'aviso',ref:e.id,text:`${ELEMENT_TYPES[e.type].label} sin circuito asignado`});
    else if(e.circuitId&&!ids.has(e.circuitId))issues.push({level:'error',ref:e.id,text:`Elemento ${e.id} referencia un circuito inexistente`});
  }
  for(const r of plan.routes){
    if(r.points.length<2||routeLengthM(r)<=0)issues.push({level:'error',ref:r.id,text:`Recorrido ${r.id} sin longitud`});
    if(!r.circuitId)issues.push({level:'aviso',ref:r.id,text:`Recorrido ${r.id} sin circuito asignado`});
    else if(!ids.has(r.circuitId))issues.push({level:'error',ref:r.id,text:`Recorrido ${r.id} referencia un circuito inexistente`});
  }
  const seen=new Set();
  for(const r of plan.routes)for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i];const k=[a.x,a.y,b.x,b.y].join(',');const k2=[b.x,b.y,a.x,a.y].join(',');
    if(seen.has(k)||seen.has(k2))issues.push({level:'aviso',ref:r.id,text:`Tramo duplicado en ${r.id}`});
    seen.add(k);
  }
  if(!plan.elements.some(e=>e.type==='tablero')&&plan.routes.length)issues.push({level:'aviso',ref:'plan',text:'El plano no tiene tablero'});
  return issues;
}
export class History{
  constructor(limit=60){this.u=[];this.r=[];this.limit=limit}
  push(plan){this.u.push(JSON.stringify(plan));if(this.u.length>this.limit)this.u.shift();this.r=[]}
  undo(cur){if(!this.u.length)return null;this.r.push(JSON.stringify(cur));return JSON.parse(this.u.pop())}
  redo(cur){if(!this.r.length)return null;this.u.push(JSON.stringify(cur));return JSON.parse(this.r.pop())}
  get canUndo(){return this.u.length>0}get canRedo(){return this.r.length>0}
}

// ---- Varias plantas: la planta baja es project.plan; las superiores viven en project.upperFloors ----
export const FLOOR_BASE='base';
export function floorsOf(p){
  const base={id:FLOOR_BASE,name:p.baseFloorName||'Planta baja',elevationM:0,heightM:p.plan?.settings?.wallHeightM||2.6,plan:p.plan};
  return[base,...(p.upperFloors||[]).map(f=>({heightM:2.6,...f}))];
}
export const planOf=(p,id)=>(!id||id===FLOOR_BASE)?p.plan:(p.upperFloors||[]).find(f=>f.id===id)?.plan;
export function addFloor(p,name,heightM=2.6){
  p.upperFloors=p.upperFloors||[];
  if(p.upperFloors.length>=20)throw new Error('Máximo 20 plantas superiores');
  const fl=floorsOf(p);const last=fl[fl.length-1];
  const f={id:`f${p.upperFloors.length+1}-${Math.random().toString(36).slice(2,5)}`,name:name||`Planta ${p.upperFloors.length+1}`,elevationM:Math.round((last.elevationM+last.heightM)*100)/100,heightM,plan:createPlan()};
  p.upperFloors.push(f);return f;
}
export function lengthsByCircuitAll(p){const o={};for(const f of floorsOf(p))for(const [k,v] of Object.entries(lengthsByCircuit(f.plan)))o[k]=Math.round(((o[k]||0)+v)*1000)/1000;return o}
