// Geometría pura. Coordenadas del plano en METROS (mundo); la vista (zoom/pan) solo afecta a pantalla.
const r3=(x)=>Math.round(x*1000)/1000;
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
export const polylineLength=(pts)=>{let s=0;for(let i=1;i<(pts||[]).length;i++)s+=dist(pts[i-1],pts[i]);return r3(s)};
export const snap=(v,step)=>step>0?r3(Math.round(v/step)*step):r3(v);
export const snapPoint=(p,step)=>({x:snap(p.x,step),y:snap(p.y,step)});
export const toScreen=(p,view)=>({x:p.x*view.k+view.ox,y:p.y*view.k+view.oy});
export const toWorld=(s,view)=>({x:(s.x-view.ox)/view.k,y:(s.y-view.oy)/view.k});
export function zoomAt(view,screenPt,factor,min=4,max=400){
  const w=toWorld(screenPt,view);const k=Math.min(max,Math.max(min,view.k*factor));
  return{k,ox:screenPt.x-w.x*k,oy:screenPt.y-w.y*k};
}
export function manhattan(a,b,xFirst=true){
  if(a.x===b.x||a.y===b.y)return[{...a},{...b}];
  return[{...a},xFirst?{x:b.x,y:a.y}:{x:a.x,y:b.y},{...b}];
}
export function pointSegDist(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
  if(l2===0)return dist(p,a);
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l2));
  return dist(p,{x:a.x+t*dx,y:a.y+t*dy});
}
export const rectNormalize=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)});
export const pointInRect=(p,r)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;
export const interiorVertices=(pts)=>Math.max(0,(pts||[]).length-2);
export function dedupePoints(pts,eps=1e-6){const o=[];for(const p of pts){const l=o[o.length-1];if(!l||dist(l,p)>eps)o.push({x:p.x,y:p.y})}return o}
export function bounds(points){
  if(!points.length)return null;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const p of points){x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y)}
  return{x:x0,y:y0,w:x1-x0,h:y1-y0};
}
