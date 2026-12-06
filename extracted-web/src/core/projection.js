// Proyección 3D simple (axonométrica con giro). x,y en el plano; z hacia arriba; todo en metros.
export function project3D(p,{yaw=0.8,pitch=0.6,k=30,cx=0,cy=0}={}){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const x1=p.x*c-p.y*s,y1=p.x*s+p.y*c;
  return{x:cx+x1*k,y:cy+(y1*Math.sin(pitch)-p.z*Math.cos(pitch))*k,depth:y1};
}
