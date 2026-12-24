'use strict';
/* GLB reader and skeletal animator for the original Oficina 15 asset. */
function createCharacterRenderer(gl, compile) {
  let asset=null, loading=false;
  const vertex=`
    attribute vec3 position,normal;attribute vec4 vertexColor;uniform vec3 cameraEye,cameraRight,cameraUp,cameraForward,origin;
    uniform vec2 scale,turn;varying vec3 N,P,W,C;
    void main(){
      vec3 wp=vec3(position.x*turn.x+position.z*turn.y,position.y,position.z*turn.x-position.x*turn.y)+origin;
      N=normalize(vec3(normal.x*turn.x+normal.z*turn.y,normal.y,normal.z*turn.x-normal.x*turn.y));P=position;W=wp;C=vertexColor.rgb;
      vec3 d=wp-cameraEye;
      vec3 v=vec3(dot(d,cameraRight),dot(d,cameraUp),dot(d,cameraForward));
      gl_Position=vec4(v.xy*scale,v.z*1.0008-.07003,v.z);
    }`;
  const fragment=`
    precision highp float;
    uniform vec3 color,cameraEye;uniform float roughness,materialType;varying vec3 N,P,W,C;
    void main(){
      vec3 n=normalize(N),key=normalize(vec3(-.4,.9,.55)),fill=normalize(vec3(.75,.35,-.5));
      float light=.53+.48*max(dot(n,key),0.)+.15*max(dot(n,fill),0.)+.06*max(n.y,0.);
      vec3 V=normalize(cameraEye-W),H=normalize(key+V);
      float gloss=pow(max(dot(n,H),0.),mix(4.,45.,1.-roughness))*(1.-roughness)*.12;
      float weave=sin(P.y*650.+P.x*370.)*sin(P.z*600.+P.x*320.);
      float grain=fract(sin(dot(floor(P*380.),vec3(12.9898,78.233,41.231)))*43758.5453);
      float detail=materialType==1.?weave*.030:materialType==2.?(grain-.5)*.021:weave*.009;
      vec3 linear=max(vec3(0.),C*color*(light+detail)+vec3(gloss));
      gl_FragColor=vec4(pow(clamp(linear,0.,1.),vec3(1./2.2)),1.);
    }`;
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const a={position:gl.getAttribLocation(program,'position'),normal:gl.getAttribLocation(program,'normal'),vertexColor:gl.getAttribLocation(program,'vertexColor')};
  const u=Object.fromEntries(['cameraEye','cameraRight','cameraUp','cameraForward','origin','scale','turn','color','roughness','materialType'].map(n=>[n,gl.getUniformLocation(program,n)]));
  async function load(){
    if(loading)return;loading=true;
    try {
      const result=await fetch('character.glb?v=character2');if(!result.ok)throw Error('GLB '+result.status);
      const buffer=await result.arrayBuffer(),d=new DataView(buffer);
      if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2)throw Error('GLB inválido');
      const jsonLength=d.getUint32(12,true),json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)));
      const bin=28+jsonLength;
      function accessor(idx){
        const ac=json.accessors[idx],bv=json.bufferViews[ac.bufferView],size={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[ac.type];
        const T={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[ac.componentType];
        if(!T||!size||bv.byteStride)throw Error('Formato de atributo não suportado');
        return new T(buffer,bin+(bv.byteOffset||0)+(ac.byteOffset||0),ac.count*size);
      }
      const skin=json.skins[0],nodes=skin.joints.map(i=>json.nodes[i]),parent=nodes.map(()=>-1);
      nodes.forEach((n,i)=>(n.children||[]).forEach(j=>{const k=skin.joints.indexOf(j);if(k>=0)parent[k]=i;}));
      const ib=accessor(skin.inverseBindMatrices);
      const meshes=json.meshes[0].primitives.map(p=>{
        const mat=json.materials[p.material],pos=accessor(p.attributes.POSITION),norm=accessor(p.attributes.NORMAL),joint=accessor(p.attributes.JOINTS_0),weight=accessor(p.attributes.WEIGHTS_0),idx=accessor(p.indices),vc=accessor(p.attributes.COLOR_0);
        const vbo=gl.createBuffer(),ebo=gl.createBuffer(),cbo=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,cbo);gl.bufferData(gl.ARRAY_BUFFER,vc,gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ebo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
        return {pos,norm,joint,weight,idx,vbo,ebo,cbo,materialType:/shirt|pants|pocket/.test(mat.name)?1:/skin|nail/i.test(mat.name)?2:0,posed:new Float32Array(pos.length*2),color:mat.pbrMetallicRoughness.baseColorFactor.slice(0,3),roughness:mat.pbrMetallicRoughness.roughnessFactor??.8,head:!!mat.extras?.hideFirstPerson||mat.name==='headSkin',name:mat.name};
      });
      asset={nodes,parent,ib,meshes,matrices:nodes.map(()=>new Float32Array(16)),skins:nodes.map(()=>new Float32Array(16)),poseKey:''};
      lastFrame='';
    } catch(e) { console.warn('Não foi possível carregar o personagem',e); }
  }
  load();
  const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function multiply(out,m,b){
    for(let c=0;c<4;c++)for(let r=0;r<4;r++){let x=0;for(let k=0;k<4;k++)x+=m[k*4+r]*b[c*4+k];out[c*4+r]=x;}
  }
  function localMatrix(t,x,z,bob){
    const cx=Math.cos(x),sx=Math.sin(x),cz=Math.cos(z),sz=Math.sin(z);
    return new Float32Array([cz,sz,0,0,-sz*cx,cz*cx,sx,0,sz*sx,-cz*sx,cx,0,t[0],t[1]+bob,t[2],1]);
  }
  function animate(phase,strength){
    if(!asset)return;
    const key=phase.toFixed(4)+'|'+strength.toFixed(4)+'|'+sandbox.revision;
    if(asset.poseKey===key)return;asset.poseKey=key;
    const {nodes,parent,ib,matrices,skins,meshes}=asset;
    const squat=sandbox.crouch,walk=strength*(1-squat),stride=Math.sin(phase),bounce=(-.055+Math.abs(Math.sin(phase))*.012)*walk-.61*squat;
    const overrides=new Map(),nameIndex=Object.fromEntries(nodes.map((n,i)=>[n.name,i]));
    const point=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
    for(let i=0;i<nodes.length;i++){
      const node=nodes[i],name=node.name,side=name.startsWith('L_')?-1:1,cycle=phase+(side<0?0:Math.PI);
      let rx=0,rz=0,bob=0;
      if(name==='pelvis')bob=bounce;
      if(name==='spine'){rz=.018*stride*walk;rx=.43*squat;}
      if(name==='chest'){rz=-.025*stride*walk;rx=.26*squat;}
      if(name==='neck')rx=-.42*squat;
      // Sagittal gait: alternating swing, knee flex, boots counterrotate.
      if(/_(hip|knee|ankle)$/.test(name)){
        // Two-link leg IK: planted stance, forward swing and knee bending in the natural direction.
        const t=((cycle/(2*Math.PI))%1+1)%1,stance=t<.55,q=stance?t/.55:(t-.55)/.45;
        const targetZ=(stance?.27-.54*q:-.27+.54*(q*q*(3-2*q)))*walk;
        const lift=stance?0:Math.sin(Math.PI*q)*.115*walk;
        const dy=.815+bounce-lift,L1=.400,L2=.415;
        const distance=Math.max(.15,Math.min(L1+L2-.0001,Math.hypot(dy,targetZ)));
        const knee=(squat+walk<.002?0:1)*Math.acos(Math.max(-1,Math.min(1,(distance*distance-L1*L1-L2*L2)/(2*L1*L2))));
        const hip=(Math.atan2(-targetZ,dy)-Math.atan2(L2*Math.sin(knee),L1+L2*Math.cos(knee)));
        if(name.endsWith('_hip'))rx=hip;
        if(name.endsWith('_knee'))rx=knee;
        if(name.endsWith('_ankle'))rx=-hip-knee;
      }
      if(name.endsWith('_shoulder')){rx=-.22*Math.sin(cycle)*walk;rz=side*.035;}
      if(name.endsWith('_elbow'))rx=.12+.15*Math.max(0,-Math.sin(cycle))*walk;
      if(name.endsWith('_wrist'))rx=-.045;
      // Finger curl on its own anatomical joint; independent for both hands.
      const hand=name.startsWith('L_')?'L':'R',grip=sandbox.hands[hand].grip;
      if(/_(index|middle|ring|little)[123]$/.test(name))rz=-side*grip*({'1':.18,'2':.48,'3':.40}[name.slice(-1)]);
      if(/_thumb[123]$/.test(name))rx=.18*grip;
      if(name.endsWith('_shoulder')){
        const hp=sandbox.handPose(hand);
        if(hp){
          const ei=nameIndex[hand+'_elbow'],wi=nameIndex[hand+'_wrist'],upper=nodes[ei].translation,lower=nodes[wi].translation;
          const shoulder=point(matrices[parent[i]],node.translation),idle=identity();
          multiply(idle,matrices[parent[i]],localMatrix(node.translation,rx,rz,0));
          const idleEl=point(idle,upper),idleLower=identity();
          multiply(idleLower,idle,localMatrix(upper,.12,0,0));
          const idleW=point(idleLower,lower),desired=V3.mix(idleW,hp.target,hp.blend);
          const L1=V3.len(upper),L2=V3.len(lower),d=V3.sub(desired,shoulder),dir=V3.unit(d);
          const dist=Math.max(.08,Math.min(L1+L2-.004,V3.len(d))),along=(L1*L1-L2*L2+dist*dist)/(2*dist);
          const pole=[side*.75,-.90,-.1],perp=V3.unit(V3.sub(pole,V3.mul(dir,V3.dot(pole,dir))));
          const elbow=V3.add(shoulder,V3.add(V3.mul(dir,along),V3.mul(perp,Math.sqrt(Math.max(0,L1*L1-along*along)))));
          const wrist=V3.add(shoulder,V3.mul(dir,dist));
          const uDir=V3.sub(elbow,shoulder),lDir=V3.sub(wrist,elbow);
          const qUpper=Q4.fromTo(upper,uDir),qLower=Q4.fromTo(lower,lDir);
          // Distribute pronation through the forearm instead of twisting only the wrist.
          const twistedLower=Q4.mul(Q4.fromTo(Q4.rot(hp.q,lower),lDir),hp.q);
          const smoothLower=Q4.mix(qLower,twistedLower,hp.blend*.78);
          const twistedUpper=Q4.mul(Q4.fromTo(Q4.rot(smoothLower,upper),uDir),smoothLower);
          const smoothUpper=Q4.mix(qUpper,twistedUpper,hp.blend*.36);
          overrides.set(i,Q4.matrix(smoothUpper,shoulder));overrides.set(ei,Q4.matrix(smoothLower,elbow));
          overrides.set(wi,Q4.matrix(Q4.mix(smoothLower,hp.q,hp.blend),wrist));
        }
      }
      const m=localMatrix(node.translation||[0,0,0],rx,rz,bob);
      if(overrides.has(i))matrices[i].set(overrides.get(i));else if(parent[i]<0)matrices[i].set(m);else multiply(matrices[i],matrices[parent[i]],m);
      multiply(skins[i],matrices[i],ib.subarray(i*16,i*16+16));
    }
    // CPU skinning works on WebGL 1 devices without large vertex-uniform limits.
    for(const m of meshes){
      const {pos,norm,joint,weight,posed}=m;
      for(let i=0,j=0,k=0;i<pos.length;i+=3,j+=4,k+=6){
        const x=pos[i],y=pos[i+1],z=pos[i+2],nx=norm[i],ny=norm[i+1],nz=norm[i+2];
        let px=0,py=0,pz=0,X=0,Y=0,Z=0;
        for(let t=0;t<4;t++){
          const w=weight[j+t]/(weight instanceof Uint8Array?255:1);if(w<.00001)continue;const b=skins[joint[j+t]];
          px+=w*(b[0]*x+b[4]*y+b[8]*z+b[12]);py+=w*(b[1]*x+b[5]*y+b[9]*z+b[13]);pz+=w*(b[2]*x+b[6]*y+b[10]*z+b[14]);
          X+=w*(b[0]*nx+b[4]*ny+b[8]*nz);Y+=w*(b[1]*nx+b[5]*ny+b[9]*nz);Z+=w*(b[2]*nx+b[6]*ny+b[10]*nz);
        }
        posed[k]=px;posed[k+1]=py;posed[k+2]=pz;posed[k+3]=X;posed[k+4]=Y;posed[k+5]=Z;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);gl.bufferData(gl.ARRAY_BUFFER,posed,gl.DYNAMIC_DRAW);
    }
  }
  function draw(w,h,camera,phase,strength,third){
    if(!asset)return;
    animate(phase,strength);
    gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
    const b=camera.b;
    for(const [key,value] of [['cameraEye',camera.eye],['cameraRight',b.right],['cameraUp',b.up],['cameraForward',b.forward]])gl.uniform3fv(u[key],value);
    gl.uniform3f(u.origin,player.x,0,player.z);gl.uniform2f(u.scale,focal*h/w,focal);gl.uniform2f(u.turn,Math.cos(player.yaw),Math.sin(player.yaw));
    gl.enableVertexAttribArray(a.position);gl.enableVertexAttribArray(a.normal);gl.enableVertexAttribArray(a.vertexColor);
    for(const m of asset.meshes){
      if(!third&&m.head)continue;
      gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);gl.vertexAttribPointer(a.position,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(a.normal,3,gl.FLOAT,false,24,12);
      gl.bindBuffer(gl.ARRAY_BUFFER,m.cbo);gl.vertexAttribPointer(a.vertexColor,4,gl.UNSIGNED_BYTE,true,0,0);gl.uniform1f(u.materialType,m.materialType);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ebo);gl.uniform3fv(u.color,m.color);gl.uniform1f(u.roughness,m.roughness);gl.drawElements(gl.TRIANGLES,m.idx.length,gl.UNSIGNED_SHORT,0);
    }
    gl.disableVertexAttribArray(a.position);gl.disableVertexAttribArray(a.normal);gl.disableVertexAttribArray(a.vertexColor);gl.disable(gl.DEPTH_TEST);
  }
  return {draw};
}
