/* Oficina 15 — depth-buffered, textured WebGL render path. No external assets. */
'use strict';
function createWorkshopRenderer(canvas){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false});
 if(!gl)return null;
 const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const program=(vs,fs)=>{const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vs));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p};
 const vertex=`
 attribute vec3 pos,normal,col,local;attribute vec2 uv;attribute float material;
 uniform vec3 eye,right,up,forward;uniform vec2 scale;uniform bool hand,shadowPass;
 uniform vec3 sr,su,sf;
 varying vec3 vPos,vNorm,vCol,vLocal,vShadow;varying vec2 vUV;varying float vMat;
 void main(){
  vPos=pos;vNorm=normal;vCol=col;vLocal=local;vUV=uv;vMat=material;
  vShadow=vec3(dot(pos,sr)/5.7,dot(pos,su)/5.7,dot(pos,sf)/6.5)*.5+.5;
  vec3 d=pos-eye;vec3 c=hand?pos:vec3(dot(d,right),dot(d,up),dot(d,forward));
  if(shadowPass)gl_Position=vec4(vShadow*2.0-1.0,1.);
  else gl_Position=vec4(c.xy*scale,c.z*1.004-.10,c.z);
 }`;
 const fragment=`
 precision highp float;
 varying vec3 vPos,vNorm,vCol,vLocal,vShadow;varying vec2 vUV;varying float vMat;
 uniform vec3 eye;uniform bool hand,shadowPass;uniform sampler2D boardTex,shadowTex;uniform float shadowSize;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float shadow(vec3 n,vec3 l){
  if(hand||vShadow.x<0.||vShadow.x>1.||vShadow.y<0.||vShadow.y>1.)return 1.;
  float z=vShadow.z-.0015-.0015*(1.-max(dot(n,l),0.));float res=0.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 rg=texture2D(shadowTex,vShadow.xy+vec2(float(x),float(y))*1.6/shadowSize).rg;float depth=rg.r+rg.g/255.;res+=step(z,depth);}
  return res/9.;
 }
 void main(){
  if(shadowPass){float d=gl_FragCoord.z;gl_FragColor=vec4(floor(d*255.)/255.,fract(d*255.),0.,1.);return;}
  if(vMat>7.5){gl_FragColor=texture2D(boardTex,vUV);return;}
  vec3 n=normalize(vNorm),L=normalize(hand?vec3(-.6,.9,-.7):vec3(.52,.88,-.38)),E=normalize((hand?vec3(0.):eye)-vPos);
  vec3 c=vCol;float specStrength=.07,rough=24.;
  if(vMat>.5&&vMat<1.5){vec2 p=abs(n.y)>.5?vLocal.xz:vec2(vLocal.x+vLocal.z,vLocal.y);float wav=noise(p*vec2(5.,16.));float grain=sin(p.y*215.+wav*8.+sin(p.x*14.)*2.);float grain2=noise(p*vec2(12.,110.));c*=.93+.075*grain2+.025*grain+.055*wav;specStrength=.14;}
  else if(vMat>1.5&&vMat<2.5){vec2 p=abs(n.y)>.5?vLocal.xz:vec2(vLocal.x+vLocal.z,vLocal.y);c*=.92+.13*noise(p*720.)+.04*noise(p*42.);}
  else if(vMat>2.5&&vMat<3.5){specStrength=.46;rough=38.;c*=.91+.13*noise(vLocal.xz*150.);}
  else if(vMat>3.5&&vMat<4.5){c*=.96+.07*noise(vLocal.xy*250.);specStrength=.22;rough=38.;}
  else if(vMat>4.5&&vMat<5.5){float mottled=noise(vPos.xz*4.)*.08+noise(vPos.xz*72.)*.035;c*=.94+mottled;specStrength=.09;}
  else if(vMat>5.5&&vMat<6.5){vec2 q=abs(n.y)>.5?vPos.xz:vec2(vPos.x+vPos.z,vPos.y);c*=.97+.035*noise(q*36.)+.025*noise(q*5.);}
  else if(vMat>6.5&&vMat<7.5){gl_FragColor=vec4(c,1.);return;}
  float diffuse=max(0.,dot(n,L)),sh=shadow(n,L);
  float hemi=.56+.15*n.y;float spec=pow(max(0.,dot(n,normalize(L+E))),rough)*specStrength*sh;
  float wallAO=hand?1.:1.-.11*exp(-max(vPos.y,0.)*6.)-.08*exp(-max(3.5-abs(vPos.x),0.)*5.);
  vec3 rgb=(c*(hemi+.43*diffuse*(.22+.78*sh))+vec3(spec))*wallAO;
  gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
 }`;
 const prog=program(vertex,fragment);gl.useProgram(prog);
 const attrs=['pos','normal','col','local','uv','material'].map(n=>gl.getAttribLocation(prog,n));
 const uni={};for(const n of ['eye','right','up','forward','scale','hand','shadowPass','boardTex','shadowTex','shadowSize','sr','su','sf'])uni[n]=gl.getUniformLocation(prog,n);
 const shadowSize=1024;
 const shadowTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,shadowSize,shadowSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadowTexture,0);const depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,shadowSize,shadowSize);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow framebuffer unavailable');gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const dummy=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dummy);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,0,0,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);const boardTex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,boardTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.uniform1i(uni.boardTex,0);gl.uniform1i(uni.shadowTex,1);gl.uniform1f(uni.shadowSize,shadowSize);
 const sf=unit([-.52,-.88,.38]),sr=unit(cross([0,1,0],sf)),su=unit(cross(sf,sr));gl.uniform3fv(uni.sr,sr);gl.uniform3fv(uni.su,su);gl.uniform3fv(uni.sf,sf);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 const mats={wood:1,mdf:2,metal:3,skin:4,concrete:5,plaster:6,light:7,board:8};
 function pack(objects){
  const data=[];
  for(const o of objects){
   const v=o.v||vertices(o.x,o.y,o.z,o.w,o.h,o.d),fs=o.fs||faces,center=meshCenter(v);
   const hex=parseInt(o.c.slice(1),16),rgb=[(hex>>16)/255,(hex>>8&255)/255,(hex&255)/255],mat=mats[o.material]||0;
   const list=[],neighbors=v.map(()=>[]);
   for(let ids of fs){const p=ids.map(i=>v[i]),a=p[0];let n=[0,0,0];for(let j=1;j<p.length-1;j++){n=cross(vector(a,p[j]),vector(a,p[j+1]));if(Math.hypot(...n)>1e-10)break;}if(Math.hypot(...n)<1e-10)continue;
    if(dot(n,vector(center,meshCenter(p)))<0){n=mult(n,-1);ids=[...ids].reverse()}n=unit(n);list.push({ids,n});for(const j of ids)neighbors[j].push(n);
   }
   for(const f of list){
    const normal=i=>{if(!o.v||o.flat)return f.n;const ns=neighbors[i].filter(n=>dot(n,f.n)>.55);return unit(ns.reduce((r,n)=>add(r,n),[0,0,0]))};
    for(let t=1;t<f.ids.length-1;t++)for(const i of [f.ids[0],f.ids[t],f.ids[t+1]]){let p=v[i],uv=o.uv?o.uv[i]:[0,0];data.push(...p,...normal(i),...rgb,...vector(center,p),...uv,mat)}
   }
  }
  return new Float32Array(data);
 }
 const buffers=Array.from({length:4},()=>({b:gl.createBuffer(),count:0}));
 function upload(buf,objects){const a=pack(objects);gl.bindBuffer(gl.ARRAY_BUFFER,buf.b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);buf.count=a.length/15;}
 function draw(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf.b);let offset=0;[3,3,3,3,2,1].forEach((size,i)=>{gl.enableVertexAttribArray(attrs[i]);gl.vertexAttribPointer(attrs[i],size,gl.FLOAT,false,60,offset*4);offset+=size});gl.drawArrays(gl.TRIANGLES,0,buf.count)}
 let ready=false,revision=-1,dynamicKey='',shadowKey='',handKey='';
 const boardObj=()=>({v:[[boardPlane.left,boardPlane.top,boardPlane.z-.002],[boardPlane.right,boardPlane.top,boardPlane.z-.002],[boardPlane.right,boardPlane.bottom,boardPlane.z-.002],[boardPlane.left,boardPlane.bottom,boardPlane.z-.002]],fs:[[0,1,2,3]],uv:[[0,0],[1,0],[1,1],[0,1]],c:'#ffffff',material:'board',flat:true});
 function render(dyn,hands,dk,hk){
  if(gl.isContextLost())return false;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  if(!ready){upload(buffers[0],[...staticBoxes,boardObj()]);upload(buffers[1],staticBoxes.filter(o=>!o.noShadow&&(o.v||o.y<2.99&&o.y>.03&&o.w<6&&o.d<8)));ready=true;}
  if(dynamicKey!==dk){upload(buffers[2],dyn);dynamicKey=dk;}
  if(handKey!==hk){upload(buffers[3],hands);handKey=hk;}
  if(revision!==boardRevision){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,boardTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,boardTexture);revision=boardRevision;}
  gl.useProgram(prog);gl.uniform1i(uni.hand,0);
  if(shadowKey!==dk){gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dummy);gl.viewport(0,0,shadowSize,shadowSize);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform1i(uni.shadowPass,1);draw(buffers[1]);draw(buffers[2]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,shadowTexture);shadowKey=dk;}
  gl.uniform1i(uni.shadowPass,0);gl.viewport(0,0,width,height);gl.clearColor(.38,.42,.40,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);gl.uniform3fv(uni.eye,[cam.x,cam.y,cam.z]);gl.uniform3fv(uni.right,[c,0,-s]);gl.uniform3fv(uni.up,[-s*sp,cp,-c*sp]);gl.uniform3fv(uni.forward,[s*cp,sp,c*cp]);gl.uniform2fv(uni.scale,[2*F/width,2*F/height]);
  draw(buffers[0]);draw(buffers[2]);gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1i(uni.hand,1);draw(buffers[3]);gl.uniform1i(uni.hand,0);
  return true;
 }
 return {render,pack};
}
