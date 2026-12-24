'use strict';
/* Oficina 15 — base independente. Unidades do mundo: metros. */
let canvas = document.getElementById('world');
const player = { x: 0, y: 1.70, z: 0, yaw: 0, pitch: -0.13 };
const speed = 2.1;
let preview = false, walkPhase = 0, walkStrength = 0;
const keys = new Set();
let moveTouch = null, lookTouch = null, mouse = null;
let horizontal = 0, vertical = 0, rotateTouch=null, twistStart=null;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const baseFocal = 1 / Math.tan(65 * Math.PI / 360);
let focal=baseFocal;

function basis(yaw=player.yaw,pitch=player.pitch) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return { right: [c, 0, -s], up: [-s * sp, cp, -c * sp], forward: [s * cp, sp, c * cp] };
}

const sandbox=createHandSandbox();
function viewCamera(){
  const s=Math.sin(player.yaw),c=Math.cos(player.yaw);
  if(preview)return {eye:[player.x+s*2.15,1.03,player.z+c*2.15],b:basis(player.yaw+Math.PI,-.055)};
  const lean=.115+.37*sandbox.crouch;return {eye:[player.x+s*lean,player.y,player.z+c*lean],b:basis()};
}
function makeWebGL() {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true, stencil: false });
  if (!gl) return null;
  const derivatives = gl.getExtension('OES_standard_derivatives');
  const vertex = 'attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
  const fragment = (derivatives ? '#extension GL_OES_standard_derivatives : enable\n' : '') + `
    precision highp float;
    uniform vec2 resolution;
    uniform vec3 eye, right, up, forward, body, objectPos;
    uniform float focal, pixelRatio;
    void main() {
      vec2 screen = (gl_FragCoord.xy * 2.0 - resolution) / resolution.y;
      vec3 ray = forward + (right * screen.x + up * screen.y) / focal;
      vec3 sky = vec3(1.0);
      if (ray.y >= -0.0001) { gl_FragColor = vec4(sky, 1.0); return; }
      float t = -eye.y / ray.y;
      vec2 p = eye.xz + ray.xz * t;
      vec2 edge = abs(fract(p + 0.5) - 0.5);
      vec2 footprint = ` + (derivatives ? 'max(fwidth(p), vec2(0.0001))' : 'vec2(max(0.0001, 2.0 * t / resolution.y / focal * (1.0 + t / 5.0)))') + `;
      vec2 px = edge / footprint;
      float grid = 1.0 - smoothstep(0.35 * pixelRatio, 0.9 * pixelRatio, min(px.x, px.y));
      float visible = (1.0 - smoothstep(12.0, 55.0, t)) * (1.0 - smoothstep(0.18, 0.8, max(footprint.x, footprint.y)));
      vec3 floorColor = vec3(0.985);
      vec3 lineColor = vec3(0.72, 0.74, 0.76);
      vec3 color = mix(floorColor, lineColor, grid * visible);
      vec2 shadow = (p-body.xz)/vec2(.38,.48);color*=1.0-.14*exp(-dot(shadow,shadow)*2.0);
      float spread=.18+objectPos.y*.16;vec2 cubeShadow=(p-objectPos.xz)/spread;color*=1.0-.25*exp(-dot(cubeShadow,cubeShadow)*1.5)*exp(-objectPos.y*.7);
      color = mix(color, sky, smoothstep(18.0, 70.0, t));
      gl_FragColor = vec4(color, 1.0);
    }`;
  function compile(kind, source) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(prog, 'position');
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['resolution','eye','right','up','forward','focal','pixelRatio','body','objectPos'].map(k => [k, gl.getUniformLocation(prog,k)]));
  const character=createCharacterRenderer(gl,compile),objects=createObjectRenderer(gl,compile);
  return (w,h,dpr) => {
    if (gl.isContextLost()) return;
    const camera=viewCamera(),b=camera.b;
    gl.useProgram(prog);gl.disable(gl.DEPTH_TEST);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
    gl.viewport(0,0,w,h);
    gl.uniform2f(u.resolution,w,h);
    gl.uniform3fv(u.eye,camera.eye);gl.uniform3f(u.body,player.x,0,player.z);gl.uniform3fv(u.objectPos,sandbox.cube.pos);
    for (const k of ['right','up','forward']) gl.uniform3fv(u[k],b[k]);
    gl.uniform1f(u.focal,focal);
    gl.uniform1f(u.pixelRatio,dpr);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disableVertexAttribArray(attr);gl.clear(gl.DEPTH_BUFFER_BIT);objects.draw(w,h,camera,sandbox.cube);character.draw(w,h,camera,walkPhase,walkStrength,preview);
  };
}

/* Compatibility path: the same perspective and metre grid using Canvas2D. */
function makeCanvas() {
  const ctx = canvas.getContext('2d');
  return (w,h,dpr) => {
    const b = basis(), F = h * focal / 2;
    const dot = (a,c) => a[0]*c[0] + a[1]*c[1] + a[2]*c[2];
    const camera = (x,z) => {
      const p = [x-player.x,-player.y,z-player.z];
      return [dot(p,b.right),dot(p,b.up),dot(p,b.forward)];
    };
    function line(x,z,X,Z) {
      let a = camera(x,z), q = camera(X,Z);
      const near = 0.05;
      if(a[2]<near && q[2]<near) return;
      if(a[2]<near || q[2]<near){
        if(a[2]>q[2]) [a,q]=[q,a];
        const t=(near-a[2])/(q[2]-a[2]);a=a.map((v,i)=>v+(q[i]-v)*t);
      }
      const distance=(a[2]+q[2])/2;
      ctx.globalAlpha=0.65*(1-clamp((distance-12)/43,0,1));
      ctx.beginPath();
      ctx.moveTo(w/2+a[0]*F/a[2],h/2-a[1]*F/a[2]);
      ctx.lineTo(w/2+q[0]*F/q[2],h/2-q[1]*F/q[2]);
      ctx.stroke();
    }
    ctx.globalAlpha=1;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
    const horizon=h/2+F*Math.tan(player.pitch);
    const g=ctx.createLinearGradient(0,clamp(horizon,0,h),0,Math.max(clamp(horizon,0,h)+1,h));
    g.addColorStop(0,'#fff');g.addColorStop(1,'#fbfbfb');
    ctx.fillStyle=g;ctx.fillRect(0,clamp(horizon,0,h),w,h);
    ctx.strokeStyle='#b9bec2';ctx.lineWidth=dpr;
    const x0=Math.floor(player.x)-48,z0=Math.floor(player.z)-48;
    for(let x=x0;x<=x0+96;x++) for(let z=z0;z<z0+96;z+=4) line(x,z,x,z+4);
    for(let z=z0;z<=z0+96;z++) for(let x=x0;x<x0+96;x+=4) line(x,z,x+4,z);
    ctx.globalAlpha=1;
  };
}

let render;
try { render=makeWebGL(); } catch(e) { console.warn('WebGL indisponível:',e); }
if (!render) {
  const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
  render=makeCanvas();
}
canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>{try {render=makeWebGL();lastFrame='';}catch(e){console.warn(e);}});
function resize() {
  const dpr=Math.min(window.devicePixelRatio || 1, 2);
  const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
  focal=Math.min(baseFocal,(w/h)/Math.tan(49*Math.PI/360));
  return {w,h,dpr};
}

function turn(dx,dy) {
  player.yaw = (player.yaw + dx * 0.003) % (Math.PI*2);
  player.pitch = clamp(player.pitch - dy * 0.003,-1.48,1.48);
}
function clearInput(){
  keys.clear();moveTouch=null;lookTouch=null;mouse=null;rotateTouch=null;twistStart=null;horizontal=0;vertical=0;
}
window.addEventListener('keydown',e=>{
  if(e.code==='KeyC'&&!e.repeat){sandbox.toggleCrouch();e.preventDefault();return;}
  if(e.code==='KeyX'&&!e.repeat){sandbox.reset();lastFrame='';e.preventDefault();return;}
  if(e.code==='KeyZ'&&!e.repeat){sandbox.toggleHand('L');e.preventDefault();return;}
  if(e.code==='KeyG'&&!e.repeat){sandbox.toggleHand('R');e.preventDefault();return;}
  if(e.code==='KeyV'&&!e.repeat){preview=!preview;lastFrame='';e.preventDefault();return;}
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ','KeyE','KeyR','KeyF'].includes(e.code)){keys.add(e.code);e.preventDefault();}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)mouse=null;});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)turn(e.movementX,e.movementY);});

// Invisible controls: mouse buttons select the corresponding hand; on touch, tap each half.
function updateTwist(){
 if(!lookTouch||!rotateTouch)return;
 const dx=rotateTouch.x-lookTouch.x,dy=rotateTouch.y-lookTouch.y,angle=Math.atan2(dy,dx),distance=Math.hypot(dx,dy);
 if(twistStart){let delta=angle-twistStart.angle;if(delta>Math.PI)delta-=Math.PI*2;if(delta<-Math.PI)delta+=Math.PI*2;
   sandbox.rotate(0,0,delta);sandbox.adjustDistance((distance-twistStart.distance)*.001);}
 twistStart={angle,distance};lookTouch.moved=true;rotateTouch.moved=true;
}
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){
    e.preventDefault();const t={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,time:performance.now(),moved:false};
    if(e.clientX>=canvas.clientWidth/2&&lookTouch&&sandbox.holding.size&&!rotateTouch){rotateTouch=t;updateTwist();}
    else if(e.clientX < canvas.clientWidth/2 && !moveTouch){moveTouch=t;}
    else if(!lookTouch){lookTouch=t;}
    canvas.setPointerCapture(e.pointerId);
  }else if(e.button===0||e.button===2){
    e.preventDefault();const side=e.button===0?'L':'R';
    if(document.pointerLockElement===canvas){sandbox.toggleHand(side);return;}
    mouse={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,side,moved:false,requested:false};
    canvas.setPointerCapture(e.pointerId);
    try { const request=canvas.requestPointerLock?.();if(request){mouse.requested=true;request.catch(()=>{if(mouse)mouse.requested=false;});} } catch(e){}
  }
});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId===moveTouch?.id){
    const dx=e.clientX-moveTouch.ox,dy=e.clientY-moveTouch.oy,len=Math.hypot(dx,dy);
    moveTouch.moved ||= len>8;const strength=clamp((len-5)/45,0,1);
    horizontal=len?dx/len*strength:0;vertical=len?-dy/len*strength:0;
  }else if(e.pointerId===lookTouch?.id){
    const dx=e.clientX-lookTouch.x,dy=e.clientY-lookTouch.y;
    lookTouch.moved ||= Math.hypot(e.clientX-lookTouch.ox,e.clientY-lookTouch.oy)>8;
    lookTouch.x=e.clientX;lookTouch.y=e.clientY;
    if(rotateTouch)updateTwist();else if(lookTouch.moved)turn(dx,dy);
  }else if(e.pointerId===rotateTouch?.id){rotateTouch.x=e.clientX;rotateTouch.y=e.clientY;updateTwist();}
  else if(e.pointerId===mouse?.id && document.pointerLockElement!==canvas){
    mouse.moved ||= Math.hypot(e.clientX-mouse.ox,e.clientY-mouse.oy)>5;
    turn(e.clientX-mouse.x,e.clientY-mouse.y);mouse.x=e.clientX;mouse.y=e.clientY;
  }
});
function release(e){
  const tap=e.type==='pointerup',short=t=>tap&&!t.moved&&performance.now()-t.time<350;
  if(e.pointerId===moveTouch?.id){if(short(moveTouch))sandbox.toggleHand('L');moveTouch=null;horizontal=0;vertical=0;}
  if(e.pointerId===lookTouch?.id){if(short(lookTouch)&&!rotateTouch)sandbox.toggleHand('R');lookTouch=null;rotateTouch=null;twistStart=null;}
  if(e.pointerId===rotateTouch?.id){rotateTouch=null;twistStart=null;}
  if(e.pointerId===mouse?.id){if(tap&&!mouse.moved&&!mouse.requested&&document.pointerLockElement!==canvas)sandbox.toggleHand(mouse.side);mouse=null;}
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
canvas.addEventListener('wheel',e=>{if(sandbox.holding.size){e.preventDefault();sandbox.rotate(0,Math.sign(e.deltaY)*.15);}}, {passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());

function update(dt){
  let x=horizontal+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  let z=vertical+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
  const amount=Math.min(1,Math.hypot(x,z));walkStrength+=(amount-walkStrength)*Math.min(1,dt*9);if(walkStrength<.003)walkStrength=0;if(walkStrength>0)walkPhase=(walkPhase+dt*11.3*Math.max(.25,amount))%(Math.PI*2);
  const len=Math.max(1,Math.hypot(x,z)),rate=speed*(1-.72*sandbox.crouch);x=x/len*rate*dt;z=z/len*rate*dt;
  const px=player.x+x*Math.cos(player.yaw)+z*Math.sin(player.yaw),pz=player.z-x*Math.sin(player.yaw)+z*Math.cos(player.yaw);
  [player.x,player.z]=sandbox.collidePlayer(px,pz);
  const yaw=Number(keys.has('KeyE'))-Number(keys.has('KeyQ')),pitch=Number(keys.has('KeyF'))-Number(keys.has('KeyR'));
  if(yaw||pitch)sandbox.rotate(yaw*dt*1.6,pitch*dt*1.6);
  sandbox.update(dt);
}
let previous=performance.now(),lastFrame='';
function frame(now){
  const dt=clamp((now-previous)/1000,0,0.05);previous=now;update(dt);
  const {w,h,dpr}=resize(),signature=[w,h,dpr,player.x,player.z,player.yaw,player.pitch,walkPhase,walkStrength,preview,sandbox.revision].join('|');
  if(signature!==lastFrame){render(w,h,dpr);lastFrame=signature;}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
