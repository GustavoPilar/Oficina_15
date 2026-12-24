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
function createHandSandbox(){
 const size=.24,half=size/2,mass=6.3,invM=1/mass,invI=6/(mass*size*size);
 const cube={pos:[0,half,2.42],vel:[0,0,0],q:Q4.id(),omega:[0,0,0],sleep:true,quiet:0};
 const corners=[];for(let x of [-half,half])for(let y of [-half,half])for(let z of [-half,half])corners.push([x,y,z]);
 const hands={L:{blend:0,grip:0,pulse:0},R:{blend:0,grip:0,pulse:0}};
 const holding=new Set();let pending=null,crouch=0,manualCrouch=false,rot=Q4.id(),accumulator=0,revision=0,twistDistance=.53;
 const clampN=(x,l,h)=>Math.min(h,Math.max(l,x));
 const yawQ=()=>Q4.axis([0,1,0],player.yaw);
 const localToWorld=p=>V3.add(Q4.rot(yawQ(),p),[player.x,0,player.z]);
 const worldToLocal=p=>Q4.rot(Q4.conj(yawQ()),V3.sub(p,[player.x,0,player.z]));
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
  const c=viewCamera(),r=rayHit(c.eye,c.b.forward,3.4);
  return r!==null&&Math.hypot(cube.pos[0]-player.x,cube.pos[2]-player.z)<.84;
 }
 function attach(side){
  if(!holding.size){rot=Q4.mul(Q4.conj(yawQ()),cube.q);cube.vel=[0,0,0];cube.omega=[0,0,0];}
  holding.add(side);cube.sleep=false;cube.quiet=0;pending=null;revision++;
 }
 function toggleHand(side){
  if(preview)return;
  if(holding.has(side)){holding.delete(side);if(!holding.size){cube.sleep=false;cube.quiet=0;cube.vel=cube.vel.map(x=>clampN(x,-3.5,3.5));}revision++;return;}
  if(pending){if(pending.side===side)pending=null;return;}
  if(holding.size){attach(side);return;}
  if(!aimed()){hands[side].pulse=.34;revision++;return;}
  if(cube.pos[1]<.7&&crouch<.88){pending={side};revision++;return;}
  attach(side);
 }
 function rotate(yaw,pitch,roll=0){
  if(!holding.size)return false;
  rot=Q4.unit(Q4.mul(Q4.axis([0,0,1],roll),Q4.mul(Q4.axis([1,0,0],pitch),Q4.mul(Q4.axis([0,1,0],yaw),rot))));
  revision++;return true;
 }
 function adjustDistance(delta){twistDistance=clampN(twistDistance+delta,.42,.57);revision++}
 function toggleCrouch(){manualCrouch=!manualCrouch;revision++}
 function reset(){
  holding.clear();pending=null;manualCrouch=false;crouch=0;twistDistance=.53;rot=Q4.id();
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
  let dirty=false;const goal=pending||manualCrouch?1:0,old=crouch;crouch+= (goal-crouch)*Math.min(1,dt*8);if(Math.abs(crouch-goal)<.003)crouch=goal;
  if(crouch!==old)dirty=true;player.y=1.70-.77*crouch;
  if(pending&&crouch>.88){if(Math.hypot(cube.pos[0]-player.x,cube.pos[2]-player.z)<.85)attach(pending.side);else pending=null;}
  if(holding.size){
   const side=holding.size===2?0:holding.has('L')?-1:1,local=[side*.060,Math.max(.24,player.y-.23+.18*Math.sin(player.pitch)),twistDistance-.065*Math.abs(Math.sin(player.pitch))+.30*crouch];
   let target=localToWorld(local),q=Q4.unit(Q4.mul(yawQ(),rot));target[1]=Math.max(target[1],extentY(q)+.015);
   const old=cube.pos,oldQ=cube.q,t=1-Math.exp(-dt*20);cube.pos=V3.mix(cube.pos,target,t);cube.q=Q4.mix(cube.q,q,t);
   cube.vel=dt>0?V3.mul(V3.sub(cube.pos,old),1/dt):[0,0,0];cube.omega=[0,0,0];cube.sleep=false;
   if(V3.len(V3.sub(cube.pos,old))>.00001||cube.q.some((v,i)=>Math.abs(v-oldQ[i])>.00001))dirty=true;
  }else if(!cube.sleep){accumulator+=dt;while(accumulator>=1/120){step(1/120);accumulator-=1/120;dirty=true;}}else accumulator=0;
  for(const side of ['L','R']){
   const h=hands[side],active=holding.has(side)||pending?.side===side||h.pulse>0,grip=holding.has(side)?1:0;
   h.pulse=Math.max(0,h.pulse-dt);const b=h.blend,g=h.grip;
   h.blend+=(Number(active)-h.blend)*Math.min(1,dt*10);h.grip+=(grip-h.grip)*Math.min(1,dt*12);
   if(Math.abs(h.blend-Number(active))<.002)h.blend=Number(active);if(Math.abs(h.grip-grip)<.002)h.grip=grip;
   if(b!==h.blend||g!==h.grip)dirty=true;
  }
  if(dirty)revision++;
  const reticle=document.getElementById('crosshair');if(reticle)reticle.classList.toggle('reachable',holding.size>0||aimed());
 }
 function handPose(side){
  const h=hands[side],s=side==='L'?-1:1;
  if(h.blend<.002)return null;
  if(holding.has(side)||pending?.side===side||h.grip>.02){
   // A rotating box repositions the contact to the nearest reachable corner.
   // This avoids crossing arms or winding the wrist through 360 degrees.
   const rel=Q4.mul(Q4.conj(yawQ()),cube.q),direction=V3.unit([s*(half+.051),.043,-half-.030]);
   const ray=Q4.rot(Q4.conj(rel),direction),surface=half/Math.max(...ray.map(Math.abs));
   const target=V3.add(worldToLocal(cube.pos),V3.mul(direction,surface+.052));
   const wristQ=Q4.mul(Q4.axis([0,1,0],-s*1.12),Q4.mul(Q4.axis([1,0,0],-Math.PI/2),Q4.axis([0,1,0],Math.PI)));
   return {target,q:Q4.unit(wristQ),blend:h.blend,grip:h.grip};
  }
  return {target:[s*.21,player.y-.39,.39+.22*crouch],q:Q4.axis([1,0,0],-1.23),blend:h.blend,grip:0};
 }
 function collidePlayer(px,pz){
  if(holding.size||cube.pos[1]>.90)return [px,pz];
  const dx=px-cube.pos[0],dz=pz-cube.pos[2],dist=Math.hypot(dx,dz),min=.33;
  if(dist>=min||dist<.00001)return [px,pz];
  const n=[dx/dist,0,dz/dist];
  // The player may nudge a free object but cannot walk through it.
  cube.pos[0]-=n[0]*(min-dist)*.35;cube.pos[2]-=n[2]*(min-dist)*.35;
  cube.vel=V3.add(cube.vel,V3.mul(n,-Math.min(1,(min-dist)*8)));cube.sleep=false;cube.quiet=0;revision++;
  return [cube.pos[0]+n[0]*min,cube.pos[2]+n[2]*min];
 }
 return {cube,size,half,hands,holding,aimed,toggleHand,rotate,adjustDistance,toggleCrouch,reset,update,handPose,collidePlayer,rayHit,
 get crouch(){return crouch},get revision(){return revision},get needsUpdate(){return !cube.sleep||holding.size>0||pending||hands.L.blend>0||hands.R.blend>0||crouch>0}};
}
