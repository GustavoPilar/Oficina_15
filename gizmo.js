'use strict';
/* Object-local contextual controls. Projection matches the WebGL camera. */
function createObjectGizmo(){
 const layer=document.getElementById('object-menu'),lineCanvas=document.getElementById('gizmo-lines'),ctx=lineCanvas.getContext('2d');
 const bx=document.getElementById('rotate-x'),by=document.getElementById('rotate-y'),bz=document.getElementById('rotate-z'),move=document.getElementById('object-move'),drop=document.getElementById('object-drop');
 let drag=null,arcDrag=null;const ringPaths={X:[],Y:[],Z:[]};
 function project(p,c,w,h){
  const d=V3.sub(p,c.eye),z=V3.dot(d,c.b.forward);
  if(z<.045)return null;
  const f=h*focal*.5;
  return [w*.5+V3.dot(d,c.b.right)*f/z,h*.5-V3.dot(d,c.b.up)*f/z,z];
 }
 function ray(x,y){
  const c=viewCamera(),w=canvas.clientWidth,h=canvas.clientHeight,f=h*focal*.5;
  return {origin:c.eye,dir:V3.unit(V3.add(c.b.forward,V3.add(V3.mul(c.b.right,(x-w*.5)/f),V3.mul(c.b.up,(h*.5-y)/f))))};
 }
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,2);
  const dw=Math.max(1,Math.round(w*dpr)),dh=Math.max(1,Math.round(h*dpr));
  if(lineCanvas.width!==dw||lineCanvas.height!==dh){lineCanvas.width=dw;lineCanvas.height=dh;}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  if(!sandbox.selected||preview){layer.hidden=true;ringPaths.X=[];ringPaths.Y=[];ringPaths.Z=[];return;}
  const b=sandbox.active;
  document.getElementById('panel-title').textContent='MDF · '+MDF_FINISHES[b.spec.finish];
  document.getElementById('panel-measure').textContent=b.spec.width+' × '+b.spec.length+' × '+b.spec.thickness+' mm';
  bx.hidden=false;by.hidden=false;bz.hidden=false;
  const c=viewCamera(),center=project(sandbox.cube.pos,c,w,h);
  if(!center||center[0]<-120||center[0]>w+120||center[1]<-120||center[1]>h+120){
   layer.hidden=false;bx.hidden=true;by.hidden=true;bz.hidden=true;ringPaths.X=[];ringPaths.Y=[];ringPaths.Z=[];
   move.style.left=(w/2-48)+'px';move.style.top=(h-34)+'px';drop.style.left=(w/2+48)+'px';drop.style.top=(h-34)+'px';
   move.querySelector('span').textContent=sandbox.moving?'Fixar':'Mover';return;
  }
  const corners=sandbox.corners.map(p=>project(V3.add(sandbox.cube.pos,Q4.rot(sandbox.cube.q,p)),c,w,h));
  const valid=corners.filter(Boolean);
  if(!valid.length){layer.hidden=true;return;}
  layer.hidden=false;
  // Outline projected geometric edges, not a screen-following rectangle.
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=3.8;
  const sorted=valid.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const chain=points=>{const q=[];for(const p of points){while(q.length>1&&cross(q[q.length-2],q[q.length-1],p)<=0)q.pop();q.push(p);}return q;};
  const hull=chain(sorted).slice(0,-1).concat(chain(sorted.slice().reverse()).slice(0,-1));
  function edges(){if(hull.length<2)return;ctx.beginPath();ctx.moveTo(hull[0][0],hull[0][1]);for(const p of hull.slice(1))ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.stroke();}
  edges();ctx.strokeStyle='#c58a43';ctx.lineWidth=1.7;edges();
  // Three projected rings, following the Y-X-Z rotation composition.
  function ring(axis,color){
    const r=sandbox.half*1.10+.035,points=[];
    for(let i=0;i<=72;i++){
      const t=i/72*Math.PI*2;
      const yRot=Q4.axis([0,1,0],sandbox.angleY),xRot=Q4.axis([1,0,0],sandbox.angleX);
      let v;
      if(axis==='Y')v=[r*Math.cos(t),0,r*Math.sin(t)];
      else if(axis==='X')v=Q4.rot(yRot,[0,r*Math.cos(t),r*Math.sin(t)]);
      else v=Q4.rot(Q4.mul(yRot,xRot),[r*Math.cos(t),r*Math.sin(t),0]);
      points.push(project(V3.add(v,sandbox.cube.pos),c,w,h));
    }
    ringPaths[axis]=points;ctx.strokeStyle=color;ctx.lineWidth=2.4;ctx.beginPath();
    let last=false;for(const p of points){if(!p){last=false;continue;}if(last)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);last=true;}ctx.stroke();
  }
  ring('X','#c95c43');ring('Y','#22886c');ring('Z','#356ac4');
  const left=Math.min(...valid.map(p=>p[0])),right=Math.max(...valid.map(p=>p[0])),top=Math.min(...valid.map(p=>p[1])),bottom=Math.max(...valid.map(p=>p[1]));
  const safe=(x,a,b)=>Math.max(a,Math.min(b,x));
  const cx=safe(center[0],82,w-82),cy=safe(center[1],72,h-72);
  // Controls surround the projected cube. Clamp to the viewport for small phones.
  const xL=safe(Math.min(left-43,cx-64),39,w-39),xR=safe(Math.max(right+43,cx+64),39,w-39);
  const yTop=safe(Math.min(top-30,cy-60),90,h-26),yBottom=safe(Math.max(bottom+30,cy+60),26,h-26);
  const pos=(el,x,y)=>{el.style.left=x+'px';el.style.top=y+'px';};
  pos(bx,xL,cy);pos(by,xR,cy);pos(bz,cx,yTop);pos(move,cx-44,yBottom);pos(drop,cx+44,yBottom);
  const degrees=r=>Math.round(r*180/Math.PI);
  bx.querySelector('small').textContent=degrees(sandbox.angleX)+'°';by.querySelector('small').textContent=degrees(sandbox.angleY)+'°';bz.querySelector('small').textContent=degrees(sandbox.angleZ)+'°';
  move.querySelector('span').textContent=sandbox.moving?'Fixar':'Mover';move.classList.toggle('active',sandbox.moving);move.setAttribute('aria-pressed',String(sandbox.moving));
 }
 function axisControl(el,axis){
  el.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType!=='touch')return;e.preventDefault();e.stopPropagation();drag={id:e.pointerId,axis,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false};el.setPointerCapture(e.pointerId);el.classList.add('active');});
  el.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;e.preventDefault();const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved ||= Math.hypot(e.clientX-drag.ox,e.clientY-drag.oy)>4;
   if(drag.moved)sandbox.rotateAxis(axis,(axis==='X'?-dy:dx)*Math.PI/180*.85);
   drag.x=e.clientX;drag.y=e.clientY;
  });
  const release=e=>{if(drag?.id!==e.pointerId)return;if(e.type==='pointerup'&&!drag.moved)sandbox.rotateAxis(axis,Math.PI/12);drag=null;el.classList.remove('active');};
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,release);
  el.addEventListener('click',e=>{if(e.detail===0)sandbox.rotateAxis(axis,Math.PI/12);});
 }
 axisControl(bx,'X');axisControl(by,'Y');axisControl(bz,'Z');
 move.addEventListener('click',()=>sandbox.toggleMove());drop.addEventListener('click',()=>sandbox.drop());
 function arcAt(x,y){
  let best=null,dist=12;
  for(const axis of ['X','Y','Z'])for(let i=1;i<ringPaths[axis].length;i++){
   const a=ringPaths[axis][i-1],b=ringPaths[axis][i];if(!a||!b)continue;
   const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
   const d=Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t);if(d<dist){dist=d;best=axis;}
  }return best;
 }
 function startArc(e){
  if(!sandbox.selected)return false;
  const axis=arcAt(e.clientX,e.clientY);if(!axis)return false;
  arcDrag={id:e.pointerId,axis,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false};return true;
 }
 function moveArc(e){
  if(arcDrag?.id!==e.pointerId)return false;
  const dx=e.clientX-arcDrag.x,dy=e.clientY-arcDrag.y;
  arcDrag.moved ||= Math.hypot(e.clientX-arcDrag.ox,e.clientY-arcDrag.oy)>4;
  if(arcDrag.moved)sandbox.rotateAxis(arcDrag.axis,(arcDrag.axis==='X'?-dy:dx)*Math.PI/180*.85);
  arcDrag.x=e.clientX;arcDrag.y=e.clientY;return true;
 }
 function endArc(e){if(arcDrag?.id!==e.pointerId)return false;if(e.type==='pointerup'&&!arcDrag.moved)sandbox.rotateAxis(arcDrag.axis,Math.PI/12);arcDrag=null;return true;}
 return {draw,ray,startArc,moveArc,endArc};
}
