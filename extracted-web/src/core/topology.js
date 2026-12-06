// Topología: pilar/medidor → TP → TS → circuitos. Suma P y Q con factor de simultaneidad kd por nodo.
export function buildTopology(nodes){
  const byId=new Map();
  for(const n of nodes||[]){if(byId.has(n.id))throw new Error('ID duplicado: '+n.id);byId.set(n.id,{...n,children:[]})}
  const roots=[];
  for(const n of byId.values()){
    if(n.parentId==null||n.parentId==='')roots.push(n);
    else{const p=byId.get(n.parentId);if(!p)throw new Error(`Padre inexistente: ${n.parentId}`);p.children.push(n)}
  }
  let seen=0;const stack=[...roots];
  while(stack.length){const n=stack.pop();seen++;stack.push(...n.children)}
  if(seen!==byId.size)throw new Error('Ciclo en la topología');
  return{roots,byId};
}
export function propagateLoads(top){
  const res=new Map();
  const walk=(n)=>{
    const pf=Number(n.pf)>0&&Number(n.pf)<=1?Number(n.pf):1;
    const own=Number(n.loadW)||0;let P=own,Q=own*Math.tan(Math.acos(pf));
    let sp=0,sq=0;
    for(const c of n.children){const r=walk(c);sp+=r.P;sq+=r.Q}
    const kd=n.kd==null?1:Number(n.kd);
    P+=kd*sp;Q+=kd*sq;
    const S=Math.hypot(P,Q);
    const out={P,Q,S,pf:S>0?P/S:1,kd};res.set(n.id,out);return out;
  };
  for(const r of top.roots)walk(r);
  return res;
}
