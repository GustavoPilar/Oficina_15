'use strict';
/* Small deterministic rigid-body sandbox, SI metres / seconds / kilograms. */
const V3={
 add:(a,b)=>a.map((x,i)=>x+b[i]),sub:(a,b)=>a.map((x,i)=>x-b[i]),mul:(a,k)=>a.map(x=>x*k),
 dot:(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
 len:a=>Math.hypot(...a),unit:a=>{const n=Math.hypot(...a);return n>1e-8?a.map(x=>x/n):[0,0,0]},
 mix:(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
};
const Q4={
 id:()=>[0,0,0,1],unit:q=>{const n=Math.hypot(...q)||1;return q.map(x=>x/n)},conj:q=>[-q[0],-q[1],-q[2],q[3]],
 mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 axis:(axis,a)=>{const v=V3.mul(V3.unit(axis),Math.sin(a/2));return [...v,Math.cos(a/2)]},
 rot:(q,v)=>{const u=q.slice(0,3),t=V3.mul(V3.cross(u,v),2);return V3.add(v,V3.add(V3.mul(t,q[3]),V3.cross(u,t)))},
 mix:(a,b,t)=>{if(a.reduce((n,x,i)=>n+x*b[i],0)<0)b=b.map(x=>-x);return Q4.unit(a.map((x,i)=>x+(b[i]-x)*t))},
 fromTo:(a,b)=>{a=V3.unit(a);b=V3.unit(b);const c=V3.dot(a,b);if(c<-.9999){const axis=V3.cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0]);return Q4.axis(axis,Math.PI)}return Q4.unit([...V3.cross(a,b),1+c])},
 matrix:(q,t=[0,0,0])=>{const [x,y,z,w]=q;return new Float32Array([1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,...t,1])}
};
/* Parametric panels: local X = width, Y = thickness, Z = length. */
const MDF_DENSITY=750,MAX_PANELS=12;
const MDF_FINISHES={raw:'Cru',white:'Branco',oak:'Carvalho'};
function createPanel(id, spec, pos){
 const {width,length,thickness,finish}=spec;
 if(![width,length,thickness].every(Number.isFinite)||width<50||width>3000||length<50||length>3000||thickness<3||thickness>50||!Object.hasOwn(MDF_FINISHES,finish))throw Error('Dimensões ou acabamento inválidos.');
 const dimensions=[width,thickness,length].map(v=>v/1000),half=dimensions.map(v=>v/2),mass=dimensions.reduce((a,b)=>a*b,1)*MDF_DENSITY;
 const corners=[];for(const x of [-half[0],half[0]])for(const y of [-half[1],half[1]])for(const z of [-half[2],half[2]])corners.push([x,y,z]);
 return {id,spec:{width,length,thickness,finish},dimensions,half,mass,corners,pos:pos.slice(),q:Q4.id(),vel:[0,0,0],omega:[0,0,0],sleep:true,quiet:0,
  invI:dimensions.map((_,i)=>12/(mass*(dimensions[(i+1)%3]**2+dimensions[(i+2)%3]**2)))};
}
function panelExtent(b){return [0,1,2].map(i=>b.corners.reduce((m,v)=>Math.max(m,Math.abs(Q4.rot(b.q,v)[i])),0));}
function panelAxes(b){return [[1,0,0],[0,1,0],[0,0,1]].map(a=>Q4.rot(b.q,a));}
function panelRadius(b,axes,n){return axes.reduce((s,a,i)=>s+Math.abs(V3.dot(a,n))*b.half[i],0);}
/* Separating-axis test for oriented rectangular boxes. */
function panelContact(a,b){
 const aa=panelAxes(a),bb=panelAxes(b),delta=V3.sub(a.pos,b.pos);
 let depth=Infinity,normal=null;
 for(const axis of [...aa,...bb,...aa.flatMap(x=>bb.map(y=>V3.cross(x,y)))]){
  if(V3.len(axis)<1e-6)continue;
  const n=V3.unit(axis),d=V3.dot(delta,n),overlap=panelRadius(a,aa,n)+panelRadius(b,bb,n)-Math.abs(d);
  if(overlap<=.00001)return null;
  if(overlap<depth){depth=overlap;normal=V3.mul(n,d<0?-1:1);}
 }
 return {depth,normal};
}
function createObjectSandbox(){
 let bodies=[],active=null,moving=false,crouch=0,manualCrouch=false,accumulator=0,revision=0,baseQ=Q4.id(),angleX=0,angleY=0,angleZ=0,distance=1.65,nextId=1;
 const clampN=(x,l,h)=>Math.min(h,Math.max(l,x));
 const extentY=b=>panelExtent(b)[1];
 const overlaps=b=>bodies.some(o=>o!==b&&panelContact(b,o));
 function initial(){
  bodies=[];active=null;moving=false;accumulator=0;nextId=1;angleX=angleY=angleZ=0;
  const samples=[[-.63,2.9,400,250,15,'raw'],[.15,3.25,600,300,18,'white'],[.87,3.55,800,450,15,'oak']];
  for(const [x,z,width,length,thickness,finish] of samples){
   const body=createPanel(nextId++,{width,length,thickness,finish},[player.x+x*Math.cos(player.yaw)+z*Math.sin(player.yaw),thickness/2000,player.z-x*Math.sin(player.yaw)+z*Math.cos(player.yaw)]);
   bodies.push(body);
  }revision++;
 }
 initial();
 function rayHitBody(b,origin,dir,max=6){
  const o=Q4.rot(Q4.conj(b.q),V3.sub(origin,b.pos)),d=Q4.rot(Q4.conj(b.q),dir);let lo=0,hi=max;
  for(let i=0;i<3;i++){
   const h=b.half[i];
   if(Math.abs(d[i])<1e-7){if(Math.abs(o[i])>h)return null;continue}
   let a=(-h-o[i])/d[i],c=(h-o[i])/d[i];if(a>c)[a,c]=[c,a];lo=Math.max(lo,a);hi=Math.min(hi,c);if(lo>hi)return null;
  }return lo;
 }
 function rayHit(origin,dir,max=6){
  let best=null,t=max;for(const b of bodies){const hit=rayHitBody(b,origin,dir,max);if(hit!==null&&hit<=t){best=b;t=hit;}}return best;
 }
 function aimed(){if(preview)return false;const c=viewCamera();return !!rayHit(c.eye,c.b.forward);}
 function freeze(b){active=b;moving=false;baseQ=b.q.slice();angleX=angleY=angleZ=0;b.vel=[0,0,0];b.omega=[0,0,0];b.sleep=true;b.quiet=0;revision++;}
 function select(origin,dir){
  if(preview)return false;const b=rayHit(origin,dir);if(!b)return false;
  if(b===active)return true;if(active)drop();freeze(b);return true;
 }
 function pickCenter(){const c=viewCamera();return select(c.eye,c.b.forward);}
 function rotateAxis(axis,delta){
  if(!active||!Number.isFinite(delta))return false;
  const b=active,oldQ=b.q,oldPos=b.pos.slice(),oldAngles=[angleX,angleY,angleZ],oldExtent=extentY(b);
  if(axis==='X')angleX+=delta;else if(axis==='Y')angleY+=delta;else if(axis==='Z')angleZ+=delta;else return false;
  b.q=Q4.unit(Q4.mul(Q4.axis([0,1,0],angleY),Q4.mul(Q4.axis([1,0,0],angleX),Q4.mul(Q4.axis([0,0,1],angleZ),baseQ))));
  const floor=extentY(b);b.pos[1]=!moving&&b.pos[1]-oldExtent<.016?floor:Math.max(b.pos[1],floor);
  if(overlaps(b)){b.q=oldQ;b.pos=oldPos;[angleX,angleY,angleZ]=oldAngles;return false;}revision++;return true;
 }
 function toggleMove(){if(!active)return false;moving=!moving;if(moving){const c=viewCamera();distance=clampN(V3.len(V3.sub(active.pos,c.eye)),.85,4.2);}revision++;return true;}
 function adjustDistance(delta){if(active&&moving){distance=clampN(distance+delta,.65,5);revision++;}}
 function drop(){if(!active)return;active.sleep=false;active.quiet=0;active.vel=[0,0,0];active.omega=[0,0,0];active=null;moving=false;revision++;}
 function addPanel(spec){
  if(bodies.length>=MAX_PANELS)throw Error('Limite de '+MAX_PANELS+' chapas neste protótipo.');
  const c=viewCamera(),p=V3.add(c.eye,V3.mul(c.b.forward,2.2)),b=createPanel(nextId,spec,p);
  b.pos[1]=Math.max(b.half[1]+.02,p[1]);
  // Find a vacant position above any sheet already occupying this space.
  for(let i=0;i<=bodies.length&&overlaps(b);i++)b.pos[1]+=.15;
  if(overlaps(b))throw Error('Não há espaço livre para a chapa.');
  if(active)drop();nextId++;bodies.push(b);freeze(b);return b;
 }
 function editPanel(spec){
  if(!active)throw Error('Selecione uma chapa.');
  const old=active,b=createPanel(old.id,spec,old.pos);b.q=old.q.slice();
  const oldFloor=extentY(old),floor=extentY(b);
  b.pos[1]=old.pos[1]-oldFloor<.016?floor:Math.max(floor,b.pos[1]);
  if(bodies.some(o=>o!==old&&panelContact(b,o)))throw Error('A nova dimensão invade outra chapa. Mova a peça antes de alterar.');
  bodies[bodies.indexOf(old)]=b;active=b;revision++;return b;
 }
 function toggleCrouch(){manualCrouch=!manualCrouch;revision++}
 function reset(){manualCrouch=false;crouch=0;initial();}
 function invInertia(b,v){return Q4.rot(b.q,Q4.rot(Q4.conj(b.q),v).map((x,i)=>x*b.invI[i]));}
 function impulse(b,r,j){b.vel=V3.add(b.vel,V3.mul(j,1/b.mass));b.omega=V3.add(b.omega,invInertia(b,V3.cross(r,j)));}
 function floorStep(b,dt){
  if(b.sleep)return;
  b.vel[1]-=9.81*dt;b.pos=V3.add(b.pos,V3.mul(b.vel,dt));
  const angle=V3.len(b.omega)*dt;if(angle>1e-7)b.q=Q4.unit(Q4.mul(Q4.axis(b.omega,angle),b.q));
  const rs=b.corners.map(v=>Q4.rot(b.q,v)),minY=Math.min(...rs.map(r=>b.pos[1]+r[1]));
  if(minY<=0){
   b.pos[1]-=minY;const contacts=rs.filter(r=>b.pos[1]+r[1]<.002);
   for(let iter=0;iter<5;iter++)for(const r of contacts){
    const n=[0,1,0],at=V3.add(b.vel,V3.cross(b.omega,r)),vn=at[1],rn=V3.cross(r,n);
    if(vn<0){const j=-(1+(vn<-.8?.08:0))*vn/(1/b.mass+V3.dot(rn,invInertia(b,rn)));impulse(b,r,V3.mul(n,j));
     const v2=V3.add(b.vel,V3.cross(b.omega,r)),tan=[v2[0],0,v2[2]],l=V3.len(tan);
     if(l>1e-6){const t=V3.mul(tan,1/l),rt=V3.cross(r,t),f=Math.min(.60*j,l/(1/b.mass+V3.dot(rt,invInertia(b,rt))));impulse(b,r,V3.mul(t,-f));}
    }
   }
   b.vel[0]*=Math.exp(-2*dt);b.vel[2]*=Math.exp(-2*dt);b.omega=V3.mul(b.omega,Math.exp(-4*dt));
   if(V3.len(b.vel)<.07&&V3.len(b.omega)<.25)b.quiet+=dt;else b.quiet=0;
   if(b.quiet>.18){
    const best=panelAxes(b).flatMap(a=>[a,V3.mul(a,-1)]).sort((a,c)=>c[1]-a[1])[0];
    if(best[1]>.96){const q=b.q;b.q=Q4.unit(Q4.mul(Q4.fromTo(best,[0,1,0]),b.q));b.pos[1]=extentY(b);if(overlaps(b)){b.q=q;b.pos[1]=extentY(b);}b.vel=[0,0,0];b.omega=[0,0,0];b.sleep=true;}
   }
  }else{b.quiet=0;b.omega=V3.mul(b.omega,Math.exp(-.12*dt));}
 }
 function resolvePanels(){
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
   const a=bodies[i],b=bodies[j];if((a===active||a.sleep)&&(b===active||b.sleep))continue;
   const hit=panelContact(a,b);if(!hit)continue;
   // Resting/held pieces act as support; free pieces are separated along the minimum penetration axis.
   const ia=a===active||a.sleep?0:1/a.mass,ib=b===active||b.sleep?0:1/b.mass,sum=ia+ib;if(!sum)continue;
   for(const [p,k,sign] of [[a,ia,1],[b,ib,-1]])if(k){
    const n=V3.mul(hit.normal,sign),previous=p.pos.slice();p.pos=V3.add(p.pos,V3.mul(n,(hit.depth+.00002)*k/sum));p.pos[1]=Math.max(p.pos[1],extentY(p));
    const vn=V3.dot(p.vel,n);if(vn<0)p.vel=V3.sub(p.vel,V3.mul(n,vn));p.omega=V3.mul(p.omega,.8);
    if(n[1]>.8&&Math.abs(p.vel[1])<.06&&V3.len(p.vel)<.08&&V3.len(p.omega)<.15){p.vel=[0,0,0];p.omega=[0,0,0];p.sleep=true;}
   }
  }
 }
 function update(dt){
  let dirty=false;const goal=manualCrouch?1:0,old=crouch;crouch+=(goal-crouch)*Math.min(1,dt*8);if(Math.abs(crouch-goal)<.003)crouch=goal;
  if(crouch!==old)dirty=true;player.y=1.70-.77*crouch;
  if(active&&moving){
   const c=viewCamera(),b=active,target=V3.add(c.eye,V3.mul(c.b.forward,distance)),floor=extentY(b)+.001;
   target[1]=Math.max(target[1],floor);const prev=b.pos;b.pos=V3.mix(prev,target,1-Math.exp(-dt*15));b.pos[1]=Math.max(b.pos[1],floor);
   if(overlaps(b))b.pos=prev;if(V3.len(V3.sub(b.pos,prev))>.00001)dirty=true;
  }
  if(bodies.some(b=>b!==active&&!b.sleep)){accumulator+=dt;while(accumulator>=1/120){
   for(const b of bodies)if(b!==active)floorStep(b,1/120);for(let i=0;i<3;i++)resolvePanels();accumulator-=1/120;dirty=true;
  }}else accumulator=0;
  if(dirty)revision++;const reticle=document.getElementById('crosshair');if(reticle)reticle.classList.toggle('reachable',!!active||aimed());
 }
 function collidePlayer(px,pz){return [px,pz];} // floor sheets do not block walking; body collision will be added with obstacles.
 return {get bodies(){return bodies},get cube(){return active||bodies[0]},get corners(){return (active||bodies[0]).corners},get half(){return Math.hypot(...(active||bodies[0]).half)},get selected(){return !!active},get active(){return active},
 aimed,select,pickCenter,rotateAxis,toggleMove,adjustDistance,drop,toggleCrouch,reset,update,collidePlayer,rayHit,addPanel,editPanel,
 get moving(){return moving},get angleX(){return angleX},get angleY(){return angleY},get angleZ(){return angleZ},get crouch(){return crouch},get revision(){return revision}};
}
