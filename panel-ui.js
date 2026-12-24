'use strict';
(() => {
 const byId=id=>document.getElementById(id),dialog=byId('panel-dialog'),form=byId('panel-form'),error=byId('panel-error');
 const width=byId('panel-width'),length=byId('panel-length'),thickness=byId('panel-thickness'),finish=byId('panel-finish');
 const read=()=>({width:width.valueAsNumber,length:length.valueAsNumber,thickness:thickness.valueAsNumber,finish:finish.value});
 const format=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3,minimumFractionDigits:2});
 function mass(){const s=read();byId('panel-mass').textContent=[s.width,s.length,s.thickness].every(x=>Number.isFinite(x)&&x>0)?'Massa estimada: '+format.format(s.width*s.length*s.thickness*1e-9*MDF_DENSITY)+' kg · densidade '+MDF_DENSITY+' kg/m³':'';}
 function open(){const b=sandbox.active;if(!b)return;clearInput();if(document.pointerLockElement===canvas)document.exitPointerLock?.();
  width.value=b.spec.width;length.value=b.spec.length;thickness.value=b.spec.thickness;finish.value=b.spec.finish;error.hidden=true;mass();dialog.showModal();}
 function apply(create){if(!form.reportValidity())return;try{create?sandbox.addPanel(read()):sandbox.editPanel(read());dialog.close();}catch(e){error.textContent=e.message;error.hidden=false;}}
 byId('panel-info').addEventListener('click',open);byId('panel-close').addEventListener('click',()=>dialog.close());byId('panel-new').addEventListener('click',()=>apply(true));
 form.addEventListener('submit',e=>{e.preventDefault();apply(false)});form.addEventListener('input',()=>{error.hidden=true;mass();});dialog.addEventListener('close',clearInput);
})();
