// Lectura asistida de planos (offline): calibración, medición y conteo sobre imagen.
// Punto de extensión: detect(image) -> [{type,x,y,score}] para enchufar un modelo TFLite/WASM.
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
export function calibrate(p1,p2,realMeters){
  const d=dist(p1,p2);
  if(!(d>0)||!(realMeters>0))throw new Error('Calibración inválida');
  return realMeters/d; // metros por píxel de imagen
}
export function polylineLength(points,scale){
  if(!(scale>0))throw new Error('Sin escala');
  let px=0;for(let i=1;i<points.length;i++)px+=dist(points[i-1],points[i]);
  return Math.round(px*scale*100)/100;
}
export function countByType(symbols){const o={};for(const s of symbols||[])o[s.type]=(o[s.type]||0)+1;return o}
export async function detect(){return[]} // sin modelo empaquetado
