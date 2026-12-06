// Cómputo por "boca". Recetas y factores = ESTIMACIONES COMERCIALES editables, NO normativos.
export const POINT_TYPES={ilum:'Boca de iluminación',tc10:'Tomacorriente 10 A',tc20:'Tomacorriente 20 A',dedicada:'Línea dedicada',tablero:'Tablero (unidad)'};
export const COMPLEXITY={
  mamposteria:{label:'Mampostería (embutido)',hoursFactor:1,materialFactor:1},
  durlock:{label:'Durlock',hoursFactor:0.85,materialFactor:1},
  industrial:{label:'Industrial a la vista',hoursFactor:1.15,materialFactor:1.1},
  reforma:{label:'Reforma / obra existente',hoursFactor:1.4,materialFactor:1.1}
};
const it=(sku,description,qty,unit)=>({sku,description,qty,unit});
export const DEFAULT_RECIPES={
  ilum:{hours:0.8,items:[it('caja-octogonal','Caja octogonal',1,'u'),it('modulo-interruptor','Módulo interruptor (prorrateado)',0.5,'u'),it('cano-m','Cañería (m)',4,'m'),it('fijaciones','Fijaciones/accesorios',1,'u')]},
  tc10:{hours:0.7,items:[it('caja-rectangular','Caja rectangular',1,'u'),it('modulo-toma-10a','Módulo toma 10 A',1,'u'),it('tapa-modulo','Tapa',1,'u'),it('cano-m','Cañería (m)',4,'m'),it('fijaciones','Fijaciones/accesorios',1,'u')]},
  tc20:{hours:0.8,items:[it('caja-rectangular','Caja rectangular',1,'u'),it('modulo-toma-20a','Módulo toma 20 A',1,'u'),it('tapa-modulo','Tapa',1,'u'),it('cano-m','Cañería (m)',5,'m'),it('fijaciones','Fijaciones/accesorios',1,'u')]},
  dedicada:{hours:1.5,items:[it('caja-rectangular','Caja rectangular',1,'u'),it('modulo-toma-20a','Módulo toma 20 A',1,'u'),it('termica-unip','Térmica en tablero',1,'u'),it('cano-m','Cañería (m)',8,'m')]},
  tablero:{hours:4,items:[it('gabinete-tablero','Gabinete de tablero',1,'u'),it('diferencial','Interruptor diferencial',1,'u'),it('termica-unip','Térmicas',4,'u')]}
};
export function computeTakeoff(points,{complexity='mamposteria',recipes=DEFAULT_RECIPES}={}){
  const cx=COMPLEXITY[complexity];
  if(!cx)throw new Error('Complejidad desconocida: '+complexity);
  const items={};let hours=0;const perType={};
  for(const [type,countRaw] of Object.entries(points||{})){
    const count=Number(countRaw)||0;if(count<=0)continue;
    const rec=recipes[type];if(!rec)throw new Error('Sin receta para tipo: '+type);
    const h=count*(Number(rec.hours)||0)*cx.hoursFactor;hours+=h;perType[type]={count,hours:h};
    for(const i of rec.items){
      const e=items[i.sku]||(items[i.sku]={qty:0,unit:i.unit,description:i.description});
      e.qty+=count*i.qty*cx.materialFactor;
    }
  }
  for(const e of Object.values(items))e.qty=e.unit==='m'?Math.ceil(e.qty*10-1e-9)/10:Math.ceil(e.qty-1e-9);
  return{items,hours:Math.round(hours*100)/100,perType,complexity,basis:'estimación comercial (recetas editables), no normativa'};
}
