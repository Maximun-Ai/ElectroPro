// Editor 2D táctil del plano. Coordenadas del mundo en METROS; la vista (zoom/pan) es solo de pantalla.
import{toScreen,toWorld,zoomAt,snapPoint,manhattan,dist,polylineLength}from'../core/geometry.js';
import{ELEMENT_TYPES,addRoom,addElement,addRoute,removeById,findById,hitTest,History,circuitColor,routeLengthM,planBounds}from'../core/planModel.js';
export class PlanEditor{
  constructor(canvas,host){
    this.cv=canvas;this.ctx=canvas.getContext('2d');this.host=host;
    this.view={k:40,ox:20,oy:20};this.tool='select';this.elType='ilum';this.ortho=true;
    this.sel=null;this.draft=[];this.cursor=null;this.history=new History();
    this.ptrs=new Map();this.g=null;this.image=null;this.imgScale=0.01;this.calib=[];
    this.#bind();this.resize();
  }
  get plan(){return this.host.getPlan()}
  #bind(){
    const c=this.cv;
    c.addEventListener('pointerdown',e=>this.#down(e));c.addEventListener('pointermove',e=>this.#move(e));
    c.addEventListener('pointerup',e=>this.#up(e));c.addEventListener('pointercancel',e=>{this.ptrs.delete(e.pointerId);this.g=null});
    c.addEventListener('wheel',e=>{e.preventDefault();this.view=zoomAt(this.view,this.#pt(e),e.deltaY<0?1.15:1/1.15);this.render()},{passive:false});
  }
  #pt(e){const r=this.cv.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
  #snapWorld(s,tol=0.3){
    const w=toWorld(s,this.view);
    const near=this.plan.elements.map(el=>({el,d:dist(el,w)})).filter(x=>x.d<=tol).sort((a,b)=>a.d-b.d)[0];
    return near?{x:near.el.x,y:near.el.y}:snapPoint(w,this.plan.settings.snapM);
  }
  commit(fn){this.history.push(this.plan);fn(this.plan);this.host.onChange();this.render()}
  #down(e){
    this.cv.setPointerCapture(e.pointerId);const s=this.#pt(e);this.ptrs.set(e.pointerId,s);
    if(this.ptrs.size===2){const [a,b]=[...this.ptrs.values()];this.g={mode:'pinch',d:dist(a,b),mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};return}
    this.g={mode:'tap',start:s,last:s,moved:false};
    if(this.tool==='hand')this.g.mode='pan';
    else if(this.tool==='select'){
      const h=hitTest(this.plan,toWorld(s,this.view),0.3/Math.max(1,this.view.k/40));
      if(h&&h.kind==='elements'){this.sel=h;this.host.onSelect(h);this.g.mode='drag';this.g.id=h.id;this.g.pushed=false}
      else if(!h)this.g.mode='pan';
    }else if(this.tool==='room'){this.g.mode='room';this.g.a=this.#snapWorld(s,0);this.g.b=this.g.a}
    this.render();
  }
  #move(e){
    const s=this.#pt(e);this.cursor=s;
    if(!this.ptrs.has(e.pointerId)){if(this.tool==='route'&&this.draft.length)this.render();return}
    this.ptrs.set(e.pointerId,s);const g=this.g;if(!g)return;
    if(g.mode==='pinch'&&this.ptrs.size===2){
      const [a,b]=[...this.ptrs.values()];const d=dist(a,b),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      this.view=zoomAt(this.view,mid,d/g.d);this.view.ox+=mid.x-g.mid.x;this.view.oy+=mid.y-g.mid.y;g.d=d;g.mid=mid;this.render();return}
    if(dist(s,g.start)>6)g.moved=true;
    if(g.mode==='pan'&&g.moved){this.view.ox+=s.x-g.last.x;this.view.oy+=s.y-g.last.y;g.last=s;this.render()}
    else if(g.mode==='drag'&&g.moved){
      if(!g.pushed){this.history.push(this.plan);g.pushed=true}
      const el=this.plan.elements.find(x=>x.id===g.id);const p=this.#snapWorld(s,0);el.x=p.x;el.y=p.y;this.render()}
    else if(g.mode==='room'){g.b=this.#snapWorld(s,0);this.render()}
  }
  #up(e){
    this.ptrs.delete(e.pointerId);const g=this.g;if(!g)return;
    if(g.mode==='pinch'){if(this.ptrs.size<2)this.g=null;return}
    this.g=null;const s=this.#pt(e);
    if(g.mode==='drag'&&g.moved){this.host.onChange();this.render();return}
    if(g.mode==='room'){
      const a=g.a,b=g.b;const r={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(b.x-a.x),h:Math.abs(b.y-a.y)};
      try{this.commit(p=>{this.sel={kind:'rooms',id:addRoom(p,r).id}});this.host.onSelect(this.sel)}catch(x){this.host.toast(x.message);this.render()}return}
    if(g.moved)return;
    this.#tap(s);
  }
  #tap(s){
    const t=this.tool,plan=this.plan;
    if(t==='select'){const h=hitTest(plan,toWorld(s,this.view),0.3/Math.max(1,this.view.k/40));this.sel=h;this.host.onSelect(h);}
    else if(t==='element'){const p=this.#snapWorld(s,0);const cid=this.host.getActive();
      if(this.elType!=='tablero'&&!cid)return this.host.toast('Cree o elija un circuito primero');
      this.commit(pl=>{this.sel={kind:'elements',id:addElement(pl,this.elType,p,cid).id}});this.host.onSelect(this.sel)}
    else if(t==='route'){const p=this.#snapWorld(s);const l=this.draft[this.draft.length-1];
      if(l&&this.ortho){const seg=manhattan(l,p,Math.abs(p.x-l.x)>=Math.abs(p.y-l.y));this.draft.push(...seg.slice(1))}else this.draft.push(p);}
    else if(t==='delete'){const h=hitTest(plan,toWorld(s,this.view),0.3);if(h){this.commit(pl=>removeById(pl,h.id));this.sel=null;this.host.onSelect(null)}}
    else if(t==='calib'){if(!this.image)return this.host.toast('Cargue una imagen de fondo primero');
      this.calib.push(toWorld(s,this.view));
      if(this.calib.length===2){const d=dist(this.calib[0],this.calib[1]);const real=this.host.ask('Distancia real entre los 2 puntos (m)');
        const v=parseFloat(String(real||'').replace(',','.'));
        if(v>0&&d>0){this.imgScale*=v/d;this.host.onChange();this.host.toast('Escala de imagen calibrada')}this.calib=[]}}
    this.render();
  }
  setTool(t){this.tool=t;this.draft=[];this.calib=[];this.render()}
  finishRoute(){
    if(this.draft.length<2)return this.host.toast('Marque al menos 2 puntos');
    const cid=this.host.getActive();if(!cid)return this.host.toast('Elija un circuito');
    const props=this.host.getRouteProps();
    try{this.commit(p=>{this.sel={kind:'routes',id:addRoute(p,this.draft,cid,props).id}});this.draft=[];this.host.onSelect(this.sel)}catch(x){this.host.toast(x.message)}
    this.render();
  }
  cancelRoute(){this.draft=[];this.render()}
  undoRoutePoint(){this.draft.pop();this.render()}
  undo(){const p=this.history.undo(this.plan);if(p){Object.assign(this.plan,p);this.sel=null;this.host.onChange();this.host.onSelect(null);this.render()}}
  redo(){const p=this.history.redo(this.plan);if(p){Object.assign(this.plan,p);this.sel=null;this.host.onChange();this.host.onSelect(null);this.render()}}
  deleteSelected(){if(!this.sel)return;const id=this.sel.id;this.commit(p=>removeById(p,id));this.sel=null;this.host.onSelect(null)}
  update(fn){this.commit(fn)}
  setImage(img){this.image=img;this.imgScale=10/img.naturalWidth;this.render()}
  resize(){
    const dpr=window.devicePixelRatio||1,w=this.cv.clientWidth||320,h=this.cv.clientHeight||360;
    this.cv.width=Math.round(w*dpr);this.cv.height=Math.round(h*dpr);this.ctx.setTransform(dpr,0,0,dpr,0,0);this.W=w;this.H=h;this.render();
  }
  fit(){
    const b=planBounds(this.plan);if(!b){this.view={k:40,ox:20,oy:20};return this.render()}
    const m=24,k=Math.min((this.W-2*m)/Math.max(b.w,1),(this.H-2*m)/Math.max(b.h,1));
    this.view={k,ox:m-b.x*k+(this.W-2*m-b.w*k)/2,oy:m-b.y*k+(this.H-2*m-b.h*k)/2};this.render();
  }
  render(){
    const x=this.ctx,v=this.view,plan=this.plan,cs=this.host.getCircuits();
    x.clearRect(0,0,this.W,this.H);x.fillStyle='#0d1117';x.fillRect(0,0,this.W,this.H);
    if(this.image){const o=toScreen({x:0,y:0},v),k=v.k*this.imgScale;x.globalAlpha=0.55;x.drawImage(this.image,o.x,o.y,this.image.naturalWidth*k,this.image.naturalHeight*k);x.globalAlpha=1}
    if(v.k>=14){x.strokeStyle='#1c2430';x.lineWidth=1;x.beginPath();
      const a=toWorld({x:0,y:0},v),b=toWorld({x:this.W,y:this.H},v);
      for(let gx=Math.floor(a.x);gx<=b.x;gx++){const s=toScreen({x:gx,y:0},v).x;x.moveTo(s,0);x.lineTo(s,this.H)}
      for(let gy=Math.floor(a.y);gy<=b.y;gy++){const s=toScreen({x:0,y:gy},v).y;x.moveTo(0,s);x.lineTo(this.W,s)}x.stroke()}
    const colorOf=(id)=>{const i=cs.findIndex(c=>c.id===id);return i<0?'#8b949e':circuitColor(i)};
    x.font='11px system-ui';x.textBaseline='middle';
    for(const r of plan.rooms){const a=toScreen(r,v);const sel=this.sel?.id===r.id;
      x.fillStyle='rgba(120,140,170,.10)';x.fillRect(a.x,a.y,r.w*v.k,r.h*v.k);x.strokeStyle=sel?'#f2a93b':'#8b9bb4';x.lineWidth=sel?3:2;x.strokeRect(a.x,a.y,r.w*v.k,r.h*v.k);
      x.fillStyle='#c9d4e6';x.textAlign='left';x.fillText(`${r.name}  ${r.w.toFixed(2)}×${r.h.toFixed(2)} m`,a.x+6,a.y+12)}
    for(const r of plan.routes){const sel=this.sel?.id===r.id;x.strokeStyle=colorOf(r.circuitId);x.lineWidth=sel?5:3;x.setLineDash(r.level==='zocalo'?[8,5]:[]);x.beginPath();
      r.points.forEach((p,i)=>{const s=toScreen(p,v);i?x.lineTo(s.x,s.y):x.moveTo(s.x,s.y)});x.stroke();x.setLineDash([]);
      const m=toScreen(r.points[Math.floor(r.points.length/2)],v);x.fillStyle='#fff';x.textAlign='center';x.fillText(`${routeLengthM(r).toFixed(1)} m`,m.x,m.y-9)}
    if(this.draft.length){x.strokeStyle='#f2a93b';x.lineWidth=3;x.setLineDash([6,4]);x.beginPath();
      this.draft.forEach((p,i)=>{const s=toScreen(p,v);i?x.lineTo(s.x,s.y):x.moveTo(s.x,s.y)});x.stroke();x.setLineDash([]);
      x.fillStyle='#f2a93b';x.textAlign='left';x.fillText(`${polylineLength(this.draft).toFixed(2)} m`,toScreen(this.draft[this.draft.length-1],v).x+8,toScreen(this.draft[this.draft.length-1],v).y-8)}
    for(const e of plan.elements){const s=toScreen(e,v),col=e.type==='tablero'?'#e6edf3':colorOf(e.circuitId),sel=this.sel?.id===e.id;
      x.fillStyle=col;x.strokeStyle=sel?'#f2a93b':'#0d1117';x.lineWidth=sel?3:2;
      if(e.type==='tablero'){x.fillRect(s.x-9,s.y-9,18,18);x.strokeRect(s.x-9,s.y-9,18,18);x.fillStyle='#000';x.textAlign='center';x.fillText('TP',s.x,s.y)}
      else{x.beginPath();x.arc(s.x,s.y,9,0,7);x.fill();x.stroke();x.fillStyle='#000';x.textAlign='center';x.font='bold 9px system-ui';x.fillText(ELEMENT_TYPES[e.type].short,s.x,s.y);x.font='11px system-ui'}}
    if(this.tool==='room'&&this.g?.mode==='room'){const a=toScreen(this.g.a,v),b=toScreen(this.g.b,v);x.strokeStyle='#f2a93b';x.setLineDash([5,4]);x.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);x.setLineDash([]);
      x.fillStyle='#f2a93b';x.textAlign='left';x.fillText(`${Math.abs(this.g.b.x-this.g.a.x).toFixed(2)}×${Math.abs(this.g.b.y-this.g.a.y).toFixed(2)} m`,b.x+6,b.y)}
    x.fillStyle='#ef4444';for(const p of this.calib){const s=toScreen(p,v);x.beginPath();x.arc(s.x,s.y,6,0,7);x.fill()}
    x.strokeStyle='#e6edf3';x.lineWidth=3;x.beginPath();x.moveTo(12,this.H-14);x.lineTo(12+v.k,this.H-14);x.stroke();x.fillStyle='#e6edf3';x.textAlign='left';x.fillText('1 m',16+v.k,this.H-14);
  }
}
