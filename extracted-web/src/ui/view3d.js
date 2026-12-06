// Vista 3D axonométrica (solo lectura) de todas las plantas. Gira arrastrando; rueda/botones para zoom.
import{project3D}from'../core/projection.js';
import{floorsOf,circuitColor,planBounds}from'../core/planModel.js';
export class View3D{
  constructor(canvas,getProject){
    this.cv=canvas;this.get=getProject;this.yaw=0.8;this.pitch=0.6;this.k=22;this.g=null;
    canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);this.g={x:e.clientX,y:e.clientY}});
    canvas.addEventListener('pointermove',e=>{if(!this.g)return;this.yaw+=(e.clientX-this.g.x)*0.01;this.pitch=Math.min(1.4,Math.max(0.1,this.pitch+(e.clientY-this.g.y)*0.008));this.g={x:e.clientX,y:e.clientY};this.render()});
    canvas.addEventListener('pointerup',()=>{this.g=null});canvas.addEventListener('pointercancel',()=>{this.g=null});
    canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY<0?1.12:1/1.12)},{passive:false});
    this.resize();
  }
  zoom(f){this.k=Math.min(120,Math.max(4,this.k*f));this.render()}
  resize(){const dpr=window.devicePixelRatio||1,w=this.cv.clientWidth||320,h=this.cv.clientHeight||360;this.cv.width=Math.round(w*dpr);this.cv.height=Math.round(h*dpr);this.cv.getContext('2d').setTransform(dpr,0,0,dpr,0,0);this.W=w;this.H=h;this.render()}
  render(){
    const p=this.get(),x=this.cv.getContext('2d');x.clearRect(0,0,this.W,this.H);x.fillStyle='#0d1117';x.fillRect(0,0,this.W,this.H);
    const floors=floorsOf(p);let b=null;
    for(const f of floors){const fb=planBounds(f.plan);if(fb)b=b?{x:Math.min(b.x,fb.x),y:Math.min(b.y,fb.y),w:Math.max(b.x+b.w,fb.x+fb.w)-Math.min(b.x,fb.x),h:Math.max(b.y+b.h,fb.y+fb.h)-Math.min(b.y,fb.y)}:fb}
    if(!b){x.fillStyle='#8b98a9';x.fillText('Plano vacío: dibuje ambientes y recorridos primero',12,24);return}
    const ctr={x:b.x+b.w/2,y:b.y+b.h/2};const top=floors[floors.length-1];const zMid=(top.elevationM+top.heightM)/2;
    const P=(q,z)=>project3D({x:q.x-ctr.x,y:q.y-ctr.y,z:z-zMid},{yaw:this.yaw,pitch:this.pitch,k:this.k,cx:this.W/2,cy:this.H/2});
    const line=(pts,z,col,w,dash)=>{x.strokeStyle=col;x.lineWidth=w;x.setLineDash(dash||[]);x.beginPath();pts.forEach((q,i)=>{const s=P(q,typeof z==='function'?z(i):z);i?x.lineTo(s.x,s.y):x.moveTo(s.x,s.y)});x.stroke();x.setLineDash([])};
    const cs=p.circuits;const col=(id)=>{const i=cs.findIndex(c=>c.id===id);return i<0?'#8b949e':circuitColor(i)};
    for(const f of floors){
      const H=f.id==='base'?(p.materials?.rules?.heights?.wallM||f.heightM):f.heightM,z0=f.elevationM;
      for(const r of f.plan.rooms){
        const c=[{x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w,y:r.y+r.h},{x:r.x,y:r.y+r.h},{x:r.x,y:r.y}];
        x.fillStyle='rgba(120,140,170,.10)';x.beginPath();c.forEach((q,i)=>{const s=P(q,z0);i?x.lineTo(s.x,s.y):x.moveTo(s.x,s.y)});x.fill();
        line(c,z0,'#8b9bb4',1.5);line(c,z0+H,'rgba(139,155,180,.55)',1);
        for(const q of c.slice(0,4)){const a=P(q,z0),d=P(q,z0+H);x.strokeStyle='rgba(139,155,180,.4)';x.lineWidth=1;x.beginPath();x.moveTo(a.x,a.y);x.lineTo(d.x,d.y);x.stroke()}
        const lb=P({x:r.x+r.w/2,y:r.y+r.h/2},z0);x.fillStyle='#c9d4e6';x.font='10px system-ui';x.textAlign='center';x.fillText(r.name,lb.x,lb.y)}
      for(const r of f.plan.routes)line(r.points,r.level==='zocalo'?z0+0.15:z0+H,col(r.circuitId),2.5,r.level==='zocalo'?[6,4]:[]);
      for(const e of f.plan.elements){
        const z=e.type==='ilum'||e.type==='caja'?z0+H:e.type==='interruptor'?z0+1.1:e.type==='tablero'?z0+1.6:z0+0.3;const s=P(e,z);
        x.fillStyle=e.type==='tablero'?'#e6edf3':col(e.circuitId);x.beginPath();x.arc(s.x,s.y,4,0,7);x.fill();
        if(e.type==='subida'){const to=floors.find(q=>q.id===e.toFloor);if(to){const a=P(e,z0),d=P(e,to.elevationM);x.strokeStyle=col(e.circuitId);x.lineWidth=3;x.beginPath();x.moveTo(a.x,a.y);x.lineTo(d.x,d.y);x.stroke()}}}
      const nm=P({x:b.x,y:b.y},z0);x.fillStyle='#f2a93b';x.textAlign='left';x.font='bold 11px system-ui';x.fillText(f.name,nm.x-70,nm.y)}
  }
}
