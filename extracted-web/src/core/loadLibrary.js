// Biblioteca de cargas. Valores TÍPICOS ORIENTATIVOS; verificar con la chapa del artefacto.
export const LOAD_LIBRARY=[
  {id:'led',name:'Luminaria LED (10 W)',P:10,pf:0.9,start:1},
  {id:'tc-general',name:'Toma uso general (carga asumida 200 W)',P:200,pf:0.9,start:1},
  {id:'aa-2250',name:'Aire acond. inverter 2250 fg',P:800,pf:0.9,start:1.2},
  {id:'aa-3000',name:'Aire acond. inverter 3000 fg',P:1100,pf:0.9,start:1.2},
  {id:'aa-4500',name:'Aire acond. inverter 4500 fg',P:1700,pf:0.9,start:1.2},
  {id:'termotanque',name:'Termotanque eléctrico',P:1500,pf:1,start:1},
  {id:'horno',name:'Horno eléctrico',P:2500,pf:1,start:1},
  {id:'pava',name:'Pava eléctrica',P:2000,pf:1,start:1},
  {id:'microondas',name:'Microondas',P:1200,pf:0.9,start:1},
  {id:'lavarropas',name:'Lavarropas',P:500,pf:0.8,start:2},
  {id:'bomba-05hp',name:'Bomba 1/2 HP',P:450,pf:0.8,start:5},
  {id:'bomba-1hp',name:'Bomba 1 HP',P:900,pf:0.8,start:5}
];
export const getLoad=(id)=>LOAD_LIBRARY.find(l=>l.id===id)||null;
export function sumLoads(entries){
  let P=0,Q=0,maxStart=1;
  for(const e of entries||[]){const l=getLoad(e.id);if(!l)continue;const q=Number(e.qty)||0;
    P+=l.P*q;Q+=l.P*q*Math.tan(Math.acos(l.pf));maxStart=Math.max(maxStart,l.start)}
  const S=Math.hypot(P,Q);return{P,Q,S,pf:S>0?P/S:1,maxStart};
}
