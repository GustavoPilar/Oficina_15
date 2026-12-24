'use strict';
/* Rounded-edge wooden cube with a continuous grain shader, rendered in the same depth buffer as the avatar. */
function createObjectRenderer(gl,compile){
 const vertex=`
 attribute vec3 position,normal;
 uniform vec3 cameraEye,cameraRight,cameraUp,cameraForward,center;
 uniform vec2 scale;uniform mat4 rotation;
 varying vec3 P,N,W,L;
 void main(){
  P=position;L=normal;N=mat3(rotation)*normal;W=(rotation*vec4(position,1.)).xyz+center;
  vec3 d=W-cameraEye;vec3 v=vec3(dot(d,cameraRight),dot(d,cameraUp),dot(d,cameraForward));
  gl_Position=vec4(v.xy*scale,v.z*1.0008-.07003,v.z);
 }`;
 const frag=`
 precision highp float;
 uniform vec3 cameraEye;varying vec3 P,N,W,L;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){
  vec3 n=normalize(N),light=normalize(vec3(-.45,.88,.47));float diffuse=max(0.,dot(n,light));
  vec2 q=vec2(P.x+P.z*.63,P.y);
  float wave=noise(q*vec2(12.,6.))*3.+sin(P.y*8.)*.7;
  float longGrain=sin((P.x+P.z*.63)*130.+wave)+.3*sin((P.x+P.z*.63)*380.+wave*2.);
  float endgrain=sin(length(vec2(P.x+.06,P.z+.13))*185.+noise(P.xz*22.)*2.);
  float mixgrain=mix(longGrain,endgrain,abs(L.y));float streak=noise(q*vec2(180.,14.));
  vec3 wood=mix(vec3(.43,.24,.11),vec3(.72,.49,.27),.55+mixgrain*.12+streak*.22);
  float spec=pow(max(0.,dot(n,normalize(light+normalize(cameraEye-W)))),24.)*.065;
  gl_FragColor=vec4(wood*(.66+.40*diffuse)+vec3(spec),1.);
 }`;
 const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,frag));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const attrs=['position','normal'].map(k=>gl.getAttribLocation(p,k)),u=Object.fromEntries(['cameraEye','cameraRight','cameraUp','cameraForward','center','scale','rotation'].map(k=>[k,gl.getUniformLocation(p,k)]));
 const h=.12,r=.003,inner=h-r,verts=[];
 for(let axis=0;axis<3;axis++)for(const s of [-1,1])for(const a of [-1,1])for(const b of [-1,1]){
  const q=[0,0,0];q[axis]=s*h;q[(axis+1)%3]=a*inner;q[(axis+2)%3]=b*inner;verts.push(q);
 }
 const normals=[];for(let axis=0;axis<3;axis++)for(const s of [-1,1]){const n=[0,0,0];n[axis]=s;normals.push(n)}
 for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)for(const s of [-1,1])for(const t of [-1,1]){const n=[0,0,0];n[a]=s;n[b]=t;normals.push(V3.unit(n))}
 for(let x of [-1,1])for(let y of [-1,1])for(let z of [-1,1])normals.push(V3.unit([x,y,z]));
 const data=[];
 for(const n of normals){
  const lim=Math.max(...verts.map(v=>V3.dot(n,v))),vs=verts.filter(v=>Math.abs(V3.dot(n,v)-lim)<1e-6);
  if(vs.length<3)continue;
  const c=V3.mul(vs.reduce((a,b)=>V3.add(a,b),[0,0,0]),1/vs.length),a=V3.unit(V3.cross(n,Math.abs(n[1])>.8?[1,0,0]:[0,1,0])),b=V3.cross(n,a);
  vs.sort((v,w)=>Math.atan2(V3.dot(V3.sub(v,c),b),V3.dot(V3.sub(v,c),a))-Math.atan2(V3.dot(V3.sub(w,c),b),V3.dot(V3.sub(w,c),a)));
  for(let i=1;i<vs.length-1;i++)for(const v of [vs[0],vs[i],vs[i+1]])data.push(...v,...n);
 }
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 return {draw(w,h,camera,cube){
  gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  attrs.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,i*12)});
  for(const [key,value] of [['cameraEye',camera.eye],['cameraRight',camera.b.right],['cameraUp',camera.b.up],['cameraForward',camera.b.forward],['center',cube.pos]])gl.uniform3fv(u[key],value);
  gl.uniform2f(u.scale,focal*h/w,focal);gl.uniformMatrix4fv(u.rotation,false,Q4.matrix(cube.q));gl.drawArrays(gl.TRIANGLES,0,data.length/6);
  attrs.forEach(a=>gl.disableVertexAttribArray(a));gl.disable(gl.DEPTH_TEST);
 }};
}
