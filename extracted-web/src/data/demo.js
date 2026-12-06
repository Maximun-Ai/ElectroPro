// PROYECTO DE DEMOSTRACIÓN - DATOS DE PRUEBA. Dimensiones, cargas y precios son SINTÉTICOS/FICTICIOS.
import{createPlan,addRoom,addElement,addRoute}from'../core/planModel.js';
import{manhattan,dist}from'../core/geometry.js';
import{DEFAULT_RULES}from'../core/takeoffPlan.js';
import{newPriceList}from'../core/pricing.js';
import{upsertItem}from'../core/catalog.js';
const chain=(start,pts)=>{const left=[...pts];let cur=start;const path=[{...start}];
  while(left.length){left.sort((a,b)=>dist(cur,a)-dist(cur,b));const n=left.shift();const seg=manhattan(cur,n,true);path.push(...seg.slice(1));cur=n}
  return path};
export function buildDemoProject(){
  const plan=createPlan();
  addRoom(plan,{x:0,y:0,w:5,h:4},'Estar');addRoom(plan,{x:5,y:0,w:4,h:3.5},'Dormitorio');
  addRoom(plan,{x:0,y:4,w:3.5,h:3},'Cocina');addRoom(plan,{x:3.5,y:4,w:2,h:2.5},'Baño');
  const tab=addElement(plan,'tablero',{x:0.3,y:3.9});
  const L=[[1.25,1],[3.75,1],[2.5,3],[6,1.2],[8,2.5],[1,5],[2.8,6],[4.5,5.2]];
  const sw=[[0.4,3.4],[5.2,0.4],[0.3,4.3],[3.7,4.3]];
  const T=[[0.2,0.8],[4.8,0.8],[0.2,2.5],[4.8,2.5],[2.5,3.8],[5.2,1.5],[8.8,1.5],[7,3.3],[8.8,3],[0.2,5.5],[3.3,5.2],[1.8,6.8]];
  L.forEach(([x,y])=>addElement(plan,'ilum',{x,y},'c1'));sw.forEach(([x,y])=>addElement(plan,'interruptor',{x,y},'c1'));
  T.forEach(([x,y])=>addElement(plan,'tc10',{x,y},'c2'));
  addRoute(plan,chain(tab,[...L,...sw].map(([x,y])=>({x,y}))),'c1',{conduit:'3/4"',level:'techo'});
  addRoute(plan,chain(tab,T.map(([x,y])=>({x,y}))),'c2',{conduit:'3/4"',level:'zocalo'});
  return{id:'demo-san-martin',name:'Residencia San Martín (DATOS DE PRUEBA)',client:'Juan Pérez (ficticio)',siteAddress:'Av. San Martín 1542, PB (ficticio)',zone:'CABA',currency:'ARS',wastePercent:10,complexity:'mamposteria',margin:15,tax:21,discount:0,extra:0,
    conditions:'DATOS DE PRUEBA. Plano sintético; sin valor técnico ni comercial.',validityDays:15,
    circuits:[
      {id:'c1',name:'IUG - Iluminación (8 bocas)',system:'single',activePowerW:'480',voltageV:'220',powerFactor:'0.9',efficiency:'1',lengthM:'',loadedConductors:'2',section:'1.5',material:'Cu',protections:'10',curve:'C',poles:1,board:'TP',includePE:true,dropLimit:'',R:'',X:'',estR:false,Kt:'',Kg:'',method:'',insulation:'',loads:[]},
      {id:'c2',name:'TUG - Tomacorrientes (12 bocas)',system:'single',activePowerW:'2200',voltageV:'220',powerFactor:'0.9',efficiency:'1',lengthM:'',loadedConductors:'2',section:'2.5',material:'Cu',protections:'20',curve:'C',poles:1,board:'TP',includePE:true,dropLimit:'',R:'',X:'',estR:false,Kt:'',Kg:'',method:'',insulation:'',loads:[]}],
    points:{},boards:{},quotes:[],plan,materials:{lines:[],manual:[],rules:JSON.parse(JSON.stringify(DEFAULT_RULES)),planHash:null},history:[{at:new Date().toISOString(),text:'Proyecto de demostración creado (datos sintéticos)'}],schemaVersion:3,createdAt:new Date().toISOString()};
}
const FICT={cable:5000,canio:2500,curva:800,fijaciones:300,caja:1500,modulo:2500,tapa:1200,termica:9000,diferencial:25000,gabinete:40000};
export function demoPriceList(lines){
  const list=newPriceList({zone:'CABA',currency:'ARS'});list.laborRateCentsPerHour=800000;
  for(const l of lines){if(l.sku==='mano-de-obra')continue;const k=Object.keys(FICT).find(p=>l.sku.startsWith(p));
    upsertItem(list,l.sku,{description:l.description+' [PRECIO FICTICIO]',unit:l.unit,priceCents:FICT[k]||1000,demo:true})}
  return list;
}
