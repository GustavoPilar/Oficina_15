'use strict';
const $=id=>document.getElementById(id), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const slots=[{name:'Base',w:400,h:250},{name:'Lateral esquerda',w:270,h:250},{name:'Lateral direita',w:270,h:250},{name:'Tampo',w:400,h:250}];
let pieces=[],stock=[{id:1,x:0,y:0,w:1200,h:800}],history=[],next=2,selected=null,slot=0,placed=[null,null,null,null],mode='measure',measured=false,report=null,cutW=400,cutH=250,stockId=1,toastTimer;
const spawn={x:-.4,y:1.62,z:1.15,yaw:0,pitch:.13}; let cam={...spawn},overview=false,keys={},drag=null,hitStation=null,boardView=false,priorCam=null,boardScreen=null;
let touchMode=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches,stick=null,look=null,axisX=0,axisZ=0,menuOpen=false,lastTap=-Infinity;
document.body.classList.toggle('touch-mode',touchMode);
function setTouchMode(value){if(touchMode===value)return;clearInputs();touchMode=value;document.body.classList.toggle('touch-mode',value);lastScene='';}
function resetStick(){stick=null;axisX=axisZ=0;$('joystick').hidden=true;$('joystickKnob').style.transform='translate(-50%,-50%)';}
function clearInputs(){keys={};resetStick();if(look?.timer)clearTimeout(look.timer);look=null;drag=null;}
function releasePointer(){if(document.pointerLockElement===world)document.exitPointerLock?.();}
function setMenu(open){menuOpen=open;document.body.classList.toggle('menu-open',open);if(open){clearInputs();releasePointer();}lastScene='';}

const boardStation={name:'Quadro do projeto',mode:'board',x:-.4,y:2.1,z:4.12};
const stations=[boardStation,{name:'Chapas de MDF',mode:'measure',x:-2.45,y:1.15,z:1.3},{name:'Serra de bancada',mode:'cut',x:-1.6,y:1.05,z:-.7},{name:'Bancada de montagem',mode:'assemble',x:1.35,y:1.17,z:.5},{name:'Inspeção final',mode:'evaluate',x:2.55,y:1.2,z:2.25}];
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2500)}
function closeTools(){if($('tools').hidden)return;$('tools').hidden=true;document.body.classList.remove('panel-open');clearInputs();lastScene='';}
function toggleBoard(){clearInputs();releasePointer();setMenu(false);if(boardView){boardView=false;cam=priorCam;priorCam=null;document.body.classList.remove('board-view');$('boardControls').hidden=true;return}closeTools();priorCam={...cam};boardView=true;overview=false;keys={};document.body.classList.add('board-view');$('boardControls').hidden=false;positionBoardCamera();}
function positionBoardCamera(){const d=Math.max(1.65,2.72*F/(width*.88),1.62*F/(height*.73));cam={x:-.4,y:1.62,z:4.12-d,yaw:0,pitch:Math.atan2(.48,d)};}
function interact(s){if(!s)return;if(s.mode==='board'){toggleBoard();return}if(boardView)toggleBoard();if(aimPhysical)perform(aimPhysical)}
function pickMode(m){clearInputs();releasePointer();setMenu(false);if(boardView)toggleBoard();$('tools').hidden=false;document.body.classList.add('panel-open');keys={};mode=m;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));renderPanel();renderSteps()}

function renderSteps(){const steps=[['Medir a chapa',measured],['Cortar quatro peças',pieces.length>=4],['Montar o nicho',placed.every(Boolean)],['Inspecionar resultado',!!report]];const idx=['measure','cut','assemble','evaluate'].indexOf(mode);$('steps').innerHTML=steps.map(([t,done],i)=>'<div class="step '+(done?'done':i===idx?'active':'')+'"><i>'+(done?'✓':i+1)+'</i>'+t+'</div>').join('');paintBoard()}
function getPiece(id){return pieces.find(p=>p.id===id)}
function renderInventory(){ $('hudCount').textContent=pieces.length; $('pieceCount').textContent=pieces.length+' peça'+(pieces.length===1?'':'s')+' · '+placed.filter(Boolean).length+'/4 montadas';$('undo').disabled=!history.length;
$('inventory').innerHTML=pieces.length?pieces.map(p=>'<button class="piece '+(p.id===selected?'selected ':'')+(placed.includes(p.id)?'placed':'')+'" data-piece="'+p.id+'"><div class="wood" style="width:'+clamp(p.w/5,28,100)+'%"></div><b>Peça '+p.id+'</b><small>'+p.w+' × '+p.h+' × 15 mm</small><small>'+(placed.includes(p.id)?slots[placed.indexOf(p.id)].name:'Disponível')+'</small></button>').join(''):'<div class="empty">Nenhuma peça ainda. Meça a chapa e faça seu primeiro corte.</div>';
document.querySelectorAll('[data-piece]').forEach(b=>b.onclick=()=>{selected=+b.dataset.piece;pickMode('assemble');renderInventory()})}
function readCut(){if($('cw')){cutW=Number($('cw').value);cutH=Number($('ch').value);stockId=Number($('stockSelect').value)}}
function drawStock(){const c=$('stockCanvas');if(!c)return;const x=c.getContext('2d');c.width=420;c.height=280;x.clearRect(0,0,420,280);const scale=.315,ox=20,oy=15;x.fillStyle='#3b3127';x.fillRect(ox,oy,1200*scale,800*scale);for(const s of stock){x.fillStyle=s.id===stockId?'#c79b61':'#8e7857';x.fillRect(ox+s.x*scale,oy+s.y*scale,s.w*scale,s.h*scale);x.strokeStyle='#332b20';x.strokeRect(ox+s.x*scale,oy+s.y*scale,s.w*scale,s.h*scale);if(s.w>140&&s.h>70){x.fillStyle='#1d1d17';x.font='13px monospace';x.fillText(s.w+'×'+s.h,ox+s.x*scale+5,oy+s.y*scale+16)}}const s=stock.find(a=>a.id===stockId);if(s&&cutW>0&&cutH>0){x.strokeStyle=cutW<=s.w&&cutH<=s.h?'#e9f5ca':'#ff6666';x.lineWidth=2;x.setLineDash([5,3]);x.strokeRect(ox+s.x*scale,oy+s.y*scale,Math.min(cutW,1200)*scale,Math.min(cutH,800)*scale);x.setLineDash([])}}
function cut(fromScene=false){if(!fromScene)readCut();if(!measured){toast('Meça a chapa antes de cortar.');return}const s=stock.find(a=>a.id===stockId);if(!s||!Number.isInteger(cutW)||!Number.isInteger(cutH)||cutW<20||cutH<20||cutW>s.w||cutH>s.h){toast('Medidas inválidas ou peça maior que a chapa selecionada.');return}if((s.w-cutW>0&&s.w-cutW<3)||(s.h-cutH>0&&s.h-cutH<3)){toast('Deixe espaço para a espessura da serra (3 mm).');return}
history.push(JSON.stringify({stock,pieces,placed,next,stockId}));stock=stock.filter(a=>a.id!==s.id);const id=next++;pieces.push({id,w:cutW,h:cutH,rot:false});if(s.w-cutW>3)stock.push({id:next++,x:s.x+cutW+3,y:s.y,w:s.w-cutW-3,h:s.h});if(s.h-cutH>3)stock.push({id:next++,x:s.x,y:s.y+cutH+3,w:cutW,h:s.h-cutH-3});stock.sort((a,b)=>b.w*b.h-a.w*a.h);stockId=stock[0]?.id??0;selected=id;report=null;toast('Peça cortada: '+cutW+' × '+cutH+' mm');renderAll()}
$('undo').onclick=()=>{if(!history.length)return;const h=JSON.parse(history.pop());({stock,pieces,placed,next,stockId}=h);selected=null;report=null;renderAll();toast('Último corte desfeito.')};
function dims(p){return p.rot?[p.h,p.w]:[p.w,p.h]}
function renderPanel(){let html='';if(mode==='measure'){html='<h2>Medição da chapa</h2><p>Use a trena virtual para conferir as dimensões do MDF disponível.</p><div class="stockbox"><canvas id="stockCanvas"></canvas><small>Chapa de MDF · espessura nominal 15 mm</small></div><button class="primary" id="measureBtn">'+(measured?'Medir novamente':'Usar trena')+'</button>'+(measured?'<div class="readout"><b>✓ Medição concluída</b><br>1.200 × 800 × 15 mm<br>Área inicial: 0,96 m²</div><button class="primary" id="toCut">Ir para o corte</button>':'<p>Selecione a estação de medição ou pressione o botão acima.</p>')}
else if(mode==='cut'){html='<h2>Serra de bancada</h2><p>Escolha uma chapa e defina as dimensões desejadas em milímetros.</p><label class="field" for="stockSelect">Chapa / retalho disponível</label><select id="stockSelect">'+stock.map(s=>'<option value="'+s.id+'" '+(s.id===stockId?'selected':'')+'>'+s.w+' × '+s.h+' mm</option>').join('')+'</select><div class="twocol"><div><label class="field" for="cw">Comprimento (mm)</label><input id="cw" type="number" min="20" step="1" value="'+cutW+'"></div><div><label class="field" for="ch">Profundidade (mm)</label><input id="ch" type="number" min="20" step="1" value="'+cutH+'"></div></div><div class="stockbox"><canvas id="stockCanvas"></canvas><small>Contorno tracejado = corte proposto</small></div><div class="readout">Espessura: <b>15 mm</b><br>Perda de serra: <b>3 mm por passada</b></div><button class="primary" id="cutBtn" '+(!stock.length?'disabled':'')+'>Executar corte</button><button id="toAssembly" class="ghost" style="width:100%">Ir para montagem</button>'}
else if(mode==='assemble'){const p=getPiece(selected);html='<h2>Montagem do nicho</h2><p>Selecione uma peça do inventário e escolha onde encaixá-la. O modelo será montado com suas medidas reais.</p><div class="readout">'+(p?'<b>Peça '+p.id+'</b><br>'+dims(p).join(' × ')+' × 15 mm':'Nenhuma peça selecionada')+'</div><button id="rotate" style="width:100%;margin:8px 0" '+(!p?'disabled':'')+'>↻ Girar peça 90°</button><label class="field">Posição no projeto</label>'+slots.map((s,i)=>'<button class="slot '+(i===slot?'active':'')+'" data-slot="'+i+'">'+s.name+'<span>'+(placed[i]?'Peça '+placed[i]:'Vazio')+'</span></button>').join('')+'<button class="primary" id="mount" '+(!p?'disabled':'')+'>Encaixar peça</button><button id="remove" class="ghost" style="width:100%" '+(!placed[slot]?'disabled':'')+'>Remover da posição</button><button id="toEvaluation" class="primary">Inspecionar nicho</button>'}
else{html='<h2>Inspeção final</h2><p>Confira sua fabricação em relação ao projeto de 400 × 300 × 250 mm.</p><div class="compare"><div><canvas id="ref" width="260" height="220"></canvas><small>Projeto</small></div><div><canvas id="actual" width="260" height="220"></canvas><small>Sua peça</small></div></div><button class="primary" id="eval">Avaliar fabricação</button><div id="report">'+(report?report.html:'<div class="readout">'+placed.filter(Boolean).length+' de 4 peças montadas</div>')+'</div>'}
$('panel').innerHTML=html;
if(mode==='measure'){drawStock();$('measureBtn').onclick=()=>{measured=true;renderAll();toast('Chapa medida com sucesso.')};if($('toCut'))$('toCut').onclick=()=>pickMode('cut')}
if(mode==='cut'){drawStock();['cw','ch','stockSelect'].forEach(id=>$(id).oninput=()=>{readCut();drawStock()});$('cutBtn').onclick=cut;$('toAssembly').onclick=()=>pickMode('assemble')}
if(mode==='assemble'){document.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{slot=+b.dataset.slot;renderPanel()});$('rotate').onclick=()=>{const p=getPiece(selected);if(p){p.rot=!p.rot;report=null;renderAll();toast('Orientação da peça alterada.')}};$('mount').onclick=()=>{if(!getPiece(selected))return;placed=placed.map(p=>p===selected?null:p);placed[slot]=selected;report=null;slot=placed.findIndex(p=>!p);if(slot<0)slot=0;selected=pieces.find(p=>!placed.includes(p.id))?.id??null;renderAll();toast('Peça encaixada.')};$('remove').onclick=()=>{selected=placed[slot];placed[slot]=null;report=null;renderAll()};$('toEvaluation').onclick=()=>pickMode('evaluate')}
if(mode==='evaluate'){drawIso($('ref'),true,false);drawIso($('actual'),false,false);$('eval').onclick=evaluate}
}
function model(target){let boxes=[];for(let i=0;i<4;i++){const p=target?{w:slots[i].w,h:slots[i].h,rot:false}:getPiece(placed[i]);if(!p)continue;const [w,d]=dims(p);let x,y,z=0,ww,hh,dd=d;if(i===0||i===3){ww=w;hh=15;x=0;y=i===0?7.5:292.5}else{ww=15;hh=w;x=i===1?-192.5:192.5;y=150}boxes.push({x,y,z,w:ww,h:hh,d:dd,i})}return boxes}
function evaluate(){const bs=model(false);let score=0;let out='';for(let i=0;i<4;i++){const p=getPiece(placed[i]);if(!p){out+='<div class="metric bad">'+slots[i].name+': faltando</div>';continue}const [a,b]=dims(p),dw=a-slots[i].w,dh=b-slots[i].h;score+=Math.max(0,25-(Math.abs(dw)+Math.abs(dh))*1.3);out+='<div class="metric '+(Math.abs(dw)<=1&&Math.abs(dh)<=1?'good':'bad')+'"><b>'+slots[i].name+'</b><br>'+a+' × '+b+' mm · Δ '+(dw>=0?'+':'')+dw+' / '+(dh>=0?'+':'')+dh+' mm</div>'}
let fit='';const gaps=[];for(const i of [1,2]){let p=getPiece(placed[i]);if(p){const e=dims(p)[0]-270;gaps.push(Math.abs(e)/2);fit+=slots[i].name+': '+(e===0?'encaixe exato':Math.abs(e/2).toFixed(1)+' mm de '+(e>0?'sobreposição':'folga')+' em cada extremidade')+'<br>'}}if(gaps.length)score=Math.max(0,score-gaps.reduce((a,b)=>a+b,0)*.5);
const full=bs.length===4,ext=bs.length?[Math.max(...bs.map(b=>b.x+b.w/2))-Math.min(...bs.map(b=>b.x-b.w/2)),Math.max(...bs.map(b=>b.y+b.h/2))-Math.min(...bs.map(b=>b.y-b.h/2)),Math.max(...bs.map(b=>b.z+b.d/2))-Math.min(...bs.map(b=>b.z-b.d/2))]:[0,0,0];const ok=full&&slots.every((s,i)=>{const d=dims(getPiece(placed[i]));return Math.abs(d[0]-s.w)<=1&&Math.abs(d[1]-s.h)<=1})&&ext.every((v,i)=>Math.abs(v-[400,300,250][i])<=1);
const area=pieces.reduce((s,p)=>s+p.w*p.h,0),remaining=stock.reduce((s,p)=>s+p.w*p.h,0);report={html:'<div class="report"><div class="score">'+Math.round(score)+'/100</div><b class="'+(ok?'good':'bad')+'">'+(ok?'✓ Aprovado na tolerância':'Requer ajustes')+'</b><div class="metric">Dimensão externa: <b>'+ext.join(' × ')+' mm</b></div>'+out+'<div class="metric"><b>Encaixes</b><br>'+ (fit||'Laterais não instaladas')+'</div><div class="metric"><b>Material</b><br>Peças: '+(area/960000*100).toFixed(1)+'% · retalhos: '+(remaining/960000*100).toFixed(1)+'% · perda: '+((960000-area-remaining)/960000*100).toFixed(1)+'%</div><p>Nota: simulação de dimensões e encaixe, não de resistência estrutural.</p></div>'};renderAll();toast(ok?'Missão concluída!':'Resultado calculado. Confira os desvios.')}
function renderAll(){renderSteps();renderInventory()}
$('reset').onclick=()=>{setMenu(false);if(confirm('Reiniciar esta missão e apagar o progresso?'))location.reload()};
const faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]];
function vertices(x,y,z,w,h,d){return [[x-w/2,y-h/2,z-d/2],[x+w/2,y-h/2,z-d/2],[x+w/2,y+h/2,z-d/2],[x-w/2,y+h/2,z-d/2],[x-w/2,y-h/2,z+d/2],[x+w/2,y-h/2,z+d/2],[x+w/2,y+h/2,z+d/2],[x-w/2,y+h/2,z+d/2]]}
function shade(c,k){const n=parseInt(c.slice(1),16);return 'rgb('+[n>>16,n>>8&255,n&255].map(v=>clamp(Math.round(v*k),0,255)).join(',')+')'}
function poly(ctx,pts,fill,stroke){ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.7;ctx.stroke()}}
function drawIso(c,target,blue){if(!c)return;const ctx=c.getContext('2d'),W=c.width,H=c.height;ctx.clearRect(0,0,W,H);if(blue){ctx.strokeStyle='#2a3c36';ctx.lineWidth=.6;for(let i=0;i<W;i+=20){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,H);ctx.stroke()}for(let i=0;i<H;i+=20){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(W,i);ctx.stroke()}}
const b=model(target),scale=Math.min(W/(blue?660:620),H/(blue?530:445)),origin=[W*.49,H*.78];const proj=([x,y,z])=>[origin[0]+(x+z*.55)*scale,origin[1]+(-y-z*.38)*scale];let list=[];for(let o of b){let vs=vertices(o.x,o.y,o.z,o.w,o.h,o.d);for(let i of [0,3,5]){let p=faces[i].map(j=>vs[j]);list.push({p,depth:p.reduce((s,v)=>s+v[2]-v[0]*.55-v[1]*.38,0)/4,fill:shade(blue?'#9cbaaa':'#bd9260',[.8,1,.74,.71,.59,1.16][i])})}}list.sort((a,b)=>b.depth-a.depth);for(let f of list)poly(ctx,f.p.map(proj),f.fill,blue?'#d3e5d7':'#6b5035');if(!b.length){ctx.fillStyle='#a2b1a9';ctx.textAlign='center';ctx.font='14px sans-serif';ctx.fillText('Sem peças montadas',W/2,H/2)}
if(blue){ctx.strokeStyle='#dfecdb';ctx.fillStyle='#dfecdb';ctx.font='19px monospace';ctx.lineWidth=1.2;function dim(a,b,text,dx=0,dy=0){a=proj(a);b=proj(b);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();const vx=b[0]-a[0],vy=b[1]-a[1],l=Math.hypot(vx,vy),ux=-vy/l*7,uy=vx/l*7;for(const p of [a,b]){ctx.beginPath();ctx.moveTo(p[0]-ux,p[1]-uy);ctx.lineTo(p[0]+ux,p[1]+uy);ctx.stroke()}ctx.textAlign='center';ctx.fillText(text,(a[0]+b[0])/2+dx,(a[1]+b[1])/2+dy)}dim([-200,-30,-125],[200,-30,-125],'400',0,23);dim([-235,0,-125],[-235,300,-125],'300',-9,5);dim([215,320,-125],[215,320,125],'250',15,-10);ctx.font='15px monospace';ctx.textAlign='left';ctx.fillText('MDF 15 mm',14,22)}}
drawIso($('blue'),true,true);
let boardRevision=0;const boardTexture=document.createElement('canvas');boardTexture.width=1200;boardTexture.height=720;
function paintBoard(){
 boardRevision++;const g=boardTexture.getContext('2d'),W=1200,H=720;g.fillStyle='#173e35';g.fillRect(0,0,W,H);
 g.strokeStyle='#3b6557';g.lineWidth=1;for(let x=0;x<W;x+=30){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}for(let y=0;y<H;y+=30){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
 g.fillStyle='#e7eadb';g.font='bold 47px system-ui';g.fillText('NICHO ABERTO',38,65);g.font='24px system-ui';g.fillStyle='#b8d2c1';g.fillText('ORDEM DE SERVIÇO #001   •   MDF 15 mm   •   Sem fundo',40,105);
 g.strokeStyle='#a3c8ae';g.lineWidth=2;g.beginPath();g.moveTo(38,126);g.lineTo(1162,126);g.stroke();
 g.drawImage($('blue'),30,150,615,468);
 g.strokeStyle='#86aa95';g.beginPath();g.moveTo(670,150);g.lineTo(670,625);g.stroke();
 g.fillStyle='#efdeb1';g.font='bold 29px system-ui';g.fillText('DIMENSÕES EXTERNAS',700,178);g.font='bold 49px monospace';g.fillText('400 × 300 × 250',700,237);g.fillStyle='#dfe8d7';g.font='24px system-ui';g.fillText('Largura × altura × profundidade (mm)',700,272);
 g.font='bold 29px system-ui';g.fillStyle='#efdeb1';g.fillText('LISTA DE CORTE',700,330);g.fillStyle='#e8efdf';g.font='27px system-ui';g.fillText('2 × 400 × 250 mm',700,372);g.font='22px system-ui';g.fillText('Tampo e base',700,404);g.font='27px system-ui';g.fillText('2 × 270 × 250 mm',700,449);g.font='22px system-ui';g.fillText('Laterais entre tampo e base',700,481);
 g.fillStyle='#efdeb1';g.font='bold 24px system-ui';g.fillText('Tolerância ±1 mm  |  Serra 3 mm',700,550);
 g.fillStyle='#b7cdb7';g.font='22px system-ui';g.fillText('Meça, marque, corte, fure e monte.',700,590);
 g.strokeStyle='#a3c8ae';g.beginPath();g.moveTo(38,638);g.lineTo(1162,638);g.stroke();
 const stages=[['Medir',measured],['Cortar',pieces.length>=4],['Montar',placed.every(Boolean)],['Avaliar',!!report]];
 stages.forEach(([label,ok],i)=>{const x=46+i*282;g.fillStyle=ok?'#a8e1ad':'#e2e8d4';g.font='bold 25px system-ui';g.fillText((ok?'✓':'○')+' '+label,x,683);});
}
// Project a real planar board texture into the 3D view. The mesh is subdivided
// to preserve perspective when viewed from different positions.
const boardPlane={left:-1.74,right:.94,top:2.91,bottom:1.29,z:4.105};
function boardPoint(u,v){return transform([boardPlane.left+(boardPlane.right-boardPlane.left)*u,boardPlane.top+(boardPlane.bottom-boardPlane.top)*v,boardPlane.z]);}
function textureTriangle(img,a,b,c,p,q,r){const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(Math.abs(det)<.0001)return;
 const ax=((q[0]-p[0])*(c[1]-a[1])-(r[0]-p[0])*(b[1]-a[1]))/det, bx=((r[0]-p[0])*(b[0]-a[0])-(q[0]-p[0])*(c[0]-a[0]))/det;
 const ay=((q[1]-p[1])*(c[1]-a[1])-(r[1]-p[1])*(b[1]-a[1]))/det, by=((r[1]-p[1])*(b[0]-a[0])-(q[1]-p[1])*(c[0]-a[0]))/det;
 ctx.save();ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.lineTo(r[0],r[1]);ctx.closePath();ctx.clip();ctx.transform(ax,ay,bx,by,p[0]-ax*a[0]-bx*a[1],p[1]-ay*a[0]-by*a[1]);ctx.drawImage(img,0,0);ctx.restore();}
function textureBoard(){if(cam.z>=boardPlane.z)return;const cols=8,rows=5;for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const u=x/cols,u2=(x+1)/cols,v=y/rows,v2=(y+1)/rows;const a=boardPoint(u,v),b=boardPoint(u2,v),c=boardPoint(u2,v2),d=boardPoint(u,v2);if([a,b,c,d].some(p=>p[2]<=.06))continue;const src=[[u*1200,v*720],[u2*1200,v*720],[u2*1200,v2*720],[u*1200,v2*720]],p=[a,b,c,d].map(project);textureTriangle(boardTexture,src[0],src[1],src[2],p[0],p[1],p[2]);textureTriangle(boardTexture,src[0],src[2],src[3],p[0],p[2],p[3]);}}
function boardHit(x,y){if(!boardScreen)return false;let sign=0;for(let i=0;i<4;i++){const a=boardScreen[i],b=boardScreen[(i+1)%4],v=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);if(v){if(sign&&Math.sign(v)!==sign)return false;sign=Math.sign(v)}}return true}

// Malhas procedurais: superfícies curvas, chanfros e materiais.
function mesh(arr,v,fs,c,material='matte',layer=2){arr.push({v,fs,c,material,layer});}
function roundedRing(x,y,z,w,d,r,n=3){const out=[];r=Math.min(r,w/2,d/2);for(const [cx,cz,a] of [[x+w/2-r,z+d/2-r,0],[x-w/2+r,z+d/2-r,Math.PI/2],[x-w/2+r,z-d/2+r,Math.PI],[x+w/2-r,z-d/2+r,Math.PI*1.5]]){for(let j=0;j<=n;j++){const ang=a+j*Math.PI/(2*n);out.push([cx+Math.cos(ang)*r,y,cz+Math.sin(ang)*r]);}}return out}
function ringMesh(arr,rings,c,material='matte',layer=2){const v=rings.flat(),n=rings[0].length,fs=[];for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++)fs.push([k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i]);fs.push(Array.from({length:n},(_,i)=>i));fs.push(Array.from({length:n},(_,i)=>(rings.length-1)*n+i));mesh(arr,v,fs,c,material,layer)}
function bevel(arr,x,y,z,w,h,d,c,r=.012,material='matte'){r=Math.min(r,w*.24,h*.24,d*.24);if(r<.0005){box(arr,x,y,z,w,h,d,c,material);return}let rings=[roundedRing(x,y-h/2,z,w-2*r,d-2*r,r*.5,2),roundedRing(x,y-h/2+r,z,w,d,r,2),roundedRing(x,y+h/2-r,z,w,d,r,2),roundedRing(x,y+h/2,z,w-2*r,d-2*r,r*.5,2)];ringMesh(arr,rings,c,material)}
function vector(a,b){return b.map((v,i)=>v-a[i])}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function unit(a){const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
function add(a,b){return a.map((v,i)=>v+b[i])}
function mult(a,k){return a.map(v=>v*k)}
function tube(arr,a,b,r1,r2,c,n=12,material='matte',oval=1){const axis=unit(vector(a,b)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u),ring=(p,r)=>Array.from({length:n},(_,i)=>{const q=2*Math.PI*i/n;return add(p,add(mult(u,r*Math.cos(q)),mult(v,r*oval*Math.sin(q))))});ringMesh(arr,[ring(a,r1),ring(b,r2)],c,material)}
function ellipsoid(arr,x,y,z,rx,ry,rz,c,n=12,m=6,material='matte'){const v=[],fs=[];for(let j=0;j<=m;j++){const a=-Math.PI/2+j*Math.PI/m;for(let i=0;i<n;i++){const b=2*Math.PI*i/n;v.push([x+rx*Math.cos(a)*Math.cos(b),y+ry*Math.sin(a),z+rz*Math.cos(a)*Math.sin(b)])}}for(let j=0;j<m;j++)for(let i=0;i<n;i++)fs.push([j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i]);mesh(arr,v,fs,c,material)}
function capsule(arr,a,b,r1,r2,c,n=12,material='skin'){n=Math.max(n,12);const axis=unit(vector(a,b)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u),rings=[];const ring=(p,r)=>Array.from({length:n},(_,i)=>{const q=2*Math.PI*i/n;return add(p,add(mult(u,r*Math.cos(q)),mult(v,r*Math.sin(q))))});for(let j=0;j<=4;j++){const q=-Math.PI/2+j*Math.PI/8;rings.push(ring(add(a,mult(axis,r1*Math.sin(q))),Math.max(.00001,r1*Math.cos(q))))}for(let j=0;j<=4;j++){const q=j*Math.PI/8;rings.push(ring(add(b,mult(axis,r2*Math.sin(q))),Math.max(.00001,r2*Math.cos(q))))}ringMesh(arr,rings,c,material)}
function meshCenter(v){return v.reduce((s,p)=>add(s,p),[0,0,0]).map(x=>x/v.length)}
function makeMaterialTexture(type){const t=document.createElement('canvas');t.width=320;t.height=160;const g=t.getContext('2d');let seed=type==='wood'?117:831;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};g.fillStyle=type==='wood'?'#b68b59':'#c6a77d';g.fillRect(0,0,t.width,t.height);
 if(type==='wood'){for(let i=0;i<130;i++){let yy=rand()*160,amp=rand()*4.5,period=15+rand()*65;g.strokeStyle=i%3===0?'#61402520':'#f8dfac2d';g.lineWidth=.4+rand()*1.6;g.beginPath();for(let x=0;x<=320;x+=4){let y=yy+Math.sin(x/period+i)*amp+Math.sin(x*.04)*.6;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}for(let i=0;i<4;i++){let x=rand()*320,y=rand()*160;g.strokeStyle='#77533733';for(let r=1;r<7;r++){g.beginPath();g.ellipse(x,y,r*4,r*.85,0,0,Math.PI*2);g.stroke()}}}
 else {for(let i=0;i<1700;i++){g.fillStyle=rand()<.55?'#765b3830':'#f1dec63f';let x=rand()*320,y=rand()*160;g.fillRect(x,y,1+rand()*2,.5+rand())}}
 return t;
}
let woodTexture=null,mdfTexture=null;
function textureFace(f){const img=f.material==='wood'?woodTexture:mdfTexture;if(!img||f.p.length!==4||f.p.some(p=>p[2]<.08))return;const p=f.p.map(project),area=Math.abs(p.reduce((s,a,i)=>s+a[0]*p[(i+1)%4][1]-a[1]*p[(i+1)%4][0],0))*.5;if(area<1100)return;
 const q=[[0,0],[img.width,0],[img.width,img.height],[0,img.height]];ctx.save();ctx.globalAlpha=.42;textureTriangle(img,q[0],q[1],q[2],p[0],p[1],p[2]);textureTriangle(img,q[0],q[2],q[3],p[0],p[2],p[3]);ctx.restore()
}
function geometryFaces(o,view=false,layer=2){const v=o.v||vertices(o.x,o.y,o.z,o.w,o.h,o.d),fs=o.fs||faces,center=meshCenter(v),out=[];const cv=view?v:v.map(transform);
 for(const ids of fs){let p=ids.map(i=>v[i]);let n=cross(vector(p[0],p[1]),vector(p[0],p[2]));if(Math.hypot(...n)<1e-10){if(p.length>3)n=cross(vector(p[0],p[2]),vector(p[0],p[3]));if(Math.hypot(...n)<1e-10)continue}let indices=ids;if(dot(n,vector(center,meshCenter(p)))<0){n=mult(n,-1);indices=[...ids].reverse();p=indices.map(i=>v[i])}n=unit(n);
 const eye=view?[0,0,0]:[cam.x,cam.y,cam.z];if(dot(n,vector(p[0],eye))<=0)continue;
 const ps=indices.map(i=>cv[i]),clipped=clipNear(ps);if(clipped.length<3)continue;const light=view?unit([-.6,.8,-.5]):unit([-.5,.92,-.38]);const diffuse=Math.max(0,dot(n,light));let k=.65+.45*diffuse;
 if(o.material==='metal'){const halfway=unit(add(light,unit(vector(meshCenter(p),eye))));k=.58+.43*diffuse+.24*Math.pow(Math.max(0,dot(n,halfway)),9)}
 if(o.material==='skin')k=.76+.36*diffuse;
 if(o.material==='light')k=1.12;
 if(o.material==='glass')k=.88+.32*diffuse;
 const pts=clipped.map(project);if(pts.every(a=>a[0]<-5)||pts.every(a=>a[0]>width+5)||pts.every(a=>a[1]<-5)||pts.every(a=>a[1]>height+5))continue;
 const ext=pts.map(a=>a[0]),ety=pts.map(a=>a[1]);if(Math.max(...ext)-Math.min(...ext)<.3||Math.max(...ety)-Math.min(...ety)<.3)continue;
 out.push({p:ps,pts,z:ps.reduce((s,p)=>s+p[2],0)/ps.length,layer:o.layer??layer,c:shade(o.c,k),material:o.material,curved:!!o.v,texture:!o.v&&['wood','mdf'].includes(o.material)&&ids.length===4})
 }return out;
}
function drawFace(f){poly(ctx,f.pts,f.c,f.curved?f.c:'#171a1417');if(f.texture)textureFace(f)}

const world=$('world'),ctx=world.getContext('2d'),staticBoxes=[];function box(arr,x,y,z,w,h,d,c,material='matte',layer){arr.push({x,y,z,w,h,d,c,material,layer})}
const B=(...a)=>box(staticBoxes,...a);
B(0,-.075,0,7,.15,9,'#85847b','matte',0);B(0,1.65,4.4,7,3.3,.16,'#d0c8b8','plaster',0);B(-3.5,1.65,0,.13,3.3,9,'#b9b6a8','plaster',0);B(3.5,1.65,0,.13,3.3,9,'#a9b1a7','plaster',0);B(0,3.32,0,7,.08,9,'#d3d0c6','plaster',0);
B(0,1.65,-4.4,7,3.3,.16,'#b8b6aa','plaster',0);B(0,.055,-4.29,6.95,.11,.04,'#585b50');B(0,.055,4.29,6.95,.11,.04,'#585b50');B(-3.42,.055,0,.04,.11,8.9,'#65675b');B(3.42,.055,0,.04,.11,8.9,'#65675b');
// Piso de concreto polido, juntas finas e variação entre placas.
for(let i=0;i<7;i++)for(let j=0;j<9;j++){const q=(i*17+j*31)%7,col=['#89887f','#8c8a80','#8e8b82','#87877e','#929086','#898b81','#8a897e'][q];B(i-3,.002,j-4,.990,.004,.990,col,'concrete',1);}

function bench(x,z,w,d){
 bevel(staticBoxes,x,.875,z,w,.105,d,'#b58a57',.008,'wood');bevel(staticBoxes,x,.825,z,w+.008,.035,d+.008,'#916e45',.008);
 B(x,.75,z,w-.15,.12,d-.15,'#7b5939','wood');
 for(let dx of [-1,1])for(let dz of [-1,1]){let a=x+dx*(w/2-.13),b=z+dz*(d/2-.15);bevel(staticBoxes,a,.41,b,.105,.82,.105,'#424e46',.015,'metal');bevel(staticBoxes,a,.035,b,.14,.045,.14,'#292f2a',.008)}
 B(x,.20,z,w-.20,.065,d-.20,'#9a7952','wood');for(let dx of [-1,1])bevel(staticBoxes,x+dx*(w/2-.12),.28,z,.075,.08,d-.17,'#48534d',.01,'metal');
}
bench(-1.6,-.7,1.75,1.16);bench(1.35,.5,2.2,1.4);bench(2.5,2.55,1.35,.85);bench(-.4,3.65,2.15,1.05);
bevel(staticBoxes,-1.6,.99,-.7,1.25,.11,.82,'#54625e',.02,'metal');B(-1.6,1.05,-.7,1.25,.025,.82,'#aab4b0','metal');B(-1.55,1.064,-.7,.032,.004,.58,'#393b33');
tube(staticBoxes,[-1.56,1.025,-.70],[-1.54,1.025,-.70],.112,.112,'#bdc1bb',28,'metal');
for(let i=0;i<28;i++){const a=i*Math.PI*2/28,r=.115;let p=[[-1.562,1.025+r*Math.cos(a),-.7+r*Math.sin(a)],[-1.538,1.025+r*Math.cos(a),-.7+r*Math.sin(a)],[-1.55,1.025+(r+.014)*Math.cos(a+.06),-.7+(r+.014)*Math.sin(a+.06)]];mesh(staticBoxes,p,[[0,1,2],[2,1,0]],'#d6d7ce','metal')}
bevel(staticBoxes,-1.23,1.14,-.68,.06,.15,.78,'#b6a265',.009,'metal');bevel(staticBoxes,-2.12,1.05,-.25,.12,.16,.12,'#d1a35a',.015);bevel(staticBoxes,-1.8,.69,-.07,.36,.15,.04,'#3d5346',.006);tube(staticBoxes,[-1.89,.69,-.047],[-1.89,.69,-.012],.041,.037,'#af4234',14);
B(-2.75,.1,1.6,.8,.15,1.55,'#494d43');B(-2.48,.53,1.6,.025,1.05,1.6,'#636b5c');
B(-.4,2.1,4.18,2.82,1.76,.115,'#695744');B(-.4,2.1,4.115,2.68,1.62,.018,'#173e35');
B(-.4,2.945,4.095,2.82,.06,.09,'#98784f');B(-.4,1.255,4.095,2.82,.06,.09,'#98784f');B(-1.78,2.1,4.095,.06,1.76,.09,'#98784f');B(.98,2.1,4.095,.06,1.76,.09,'#98784f');

for(const x of [1.24,2.57])for(const z of [3.88,4.36])bevel(staticBoxes,x,1.90,z,.055,2.08,.055,'#43554a',.008,'metal');
for(let i=0;i<4;i++){B(1.9,1.06+i*.53,4.12,1.42,.045,.49,'#97704c','wood');
 for(let j=0;j<3;j++){const x=1.46+j*.40,y=1.215+i*.53,c=['#677a78','#ae8d65','#52696b'][(i+j)%3];
 bevel(staticBoxes,x,y,4.10,.32,.26,.37,c,.025);bevel(staticBoxes,x,y+.13,4.10,.35,.035,.40,c,.012);bevel(staticBoxes,x,y+.015,3.91,.15,.061,.011,'#343f3b',.008);B(x,y-.05,3.897,.105,.035,.001,'#c4bcad');}
}

B(2.5,1.24,2.58,.08,.08,.14,'#3f4d44');
for(let i of [-2,0,2]){B(i,3.16,0,.18,.1,3.8,'#47504b');B(i,3.099,0,.12,.028,3.62,'#f4e8bb')}
B(3.39,2.1,-.5,.07,1.15,2.35,'#b5c7bf');B(3.34,2.1,-.5,.018,1.02,2.14,'#839f9d');
// Detalhes industriais, ferragens e luzes do ambiente.
for(let i=0;i<3;i++){B(-3.42,2.62-i*.2,-2.2,.03,.035,1.9,'#676b61','metal')}

for(let y of [1.65,2.10,2.55])B(3.30,y,-.5,.035,.035,2.24,'#d2d3ca','metal');
for(let z of [-1.55,.55])B(3.30,2.1,z,.035,1.10,.036,'#d2d3ca','metal');
for(const x of [-2,0,2]){tube(staticBoxes,[x,3.09,-1.65],[x,3.09,1.65],.034,.034,'#f3edd4',12,'light')}
bevel(staticBoxes,2.5,1.08,2.52,.78,.35,.10,'#26352e',.02);
B(2.5,1.085,2.457,.67,.23,.012,'#45645b','glass');
// Wall-mounted pegboard, drawers, hardware and a doorway on the back wall.
B(-3.405,1.92,-2.2,.045,1.4,1.85,'#a78b68','wood');
for(let iy=0;iy<12;iy++)for(let iz=0;iz<15;iz++){
 const y=1.34+iy*.105,z=-2.95+iz*.105;
 B(-3.379,y,z,.003,.013,.013,'#60513e');
}
for(let i=0;i<3;i++){let z=-2.8+i*.55;const y=1.85+i*.10;
 tube(staticBoxes,[-3.345,y-.2,z],[-3.345,y+.14,z],.025,.021,'#855f3d',14,'wood');
 bevel(staticBoxes,-3.34,y+.15,z,.10,.085,.21,'#545d59',.017,'metal');
}
bevel(staticBoxes,-2.98,.48,-2.18,.68,.94,1.5,'#586861',.025,'metal');
for(let i=0;i<4;i++){const y=.20+i*.21;bevel(staticBoxes,-2.615,y,-2.18,.055,.193,1.4,'#66766e',.009,'metal');tube(staticBoxes,[-2.55,y,-2.38],[-2.55,y,-1.98],.014,.014,'#303d37',12,'metal');}
B(.9,1.12,-4.285,1.04,2.24,.055,'#766e60','wood');
for(const x of [.32,1.48])B(x,1.13,-4.23,.085,2.3,.09,'#484a42');B(.9,2.29,-4.23,1.24,.085,.09,'#484a42');
tube(staticBoxes,[1.28,1.04,-4.22],[1.28,1.04,-4.16],.025,.025,'#a0a5a0',16,'metal');tube(staticBoxes,[1.28,1.04,-4.16],[1.13,1.04,-4.16],.012,.012,'#a0a5a0',12,'metal');

let width=0,height=0,F=0,workshopRenderer=null,renderDyn=[],renderDynRev=-1,renderHands=[],renderHandKey='';
function transform(p){let dx=p[0]-cam.x,dy=p[1]-cam.y,dz=p[2]-cam.z;const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),xx=dx*c-dz*s,zz=dx*s+dz*c;const cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);return [xx,dy*cp-zz*sp,dy*sp+zz*cp]}
function project(p){return [width/2+p[0]*F/p[2],height/2-p[1]*F/p[2]]}
function clipNear(poly){let out=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],av=a[2]>.06,bv=b[2]>.06;if(av)out.push(a);if(av!==bv){let t=(.06-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.06])}}return out}
function drawScene(){const rect=world.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);if(width!==Math.round(rect.width*dpr)||height!==Math.round(rect.height*dpr)){width=world.width=Math.round(rect.width*dpr);height=world.height=Math.round(rect.height*dpr);F=Math.min(height*.87,width*.95);if(boardView)positionBoardCamera()}if(!width||!height)return;ctx.clearRect(0,0,width,height);const grad=ctx.createLinearGradient(0,0,0,height);grad.addColorStop(0,'#81938d');grad.addColorStop(1,'#555e55');if(renderDynRev!==physicalRevision){renderDyn=[];worldObjects(renderDyn);renderDynRev=physicalRevision;}const dyn=renderDyn;
const corners=[boardPoint(0,0),boardPoint(1,0),boardPoint(1,1),boardPoint(0,1)];boardScreen=cam.z<boardPlane.z&&corners.every(p=>p[2]>.06)?corners.map(project):null;
let gpu=false;
if(workshopRenderer){try{const handVisible=!boardView&&$('tools').hidden;const moving=toolMotion&&performance.now()<toolMotion.start+toolMotion.duration;
 const hk=[width,height,physicalRevision,handVisible,moving?Math.floor(performance.now()/16):0].join('|');if(hk!==renderHandKey){renderHands=handVisible?handObjects():[];renderHandKey=hk}gpu=workshopRenderer.render(dyn,renderHands,String(physicalRevision),hk);
}catch(e){console.warn('WebGL: usando modo de compatibilidade',e);workshopRenderer=null;}}
if(!gpu){ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);let list=[];for(const o of staticBoxes.concat(dyn))list.push(...geometryFaces(o,false,2));
if(boardScreen)list.push({board:true,z:corners.reduce((n,p)=>n+p[2],0)/4-.01,layer:2});
list.sort((a,b)=>a.layer-b.layer||b.z-a.z);for(const f of list){if(f.board)textureBoard();else drawFace(f);}}
drawPhysicalUI(gpu);hitStation=boardHit(width/2,height/2)?boardStation:null;
$('aim').textContent=boardView?(touchMode?'Toque no quadro para voltar':'Esc · Voltar à oficina'):aimPhysical?hintFor(aimPhysical):hitStation?'Quadro do projeto':held?'Na mão: '+held.name:'';}
function Btemp(a,...args){box(a,...args)}
let last=performance.now(),lastScene='';function tick(now){let dt=Math.min(.05,(now-last)/1000);last=now;let dx=touchMode?axisX:(keys.d?1:0)-(keys.a?1:0),dz=touchMode?axisZ:(keys.w?1:0)-(keys.s?1:0);if((dx||dz)&&!boardView&&$('tools').hidden&&!menuOpen){if(overview){overview=false;cam.y=1.62;cam.pitch=-.13;$('camera').title='Visão geral'}const l=Math.max(1,Math.hypot(dx,dz));const nx=clamp(cam.x+(dx*Math.cos(cam.yaw)+dz*Math.sin(cam.yaw))*dt*1.9/l,-3.22,3.22),nz=clamp(cam.z+(-dx*Math.sin(cam.yaw)+dz*Math.cos(cam.yaw))*dt*1.9/l,-4.1,4.1); const blocked=(x,z)=>[[-1.6,-.7,1.75,1.16],[1.35,.5,2.2,1.4],[2.5,2.55,1.35,.85],[-.4,3.65,2.15,1.05],[-2.75,1.6,.8,1.55],[-2.98,-2.18,.68,1.5],[1.9,4.14,1.5,.48]].some(([a,b,w,d])=>Math.abs(x-a)<w/2+.18&&Math.abs(z-b)<d/2+.18);if(!blocked(nx,cam.z))cam.x=nx;if(!blocked(cam.x,nz))cam.z=nz}const rect=world.getBoundingClientRect(),signature=[cam.x,cam.y,cam.z,cam.yaw,cam.pitch,rect.width,rect.height,devicePixelRatio,boardRevision,physicalRevision,toolMotion&&now<toolMotion.start+toolMotion.duration?Math.floor(now/16):0,mode,boardView].join('|');if(signature!==lastScene){lastScene=signature;drawScene()}requestAnimationFrame(tick)}
function tapAt(e){const r=world.getBoundingClientRect(),px=(e.clientX-r.left)*width/r.width,py=(e.clientY-r.top)*height/r.height;if(menuOpen){setMenu(false);return true}if(boardView){toggleBoard();return true}if(!$('tools').hidden){closeTools();return true}const t=pickAt(px,py);if(t&&perform(t))return true;if(boardHit(px,py)){toggleBoard();return true}if(touchMode){const now=performance.now();if(now-lastTap<350){lastTap=-Infinity;return perform(aimPhysical)}lastTap=now}return false}
window.addEventListener('keydown',e=>{let k=e.key.length===1?e.key.toLowerCase():e.key;if(k==='Escape'){if(boardView)toggleBoard();else if(menuOpen)setMenu(false);else closeTools();return}if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;if(['w','a','s','d'].includes(k)){setTouchMode(false);keys[k]=true;e.preventDefault();return}if(e.repeat)return;if(k==='e'){e.preventDefault();if(boardView)toggleBoard();else if(!$('tools').hidden)closeTools();else if(aimPhysical)perform(aimPhysical);else if(hitStation)interact(hitStation)}else if(k==='i'){e.preventDefault();if($('tools').hidden)toast(pieces.length+' peças fabricadas · '+placed.filter(Boolean).length+' montadas');else closeTools()}else if(k==='b'){e.preventDefault();toggleBoard()}else if(k==='m'){e.preventDefault();setMenu(!menuOpen)}else if(k==='v')$('camera').click();else if(k==='f')$('fullscreen').click();else if(k==='r')$('reset').click()});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});
window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInputs()});
function updateStick(e){if(!stick)return;let dx=e.clientX-stick.x,dy=e.clientY-stick.y;const d=Math.hypot(dx,dy),radius=44;stick.moved=stick.moved||d>8;const k=d>radius?radius/d:1;const sx=dx*k,sy=dy*k;axisX=d<6?0:sx/radius;axisZ=d<6?0:-sy/radius;$('joystickKnob').style.transform='translate(calc(-50% + '+sx+'px),calc(-50% + '+sy+'px))'}
function rotateView(dx,dy){cam.yaw+=dx*.005;cam.pitch=clamp(cam.pitch-dy*.005,-1.1,.85)}
world.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'){setTouchMode(true);const r=world.getBoundingClientRect();if(boardView||menuOpen||!$('tools').hidden){if(!look){look={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false,time:performance.now()};world.setPointerCapture(e.pointerId)}return}
  if(e.clientX-r.left<r.width*.5&&!stick){stick={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,time:performance.now()};$('joystick').style.left=(e.clientX-r.left)+'px';$('joystick').style.top=(e.clientY-r.top)+'px';$('joystick').hidden=false;world.setPointerCapture(e.pointerId);return}
  if(!look){look={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false,time:performance.now(),timer:null};const id=e.pointerId;look.timer=setTimeout(()=>{if(look?.id===id&&!look.moved&&!stick)setMenu(true)},650);world.setPointerCapture(e.pointerId)}
 }else{setTouchMode(false);if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY};world.setPointerCapture(e.pointerId)}
});
world.addEventListener('pointermove',e=>{if(e.pointerType==='touch'){if(stick?.id===e.pointerId){updateStick(e);return}if(look?.id!==e.pointerId)return;if(Math.hypot(e.clientX-look.ox,e.clientY-look.oy)>6){look.moved=true;clearTimeout(look.timer)}if(!boardView&&!menuOpen&&$('tools').hidden&&look.moved){rotateView(e.clientX-look.x,e.clientY-look.y)}look.x=e.clientX;look.y=e.clientY;}else if(drag?.id===e.pointerId&&!boardView&&!menuOpen&&$('tools').hidden&&document.pointerLockElement!==world){rotateView(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY}});
world.addEventListener('pointerup',e=>{if(e.pointerType==='touch'){if(stick?.id===e.pointerId){const tap=!stick.moved&&performance.now()-stick.time<350;resetStick();if(tap)tapAt(e);return}if(look?.id===e.pointerId){const tap=!look.moved&&performance.now()-look.time<650;clearTimeout(look.timer);look=null;if(tap)tapAt(e)}return}
 if(drag?.id===e.pointerId){const tap=Math.hypot(e.clientX-drag.ox,e.clientY-drag.oy)<7;drag=null;if(tap&&document.pointerLockElement===world){if(aimPhysical)perform(aimPhysical);else if(hitStation)interact(hitStation);return}if(tap&&document.pointerLockElement!==world&&!tapAt(e)&&!boardView&&!menuOpen&&$('tools').hidden&&world.requestPointerLock){try{const req=world.requestPointerLock();req?.catch?.(()=>{})}catch{}}}
});
function cancelPointer(e){if(stick?.id===e.pointerId)resetStick();if(look?.id===e.pointerId){clearTimeout(look.timer);look=null}if(drag?.id===e.pointerId)drag=null}
world.addEventListener('pointercancel',cancelPointer);world.addEventListener('lostpointercapture',cancelPointer);
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===world&&!boardView&&!menuOpen&&$('tools').hidden)rotateView(e.movementX,e.movementY)});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==world)drag=null});
world.addEventListener('contextmenu',e=>e.preventDefault());
$('camera').onclick=()=>{setMenu(false);if(boardView)toggleBoard();closeTools();overview=!overview;cam=overview?{x:0,y:2.83,z:-4.05,yaw:0,pitch:-.42}:{...spawn};$('camera').title=overview?'Primeira pessoa':'Visão geral'};
$('boardBtn').onclick=toggleBoard;$('boardClose').onclick=toggleBoard;$('closeTools').onclick=closeTools;$('inventoryBtn').onclick=()=>{if($('tools').hidden)toast(pieces.length+' peças fabricadas · '+placed.filter(Boolean).length+' montadas');else closeTools()};
$('fullscreen').onclick=async()=>{setMenu(false);try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else toast('Seu navegador já está usando toda a área disponível.')}catch{toast('Tela cheia indisponível neste navegador.')}};
// Objetos concretos, superfícies de trabalho e seleção por raio 3D.
const REACH=2.15, workAreas=[
 {id:'mark',name:'Bancada de medição',x:-.4,y:.933,z:3.65,w:2.15,d:1.05},
 {id:'saw',name:'Mesa da serra',x:-1.6,y:1.065,z:-.7,w:1.30,d:.87},
 {id:'assemble',name:'Bancada de montagem',x:1.35,y:.933,z:.5,w:2.2,d:1.4},
 {id:'inspection',name:'Bancada de inspeção',x:2.5,y:.933,z:2.55,w:1.35,d:.85}
];
let held=null,physicalRevision=0,aimPhysical=null,measuring=null,tapeLine=null,workState=new Map(),toolMotion=null;
const realTools=[
 {id:'tape',kind:'tool',name:'Trena',x:-1.31,y:.968,z:3.40,w:.12,h:.07,d:.10,c:'#daa942'},
 {id:'pencil',kind:'tool',name:'Lápis',x:-1.25,y:.947,z:3.62,w:.028,h:.028,d:.18,c:'#e3b84d'},
 {id:'drill',kind:'tool',name:'Furadeira',x:2.17,y:1.055,z:.25,w:.12,h:.24,d:.25,c:'#c5a03c'}
];
const locations=new Map();
const mdlOrigin={x:1.1,y:.94,z:.38};
function dirty(){physicalRevision++;report=null;renderSteps();lastScene='';}
function stockLoc(s){return locations.get('s'+s.id)||{x:-2.78+stock.indexOf(s)*.032,y:s.h/2000+.10,z:1.60,vertical:true,area:'rack'};}
function pieceLoc(p){return locations.get('p'+p.id)||{x:1.92,y:.946,z:.70,area:'assemble'};}
function objectData(kind,id){return kind==='stock'?stock.find(s=>s.id===id):kind==='piece'?getPiece(id):realTools.find(t=>t.id===id)}
function rectMm(o,loc,kind){let a=kind==='piece'?dims(o):[o.w,o.h];return loc.vertical?{x:loc.x,y:loc.y,z:loc.z,w:.015,h:a[1]/1000,d:a[0]/1000}:{x:loc.x,y:loc.y,z:loc.z,w:a[0]/1000,h:.015,d:a[1]/1000}}
function woodTarget(kind,o){const l=kind==='stock'?stockLoc(o):pieceLoc(o),b=rectMm(o,l,kind);return {...b,kind,id:o.id,loc:l,name:kind==='stock'?'Chapa '+o.w+' × '+o.h+' mm':'Peça '+o.id+' · '+dims(o).join(' × ')+' mm'}}
function layoutSlots(){return model(true).map(o=>({kind:'slot',id:o.i,name:slots[o.i].name,x:mdlOrigin.x+o.x/1000,y:mdlOrigin.y+o.y/1000,z:mdlOrigin.z+o.z/1000,w:o.w/1000,h:o.h/1000,d:o.d/1000}))}
function mountedTargets(){return model(false).map(o=>({...layoutSlots()[o.i],kind:'mounted',id:placed[o.i],slot:o.i,w:o.w/1000,h:o.h/1000,d:o.d/1000}))}
function targets(){
 const list=[];
 for(const t of realTools)if(!(held?.kind==='tool'&&held.id===t.id))list.push(t);
 for(const s of stock)if(!(held?.kind==='stock'&&held.id===s.id))list.push(woodTarget('stock',s));
 for(const p of pieces)if(!placed.includes(p.id)&&!(held?.kind==='piece'&&held.id===p.id))list.push(woodTarget('piece',p));
 list.push(...mountedTargets());
 if(held?.kind==='piece')list.push(...layoutSlots().filter(s=>!placed[s.id]&&(s.id===0||((s.id===1||s.id===2)&&placed[0])||(s.id===3&&placed[1]&&placed[2]))).map(s=>({...s,w:Math.max(s.w,.045),h:Math.max(s.h,.045),d:Math.max(s.d,.045)})));
 list.push({kind:'switch',name:'Interruptor da serra',x:-1.89,y:.69,z:-.045,w:.15,h:.13,d:.11});
 list.push({kind:'inspect',name:'Medir e inspecionar móvel',x:2.50,y:1.10,z:2.47,w:.76,h:.32,d:.12});
 for(const a of workAreas)list.push({...a,kind:'surface',h:.026});
 list.push({kind:'floor',name:'Chão',x:0,y:-.015,z:0,w:6.9,h:.03,d:8.9});
 return list;
}
function rayAt(x,y){
 const a=(x-width/2)/F,b=(height/2-y)/F,c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),dy=b*cp+sp,zz=cp-b*sp,dx=a*c+zz*s,dz=-a*s+zz*c,l=Math.hypot(dx,dy,dz);
 return {o:[cam.x,cam.y,cam.z],d:[dx/l,dy/l,dz/l]};
}
function intersect(ray,b){let lo=0,hi=REACH;const loB=[b.x-b.w/2,b.y-b.h/2,b.z-b.d/2],hiB=[b.x+b.w/2,b.y+b.h/2,b.z+b.d/2];
 for(let i=0;i<3;i++){const d=ray.d[i],o=ray.o[i];if(Math.abs(d)<1e-8){if(o<loB[i]||o>hiB[i])return null;continue}let x=(loB[i]-o)/d,y=(hiB[i]-o)/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return null}
 return lo>0?{t:lo,p:ray.o.map((v,i)=>v+ray.d[i]*lo)}:null
}
function pickAt(x,y){if(!F)return null;const ray=rayAt(x,y);let found=null;
 for(const b of targets()){if((b.kind==='surface'||b.kind==='floor')&&!held)continue;const hit=intersect(ray,b);if(hit&&(!found||hit.t<found.t))found={...b,...hit}}
 // A peça fina é selecionada por sua geometria real; uma margem pequena
 // facilita tocar ferramentas de mão em telas menores.
 if(!found&&!held){for(const b of targets().filter(a=>a.kind==='tool')){const hit=intersect(ray,{...b,w:b.w+.045,h:b.h+.045,d:b.d+.045});if(hit&&(!found||hit.t<found.t))found={...b,...hit}}}
 return found
}
function mmAt(target,p){const o=objectData(target.kind,target.id),a=target.kind==='piece'?dims(o):[o.w,o.h];return [clamp(Math.round((p[0]-(target.x-target.w/2))*200)/.2,0,a[0]),clamp(Math.round((p[2]-(target.z-target.d/2))*200)/.2,0,a[1])]}
function pointOn(t,a){return [t.x-t.w/2+a[0]/1000,t.y+t.h/2+.006,t.z-t.d/2+a[1]/1000]}
function hintFor(t){if(!t)return held?'Na mão: '+held.name:'';if(!held)return ['tool','piece','stock','mounted'].includes(t.kind)?'Pegar '+t.name:t.kind==='switch'?'Ligar serra':t.kind==='inspect'?'Inspecionar nicho':t.name;
 if((t.kind==='stock'||t.kind==='piece')&&!t.loc.vertical&&held.kind==='tool'){const [x,z]=mmAt(t,t.p);return held.id==='tape'?(measuring?.id===t.id&&measuring.kind===t.kind?'Trena · '+Math.round(Math.hypot(x-measuring.a[0],z-measuring.a[1]))+' mm':'Trena · '+x+' × '+z+' mm'):held.id==='pencil'?'Marcar · '+x+' × '+z+' mm':'Furar · '+x+' × '+z+' mm'}
 if(t.kind==='slot')return 'Encaixar '+t.name;
 if(t.kind==='surface'||t.kind==='floor')return 'Colocar '+held.name;
 if(t.kind==='mounted'&&held.id==='drill')return 'Furar '+t.name;
 return held.name
}
function pickup(t){
 if(t.kind==='mounted'){placed[t.slot]=null;held={kind:'piece',id:t.id,name:'Peça '+t.id};}
 else held={kind:t.kind,id:t.id,name:t.kind==='tool'?t.name:t.kind==='stock'?'Chapa de MDF':'Peça '+t.id};
 measuring=null;tapeLine=null;dirty()
}
function placeHeld(t){
 if(!held)return;const obj=objectData(held.kind,held.id);if(!obj)return;
 if(t.kind==='slot'&&held.kind==='piece'){
   if(placed[t.id]){toast('Posição ocupada.');return}
   if((t.id===1||t.id===2)&&!placed[0]){toast('Coloque primeiro a base.');return}
   if(t.id===3&&(!placed[1]||!placed[2])){toast('Monte as duas laterais primeiro.');return}
   placed[t.id]=obj.id;held=null;dirty();return
 }
 if(t.kind!=='surface'&&t.kind!=='floor'){toast('Coloque o objeto em uma superfície livre.');return}
 const area=t.kind==='floor'?'floor':t.id;let w,d,h;
 if(held.kind==='tool'){({w,d,h}=obj)}
 else {const a=held.kind==='piece'?dims(obj):[obj.w,obj.h];w=a[0]/1000;d=a[1]/1000;h=.015}
 if(w>t.w||d>t.d){toast('A peça não cabe nessa superfície.');return}
 let x=clamp(t.p[0],t.x-t.w/2+w/2,t.x+t.w/2-w/2),z=clamp(t.p[2],t.z-t.d/2+d/2,t.z+t.d/2-d/2);
 if(held.kind==='stock'&&['mark','saw'].includes(area)){x=t.x;z=t.z}
 // Evita colocar objetos em cima de outros objetos ou de um nicho montado.
 const overlaps=targets().some(b=>['stock','piece','tool','mounted'].includes(b.kind)&&Math.abs(b.x-x)<(b.w+w)/2-.006&&Math.abs(b.z-z)<(b.d+d)/2-.006&&Math.abs(b.y-(t.y+h/2))<(b.h+h)/2+.04);
 if(overlaps){toast('Espaço ocupado. Escolha outra posição.');return}
 if(held.kind==='tool'){Object.assign(obj,{x,y:(area==='floor'?0:t.y)+h/2+.006,z})}
 else locations.set((held.kind==='stock'?'s':'p')+obj.id,{x,y:(area==='floor'?0:t.y)+h/2+.006,z,area,vertical:false});
 held=null;measuring=null;tapeLine=null;dirty()
}
function stateFor(t){const k=(t.kind==='stock'?'s':'p')+t.id;if(!workState.has(k))workState.set(k,{mx:null,mz:null,holes:[]});return workState.get(k)}
function useTool(t){toolMotion={start:performance.now(),duration:held.id==='drill'?480:220};
 if(t.kind==='mounted'&&held.id==='drill'){let o=getPiece(t.id),a=dims(o),st=stateFor({kind:'piece',id:o.id});let x=t.slot===1||t.slot===2?clamp(Math.round((t.p[1]-t.y+t.h/2)*1000),0,a[0]):clamp(Math.round((t.p[0]-t.x+t.w/2)*1000),0,a[0]),z=clamp(Math.round((t.p[2]-t.z+t.d/2)*1000),0,a[1]);if(x<5||z<5||x>a[0]-5||z>a[1]-5){toast('O furo está muito perto da borda.');return}st.holes.push([x,z]);dirty();toast('Furo realizado');return}
 if(!['stock','piece'].includes(t.kind)||t.loc.vertical){placeHeld(t);return}
 const a=mmAt(t,t.p),st=stateFor(t);
 if(held.id==='tape'){
  if(!measuring||measuring.id!==t.id||measuring.kind!==t.kind){measuring={id:t.id,kind:t.kind,a};tapeLine={id:t.id,kind:t.kind,a,b:a};toast('Trena posicionada em '+a.join(' × ')+' mm.')}
  else {const n=Math.round(Math.hypot(a[0]-measuring.a[0],a[1]-measuring.a[1]));tapeLine={id:t.id,kind:t.kind,a:measuring.a,b:a};measuring=null;measured=true;toast('Medição: '+n+' mm');}
 }else if(held.id==='pencil'){
  if(st.mx===null||st.mz!==null){st.mx=a[0];st.mz=null;toast('Linha de comprimento: '+st.mx+' mm')}
  else {st.mz=a[1];toast('Marcações: '+st.mx+' × '+st.mz+' mm')}
 }else if(held.id==='drill'){
  const obj=objectData(t.kind,t.id),sz=t.kind==='piece'?dims(obj):[obj.w,obj.h];if(a[0]<5||a[1]<5||a[0]>sz[0]-5||a[1]>sz[1]-5){toast('O furo está muito perto da borda.');return}
  if(st.holes.some(([x,z])=>Math.hypot(x-a[0],z-a[1])<5)){toast('Já existe um furo nesse ponto.');return}
  st.holes.push(a);toast('Furo realizado em '+a.join(' × ')+' mm')
 }
 dirty()
}
function sceneCut(){
 if(held){toast('Deixe as mãos livres para operar a serra.');return}
 const s=stock.find(o=>stockLoc(o).area==='saw');
 if(!s){toast('Coloque uma chapa marcada sobre a serra.');return}
 const st=workState.get('s'+s.id);
 if(!measured||!st||st.mx===null||st.mz===null){toast('A chapa precisa ser medida e marcada com o lápis.');return}
 if(pieces.some(p=>!placed.includes(p.id)&&pieceLoc(p).area==='saw')){toast('Retire a peça cortada da mesa primeiro.');return}
 if(st.mx<20||st.mz<20||st.mx>s.w||st.mz>s.h||(s.w-st.mx>0&&s.w-st.mx<3)||(s.h-st.mz>0&&s.h-st.mz<3)){toast('Marcações fora da chapa.');return}
 // Corte dimensionado: a geometria original desconta a espessura da lâmina.
 toolMotion={start:performance.now(),duration:380};const prev=pieces.length,loc=stockLoc(s);stockId=s.id;cutW=st.mx;cutH=st.mz;cut(true);
 if(pieces.length===prev)return;
 const p=pieces.at(-1);locations.delete('s'+s.id);locations.set('p'+p.id,{x:loc.x,y:loc.y,z:loc.z,area:'saw',vertical:false});workState.set('p'+p.id,{mx:null,mz:null,holes:st.holes.filter(([x,z])=>x<=p.w&&z<=p.h)});dirty()
}
function perform(t){if(!t)return false;
 if(t.kind==='switch'){sceneCut();return true}
 if(t.kind==='inspect'&&!held){evaluate();showInspection();return true}
 if(!held){if(['tool','stock','piece','mounted'].includes(t.kind))pickup(t);return true}
 if(held.kind==='tool'&&['stock','piece','mounted'].includes(t.kind)){useTool(t);return true}
 else if(['surface','floor','slot'].includes(t.kind)){placeHeld(t);return true}
 toast('Mão ocupada. Coloque o objeto primeiro.');return true
}
function showInspection(){releasePointer();clearInputs();$('tools').hidden=false;document.body.classList.add('panel-open');$('panel').innerHTML='<h2>Inspeção final</h2><div class="compare"><div><canvas id="ref" width="260" height="220"></canvas><small>Projeto</small></div><div><canvas id="actual" width="260" height="220"></canvas><small>Sua peça</small></div></div>'+report.html+'<div class="metric">Furos realizados: '+pieces.reduce((n,p)=>n+(workState.get('p'+p.id)?.holes.length||0),0)+'</div>';drawIso($('ref'),true,false);drawIso($('actual'),false,false)}
function meshTool(out,t,x=t.x,y=t.y,z=t.z){
 if(t.id==='tape'){
  bevel(out,x,y,z,.12,.078,.108,'#d7a52d',.023);bevel(out,x,y,z,.123,.059,.112,'#363d36',.016);bevel(out,x,y+.014,z,.108,.050,.100,'#e0b448',.018);
  tube(out,[x+.061,y,z],[x+.066,y,z],.027,.027,'#e2bc53',18);bevel(out,x,y+.045,z+.018,.046,.012,.035,'#383d35',.005);bevel(out,x,y,z-.056,.047,.017,.008,'#a0a8a0',.002,'metal')
 }
 if(t.id==='pencil'){
  tube(out,[x,y,z-.071],[x,y,z+.075],.010,.010,'#d3a438',6);tube(out,[x,y,z-.071],[x,y,z-.094],.010,.0026,'#dab990',8);tube(out,[x,y,z-.094],[x,y,z-.103],.0026,.0006,'#353a35',8);tube(out,[x,y,z+.075],[x,y,z+.086],.010,.010,'#b5b4aa',12,'metal');tube(out,[x,y,z+.086],[x,y,z+.10],.010,.009,'#d27e73',12)
 }
 if(t.id==='drill'){
  bevel(out,x,y+.066,z+.008,.112,.10,.172,'#d9ab35',.032);tube(out,[x,y+.066,z+.090],[x,y+.066,z+.108],.047,.044,'#394039',24);ellipsoid(out,x,y+.066,z+.108,.043,.043,.018,'#394039',24,12);
  tube(out,[x,y+.066,z-.080],[x,y+.066,z-.125],.046,.038,'#333b35',18);tube(out,[x,y+.066,z-.125],[x,y+.066,z-.158],.037,.022,'#62665e',16,'metal');
  tube(out,[x,y+.066,z-.158],[x,y+.066,z-.235],.009,.005,'#aeb5b0',10,'metal');
  for(let j=0;j<4;j++)tube(out,[x,y+.066,z-.168-j*.014],[x,y+.066,z-.172-j*.014],.010,.009,'#585f5b',8,'metal');
  capsule(out,[x,y+.035,z+.040],[x,y-.083,z+.065],.036,.035,'#353f37',10,'matte');
  bevel(out,x,y-.10,z+.050,.133,.046,.145,'#313a33',.013);bevel(out,x,y-.077,z+.050,.122,.017,.133,'#cb9d32',.005);
  bevel(out,x,y+.005,z+.005,.032,.043,.025,'#b84732',.008);
  for(let j=0;j<5;j++)bevel(out,x+.055,y+.087,z+.037+j*.014,.004,.013,.006,'#46483e',.001);
 }
}
function worldObjects(out){
 for(const t of realTools)if(!(held?.kind==='tool'&&held.id===t.id))meshTool(out,t);
 for(const s of stock){if(held?.kind==='stock'&&held.id===s.id)continue;const t=woodTarget('stock',s);box(out,t.x,t.y,t.z,t.w,t.h,t.d,'#c69e6d','mdf');woodMarks(out,t);}
 for(const p of pieces){if(placed.includes(p.id)||(held?.kind==='piece'&&held.id===p.id))continue;const t=woodTarget('piece',p);box(out,t.x,t.y,t.z,t.w,t.h,t.d,'#c99d64','mdf');woodMarks(out,t);}
 for(const t of mountedTargets()){box(out,t.x,t.y,t.z,t.w,t.h,t.d,'#bc915d','mdf');const st=workState.get('p'+t.id),a=dims(getPiece(t.id));for(const h of st?.holes||[]){if(t.slot===1||t.slot===2)box(out,t.x+(t.slot===1?-.009:.009),t.y-t.h/2+h[0]/1000,t.z-t.d/2+h[1]/1000,.002,.009,.009,'#302b23');else box(out,t.x-t.w/2+h[0]/1000,t.y+t.h/2+.001,t.z-t.d/2+h[1]/1000,.009,.002,.009,'#302b23')}}
}
function woodMarks(out,t){if(t.loc.vertical)return;const st=workState.get((t.kind==='stock'?'s':'p')+t.id),y=t.y+t.h/2+.001;
 if(st?.mx!==null&&st?.mx!==undefined){const x=t.x-t.w/2+st.mx/1000;box(out,x,y,t.z,.002,.002,t.d,'#493c2b')}
 if(st?.mz!==null&&st?.mz!==undefined){const z=t.z-t.d/2+st.mz/1000;box(out,t.x,y,z,t.w,.002,.002,'#493c2b')}
 for(const a of st?.holes||[]){const p=pointOn(t,a);tube(out,[p[0],y-.001,p[2]],[p[0],y+.001,p[2]],.0045,.0045,'#30271e',12)}
}
function outline(t,color='#b8e5a5',opacity=1){let p=vertices(t.x,t.y,t.z,t.w,t.h,t.d).map(transform);if(p.some(v=>v[2]<.06))return;const q=p.map(project);ctx.save();ctx.globalAlpha=opacity;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1.2,width/900);for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]){ctx.beginPath();ctx.moveTo(...q[a]);ctx.lineTo(...q[b]);ctx.stroke()}ctx.restore()}
function lineOn(a,b,color,weight){const x=transform(a),y=transform(b);if(x[2]<.06||y[2]<.06)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();ctx.moveTo(...project(x));ctx.lineTo(...project(y));ctx.stroke();ctx.restore()}
function drawPhysicalUI(gpu=false){
 if(boardView){aimPhysical=null;return}
 aimPhysical=pickAt(width/2,height/2);
 if(held?.kind==='piece')for(const p of layoutSlots().filter(a=>!placed[a.id])){if((p.id===1||p.id===2)&&!placed[0])continue;if(p.id===3&&(!placed[1]||!placed[2]))continue;outline(p,'#87d7ab',.5)}
 if(!gpu&&aimPhysical&&aimPhysical.kind!=='surface'&&aimPhysical.kind!=='floor')outline(aimPhysical,'#e0e9ad',.9);
 if(tapeLine){const t=targets().find(t=>t.kind===tapeLine.kind&&t.id===tapeLine.id);if(t&&!t.loc.vertical){const end=measuring&&aimPhysical?.id===t.id&&aimPhysical?.kind===t.kind?mmAt(t,aimPhysical.p):tapeLine.b;lineOn(pointOn(t,tapeLine.a),pointOn(t,end),'#f8d54a',3)}}
 if(aimPhysical&&['stock','piece'].includes(aimPhysical.kind)&&!aimPhysical.loc.vertical&&held?.kind==='tool'){const p=pointOn(aimPhysical,mmAt(aimPhysical,aimPhysical.p));if(held.id==='pencil'){const s=stateFor(aimPhysical);if(s.mx===null||s.mz!==null)lineOn([p[0],p[1],aimPhysical.z-aimPhysical.d/2],[p[0],p[1],aimPhysical.z+aimPhysical.d/2],'#eff0b2',1.5);else lineOn([aimPhysical.x-aimPhysical.w/2,p[1],p[2]],[aimPhysical.x+aimPhysical.w/2,p[1],p[2]],'#eff0b2',1.5)}}
 if($('tools').hidden&&!gpu)drawHand()
}
function handMesh(arr,side,center,grip=false,under=false){
 const [x,y,z]=center,skin='#c58a64',light='#cc916c',crease='#a77555',nail='#dfae8c';
 const P=(a,b,c)=>[x+a*side,y+b,z+c];
 // Rounded forearm, a fabric cuff, tapered wrist, palm and four articulated fingers.
 tube(arr,P(.09,-.13,-.29),P(.023,-.025,-.095),.073,.054,'#3b4c45',24,'matte',.83);
 tube(arr,P(.025,-.027,-.105),P(.014,-.017,-.065),.054,.048,'#52645a',24,'matte',.84);
 capsule(arr,P(.014,-.018,-.074),P(0,0,-.034),.041,.047,skin,10,'skin');
 ellipsoid(arr,...P(0,0,0),.052,.030,.066,skin,24,12,'skin');
 if(!grip){
  const lengths=[.065,.085,.080,.061];
  for(let i=0;i<4;i++){const fx=-.039+i*.025,ln=lengths[i],a=P(fx,.002,.045),b=P(fx,.008,.045+ln*.43),c=P(fx+(.001*i),-.006,.045+ln*.70),d=P(fx+(.001*i),-.014,.045+ln);
   capsule(arr,a,b,.013,.012,light,9,'skin');capsule(arr,b,c,.012,.0105,skin,9,'skin');capsule(arr,c,d,.0105,.0088,light,9,'skin');ellipsoid(arr,...P(fx+.001*i,-.004,.035+ln),.0074,.0022,.012,nail,8,4,'skin')
  }
  capsule(arr,P(-.040,-.003,-.018),P(-.069,.001,.015),.019,.016,skin,10,'skin');capsule(arr,P(-.069,.001,.015),P(-.073,-.006,.043),.016,.012,light,9,'skin')
 }else{
  // Each finger curls around the object, with a thumb opposing the grip.
  for(let i=0;i<4;i++){const fx=-.037+i*.024,ln=[.041,.052,.050,.039][i];const a=P(fx,under?.010:0,.039),b=P(fx,.027,.045+ln*.42),c=P(fx,.058,.040+ln*.28),d=P(fx,.062,.025);
   capsule(arr,a,b,.013,.0125,light,9,'skin');capsule(arr,b,c,.0125,.011,skin,9,'skin');capsule(arr,c,d,.011,.009,light,9,'skin');ellipsoid(arr,...P(fx,.072,.029),.0075,.0025,.011,nail,8,4,'skin')
  }
  capsule(arr,P(-.041,-.004,-.015),P(-.065,.031,.012),.020,.015,skin,10,'skin');capsule(arr,P(-.065,.031,.012),P(-.042,.052,.029),.015,.012,light,9,'skin')
 }
}
function handObjects(){
 const phase=toolMotion?clamp((performance.now()-toolMotion.start)/toolMotion.duration,0,1):1,thrust=phase<1?Math.sin(Math.PI*phase)*.037:0;
 const z=.66+thrust,spread=width/F*.265*z,low=-height/F*.34*z,arr=[],panelHeld=held&&held.kind!=='tool',support=panelHeld||held?.id==='drill'||held?.id==='tape';
 // Two camera-space hands; left hand supports large boards and two-handed tools.
 if(panelHeld){
  const obj=objectData(held.kind,held.id),a=held.kind==='piece'?dims(obj):[obj.w,obj.h],w=Math.min(width/F*.48*z,Math.max(.20,a[0]/1700)),d=Math.min(.31,Math.max(.14,a[1]/1800)),yy=low+.105,zz=z+.09;
  box(arr,0,yy,zz,w,.018,d,'#c69b64','mdf');
  handMesh(arr,-1,[-w*.42,yy-.028,zz-.035],true,true);handMesh(arr,1,[w*.42,yy-.028,zz-.035],true,true)
 }else{
  const handX=spread,hy=low+thrust*.48;
  handMesh(arr,1,[handX,hy,z],!!held);handMesh(arr,-1,support?[handX-.17,hy+.055,z+.15]:[-spread,low-.02,z],support);
  if(held?.kind==='tool'){const t=realTools.find(t=>t.id===held.id),tz=z+.095,start=arr.length,tx=held.id==='drill'?handX-.055:handX-.01;meshTool(arr,t,tx,hy+.088,tz);
   for(let i=start;i<arr.length;i++){const o=arr[i];if(o.v)o.v=o.v.map(p=>[p[0],p[1],2*tz-p[2]]);else o.z=2*tz-o.z;}
  }
 }
 return arr;
}
function drawHand(){const arr=handObjects();const list=arr.flatMap(o=>geometryFaces(o,true,3));list.sort((a,b)=>b.z-a.z);for(const f of list)drawFace(f);
}
try{if(typeof createWorkshopRenderer==='function'&&$('gpu'))workshopRenderer=createWorkshopRenderer($('gpu'));}catch(e){console.warn('WebGL não disponível',e);}
woodTexture=makeMaterialTexture('wood');mdfTexture=makeMaterialTexture('mdf');document.body.classList.add('physical-mode');renderAll();requestAnimationFrame(tick);

