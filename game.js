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
if(blue){ctx.strokeStyle='#dfecdb';ctx.fillStyle='#dfecdb';ctx.font='19px monospace';ctx.lineWidth=1.2;function dim(a,b,text,dx=0,dy=0){a=proj(a);b=proj(b);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();const vx=b[0]-a[0],vy=b[1]-a[1],l=Math.hypot(vx,vy),ux=-vy/l*7,uy=vx/l*7;for(const p of [a,b]){ctx.beginPath();ctx.moveTo(p[0]-ux,p[1]-uy);ctx.lineTo(p[0]+ux,p[1]+uy);ctx.stroke()}ctx.textAlign='center';ctx.fillText(text,(a[0]+b[0])/2+dx,(a[1]+b[1])/2+dy)}dim([-200,-30,-125],[200,-30,-125],'400',0,23);dim([-235,0,-125],[-235,300,-125],'300',-22,5);dim([215,320,-125],[215,320,125],'250',15,-10);ctx.font='15px monospace';ctx.textAlign='left';ctx.fillText('MDF 15 mm',14,22)}}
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

const world=$('world'),ctx=world.getContext('2d'),staticBoxes=[];function box(arr,x,y,z,w,h,d,c){arr.push({x,y,z,w,h,d,c})}
const B=(...a)=>box(staticBoxes,...a);
B(0,-.075,0,7,.15,9,'#777a73');B(0,1.65,4.4,7,3.3,.16,'#b0b4a8');B(-3.5,1.65,0,.13,3.3,9,'#9ca59b');B(3.5,1.65,0,.13,3.3,9,'#929a92');B(0,3.32,0,7,.08,9,'#b0b6ac');
for(let i=-3;i<=3;i++) B(i+.48,.003,0,.014,.007,9,'#5d625d');for(let i=-4;i<=4;i++)B(0,.004,i,7,.007,.014,'#5d625d');
function bench(x,z,w,d){B(x,.87,z,w,.12,d,'#a87948');B(x,.75,z,w-.12,.12,d-.13,'#755033');for(let dx of [-1,1])for(let dz of [-1,1])B(x+dx*(w/2-.13),.41,z+dz*(d/2-.15),.12,.82,.12,'#37433e');B(x,.2,z,w-.2,.08,d-.2,'#795a3c')}
bench(-1.6,-.7,1.75,1.16);bench(1.35,.5,2.2,1.4);bench(2.5,2.55,1.35,.85);bench(-.4,3.65,2.15,1.05);
B(-1.6,.99,-.7,1.25,.11,.82,'#54625e');B(-1.6,1.05,-.7,1.25,.025,.82,'#aab4b0');B(-1.55,1.07,-.7,.035,.025,.58,'#654627');for(let q=0;q<8;q++)B(-1.55,1.075,-.94+q*.068,.075,.025,.036,'#dddcd2');B(-1.23,1.14,-.68,.06,.15,.78,'#c1a25e');B(-2.12,1.05,-.25,.12,.16,.12,'#d1a35a');B(-1.8,.69,-.07,.36,.15,.04,'#3d5346');B(-1.89,.69,-.045,.09,.07,.03,'#963e31');
B(-2.75,.1,1.6,.8,.15,1.55,'#494d43');B(-2.48,.53,1.6,.025,1.05,1.6,'#636b5c');
B(-.4,2.1,4.18,2.82,1.76,.115,'#695744');B(-.4,2.1,4.115,2.68,1.62,.018,'#173e35');
B(-.4,2.945,4.095,2.82,.06,.09,'#98784f');B(-.4,1.255,4.095,2.82,.06,.09,'#98784f');B(-1.78,2.1,4.095,.06,1.76,.09,'#98784f');B(.98,2.1,4.095,.06,1.76,.09,'#98784f');

for(let i=0;i<4;i++){B(1.9,1.2+i*.53,4.14,1.5,.06,.48,'#97704c');B(1.24,1.98,4.14,.075,2,.48,'#43554a');B(2.57,1.98,4.14,.075,2,.48,'#43554a');for(let j=0;j<3;j++)B(1.46+j*.38,1.36+i*.53,4.14,.29,.25,.36,['#8b9a8b','#ba9260','#646e62'][(i+j)%3])}
B(2.5,1.08,2.52,.75,.32,.09,'#343f39');B(2.5,1.085,2.465,.68,.25,.01,'#9bb6a1');B(2.5,1.24,2.58,.08,.08,.14,'#3f4d44');
for(let i of [-2,0,2]){B(i,3.16,0,.18,.1,3.8,'#47504b');B(i,3.099,0,.12,.028,3.62,'#f4e8bb')}
B(3.39,2.1,-.5,.07,1.15,2.35,'#b5c7bf');B(3.34,2.1,-.5,.018,1.02,2.14,'#839f9d');B(3.32,2.1,-.5,.035,1.14,.05,'#c3c5b7');B(3.32,2.1,-.5,.035,.05,2.3,'#c3c5b7');
let width=0,height=0,F=0;
function transform(p){let dx=p[0]-cam.x,dy=p[1]-cam.y,dz=p[2]-cam.z;const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),xx=dx*c-dz*s,zz=dx*s+dz*c;const cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);return [xx,dy*cp-zz*sp,dy*sp+zz*cp]}
function project(p){return [width/2+p[0]*F/p[2],height/2-p[1]*F/p[2]]}
function clipNear(poly){let out=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],av=a[2]>.06,bv=b[2]>.06;if(av)out.push(a);if(av!==bv){let t=(.06-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.06])}}return out}
function drawScene(){const rect=world.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);if(width!==Math.round(rect.width*dpr)||height!==Math.round(rect.height*dpr)){width=world.width=Math.round(rect.width*dpr);height=world.height=Math.round(rect.height*dpr);F=Math.min(height*.87,width*.95);if(boardView)positionBoardCamera()}if(!width||!height)return;const grad=ctx.createLinearGradient(0,0,0,height);grad.addColorStop(0,'#81938d');grad.addColorStop(1,'#555e55');ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
const dyn=[];worldObjects(dyn);
let list=[];for(let [oi,o] of staticBoxes.concat(dyn).entries()){let vs=vertices(o.x,o.y,o.z,o.w,o.h,o.d).map(transform);for(let i=0;i<6;i++){let ps=faces[i].map(j=>vs[j]);let a=ps[0],b=ps[1],c=ps[2];let u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(n[0]*a[0]+n[1]*a[1]+n[2]*a[2]>=0)continue;let clipped=clipNear(ps);if(clipped.length<3)continue;let ds=ps.reduce((s,p)=>s+p[2],0)/4;list.push({pts:clipped.map(project),z:ds,layer:oi<5?0:oi<21?1:2,c:shade(o.c,[.84,.69,.72,.93,.55,1.1][i])})}}
const corners=[boardPoint(0,0),boardPoint(1,0),boardPoint(1,1),boardPoint(0,1)];boardScreen=cam.z<boardPlane.z&&corners.every(p=>p[2]>.06)?corners.map(project):null;
if(boardScreen)list.push({board:true,z:corners.reduce((n,p)=>n+p[2],0)/4-.01,layer:2});
list.sort((a,b)=>a.layer-b.layer||b.z-a.z);for(const f of list){if(f.board)textureBoard();else poly(ctx,f.pts,f.c,'#00000018');}
drawPhysicalUI();hitStation=boardHit(width/2,height/2)?boardStation:null;
$('aim').textContent=boardView?(touchMode?'Toque no quadro para voltar':'Esc · Voltar à oficina'):aimPhysical?hintFor(aimPhysical):hitStation?'Quadro do projeto':held?'Na mão: '+held.name:'';}
function Btemp(a,...args){box(a,...args)}
let last=performance.now(),lastScene='';function tick(now){let dt=Math.min(.05,(now-last)/1000);last=now;let dx=touchMode?axisX:(keys.d?1:0)-(keys.a?1:0),dz=touchMode?axisZ:(keys.w?1:0)-(keys.s?1:0);if((dx||dz)&&!boardView&&$('tools').hidden&&!menuOpen){if(overview){overview=false;cam.y=1.62;cam.pitch=-.13;$('camera').title='Visão geral'}const l=Math.max(1,Math.hypot(dx,dz));const nx=clamp(cam.x+(dx*Math.cos(cam.yaw)+dz*Math.sin(cam.yaw))*dt*1.9/l,-3.22,3.22),nz=clamp(cam.z+(-dx*Math.sin(cam.yaw)+dz*Math.cos(cam.yaw))*dt*1.9/l,-4.25,4.1); const blocked=(x,z)=>[[-1.6,-.7,1.75,1.16],[1.35,.5,2.2,1.4],[2.5,2.55,1.35,.85],[-.4,3.65,2.15,1.05],[-2.75,1.6,.8,1.55],[1.9,4.14,1.5,.48]].some(([a,b,w,d])=>Math.abs(x-a)<w/2+.18&&Math.abs(z-b)<d/2+.18);if(!blocked(nx,cam.z))cam.x=nx;if(!blocked(cam.x,nz))cam.z=nz}const rect=world.getBoundingClientRect(),signature=[cam.x,cam.y,cam.z,cam.yaw,cam.pitch,rect.width,rect.height,devicePixelRatio,boardRevision,physicalRevision,toolMotion&&now<toolMotion.start+toolMotion.duration?Math.floor(now/16):0,mode,boardView].join('|');if(signature!==lastScene){lastScene=signature;drawScene()}requestAnimationFrame(tick)}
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
 if(t.id==='tape'){box(out,x,y,z,.12,.07,.10,'#d9a83d');box(out,x+.053,y,z,.02,.065,.09,'#343731');box(out,x,y+.038,z,.075,.007,.037,'#4d5148')}
 if(t.id==='pencil'){box(out,x,y,z,.019,.019,.16,'#d6ab35');box(out,x,y,z-.087,.013,.013,.018,'#d2b38b');box(out,x,y,z-.098,.006,.006,.012,'#393b34');box(out,x,y,z+.085,.019,.019,.02,'#d47c78')}
 if(t.id==='drill'){box(out,x,y+.065,z,.11,.095,.20,'#d8aa39');box(out,x,y-.025,z+.045,.07,.13,.07,'#42443d');box(out,x,y-.102,z+.045,.13,.03,.14,'#343d37');box(out,x,y+.065,z-.12,.076,.072,.06,'#333c38');box(out,x,y+.065,z-.18,.018,.018,.075,'#a6aaa5')}
}
function worldObjects(out){
 for(const t of realTools)if(!(held?.kind==='tool'&&held.id===t.id))meshTool(out,t);
 for(const s of stock){if(held?.kind==='stock'&&held.id===s.id)continue;const t=woodTarget('stock',s);box(out,t.x,t.y,t.z,t.w,t.h,t.d,'#c69e6d');woodMarks(out,t);}
 for(const p of pieces){if(placed.includes(p.id)||(held?.kind==='piece'&&held.id===p.id))continue;const t=woodTarget('piece',p);box(out,t.x,t.y,t.z,t.w,t.h,t.d,'#c99d64');woodMarks(out,t);}
 for(const t of mountedTargets()){box(out,t.x,t.y,t.z,t.w,t.h,t.d,'#bc915d');const st=workState.get('p'+t.id),a=dims(getPiece(t.id));for(const h of st?.holes||[]){if(t.slot===1||t.slot===2)box(out,t.x+(t.slot===1?-.009:.009),t.y-t.h/2+h[0]/1000,t.z-t.d/2+h[1]/1000,.002,.009,.009,'#302b23');else box(out,t.x-t.w/2+h[0]/1000,t.y+t.h/2+.001,t.z-t.d/2+h[1]/1000,.009,.002,.009,'#302b23')}}
}
function woodMarks(out,t){if(t.loc.vertical)return;const st=workState.get((t.kind==='stock'?'s':'p')+t.id),y=t.y+t.h/2+.001;
 if(st?.mx!==null&&st?.mx!==undefined){const x=t.x-t.w/2+st.mx/1000;box(out,x,y,t.z,.002,.002,t.d,'#493c2b')}
 if(st?.mz!==null&&st?.mz!==undefined){const z=t.z-t.d/2+st.mz/1000;box(out,t.x,y,z,t.w,.002,.002,'#493c2b')}
 for(const a of st?.holes||[]){const p=pointOn(t,a);box(out,p[0],y,p[2],.009,.002,.009,'#372c20')}
}
function outline(t,color='#b8e5a5',opacity=1){let p=vertices(t.x,t.y,t.z,t.w,t.h,t.d).map(transform);if(p.some(v=>v[2]<.06))return;const q=p.map(project);ctx.save();ctx.globalAlpha=opacity;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1.2,width/900);for(const [a,b] of [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]]){ctx.beginPath();ctx.moveTo(...q[a]);ctx.lineTo(...q[b]);ctx.stroke()}ctx.restore()}
function lineOn(a,b,color,weight){const x=transform(a),y=transform(b);if(x[2]<.06||y[2]<.06)return;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();ctx.moveTo(...project(x));ctx.lineTo(...project(y));ctx.stroke();ctx.restore()}
function drawPhysicalUI(){
 if(boardView){aimPhysical=null;return}
 aimPhysical=pickAt(width/2,height/2);
 if(held?.kind==='piece')for(const p of layoutSlots().filter(a=>!placed[a.id])){if((p.id===1||p.id===2)&&!placed[0])continue;if(p.id===3&&(!placed[1]||!placed[2]))continue;outline(p,'#87d7ab',.5)}
 if(aimPhysical&&aimPhysical.kind!=='surface'&&aimPhysical.kind!=='floor')outline(aimPhysical,'#e0e9ad',.9);
 if(tapeLine){const t=targets().find(t=>t.kind===tapeLine.kind&&t.id===tapeLine.id);if(t&&!t.loc.vertical){const end=measuring&&aimPhysical?.id===t.id&&aimPhysical?.kind===t.kind?mmAt(t,aimPhysical.p):tapeLine.b;lineOn(pointOn(t,tapeLine.a),pointOn(t,end),'#f8d54a',3)}}
 if(aimPhysical&&['stock','piece'].includes(aimPhysical.kind)&&!aimPhysical.loc.vertical&&held?.kind==='tool'){const p=pointOn(aimPhysical,mmAt(aimPhysical,aimPhysical.p));if(held.id==='pencil'){const s=stateFor(aimPhysical);if(s.mx===null||s.mz!==null)lineOn([p[0],p[1],aimPhysical.z-aimPhysical.d/2],[p[0],p[1],aimPhysical.z+aimPhysical.d/2],'#eff0b2',1.5);else lineOn([aimPhysical.x-aimPhysical.w/2,p[1],p[2]],[aimPhysical.x+aimPhysical.w/2,p[1],p[2]],'#eff0b2',1.5)}}
 if($('tools').hidden)drawHand()
}
function drawHand(){
 const phase=toolMotion?clamp((performance.now()-toolMotion.start)/toolMotion.duration,0,1):1,thrust=phase<1?Math.sin(Math.PI*phase)*.035:0;const z=.62+thrust,x=width/F*.31*z,y=-height/F*.31*z+thrust*.6,arr=[];
 // Modelo de primeira pessoa em espaço da câmera, sem atravessar o cenário.
 box(arr,x+.06,y-.07,.43,.115,.12,.34,'#394c40');
 box(arr,x+.018,y-.018,z-.07,.095,.09,.15,'#b67d58');
 box(arr,x,y+.027,z,.095,.085,.12,'#d29b71');
 for(let i=0;i<4;i++)box(arr,x-.04+i*.024,y+.055,z+.04,.022,.048,.08,'#d39a6e');
 box(arr,x-.06,y+.004,z+.02,.038,.07,.08,'#c69068');
 if(held){if(held.kind==='tool'){const t=realTools.find(t=>t.id===held.id);const tz=z+.08,start=arr.length;meshTool(arr,t,x-.06,y+.10,tz);for(let i=start;i<arr.length;i++)arr[i].z=2*tz-arr[i].z}else {const obj=objectData(held.kind,held.id);if(obj){const a=held.kind==='piece'?dims(obj):[obj.w,obj.h];box(arr,x-.17,y+.09,z+.17,Math.min(.40,a[0]/1800),.018,Math.min(.28,a[1]/1800),'#c69963')}}}
 const list=[];for(const o of arr){const v=vertices(o.x,o.y,o.z,o.w,o.h,o.d);for(let i=0;i<6;i++){const p=faces[i].map(j=>v[j]);if(p.some(q=>q[2]<=.06))continue;list.push({p:p.map(project),z:p.reduce((s,q)=>s+q[2],0)/4,c:shade(o.c,[.86,.78,.74,.92,.65,1.12][i])})}}
 list.sort((a,b)=>b.z-a.z);for(const f of list)poly(ctx,f.p,f.c,'#311c0e18')
}

document.body.classList.add('physical-mode');renderAll();requestAnimationFrame(tick);

