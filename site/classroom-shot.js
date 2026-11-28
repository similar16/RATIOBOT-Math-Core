'use strict';
window.openClassroomShot=function(parent,onSave){
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','截图出题');
 dialog.style.cssText='width:min(92vw,720px);max-height:90vh;overflow:auto;border-radius:14px';
 dialog.innerHTML=`<style>.rb-shot canvas:not([hidden]){display:block;max-width:100%;height:auto;max-height:48vh;touch-action:none}.rb-shot [hidden]{display:none!important}.rb-shot output{display:block;margin:.5em 0}</style><fieldset id="shots"><legend>截图出题</legend><p>粘贴截图，或从相册和文件选择。预览上可拖选题目范围。</p><button type="button" id="capture">截取屏幕</button> <button type="button" id="paste">粘贴截图</button> <button type="button" id="choose">选择图片</button><input hidden type="file" accept="image/*" id="picture"><canvas hidden id="preview" aria-label="截图预览，拖动可裁切"></canvas><button hidden type="button" id="restore">恢复整图</button> <button hidden type="button" id="remove">移除图片</button><output id="notice" aria-live="polite"></output></fieldset><button data-save>使用这张截图</button> <button data-cancel>取消</button>`;
 dialog.className='rb-shot';parent.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
 dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
 const $=id=>dialog.querySelector('#'+id), canvas=$('preview'),ctx=canvas.getContext('2d'), notice=$('notice');
 let source=null, region=null, start=null,busy=false;
 function draw(){
  canvas.hidden=$('remove').hidden=!source;$('restore').hidden=!region;
  if(!source)return;
  const r=region||[0,0,source.width,source.height],scale=Math.min(1,1200/r[2]);
  canvas.width=Math.max(1,Math.round(r[2]*scale));canvas.height=Math.max(1,Math.round(r[3]*scale));
  ctx.drawImage(source,...r,0,0,canvas.width,canvas.height)
 }
 function clear(){source=null;region=null;start=null;$('picture').value='';notice.value='';draw()}
 function accept(image,w,h){if(!w||!h)throw Error('未取得画面，请重试');const c=document.createElement('canvas'),scale=Math.min(1,4096/Math.max(w,h));c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));c.getContext('2d').drawImage(image,0,0,c.width,c.height);source=c;region=null;start=null;notice.value='已取得截图，可拖选范围或直接保存。';draw()}
 async function fromFile(blob){const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();accept(img,img.naturalWidth,img.naturalHeight)}finally{URL.revokeObjectURL(url)}}
 async function run(fn){if(busy)return;busy=true;const submit=dialog.querySelector('[data-save]');submit.disabled=true;try{await fn()}catch{notice.value='未取得图片。可使用系统截图，然后粘贴或选择图片。'}finally{busy=false;submit.disabled=false}}
 $('choose').onclick=()=>$('picture').click();$('picture').onchange=e=>{const file=e.target.files[0];if(file)run(()=>fromFile(file));e.target.value=''};
 dialog.addEventListener('paste',e=>{const f=Array.from(e.clipboardData?.items||[]).find(i=>i.type.startsWith('image/'))?.getAsFile();if(f){e.preventDefault();run(()=>fromFile(f))}});
 $('paste').onclick=()=>run(async()=>{for(const item of await navigator.clipboard.read()){const t=item.types.find(t=>t.startsWith('image/'));if(t){await fromFile(await item.getType(t));return}}throw Error()});
 $('capture').hidden=!navigator.mediaDevices?.getDisplayMedia;
 $('capture').onclick=()=>run(async()=>{const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false}),v=document.createElement('video');try{v.muted=true;v.playsInline=true;v.srcObject=stream;await v.play();accept(v,v.videoWidth,v.videoHeight)}finally{stream.getTracks().forEach(t=>t.stop());v.srcObject=null}});
 function point(e){const b=canvas.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),Math.max(0,Math.min(1,(e.clientY-b.top)/b.height))]}
 canvas.onpointerdown=e=>{if(!e.isPrimary)return;canvas.setPointerCapture(e.pointerId);start=point(e)};
 canvas.onpointermove=e=>{if(!start||!e.isPrimary)return;const [x,y]=point(e);draw();ctx.strokeStyle='#00758a';ctx.lineWidth=3;ctx.strokeRect(start[0]*canvas.width,start[1]*canvas.height,(x-start[0])*canvas.width,(y-start[1])*canvas.height)};
 canvas.onpointercancel=()=>{start=null;draw()};canvas.onpointerup=e=>{if(!start||!e.isPrimary)return;const [x,y]=point(e),[a,b]=start,r=region||[0,0,source.width,source.height];start=null;if(Math.abs(x-a)*canvas.width>5&&Math.abs(y-b)*canvas.height>5)region=[r[0]+Math.min(a,x)*r[2],r[1]+Math.min(b,y)*r[3],Math.abs(x-a)*r[2],Math.abs(y-b)*r[3]];draw()};
 $('restore').onclick=()=>{region=null;draw()};$('remove').onclick=clear;
 const model={clear,hasImage:()=>!!source,export(){const r=region||[0,0,source.width,source.height],c=document.createElement('canvas'),k=Math.min(1,2300/Math.max(r[2],r[3]));c.width=Math.max(1,Math.round(r[2]*k));c.height=Math.max(1,Math.round(r[3]*k));const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.drawImage(source,...r,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.9)}}
dialog.querySelector('[data-save]').onclick=()=>{if(!source){notice.value='请先选择或粘贴截图';return}try{onSave(model.export());dialog.close()}catch(e){notice.value=e.message}};
};