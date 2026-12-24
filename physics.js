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
function createObjectSandbox(){
 const size=.24,half=size/2,mass=6.3,invM=1/mass,invI=6/(mass*size*size);
 const cube={pos:[0,half,2.42],vel:[0,0,0],q:Q4.id(),omega:[0,0,0],sleep:true,quiet:0};
 const corners=[];for(let x of [-half,half])for(let y of [-half,half])for(let z of [-half,half])corners.push([x,y,z]);
 let selected=false,moving=false,crouch=0,manualCrouch=false,accumulator=0,revision=0,baseQ=Q4.id(),angleX=0,angleY=0,angleZ=0,distance=1.65;
 const clampN=(x,l,h)=>Math.min(h,Math.max(l,x));
 const extentY=q=>corners.reduce((m,v)=>Math.max(m,-Q4.rot(q,v)[1]),0);
 function rayHit(origin,dir,max=3){
  const o=Q4.rot(Q4.conj(cube.q),V3.sub(origin,cube.pos)),d=Q4.rot(Q4.conj(cube.q),dir);let lo=0,hi=max;
  for(let i=0;i<3;i++){
   if(Math.abs(d[i])<1e-7){if(Math.abs(o[i])>half)return null;continue}
   let a=(-half-o[i])/d[i],b=(half-o[i])/d[i];if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return null;
  }return lo;
 }
 function aimed(){
  if(preview)return false;
  const c=viewCamera();return rayHit(c.eye,c.b.forward,6)!==null;
 }
 function select(origin,dir){
  if(preview||rayHit(origin,dir,6)===null)return false;
  if(selected)return true;
  selected=true;moving=false;baseQ=cube.q.slice();angleX=angleY=angleZ=0;
  cube.vel=[0,0,0];cube.omega=[0,0,0];cube.sleep=true;cube.quiet=0;revision++;
  return true;
 }
 function pickCenter(){const c=viewCamera();return select(c.eye,c.b.forward);}
 function rotateAxis(axis,delta){
  if(!selected||!Number.isFinite(delta))return false;
  if(axis==='X')angleX+=delta;else if(axis==='Y')angleY+=delta;else if(axis==='Z')angleZ+=delta;else return false;
  const oldExtent=extentY(cube.q);
  cube.q=Q4.unit(Q4.mul(Q4.axis([0,1,0],angleY),Q4.mul(Q4.axis([1,0,0],angleX),Q4.mul(Q4.axis([0,0,1],angleZ),baseQ))));
  const floor=extentY(cube.q);
  if(!moving&&cube.pos[1]-oldExtent<.016)cube.pos[1]=floor;
  else cube.pos[1]=Math.max(cube.pos[1],floor);
  revision++;return true;
 }
 function toggleMove(){
  if(!selected)return false;
  moving=!moving;
  if(moving){const c=viewCamera();distance=clampN(V3.len(V3.sub(cube.pos,c.eye)),.85,3.5);}
  cube.vel=[0,0,0];revision++;return true;
 }
 function adjustDistance(delta){if(selected&&moving){distance=clampN(distance+delta,.65,4.2);revision++;}}
 function drop(){
  if(!selected)return;selected=false;moving=false;cube.vel=[0,0,0];cube.omega=[0,0,0];cube.sleep=false;cube.quiet=0;accumulator=0;revision++;
 }
 function toggleCrouch(){manualCrouch=!manualCrouch;revision++}
 function reset(){
  selected=false;moving=false;manualCrouch=false;crouch=0;baseQ=Q4.id();angleX=angleY=angleZ=0;distance=1.65;
  cube.pos=[player.x+Math.sin(player.yaw)*2.42,half,player.z+Math.cos(player.yaw)*2.42];cube.vel=[0,0,0];cube.omega=[0,0,0];cube.q=Q4.id();cube.sleep=true;cube.quiet=0;revision++;
 }
 function impulse(r,j){cube.vel=V3.add(cube.vel,V3.mul(j,invM));cube.omega=V3.add(cube.omega,V3.mul(V3.cross(r,j),invI))}
 function step(dt){
  if(cube.sleep)return;
  cube.vel[1]-=9.81*dt;cube.pos=V3.add(cube.pos,V3.mul(cube.vel,dt));
  const angle=V3.len(cube.omega)*dt;if(angle>1e-7)cube.q=Q4.unit(Q4.mul(Q4.axis(cube.omega,angle),cube.q));
  let minY=Infinity,rs=corners.map(v=>Q4.rot(cube.q,v));for(const r of rs)minY=Math.min(minY,cube.pos[1]+r[1]);
  if(minY<0){
   cube.pos[1]-=minY;
   const contacts=rs.filter(r=>cube.pos[1]+r[1]<.005);
   for(let iter=0;iter<3;iter++)for(const r of contacts){
    const n=[0,1,0],at=V3.add(cube.vel,V3.cross(cube.omega,r)),vn=at[1],rn=V3.cross(r,n);
    if(vn<0){const j=-(1+(vn<-.8?.16:0))*vn/(invM+invI*V3.dot(rn,rn));impulse(r,V3.mul(n,j));
     const v2=V3.add(cube.vel,V3.cross(cube.omega,r)),tan=[v2[0],0,v2[2]],l=V3.len(tan);
     if(l>1e-6){const t=V3.mul(tan,1/l),rt=V3.cross(r,t),f=Math.min(.65*j,l/(invM+invI*V3.dot(rt,rt)));impulse(r,V3.mul(t,-f));}
    }
   }
   const damp=Math.exp(-2.0*dt);cube.vel[0]*=damp;cube.vel[2]*=damp;cube.omega=V3.mul(cube.omega,Math.exp(-3.2*dt));
   if(V3.len(cube.vel)<.065&&V3.len(cube.omega)<.22)cube.quiet+=dt;else cube.quiet=0;
   if(cube.quiet>.22){
    // Snap a nearly horizontal supporting face down, removing tiny contact jitter.
    const axes=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],best=axes.map(a=>Q4.rot(cube.q,a)).sort((a,b)=>b[1]-a[1])[0];
    if(best[1]>.96){cube.q=Q4.unit(Q4.mul(Q4.fromTo(best,[0,1,0]),cube.q));cube.pos[1]=half;cube.vel=[0,0,0];cube.omega=[0,0,0];cube.sleep=true;}
   }
  }else{cube.quiet=0;cube.omega=V3.mul(cube.omega,Math.exp(-.12*dt))}
 }
 function update(dt){
  let dirty=false;const goal=manualCrouch?1:0,old=crouch;crouch+=(goal-crouch)*Math.min(1,dt*8);if(Math.abs(crouch-goal)<.003)crouch=goal;
  if(crouch!==old)dirty=true;player.y=1.70-.77*crouch;
  if(selected){
   if(moving){
    const camera=viewCamera(),target=V3.add(camera.eye,V3.mul(camera.b.forward,distance));
    target[1]=Math.max(target[1],extentY(cube.q)+.005);
    const prev=cube.pos,t=1-Math.exp(-dt*15);cube.pos=V3.mix(prev,target,t);
    cube.pos[1]=Math.max(cube.pos[1],extentY(cube.q));
    if(V3.len(V3.sub(cube.pos,prev))>.00001)dirty=true;
   }
  }else if(!cube.sleep){accumulator+=dt;while(accumulator>=1/120){step(1/120);accumulator-=1/120;dirty=true;}}else accumulator=0;
  if(dirty)revision++;
  const reticle=document.getElementById('crosshair');if(reticle)reticle.classList.toggle('reachable',selected||aimed());
 }
 function collidePlayer(px,pz){
  if(moving||cube.pos[1]>.90)return [px,pz];
  const dx=px-cube.pos[0],dz=pz-cube.pos[2],dist=Math.hypot(dx,dz),min=.33;
  if(dist>=min||dist<.00001)return [px,pz];
  const n=[dx/dist,0,dz/dist];
  // The player may nudge a free object but cannot walk through it.
  if(selected)return [cube.pos[0]+n[0]*min,cube.pos[2]+n[2]*min];
  cube.pos[0]-=n[0]*(min-dist)*.35;cube.pos[2]-=n[2]*(min-dist)*.35;
  cube.vel=V3.add(cube.vel,V3.mul(n,-Math.min(1,(min-dist)*8)));cube.sleep=false;cube.quiet=0;revision++;
  return [cube.pos[0]+n[0]*min,cube.pos[2]+n[2]*min];
 }
 return {cube,size,half,corners,aimed,select,pickCenter,rotateAxis,toggleMove,adjustDistance,drop,toggleCrouch,reset,update,collidePlayer,rayHit,
 get selected(){return selected},get moving(){return moving},get angleX(){return angleX},get angleY(){return angleY},get angleZ(){return angleZ},get crouch(){return crouch},get revision(){return revision}};
}
