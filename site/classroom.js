(function(){
'use strict';
const API='https://bqtidgxpinhtkmrspres.supabase.co';
const KEY='sb_publishable_rtdSVt1mkCBTrS78kUvzNQ_slSc76Ye';
const TEST46='d12f28d3-a8d3-4fc3-a2e0-0aeab43e9920';
const STAGES=[
 {id:'warmup',label:'课前练习'},
 {id:'intro',label:'知识点引入'},
 {id:'knowledge',label:'课堂环节'},
 {id:'example',label:'例题'},
 {id:'practice',label:'课堂练习'},
 {id:'exit',label:'随堂检验'}
];
const BRANCHES=[
 {id:'activity',label:'活动'},
 {id:'question',label:'问题'},
 {id:'attempt',label:'尝试'},
 {id:'explore',label:'探究'},
 {id:'discussion',label:'讨论'},
 {id:'other',label:'其他'}
];
const EXIT_BRANCHES=[{id:'recall',label:'知识点回顾'},{id:'quick',label:'快速练习'}];
function branchSet(name){return name==='knowledge'?BRANCHES:name==='exit'?EXIT_BRANCHES:[];}

const app=document.querySelector('#classroomApp');
const sb=window.supabase?.createClient(API,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const unique=()=>window.crypto?.randomUUID?.()||('p'+Date.now()+Math.random().toString(16).slice(2));
const validDay=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');
let user=null,member=null,role='',classId='',date=today();
let catalog=[],selectedLessonKey='',importingCatalog=false;
let stage='warmup',branch='activity',pageIndex=0,revealedRecallPageId=null,unlockError='',unlockBusy=false,draft=null,published=null,dirty=false,saving=null,timer=null,revision=0,busyImport=false,full=false,loading=false;
function blankSections(){const x={};for(const s of STAGES)x[s.id]=[];return x;}
function createPage(){return {id:unique(),title:'',body:'',images:[]};}
function safePage(p){return {
 ...(Array.isArray(p?.geoLabels)?{geoLabels:p.geoLabels.filter(a=>Array.isArray(a)&&a.length===5&&a.slice(0,3).every(Number.isFinite)&&/^#[0-9a-f]{6}$/i.test(a[3])&&typeof a[4]==='string').slice(0,80).map(a=>[...a.slice(0,4),a[4].slice(0,300)])}:{}),
 ...(Number.isInteger(p?.geo)&&p.geo>=0&&p.geo<13?{geo:p.geo}:{}),
 ...(p?.geoEdits&&typeof p.geoEdits==='object'?{geoEdits:Object.fromEntries(Object.entries(p.geoEdits).filter(([k,v])=>/^\d+(\.\d+)*$/.test(k)&&typeof v==='string').map(([k,v])=>[k,v.slice(0,5000)]))}:{}),
 id:typeof p?.id==='string'&&p.id.length<100?p.id:unique(),
 title:String(p?.title||'').slice(0,160),body:String(p?.body||'').slice(0,14000),
 images:Array.isArray(p?.images)?p.images.filter(v=>typeof v==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)&&v.length<950000).slice(0,8):[],
 ...(branchSet('knowledge').concat(branchSet('exit')).some(b=>b.id===p?.branch)?{branch:p.branch}:{}),
 ...(Number.isFinite(Number(p?.sourcePage))&&Number(p.sourcePage)>0?{sourcePage:Number(p.sourcePage)}:{}),
 ...(typeof p?.sourceKind==='string'?{sourceKind:p.sourceKind.slice(0,40)}:{}),
 ...(typeof p?.knowledgeId==='string'?{knowledgeId:p.knowledgeId.slice(0,100)}:{}),
 ...(p?.requiresCheck===true?{requiresCheck:true}:{}),
 ...(p?.checked===true?{checked:true}:{}),
 ...(p?.hidden===true?{hidden:true}:{}),
 ...(typeof p?.clozeTemplate==='string'&&p.clozeTemplate.length<=14000?{clozeTemplate:p.clozeTemplate}:{})
};}
function normalizeSections(src){const x=blankSections();for(const s of STAGES){if(Array.isArray(src?.[s.id]))x[s.id]=src[s.id].slice(0,50).map(safePage);}return x;}
// The existing knowledge pages without a branch stay accessible under “其他”.
function branchOf(p,group='knowledge'){const kinds=branchSet(group);return kinds.some(b=>b.id===p?.branch)?p.branch:(group==='exit'?'quick':'other');}
function visiblePage(p){return role==='teacher'||p?.hidden!==true;}
function stagePages(sections,key){return (sections?.[key]||[]).filter(visiblePage);}
function filteredPages(sections,selectedStage=stage,selectedBranch=branch){
 const all=stagePages(sections,selectedStage);
 return branchSet(selectedStage).length?all.filter(p=>branchOf(p,selectedStage)===selectedBranch):all;
}
function pageStore(){return draft?.sections?.[stage]||[];}
function pages(){return filteredPages(draft?.sections);}
function paper(){return pages()[pageIndex]||null;}
function stageName(){return STAGES.find(s=>s.id===stage)?.label||'课堂';}
function chooseBranch(sections,reverse=false,targetStage=stage){
 const branches=branchSet(targetStage);
 const order=reverse?[...branches].reverse():branches;
 return order.find(b=>filteredPages(sections,targetStage,b.id).length)?.id||branches[0]?.id||'activity';
}
function branchVisibilityTools(){
 if(role!=='teacher'||stage!=='knowledge')return '';
 const list=pages(),hidden=list.filter(p=>p.hidden===true).length;
 if(!list.length)return '';
 const allHidden=hidden===list.length;
 return '<div class="visibility-tools"><span class="muted small">本分类 '+list.length+' 页 · '+hidden+' 页隐藏</span>'+
 '<button class="smol" data-act="toggleBranchVisibility">'+(allHidden?'恢复本分类全部页面':'隐藏本分类全部页面')+'</button></div>';
}
function branchTabs(sections){
 const branches=branchSet(stage);
 if(!branches.length)return '';
 const shown=role==='viewer'&&stage==='knowledge'?branches.filter(b=>filteredPages(sections,'knowledge',b.id).length>0):branches;
 return '<nav class="substage-tabs" aria-label="'+(stage==='exit'?'随堂检测子模块':'课堂环节子分类')+'">'+shown.map(b=>{
  const count=filteredPages(sections,stage,b.id).length;
  const hiddenCount=role==='teacher'?filteredPages(sections,stage,b.id).filter(p=>p.hidden===true).length:0;
  return '<button type="button" class="substage-tab '+(branch===b.id?'active':'')+'" data-act="branch" data-id="'+b.id+'" aria-pressed="'+String(branch===b.id)+'" '+(role==='viewer'&&!count?'disabled':'')+'>'+b.label+(count?'<small>'+count+(hiddenCount?' · 隐'+hiddenCount:'')+'</small>':'')+'</button>';
 }).join('')+'</nav>';
}
function note(text,bad){const el=$('#msg');if(el){el.textContent=text;el.style.color=bad?'#b45046':'#537866';}else console.log(text);}
function mapRecallBlanks(text,format){
 // Preserve delimited math and complete table environments during oral cloze review.
 return text.replace(/\\begin\{(tabular|array)\}[\s\S]*?\\end\{\1\}|\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|(?<!\\)\$(?:\\.|[^$\n])+\$|\{([^{}]+)\}/g,(match,env,answer)=>answer===undefined?match:format(answer));
}
function recallTemplate(p){
 if(p?.branch!=='recall')return '';
 const text=String(p?.body||'');
 // The teacher may mark additional oral blanks manually with {关键词}.
 if(mapRecallBlanks(text,()=> '')!==text)return text;
 const bank=(window.KnowledgeReview?.bank||[]).find(x=>x.id===p.knowledgeId);
 const original=String(p.clozeTemplate||bank?.text||'');
 // Never overwrite an edited definition with text from the knowledge bank.
 if(original&&mapRecallBlanks(original,answer=>answer).trim()===text.trim())return original;
 return '';
}
function recallDisplayText(p,showAnswer=false){
 const raw=recallTemplate(p);
 if(!raw)return String(p?.body||'');
 if(showAnswer)return mapRecallBlanks(raw,answer=>answer);
 return mapRecallBlanks(raw,answer=>'＿'.repeat(Math.min(9,Math.max(3,Math.ceil(Array.from(answer).length*0.8)))));
}
function classroomMathSize(source){
 // Classroom projection only: keep the teacher's mathematical source unchanged.
 // Display-style fractions use full-size numerators and denominators even inline.
 return String(source).replace(/(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\]|(?<!\\)\$(?:\\.|[^\n$])+?(?<!\\)\$)/g,
  part=>part.replace(/\\(?:tfrac|frac)(?![a-zA-Z])/g,'\\dfrac'));
}
function ensurePageImageMarkers(raw,p){
 // Older lesson records and the 2026 image-only textbook columns store images
 // in their own array but contain no [IMG] token in the editable text.
 // Insert only missing markers in the display layer; never change teacher text.
 let output=String(raw||'');
 const used=new Set(Array.from(output.matchAll(/(?:^|\n)\s*\[IMG:(\d+)(?:@\d{1,3})?\]\s*(?=\n|$)/gi),m=>Number(m[1])));
 const missing=[];
 (Array.isArray(p?.images)?p.images:[]).forEach((src,i)=>{
   if(typeof src==='string'&&src.startsWith('data:image/')&&!used.has(i+1)){
     missing.push('[IMG:'+(i+1)+'@'+(p?.sourceKind==='textbook-2026'?100:85)+']');
   }
 });
 if(missing.length)output+=(output.trim()?'\n\n':'')+missing.join('\n\n');
 return output;
}
function viewContent(p,el,showAnswer=false){
 if(!el)return;
 if(['geo-play','geo-course'].includes(p?.sourceKind)&&Number.isInteger(p.geo)){
 el.replaceChildren();if(p.body){const intro=document.createElement('p');intro.textContent=p.body;el.append(intro)}const f=document.createElement('iframe');f.title=p.title;f.style.cssText='width:100%;height:min(78vh,850px);min-height:410px;border:0';
 f.onload=()=>{const d=f.contentDocument;if(!d)return;
 function seek(key){let n=d.body;for(const i of key.split('.'))n=n?.childNodes[Number(i)];return n}
 for(const [k,v] of Object.entries(p.geoEdits||{})){const n=seek(k);if(n?.nodeType===3)n.nodeValue=v}
 if(role==='teacher'){const edit=document.createElement('button');edit.type='button';edit.textContent='修改互动课件文字';el.prepend(edit);edit.onclick=()=>{
 const dialog=document.createElement('dialog');dialog.style.cssText='width:min(720px,92vw);max-height:80vh;overflow:auto';const close=document.createElement('button');close.textContent='完成';close.onclick=()=>dialog.close();dialog.append(close);
 const w=d.createTreeWalker(d.body,4);while(w.nextNode()){const n=w.currentNode,par=n.parentElement;if(!par||!par.getClientRects().length||par.closest('style,script,canvas,select,math')||!n.textContent.trim())continue;let x=n,k=[];while(x!==d.body){k.unshift(Array.prototype.indexOf.call(x.parentNode.childNodes,x));x=x.parentNode}const key=k.join('.'),field=document.createElement('textarea');field.value=n.nodeValue;field.style.cssText='display:block;width:100%;margin:7px 0';field.oninput=()=>{n.nodeValue=field.value;(p.geoEdits??={})[key]=field.value;mark()};dialog.append(field)}document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal()}}
 };f.src='./geometry6/'+(p.sourceKind==='geo-course'?'course':'module')+'.html?lesson='+p.geo;el.append(f);return}
 if(p?.sourceKind==='geo-fold'&&role==='viewer'){const detail=document.createElement('details'),sum=document.createElement('summary'),inner=document.createElement('div');sum.textContent=p.title||'展开';detail.append(sum,inner);el.replaceChildren(detail);el=inner}
 if(p.geoLabels?.length&&p.images?.[0]){
 const box=document.createElement('div');box.style.cssText='position:relative;container-type:inline-size;max-width:100%;margin:.7em 0';const im=document.createElement('img');im.src=p.images[0];im.style.cssText='width:100%;display:block';box.append(im);
 const plain={...p,geoLabels:undefined,sourceKind:'geo6',images:[],body:p.body.replace(/\[IMG:[^\]]+\]/g,'')};viewContent(plain,el,showAnswer);el.append(box);
 const fields=document.createElement('details');if(role==='teacher'){const sm=document.createElement('summary');sm.textContent='修改图中文字';fields.append(sm);el.append(fields)}
 p.geoLabels.forEach(a=>{const label=document.createElement('span');label.textContent=a[4];label.style.cssText='position:absolute;white-space:nowrap;line-height:1;transform:translate(-50%,-50%);left:'+a[0]+'%;top:'+a[1]+'%;font-size:'+a[2]+'cqw;color:'+a[3];box.append(label);if(role==='teacher'){const input=document.createElement('input');input.value=a[4];input.style.cssText='display:block;width:100%;margin:.3em 0';input.oninput=()=>{label.textContent=a[4]=input.value;mark()};fields.append(input)}});return}
 const display=ensurePageImageMarkers(recallDisplayText(p,showAnswer),p);
 const cleaned=classroomMathSize(String(display).replace(/\[(ANS|OPT|PROOF):([A-Za-z0-9_-]{1,32})\]/gi,'□'));
 if(window.QuestionContent){el.innerHTML=window.QuestionContent.content(cleaned,p?.images||[]);window.QuestionContent.math(el);}
 else el.textContent=cleaned;
}
function top(title,teacher){
return '<header class="topbar"><strong class="brand">▣ RATIOBOT · 课堂交互</strong><span class="crumb">'+esc(member?.classes?.name||'本班')+'</span><span class="status">'+(teacher?'教师发布端':'46号 · 课堂展示')+'</span><span class="spacer"></span><span id="msg"></span><a class="linkbtn" href="./">返回数学基地</a></header>';
}
function sidebar(){
const ss=role==='teacher'?draft?.sections:published?.sections;
return '<aside class="stage-aside"><div class="tiny-heading">CLASSROOM STEPS · 教学环节</div>'+
STAGES.map((s,i)=>{const list=stagePages(ss,s.id),count=list.length,active=stage===s.id;
return '<button type="button" class="stage-btn '+(active?'active':'')+'" data-act="stage" data-id="'+s.id+'" '+(role==='viewer'&&!count?'disabled':'')+'><b>'+(i+1)+'. '+s.label+'</b><small>'+(s.id==='warmup'?(count?'1 面 · '+count+' 题':'0 题'):count+' 页')+'</small></button>';}).join('')+
'<div class="stage-footer">RATIOBOT · 数学课堂<br>左侧选教学环节，右侧切换题目。<br>Ctrl / Cmd 不需要，方向键即可翻页。</div></aside>';
}
async function boot(){
if(!sb){app.innerHTML='<div class="loading"><h2>云端暂不可用</h2><p>请返回首页刷新后重试。</p><a href="./">返回首页</a></div>';return;}
try{
 const u=await sb.auth.getUser();if(u.error||!u.data?.user){app.innerHTML='<div class="loading"><h2>请先登录数学基地</h2><p>46号沿用原账号；教师使用原教师账号。</p><a class="linkbtn" href="./#account">返回登录</a></div>';return;}
 user=u.data.user;
 const m=await sb.from('class_members').select('class_id,role,student_code,classes(name)').eq('user_id',user.id);
 if(m.error)throw m.error;
 const list=m.data||[],preferred=new URLSearchParams(location.search).get('class');
 member=list.find(x=>x.class_id===preferred&&(x.role==='teacher'||user.id===TEST46&&x.student_code==='46'))||list.find(x=>x.role==='teacher')||list.find(x=>user.id===TEST46&&x.student_code==='46');
 if(!member){app.innerHTML='<div class="loading"><h2>此账号无课堂权限</h2><p>目前仅正式教师账号可发布课件，46号测试账号可展示课件。其他学生端维持原样。</p><a class="linkbtn" href="./">返回数学基地</a></div>';return;}
 role=member.role==='teacher'?'teacher':'viewer';classId=member.class_id;
 if(role==='teacher'){await loadCatalog();await loadDraft();}else await loadPublic();
}catch(e){app.innerHTML='<div class="loading"><h2>课堂加载失败</h2><p>'+esc(e.message||e)+'</p><a href="./">返回数学基地</a></div>';}
}
function stageSelect(id){
 if(!STAGES.some(s=>s.id===id))return;
 const sections=role==='teacher'?draft?.sections:published?.sections;
 if(role==='viewer'&&!stagePages(sections,id).length)return;
 stage=id;revealedRecallPageId=null;
 if(branchSet(stage).length)branch=chooseBranch(sections);
 pageIndex=0;render();
}
function branchSelect(id){
 if(!branchSet(stage).some(b=>b.id===id))return;
 const sections=role==='teacher'?draft?.sections:published?.sections;
 if(role==='viewer'&&!filteredPages(sections,stage,id).length)return;
 branch=id;pageIndex=0;revealedRecallPageId=null;render();
}
function changePage(dir){
 const sections=role==='teacher'?draft?.sections:published?.sections;
 if(!sections||!dir)return;
 revealedRecallPageId=null;
 const arr=stage==='warmup'?[]:filteredPages(sections),next=pageIndex+dir;
 if(next>=0&&next<arr.length){pageIndex=next;render();return;}
 if(branchSet(stage).length){
  const kinds=branchSet(stage),from=kinds.findIndex(b=>b.id===branch);
  for(let j=from+Math.sign(dir);j>=0&&j<kinds.length;j+=Math.sign(dir)){
   const list=filteredPages(sections,stage,kinds[j].id);
   if(list.length){branch=kinds[j].id;pageIndex=dir>0?0:list.length-1;render();return;}
  }
 }
 const from=STAGES.findIndex(s=>s.id===stage);
 for(let j=from+Math.sign(dir);j>=0&&j<STAGES.length;j+=Math.sign(dir)){
  const nextStage=STAGES[j].id,list=stagePages(sections,nextStage);
  if(!list.length)continue;
  stage=nextStage;
  if(branchSet(stage).length)branch=chooseBranch(sections,dir<0);
  const items=filteredPages(sections);pageIndex=stage==='warmup'||dir>0?0:items.length-1;
  render();return;
 }
}
function mark(){if(role!=='teacher')return;dirty=true;revision++;note('草稿已修改 · 即将自动保存');clearTimeout(timer);timer=setTimeout(()=>{saveDraft();},1500);}
async function saveDraft(force=false){
 if(role!=='teacher'||!draft||(!dirty&&!force))return true;
 if(saving){await saving;if(!dirty&&!force)return true;}
 const state=revision,payload={class_id:classId,lesson_date:date,owner_id:user.id,title:String(draft.title||'').slice(0,140),sections:draft.sections,updated_at:new Date().toISOString()};
 saving=(async()=>{try{
 const q=await sb.from('classroom_day_drafts').upsert(payload,{onConflict:'class_id,lesson_date'});
 if(q.error)throw q.error;
 if(state===revision){dirty=false;note('云端草稿已保存 ✓');}
 return true;
 }catch(e){note('保存失败：'+(e?.message||e),true);return false;}})();
 const ok=await saving;saving=null;if(dirty&&revision!==state){clearTimeout(timer);timer=setTimeout(saveDraft,900);}return ok;
}

async function loadCatalog(){
 const q=await sb.from('classroom_curriculum_resources').select('lesson_key,title,section,first_page,last_page').eq('class_id',classId).order('lesson_key',{ascending:true});
 if(q.error){console.warn('Textbook resource index unavailable:',q.error);return;}
 catalog=window.TextbookPack2026?.chooseCatalog(q.data||[])||(q.data||[]);
 if(!selectedLessonKey||!catalog.some(x=>x.lesson_key===selectedLessonKey))selectedLessonKey=catalog[0]?.lesson_key||'';
}
const geoTitles=["6.1.1 直线、射线、线段的概念", "6.1.2 线段的长短", "6.2.1 角的概念与度量", "6.2.2 补角、余角", "6.2.3 角的大小比较", "6.3.1 对顶角", "6.3.2 垂直", "6.3.3 垂线段", "6.4.1 平行线的概念", "6.4.2 平行线的判定（含6.4.3）", "6.4.4 平行线的性质", "6.5 多边形", "小结与思考"];let geoChoice=0;
function sourceToolbar(){
 const options=catalog.length?catalog.map(x=>'<option value="'+esc(x.lesson_key)+'" '+(selectedLessonKey===x.lesson_key?'selected':'')+'>'+esc(x.title)+'（P'+Number(x.first_page)+'–'+Number(x.last_page)+'）</option>').join(''):'<option value="">尚未导入教材课时资源</option>';
 return '<div class="geo-toolbar"><strong>第6章 · 平面图形的初步认识</strong> <select aria-label="本次课时" id="geoChoice">'+geoTitles.map((t,i)=>'<option value="'+i+'" '+(i===geoChoice?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select> <button class="smol primary" data-act="geoImport">加入本课草稿</button> <a class="linkbtn smol" href="./geometry6/course.html" target="_blank" rel="noopener">预览全章 · 板书与科普</a></div><div class="curriculum-toolbar">'+
 '<strong>教材课时资源库</strong>'+
 '<select id="curriculumLesson" aria-label="选择教材课时" '+(!catalog.length?'disabled':'')+'>'+options+'</select>'+
 '<button class="smol primary" data-act="applyCurriculum" '+(!catalog.length?'disabled':'')+'>填入当天课件</button>'+
 '<label class="linkbtn smol">导入新版教材 ZIP（含图片）<input id="curriculumImport" type="file" accept=".zip,.json,application/json,application/zip" hidden></label>'+
 '<span class="muted small">'+(catalog.length===54&&window.TextbookPack2026?.isNew(catalog[0]?.lesson_key)?'✓ 2026新版已启用 · ':'')+'已存 '+catalog.length+' / 54 课时 · 仅教师可管理，填入后仍需手动发布</span></div>';
}
async function importCatalogFile(file){
 if(role!=='teacher'||!file||importingCatalog)return;
 if(/\.zip$/i.test(file.name||'')){
  importingCatalog=true;
  try{
   if(!window.TextbookPack2026)throw Error('新版资源导入器尚未加载');
   await window.TextbookPack2026.importZip(file,{sb:sb,user:user,classId:classId,teacher:role==='teacher',progress:function(msg){note(msg);}});
   await loadCatalog();selectedLessonKey=catalog[0]?.lesson_key||'';
   render();note('✓ 新教材已替换旧版显示：54课时、224栏目、356原图。旧版保留作备份。');
  }catch(e){note('新版导入失败：'+(e?.message||e)+'。旧版内容不会被提前替换。',true);}
  finally{importingCatalog=false;}
  return;
 }
 if(file.size>30000000){note('旧版JSON超过30MB限制。新版请上传完整ZIP。',true);return;}
 importingCatalog=true;let added=0;
 try{
  const bundle=JSON.parse(await file.text());
  if(bundle?.format!=='RATIOBOT_TEXTBOOK_2026_V1'||!Array.isArray(bundle.lessons)||bundle.lessons.length!==54)throw Error('不是配套54课时教材资源包');
  let entries=bundle.lessons.map(L=>({
   class_id:classId,lesson_key:String(L.id).slice(0,70),owner_id:user.id,
   title:String(L.title).slice(0,160),section:String(L.section).slice(0,24),
   first_page:Number(L.firstPage)||1,last_page:Number(L.lastPage)||1,
   data:{sections:normalizeSections(L.sections),title:L.title,unit:L.unit,ordinal:L.ordinal,firstPage:L.firstPage,lastPage:L.lastPage,section:L.section},
   updated_at:new Date().toISOString()
  }));
  // Send individually to avoid hitting API request body limits; after failure, prior rows remain reusable.
  for(const item of entries){
   const r=await sb.from('classroom_curriculum_resources').upsert(item,{onConflict:'class_id,lesson_key'});
   if(r.error)throw Error(item.title+'：'+r.error.message);
   added++;if(added%4===0)note('正在安全保存教材资源 '+added+'/54 …');
  }
  await loadCatalog();render();note('✓ 54课时教材资源已保存到教师私有题库。请选择课时并点击“填入当天课件”。');
 }catch(e){note('导入未完成：已保存 '+added+'/54 课时。'+(e?.message||e),true);}
 finally{importingCatalog=false;}
}
function reviewPagesFor(L){
 const bank=window.KnowledgeReview?.bank||[];
 const m=/^([0-9]+)\.([0-9]+)$/.exec(String(L.section||''));if(!m)return [];
 const ch=Number(m[1]),sec=Number(m[2]),lo=Number(L.firstPage),hi=Number(L.lastPage);
 const sameLessons=catalog.filter(x=>x.section===L.section);
 const belongs=(page)=>{
  const candidates=sameLessons.filter(x=>Number(x.first_page)<=page&&Number(x.last_page)>=page)
     .sort((a,b)=>Number(b.first_page)-Number(a.first_page));
  return !candidates.length||candidates[0].lesson_key===selectedLessonKey;
 };
 return bank.filter(item=>item.chapter===ch&&item.lesson===sec&&item.page>=lo&&item.page<=hi&&belongs(item.page))
 .map(item=>({id:'recall-'+item.id,title:'知识点 · '+item.title+'（教材P'+item.page+'）',body:item.text.replace(/\{([^{}]+)\}/g,'$1'),clozeTemplate:item.text,images:[],branch:'recall',sourcePage:item.page,sourceKind:'knowledge-review',knowledgeId:item.id}));
}
async function fillFromCurriculum(){
 if(role!=='teacher'||!draft||!selectedLessonKey)return;
 const q=await sb.from('classroom_curriculum_resources').select('data').eq('class_id',classId).eq('lesson_key',selectedLessonKey).maybeSingle();
 if(q.error||!q.data?.data){note('未能读取所选课时资源。',true);return;}
 const L=q.data.data;let sections;
 try{
  const raw=L.schema==='RATIOBOT_TEXTBOOK_2026_V2'
   ?await window.TextbookPack2026.resolveSections(L.sections,sb,function(msg){note(msg);}):L.sections;
  sections=normalizeSections(raw);
 }catch(e){note('本课时教材图片读取失败，请重试：'+(e?.message||e),true);return;}
 let added=0;
 const copyUnique=(key,p)=>{
  const bucket=draft.sections[key];if(bucket.some(existing=>existing.id===p.id))return;
  if(bucket.length>=50)return;
  bucket.push(safePage(p));added++;
 };
 for(const key of ['knowledge','example','practice']){
  for(const item of sections[key]||[])copyUnique(key,item);
 }
 for(const item of reviewPagesFor(L))copyUnique('exit',item);
 if(!draft.title.trim())draft.title=L.title||'今日数学课';
 mark();await saveDraft();
 if(added){
  stage=(sections.knowledge?.length?'knowledge':sections.example?.length?'example':sections.practice?.length?'practice':'exit');
  branch=branchSet(stage).length?chooseBranch(draft.sections,false,stage):'activity';
  pageIndex=0;
 }
 render();note('✓ 已填入 '+added+' 页。空模块继续在教师端添加；确认后点击“发布 / 更新给46号”。');
}

async function loadDraft(){
if(loading)return;loading=true;try{
const [a,b]=await Promise.all([
 sb.from('classroom_day_drafts').select('title,sections,updated_at').eq('class_id',classId).eq('lesson_date',date).maybeSingle(),
 sb.from('classroom_day_public').select('title,sections,published_at').eq('class_id',classId).eq('lesson_date',date).maybeSingle()
]);
if(a.error)throw a.error;if(b.error)throw b.error;
draft={title:a.data?.title||'',sections:normalizeSections(a.data?.sections)};
published=b.data||null;dirty=false;revision=0;stage='warmup';branch='activity';pageIndex=0;render();
}catch(e){app.innerHTML='<div class="loading"><h2>无法读取教师课件</h2><p>'+esc(e?.message||e)+'</p><a href="./">返回</a></div>';}finally{loading=false;}
}
async function loadPublic(reset=true){
if(loading)return;loading=true;
try{
 // 46 must not read classroom_day_public directly: its RLS permits teachers only.
 // This RPC provides the warmup-only snapshot until the date-scoped server unlock.
 if(role==='viewer')date=today();
 const q=await sb.rpc('classroom_46_today',{p_day:date});
 if(q.error)throw q.error;
 published=q.data?{...q.data,sections:normalizeSections(q.data.sections)}:null;
 if(reset){stage='warmup';branch='activity';pageIndex=0;revealedRecallPageId=null;}
 render();
}catch(e){app.innerHTML='<div class="loading"><h2>无法读取当天课件</h2><p>'+esc(e?.message||e)+'</p><button data-act="reload">重新读取</button></div>';}
finally{loading=false;}
}
async function unlockToday(){
 if(role!=='viewer'||unlockBusy||!published||published.unlocked===true)return;
 const field=$('#classroomPin');
 const pin=field?.value?.trim()||'';
 if(!/^[0-9]{7}$/.test(pin)){unlockError='请输入完整的7位数字口令';render();return;}
 unlockBusy=true;unlockError='';
 try{
  const q=await sb.rpc('classroom_unlock_today',{p_day:today(),p_pin:pin});
  if(q.error)throw q.error;
  if(q.data!==true){unlockError='口令不正确，请教师核对后重试';render();return;}
  await loadPublic(false);
 }catch(e){unlockError=String(e.message||'课堂解锁失败，请稍后重试');render();}
 finally{unlockBusy=false;}
}
function heading(){
return '<div class="eyebrow">'+(role==='teacher'?'LESSON PUBLISHER':'TODAY\'S LESSON')+'</div>'+
'<h2>'+(role==='teacher'?'每日课堂进度 · 发布题目':esc(published?.title||'今日数学课堂'))+'</h2>';
}

function warmupEditorFields(p,i){
 return '<article class="warmup-editor-card"><div class="warmup-editor-bar">'+
 '<strong>课前题目 '+(i+1)+'</strong><div class="row">'+
 '<button class="smol" data-act="warmupUp" data-i="'+i+'" '+(i===0?'disabled':'')+'>↑ 前移</button>'+
 '<button class="smol" data-act="warmupDown" data-i="'+i+'" '+(i===pages().length-1?'disabled':'')+'>↓ 后移</button>'+
 '<button class="smol" data-act="warmupRemove" data-i="'+i+'">删除题目</button></div></div>'+
 '<div class="warmup-editor-grid"><div>'+
 '<label for="warmupTitle-'+i+'">题目标题（可选）</label>'+
 '<input id="warmupTitle-'+i+'" data-warmup-title="'+i+'" maxlength="160" value="'+esc(p.title||'')+'" placeholder="例如：基础诊断题">'+
 '<label for="warmupBody-'+i+'">题目内容</label>'+
 '<textarea id="warmupBody-'+i+'" data-warmup-body="'+i+'" maxlength="14000" placeholder="输入题目；支持 LaTeX、图形和粘贴图片。">'+esc(p.body||'')+'</textarea>'+
 '<div class="import-actions">'+
 '<label class="linkbtn smol">插入图片<input type="file" data-warmup-file="image" data-i="'+i+'" accept="image/png,image/jpeg,image/webp" hidden></label>'+
 '<label class="linkbtn smol">导入 Word<input type="file" data-warmup-file="word" data-i="'+i+'" accept=".docx" hidden></label>'+
 '<label class="linkbtn smol">图片识别文字<input type="file" data-warmup-file="ocr" data-i="'+i+'" accept="image/png,image/jpeg,image/webp" hidden></label>'+
 '</div></div><div class="preview"><h3 id="warmupPreviewTitle-'+i+'">'+esc(p.title||'题目 '+(i+1))+'</h3><div id="warmupPreview-'+i+'"></div></div></div></article>';
}
function editorWarmup(){
 const list=pages();
 let html=top('课堂发布',true)+'<div class="shell">'+sidebar()+'<section class="workspace editor">'+heading();
 html+='<div class="toolbar"><label>课题名称 <input id="lessonTitle" maxlength="140" style="min-width:250px" value="'+esc(draft.title||'')+'" placeholder="例如：3.2 代数式的概念"></label></div>';
 html+='<div class="toolbar"><label>上课日期 <input id="lessonDate" type="date" value="'+esc(date)+'"></label><button data-act="save" class="smol">保存草稿</button><button data-act="publish" class="primary">发布 / 更新给46号</button>'+
 (published?'<button data-act="withdraw" class="smol">撤回发布</button>':'')+
 '<span class="pub-signal">'+(published?'✓ 已发布，修改后需重新发布':'○ 未发布')+'</span></div>';
 html+=sourceToolbar()+'<section class="panel"><div class="row" style="justify-content:space-between"><div><div class="eyebrow">STEP 1 · ONE SCREEN</div><h3>课前练习 · 全部题目同屏展示</h3></div>'+
 '<button class="smol primary" data-act="add">＋ 添加课前题目</button></div>'+
 '<p class="muted small">教师可分别编辑题目及图片；46号投屏会将 '+list.length+' 道题放在同一面，不需逐题翻页。题目较多时可在同一面向下滚动。</p>'+
 '<div class="warmup-edit-list">'+(list.length?list.map(warmupEditorFields).join(''):'<div class="empty">还没有课前练习，点击“添加课前题目”。</div>')+'</div>'+
 '</section></section></div>';
 app.innerHTML=html;
 list.forEach((p,i)=>viewContent(p,$('#warmupPreview-'+i)));
}
function editor(){
if(stage==='warmup'){editorWarmup();return;}
const current=paper(),list=pages(),count=list.length;
let html=top('课堂发布',true)+'<div class="shell">'+sidebar()+'<section class="workspace editor">'+heading();
html+='<div class="toolbar"><label>课题名称 <input id="lessonTitle" maxlength="140" style="min-width:250px" value="'+esc(draft.title||'')+'" placeholder="例如：3.2 代数式的概念"></label></div>';
html+='<div class="toolbar"><label>上课日期 <input id="lessonDate" type="date" value="'+esc(date)+'"></label><button data-act="save" class="smol">保存草稿</button><button data-act="publish" class="primary">发布 / 更新给46号</button>'+
(published?'<button data-act="withdraw" class="smol">撤回发布</button>':'')+
'<span class="pub-signal">'+(published?'✓ 该日已发布，可继续修改草稿后重新发布':'○ 未发布 · 46号暂不可见')+'</span></div>'+
sourceToolbar()+'<section class="panel">'+branchTabs(draft.sections)+branchVisibilityTools()+'<div class="row" style="justify-content:space-between"><div><div class="eyebrow">STEP '+(STAGES.findIndex(s=>s.id===stage)+1)+'</div><h3>'+esc(stageName())+'</h3></div><button data-act="add" class="primary smol">＋ 添加题目页</button></div>'+
'<div class="page-strip">'+(list.length?list.map((p,i)=>'<button class="page-pill '+(i===pageIndex?'active':'')+(p.hidden===true?' page-hidden':'')+'" data-act="page" data-i="'+i+'"><small>第 '+(i+1)+' 页'+(p.hidden===true?' · 已隐藏':'')+'</small><strong>'+esc(p.title||'题目 '+(i+1))+'</strong></button>').join(''):'<p class="muted small">此环节还没有题目。点击“添加题目页”。</p>')+'</div>';
if(current){
html+='<div class="page-ops"><button class="smol" data-act="left">← 前移</button><button class="smol" data-act="right">后移 →</button><button class="smol" data-act="duplicate">复制本页</button><button class="smol" data-act="delete">删除本页</button>'+(stage==='knowledge'?'<button class="smol '+(current.hidden===true?'green':'')+'" data-act="togglePageVisibility">'+(current.hidden===true?'恢复此页投屏':'隐藏此页（保留草稿）')+'</button>':'')+'<span class="muted small">每题占一页，顺序就是课堂展示顺序。</span></div>'+
(current.sourcePage?'<p class="source-line">原教材 P'+esc(current.sourcePage)+(current.requiresCheck&&!current.checked?' · 自动截图，请核对题干和裁切':' · 来源已记录')+'</p>':'')+
'<div class="edit-grid"><div><label>题目标题（可选）</label><input id="pageTitle" maxlength="160" value="'+esc(current.title)+'" placeholder="例如：例题 1">'+
'<label>题目正文（支持 LaTeX 公式、表格、图片标记）</label><textarea id="pageBody" maxlength="14000" placeholder="直接输入或粘贴题目；数学公式用 $...$，也可以上传课本截图。">'+esc(current.body)+'</textarea>'+
'<div class="import-actions"><button data-act="shotDraft">截图出题</button><label class="linkbtn">插入图片<input type="file" id="fileImage" accept="image/png,image/jpeg,image/webp" hidden></label>'+
'<label class="linkbtn">导入 Word<input type="file" id="fileWord" accept=".docx" hidden></label>'+
'<label class="linkbtn">图片识别文字<input type="file" id="fileOCR" accept="image/png,image/jpeg,image/webp" hidden></label></div>'+
'<p class="small muted">截图可直接粘贴在题干框内。Word 和图片识别沿用神秘房间的导入组件，复杂数学公式需人工校对。</p>'+
'<p class="small muted">图片标记示例：[IMG:1@85] 表示第 1 张图片，宽度 85%。</p></div>'+
'<div><div class="preview-label">投屏预览 · 教师审核</div><div id="questionPreview" class="preview"><h3>'+esc(current.title||stageName()+' · 第'+(pageIndex+1)+'题')+'</h3><div id="previewBody"></div></div>'+
'<div class="help"><strong>只发布题目</strong><br>不设置学生端作答或自动判分。课堂环节可在左侧子分类中隐藏指定页面，重新发布后46号才会同步。知识点回顾使用原知识点库的 {关键词} 挖空，投屏后口头回答。</div></div></div>';
}else html+='<div class="empty">没有题目页。先添加一页，然后输入题目。</div>';
html+='</section></section></div>';
app.innerHTML=html;
if(current)viewContent(current,$('#previewBody'));
}
function openBoard(){
 const shotKey='rb-board-shots:'+classId+':'+date;
 let stored=[];try{stored=JSON.parse(localStorage.getItem(shotKey))||[]}catch{}
 const items=[...filteredPages(published?.sections),...stored];
 const dlg=document.createElement('dialog');
 dlg.id='lesson-board';
 dlg.innerHTML=`<style>

 html.board-open,html.board-open body{overflow:hidden;overscroll-behavior:none}
 html.board-open body{position:fixed;inset-inline:0;top:var(--board-body-top)}
 #lesson-board{position:fixed;inset:0;margin:0;width:100%;height:100vh;height:100svh;max-width:none;max-height:none;border:0;padding:0;overflow:hidden;overscroll-behavior:none;background:var(--cream);color:var(--ink);font-family:inherit}
 #lesson-board[open]{display:grid;grid-template: auto minmax(0,1fr) auto minmax(0,32%) / minmax(0,1fr)}
 #lesson-board header,#lesson-board nav{display:flex;align-items:center;gap:8px;padding:6px 12px;overflow-x:auto;overscroll-behavior:contain}
 #lesson-board header{background:#fff8e9;border-bottom:3px solid var(--ink)}
 #lesson-board nav{background:var(--cream);border-top:2px solid var(--line)}
 #lesson-board :is(button,select){min-height:44px;flex:none;width:auto;max-width:48vw;font-size:16px;white-space:nowrap}
 #lesson-board [aria-pressed=true]{background:var(--yellow);box-shadow:2px 2px 0 var(--ink)}
 #lesson-board article{overflow:auto;overscroll-behavior:contain;padding:1em 4vw;margin:10px 2vw;background:var(--paper);border:2px solid var(--ink);border-radius:16px;box-shadow:var(--shadow);font-size:clamp(24px,3vw,54px)}
 #lesson-board article img{max-width:95%;max-height:42vh}
 #lesson-board .sheet{width:min(780px,96%);margin:0 auto;height:100%;overflow:hidden;contain:layout paint;overscroll-behavior:none;touch-action:none;background:var(--paper);border:2px solid var(--ink);border-radius:12px}
 #lesson-board .sheet>svg{display:block;width:100%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
 #lesson-board .grid{background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:20px 20px}
 #lesson-board .lined{background:repeating-linear-gradient(var(--paper) 0 23px,var(--line) 23px 24px)}
 #lesson-board.showing{grid-template-rows:auto minmax(0,20%) minmax(0,1fr)}
 #lesson-board.showing nav{display:none}#lesson-board.showing .sheet{width:95%;overflow:auto;touch-action:pan-y}
 #lesson-board [data-hold]{touch-action:none;user-select:none;background:var(--yellow)}
 #lesson-board nav{justify-self:center;max-width:98%;margin:4px auto;padding:5px 9px;background:var(--paper);border:1px solid var(--line);border-radius:22px;box-shadow:var(--shadow)}
 #lesson-board nav :is(button,select){border:0;border-radius:14px;background:transparent;font-weight:700}
 #lesson-board nav [aria-pressed=true]{background:#f9e7b6;box-shadow:none}
 #lesson-board .board-extra{position:absolute;z-index:2;right:2%;bottom:calc(32% + 59px);max-width:94%;padding:10px;border:1px solid var(--line);border-radius:16px;background:var(--paper);box-shadow:var(--shadow)}
 #lesson-board .board-extra[open]{display:flex;flex-wrap:wrap;gap:6px}
 #lesson-board .paper-area{position:relative;min-height:0;height:100%;padding-right:32px}
 #lesson-board .sheet{overflow-y:auto;scrollbar-gutter:stable}
 #lesson-board [data-scroll]{position:absolute;right:5px;top:3%;height:94%;width:24px;writing-mode:vertical-lr;direction:ltr;touch-action:none}
 #lesson-board.showing [data-scroll]{display:none}
 #lesson-board nav{justify-self:stretch;flex-wrap:wrap;justify-content:center;max-width:100%}
 </style><header><button data-hold>展示本份</button><button data-multiple>选择多份</button><select aria-label="选择题目"></select><select data-record aria-label="答题记录"></select><input data-number type="number" min="1" max="999" placeholder="学号" aria-label="输入学号并按回车" style="width:5em"><button data-shot>截图出题</button><button data-project>独立投屏</button><button data-close>返回课堂</button></header><article></article>
 <nav><button data-pen aria-pressed="true">细笔</button><button data-highlight aria-pressed="false">荧光笔</button><label>笔宽 <select data-width><option value="1">标准</option><option value=".65">细</option><option value="1.6">粗</option></select></label><button data-color="#20242a">● 黑笔</button><button data-color="#b73139">● 红笔</button><button data-color="#245db1">● 蓝笔</button>
 <select data-tool aria-label="画笔与作图工具"><option>细笔</option><option>荧光笔</option><option>直线</option><option>虚线</option><option value="圆规">圆</option><option>刻度尺</option><option>表格</option></select>
 <button data-erase aria-pressed="false">橡皮</button><button data-ruler aria-pressed="false">尺子</button><button data-undo>↶ 撤销</button><button data-options aria-expanded="false">更多</button></nav><aside class="board-extra" hidden><select data-paper aria-label="纸张"><option value="grid">方格纸</option><option value="lined">横线纸</option><option value="plain">白纸</option></select>
 </aside>
 <div class="paper-area"><div class="sheet"><svg xmlns="http://www.w3.org/2000/svg" aria-label="手写答题纸"></svg></div><input data-scroll type="range" min="0" value="0" aria-label="纸面滚动条"></div>`;
 const picker=document.createElement('dialog');
 picker.innerHTML='<h3>选择要展示的作答</h3><div data-list></div><button data-confirm>展示所选</button> <button data-back>取消</button>';
 picker.style.cssText='max-height:70vh;overflow:auto';
 dlg.append(picker);
 const gallery=document.createElement('div');
 gallery.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));align-content:start;align-items:start;gap:12px;padding:12px;overflow:auto;min-height:0';
 let selected=[];
 document.body.append(dlg);
 const get=s=>dlg.querySelector(s),svg=get('svg'),sheet=get('.sheet'),rec=get('[data-record]'),paperSelect=get('[data-paper]'),q=get('header select'),hold=get('[data-hold]');
 const width=720,blank=()=>({height:840,paper:'grid',marks:[]});
 let projection;
 let records,index,key,color,stroke=null,active=null,clock,shown=false;
 let erasing=false,ruler=null,guide=null,gesture=null,before=null,lastErase=null;
 const history=new WeakMap(),tool=get('[data-tool]');
 function record(){return records[index]}
 function setErase(on){erasing=on;get('[data-erase]').setAttribute('aria-pressed',String(on));syncPen()}
 function setGuide(){
 guide?.remove();guide=null;if(!ruler||shown)return;
 guide=node('g',{'data-guide':'',transform:'translate('+ruler.x+' '+ruler.y+') rotate('+ruler.angle+')'});
 guide.append(node('rect',{x:-125,y:0,width:250,height:32,rx:4,fill:'#f4ce71','fill-opacity':.65,stroke:'#8d7343'}));
 let ticks='';for(let x=-115;x<=115;x+=5)ticks+='M'+x+' 0v'+(x%25===0?12:6);
 guide.append(node('path',{d:ticks,stroke:'#76603b','pointer-events':'none'}),node('circle',{cx:106,cy:19,r:12,fill:'#fff6df',stroke:'#76603b','data-turn':''}));
 svg.prepend(guide)
 }
 get('[data-ruler]').onclick=()=>{setErase(false);ruler=ruler?null:{x:360,y:(sheet.scrollTop+sheet.clientHeight/2)*width/svg.clientWidth,angle:0};get('[data-ruler]').setAttribute('aria-pressed',String(!!ruler));setGuide()};
 get('[data-erase]').onclick=()=>setErase(!erasing);
 function syncPen(){for(const [selector,name] of [['[data-pen]','细笔'],['[data-highlight]','荧光笔']])get(selector).setAttribute('aria-pressed',String(!erasing&&tool.value===name))}
 tool.onchange=()=>setErase(false);
 for(const [selector,name] of [['[data-pen]','细笔'],['[data-highlight]','荧光笔']])get(selector).onclick=()=>{tool.value=name;setErase(false)};
 const extra=get('.board-extra');get('[data-options]').onclick=()=>{extra.hidden=!extra.hidden;extra.toggleAttribute('open',!extra.hidden);get('[data-options]').setAttribute('aria-expanded',String(!extra.hidden))};
 function remember(snapshot){let h=history.get(record());if(!h){h=[];history.set(record(),h)}h.push(snapshot);if(h.length>40)h.shift()}
 function eraseAt(p){
 const start=lastErase||p,steps=Math.max(1,Math.ceil(Math.hypot(p[0]-start[0],p[1]-start[1])/5));lastErase=p;
 const nodes=Array.from(svg.children).filter(el=>el!==guide);
 for(let i=nodes.length-1;i>=0;i--){const el=nodes[i],original=el.getAttribute('stroke-width');el.setAttribute('stroke-width',Math.max(15,Number(original)));let hit=false;
 for(let j=1;j<=steps&&!hit;j++)hit=el.isPointInStroke(new DOMPoint(start[0]+(p[0]-start[0])*j/steps,start[1]+(p[1]-start[1])*j/steps));
 el.setAttribute('stroke-width',original);if(hit){record().marks.splice(i,1);el.remove()}}
 }
 let edgeOffset=0;
 function onEdge(p,locked=false){const rad=ruler.angle*Math.PI/180,c=Math.cos(rad),v=Math.sin(rad),dx=p[0]-ruler.x,dy=p[1]-ruler.y,t=dx*c+dy*v;const normal=-dx*v+dy*c,offset=locked?edgeOffset:(normal>16?32:0);return {offset,distance:Math.abs(normal-offset),t,point:[ruler.x+t*c-offset*v,ruler.y+t*v+offset*c]}}

 function persist(){try{localStorage.setItem(key,JSON.stringify(records))}catch{hold.textContent='存储空间不足 · 当前记录仅本页保留'}}
 function chooseColor(b){setErase(false);color=b.dataset.color;dlg.querySelectorAll('[data-color]').forEach(x=>{x.style.color=x.dataset.color;x.setAttribute('aria-pressed',String(x===b))})}
 dlg.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>chooseColor(b));chooseColor(get('[data-color]'));
 function node(tag,attrs){const el=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el}
 function mark(m){
 const [x,y]=m.points[0],[a,b]=m.points.at(-1),dx=a-x,dy=b-y,len=Math.hypot(dx,dy);
 const line=(x,y,a,b)=>'M'+x+' '+y+'L'+a+' '+b;
 let path=line(x,y,a,b);
 if(['细笔','荧光笔'].includes(m.tool))path='M'+m.points.map(p=>p.join(' ')).join(' L')+' l0.01 0';
 if(m.tool==='表格'){path='';for(let i=0;i<=3;i++)path+=line(x+dx*i/3,y,x+dx*i/3,b)+line(x,y+dy*i/3,a,y+dy*i/3)}
 if(m.tool==='刻度尺'&&len){for(let t=0;t<=len;t+=10){const u=x+dx*t/len,v=y+dy*t/len,h=t%50?4:8;path+=line(u,v,u-dy*h/len,v+dx*h/len)}}
 const el=m.tool==='圆规'?node('circle',{cx:x,cy:y,r:len}):node('path',{d:path});
 if(m.tool==='虚线')el.setAttribute('stroke-dasharray','7 5');
 if(m.tool==='荧光笔')el.setAttribute('opacity','.32');el.setAttribute('stroke',m.color);el.setAttribute('stroke-width',m.width||1.6);el.setAttribute('stroke-linecap','round');el.setAttribute('stroke-linejoin','round');el.setAttribute('fill','none');return el
 }
 function render(){const r=record();r.height=Math.max(840,r.height||0);svg.replaceChildren(...r.marks.map(mark));svg.setAttribute('viewBox','0 0 '+width+' '+r.height);svg.style.aspectRatio=width+'/'+r.height;svg.className.baseVal=r.paper;paperSelect.value=r.paper;
 rec.replaceChildren(...records.map((_,i)=>new Option('学生 '+(records[i].student||i+1),i)));rec.value=index;requestAnimationFrame(syncScroll);setGuide()}
 function loadQuestion(){
 const p=items[Number(q.value)];key=['rb-board',classId,date,p?.id||'free'].join(':');
 try{records=JSON.parse(localStorage.getItem(key))}catch{records=null}
 if(!Array.isArray(records)||!records.length)records=[blank()];index=0;
 const area=get('article');area.replaceChildren();if(p){const h=document.createElement('strong'),body=document.createElement('div');h.textContent=p.title;area.append(h,body);viewContent(p,body)}else{area.textContent='自由板演'}
 render();sheet.scrollTop=0
 }
 (items.length?items:[{title:'自由板演'}]).forEach((p,i)=>q.add(new Option(p.title||'第 '+(i+1)+' 题',i)));q.value=Math.min(pageIndex,Math.max(0,items.length-1));q.onchange=()=>{loadQuestion();project()};loadQuestion();
 get('[data-shot]').onclick=()=>openClassroomShot(dlg,image=>{
 const p={id:crypto.randomUUID(),title:'截图题 '+(stored.length+1),images:[image],body:'[IMG:1@100]'};
 try{localStorage.setItem(shotKey,JSON.stringify([...stored,p]))}catch{throw Error('本机存储空间不足，请缩小截图范围')}
 if(shown){selected=[];display(false)}
 if(!items.length){items.push({id:'free',title:'自由板演',body:'',images:[]})}
 stored.push(p);items.push(p);q.add(new Option(p.title,items.length-1));q.value=items.length-1;loadQuestion();project();
 });
 rec.onchange=()=>{index=Number(rec.value);render();sheet.scrollTop=0};
 const number=get('[data-number]');number.onchange=()=>{const id=number.valueAsNumber;if(!Number.isInteger(id)||id<1||id>999)return;let next=records.findIndex((r,i)=>(r.student||i+1)===id);if(next<0){next=records.length;records.push({...blank(),student:id})}index=next;render();persist();sheet.scrollTop=0;number.value=''};number.onkeydown=e=>{if(e.key==='Enter')number.blur()};
 paperSelect.onchange=()=>{record().paper=paperSelect.value;render();persist()};
 
 get('[data-undo]').onclick=()=>{const old=history.get(record())?.pop();if(old)record().marks=old;else record().marks.pop();render();persist()};
 
 
 const blockWritingGesture=e=>{if(!shown&&(active!==null||sheet.contains(e.target))&&e.cancelable)e.preventDefault()};
 for(const event of ['touchmove','gesturestart','gesturechange'])dlg.addEventListener(event,blockWritingGesture,{passive:false,capture:true});
 let box;
 function syncScroll(){const scroll=get('[data-scroll]');scroll.max=Math.max(0,sheet.scrollHeight-sheet.clientHeight);scroll.value=sheet.scrollTop}
 sheet.onscroll=syncScroll;get('[data-scroll]').oninput=e=>sheet.scrollTop=Number(e.target.value);
 const sizeObserver=new ResizeObserver(syncScroll);sizeObserver.observe(sheet);
 function point(e){return [Math.round((e.clientX-box.left)*width/box.width),Math.round((e.clientY-box.top)*record().height/box.height)]}
 function move(e){if(e.pointerId!==active)return;let p=point(e);
 if(gesture==='erase'){eraseAt(p);return}
 if(gesture==='move'||gesture==='turn'){if(gesture==='turn')ruler.angle=Math.atan2(p[1]-ruler.y,p[0]-ruler.x)*180/Math.PI-before.offset;else{ruler.x=p[0]-before.x;ruler.y=p[1]-before.y}setGuide();return}
 if(gesture==='edge')p=onEdge(p,true).point;
 if(gesture!=='edge'&&['细笔','荧光笔'].includes(stroke.tool))stroke.points.push(p);else stroke.points[1]=p;svg.lastChild.replaceWith(mark(stroke))}
 svg.onpointerdown=e=>{if(shown||active!==null||e.button!==0)return;e.preventDefault();box=svg.getBoundingClientRect();active=e.pointerId;svg.setPointerCapture(active);const p=point(e);gesture='draw';before=record().marks.slice();
 if(erasing){gesture='erase';lastErase=null;eraseAt(p);return}
 if(guide?.contains(e.target)){gesture=e.target.hasAttribute('data-turn')?'turn':'move';before={x:p[0]-ruler.x,y:p[1]-ruler.y,offset:Math.atan2(p[1]-ruler.y,p[0]-ruler.x)*180/Math.PI-ruler.angle};return}
 const edge=ruler&&onEdge(p);if(edge&&edge.distance<=15&&Math.abs(edge.t)<=133&&['细笔','荧光笔','直线','虚线'].includes(tool.value)){gesture='edge';edgeOffset=edge.offset}
 stroke={tool:gesture==='edge'&&tool.value==='细笔'?'直线':tool.value,color:tool.value==='荧光笔'&&color==='#20242a'?'#efbd31':color,width:(tool.value==='荧光笔'?18:1.6)*Number(get('[data-width]').value),points:[gesture==='edge'?edge.point:p]};svg.append(mark(stroke))};
 svg.onpointermove=move;svg.onpointerup=e=>{if(e.pointerId!==active)return;move(e);if(gesture==='draw'||gesture==='edge'){remember(before);record().marks.push(stroke)}else if(gesture==='erase'&&record().marks.length!==before.length)remember(before);active=null;persist()};
 svg.onpointercancel=svg.onlostpointercapture=e=>{if(e.pointerId===active){if(gesture==='erase')record().marks=before;active=null;render()}};
 function buildGallery(){
 gallery.replaceChildren();
 for(const i of selected){
 const card=document.createElement('section'),label=document.createElement('strong');
 label.textContent='学生 '+(records[i].student||i+1);
 const drawing=node('svg',{'aria-label':label.textContent+'的作答'});
 drawing.style.cssText='display:block;width:100%;background:white';
 card.append(label,drawing);gallery.append(card);drawing.append(...records[i].marks.map(mark));
 const bounds=drawing.getBBox(),w=Math.max(150,bounds.width+32),h=Math.max(64,bounds.height+32);
 drawing.setAttribute('viewBox',[bounds.x-16,bounds.y-16,w,h].join(' '));
 }
 }
 const multiple=get('[data-multiple]'),list=picker.querySelector('[data-list]'),confirmSelection=picker.querySelector('[data-confirm]');
 function choices(){return Array.from(list.querySelectorAll('input:checked'),input=>Number(input.value))}
 multiple.onclick=()=>{
 list.replaceChildren();
 records.forEach((r,i)=>{const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.value=i;check.checked=i===index;label.style.cssText='display:inline-flex;align-items:center;padding:10px';label.append(check,'学生 '+(r.student||i+1));list.append(label)});
 confirmSelection.disabled=!choices().length;picker.showModal()
 };
 list.onchange=()=>confirmSelection.disabled=!choices().length;
 picker.querySelector('[data-back]').onclick=()=>picker.close();
 confirmSelection.onclick=()=>{selected=choices();picker.close();display(true)};
 function project(){
 if(!projection||projection.closed)return;
 const doc=projection.document,area=get('article').cloneNode(true);
 area.style.cssText='font-size:clamp(28px,3vw,56px);padding:1rem 4vw;overflow:auto;max-height:'+(shown?'22vh':'90vh');
 doc.body.replaceChildren(area);
 if(shown&&selected.length){doc.body.append(gallery.cloneNode(true))}else if(shown){const answer=svg.cloneNode(true);answer.style.cssText='display:block;width:92%;margin:auto';doc.body.append(answer)}
 }
 get('[data-project]').onclick=()=>{
 projection=window.open('','rb46projection','popup,width=1100,height=760');
 if(!projection){alert('请允许打开投屏窗口');return}
 const doc=projection.document;doc.title='课堂投屏';
 doc.head.replaceChildren(...Array.from(document.querySelectorAll('link[rel=stylesheet]'),el=>el.cloneNode(true)));
 const style=doc.createElement('style');style.textContent='body{background:white;margin:0}article img{max-width:95%;max-height:50vh}';doc.head.append(style);project()
 };
 function display(on){extra.hidden=true;extra.removeAttribute('open');get('[data-options]').setAttribute('aria-expanded','false');shown=on;rec.disabled=on;number.disabled=on;dlg.classList.toggle('showing',on);q.disabled=on;render();hold.textContent=on?'收起展示':'展示本份';
 if(on&&svg.childElementCount){const box=svg.getBBox(),w=Math.max(320,box.width+32),h=Math.max(100,box.height+32);svg.setAttribute('viewBox',[box.x-16,box.y-16,w,h].join(' '));svg.style.aspectRatio=w+'/'+h}
 svg.style.touchAction=on?'pan-y':'none';sheet.scrollTop=0;
 multiple.hidden=on;
 const paperArea=get('.paper-area');paperArea.hidden=Boolean(on&&selected.length);
 gallery.remove();
 if(paperArea.hidden){dlg.append(gallery);buildGallery()}
 project()}
 hold.onclick=()=>{selected=[];display(!shown)};
 const root=document.documentElement,scrollY=window.scrollY;
 root.style.setProperty('--board-body-top',-scrollY+'px');root.classList.add('board-open');
 dlg.addEventListener('keydown',e=>e.stopPropagation());get('[data-close]').onclick=()=>dlg.close();dlg.onclose=()=>{clearTimeout(clock);sizeObserver.disconnect();projection?.close();dlg.remove();root.classList.remove("board-open");root.style.removeProperty("--board-body-top");window.scrollTo(0,scrollY)};dlg.showModal()
}


function viewer(){
let title=published?.title||'今日数学课',list=filteredPages(published?.sections),p=list[pageIndex]||null;
let html=top(title,false)+'<div class="shell">'+sidebar()+'<section class="workspace"><div class="viewer-heading"><div><div class="eyebrow">DATE · '+esc(date)+'</div><h2>'+esc(title)+'</h2></div>'+
'<div class="row"><button data-act="board" class="primary smol">学生板演</button><button data-act="reload" class="smol">刷新课件</button><button data-act="fullscreen" class="smol">'+(full?'退出全屏':'全屏')+'</button></div></div>';
if(stage==='warmup') html+='<div class="row"><button data-act="equationWarmup" class="green">一元一次方程微练习</button></div>';
if(published){
 if(published.unlocked!==true){
 html+='<section class="classroom-lockbar" aria-label="课堂锁定状态">'+
 '<div><strong><span aria-hidden="true">🔒</span> 课前练习已开放</strong><p>其余教学环节暂时锁定。教师上课时输入7位口令即可开放当天全部内容。</p></div>'+
 '<div class="classroom-pin-tools"><input id="classroomPin" type="password" inputmode="numeric" autocomplete="off" maxlength="7" pattern="[0-9]{7}" aria-label="教师课堂解锁口令" placeholder="教师输入7位口令">'+
 '<button class="primary smol" data-act="unlockToday">解锁课堂</button></div>'+
 (unlockError?'<p class="unlock-error" role="alert">'+esc(unlockError)+'</p>':'')+'</section>';
 }else{
 html+='<div class="classroom-unlocked-status" aria-label="课堂已解锁">✓ 今日课堂已开放全部环节</div>';
 }
 html+=branchTabs(published.sections);
}
if(!published){html+='<div class="panel centered"><div class="empty"><h2>今日课件尚未发布</h2><p>请先从正式教师账号选择今天的日期，编辑课堂内容并点击“发布 / 更新给46号”。</p><button data-act="reload" class="primary">重新读取今日进度</button></div></div>';}
else if(!p){html+='<div class="panel centered"><div class="empty"><h2>当前环节暂无题目</h2><p>选择左侧已有题目的环节。</p></div></div>';}
else if(stage==='warmup'){
 html+='<div class="viewer-area panel warmup-viewer"><div class="viewer-heading"><div class="screen-marker">课前练习 · 全部 '+list.length+' 题 · 1 面</div><div class="screen-marker">RATIOBOT CLASSROOM</div></div>'+
 '<div class="warmup-viewer-grid">'+list.map((item,i)=>'<section class="warmup-viewer-item"><div class="warmup-viewer-label">'+(i+1)+'. '+esc(item.title||'课前练习')+'</div><div class="warmup-viewer-question" id="warmupViewer-'+i+'"></div></section>').join('')+'</div>'+
 '<div class="viewer-foot"><div class="row"><button data-act="previous">← 上一环节</button><button data-act="next" class="primary">下一环节 →</button></div><span class="small muted">课前练习不翻页；全部题目同屏显示，可滚动浏览</span></div></div>';
}
else{
html+='<div class="viewer-area panel"><div class="viewer-heading"><div class="screen-marker">'+esc(stageName())+' · '+(pageIndex+1)+' / '+list.length+'</div><div class="screen-marker">RATIOBOT CLASSROOM</div></div>'+
'<div class="viewer-title">'+esc(p.title||stageName()+' · 第'+(pageIndex+1)+'题')+'</div>'+((p.branch==='recall'&&recallTemplate(p))?'<div class="recall-controls"><span class="small muted">知识点关键词填空 · 请学生口头作答</span><button class="smol '+(revealedRecallPageId===p.id?'green':'')+'" data-act="toggleRecall">'+(revealedRecallPageId===p.id?'重新挖空':'显示原文')+'</button></div>':'')+'<div id="viewerBody" class="viewer-question"></div>'+
'<div class="viewer-foot"><div class="row"><button data-act="previous">← 上一页</button><button data-act="next" class="primary">下一页 →</button></div>'+
'<span class="small muted">方向键换页 · 数字 1–6 快速切换环节</span></div></div>';
}
html+='</section></div>';app.innerHTML=html;
if(p&&stage==='warmup')list.forEach((item,i)=>viewContent(item,$('#warmupViewer-'+i+'')));
else if(p)viewContent(p,$('#viewerBody'),revealedRecallPageId===p.id);
document.body.classList.toggle('fullscreen-mode',full);
}
function render(){if(role==='teacher')editor();else viewer();}
function inputChange(e){
if(role!=='teacher'||!draft)return;
if(e.target.id==='lessonTitle'){draft.title=e.target.value;mark();return;}
if(stage==='warmup'){
 const index=Number(e.target.dataset.warmupTitle??e.target.dataset.warmupBody);
 if(!Number.isInteger(index)||index<0||index>=pages().length)return;
 const target=pages()[index];
 if(e.target.dataset.warmupTitle!==undefined)target.title=e.target.value;
 else if(e.target.dataset.warmupBody!==undefined)target.body=e.target.value;
 else return;
 mark();renderWarmupPreviewOnly(index);return;
}
if(!paper())return;
if(e.target.id==='pageTitle'){paper().title=e.target.value;mark();renderPreviewOnly();}
if(e.target.id==='pageBody'){paper().body=e.target.value;mark();renderPreviewOnly();}
}
function renderWarmupPreviewOnly(i){
 const page=pages()[i];if(!page)return;
 const h=$('#warmupPreviewTitle-'+i);if(h)h.textContent=page.title||'题目 '+(i+1);
 viewContent(page,$('#warmupPreview-'+i));
}
function renderPreviewOnly(){const page=paper();if(!page)return;const h=$('#questionPreview h3');if(h)h.textContent=page.title||stageName()+' · 第'+(pageIndex+1)+'题';viewContent(page,$('#previewBody'));}
async function changeDate(v){
if(!validDay(v)||v===date)return;
if(role==='teacher'&&dirty){const ok=await saveDraft();if(!ok){note('草稿未保存，请先修复错误。',true);return;}}
date=v;if(role==='teacher')await loadDraft();else await loadPublic(true);
}
async function publish(){
if(!draft)return;
if(dirty){const ok=await saveDraft();if(!ok)return;}
const sections=blankSections();let total=0;
for(const s of STAGES){for(const p of draft.sections[s.id]){
if((!p.body.trim()&&!p.images.length&&!['geo-play','geo-course'].includes(p.sourceKind))||p.hidden===true)continue;
sections[s.id].push(safePage(p));total++;
}}
if(!total){note('请至少填写一道题后再发布。',true);return;}
const payload={class_id:classId,lesson_date:date,publisher_id:user.id,title:String(draft.title||'数学课堂 · '+date).slice(0,140),sections,published_at:new Date().toISOString()};
const q=await sb.from('classroom_day_public').upsert(payload,{onConflict:'class_id,lesson_date'}).select('published_at').single();
if(q.error){note('发布失败：'+(q.error.message||'请重试'),true);return;}
published={...payload,published_at:q.data?.published_at};render();note('✓ 已发布！46号打开 '+date+' 的课堂即可看到。');
}
async function withdraw(){
if(!published||!window.confirm('确认撤回 '+date+' 的课堂？46号将不再能看到当天课件。'))return;
const q=await sb.from('classroom_day_public').delete().eq('class_id',classId).eq('lesson_date',date);
if(q.error){note('撤回失败：'+q.error.message,true);return;}
published=null;render();note('已撤回发布。草稿仍保留。');
}
async function importPicture(file,ocr=false){
if(!file||!paper()||busyImport)return;
busyImport=true;note(ocr?'正在识别图片，请稍候…':'正在压缩课本图片…');
try{
const q=window.QuestionImport;if(!q)throw Error('图片导入组件未加载');
const target=paper(),id=target.id;
const result=ocr?await q.ocr(file,s=>note(s),{cancelled:false}):{images:[await q.imageData(file,{preserveAlpha:true})],text:'',note:'图片已插入'};
const current=paper();if(!current||current.id!==id){note('当前页已切换，请重新导入。',true);return;}
if(result.text?.trim())current.body+=(current.body.trim()?'\n\n':'')+result.text.trim();
for(const image of (result.images||[])){
 if(current.images.length>=8)break;
 current.images.push(image);current.body+=(current.body.trim()?'\n\n':'')+'[IMG:'+current.images.length+'@85]';
}
mark();render();note(result.note||'导入完成，请检查题目后发布。');
}catch(e){note('导入失败：'+(e?.message||e),true);}finally{busyImport=false;}
}
async function importWord(file){
if(!file||!paper()||busyImport)return;
busyImport=true;note('正在读取 Word，请稍候…');
try{
const target=paper(),id=target.id,r=await window.QuestionImport.docx(file);
if(!paper()||paper().id!==id){note('当前页已切换，请重新导入。',true);return;}
const parsed=window.QuestionImport.parse(r.text||'');
const title=parsed.title||'',body=parsed.body||r.text||'';
if(title&&!target.title)target.title=title.slice(0,160);
target.body+=(target.body.trim()?'\n\n':'')+body.trim();
for(const pic of r.images||[]){if(target.images.length>=8)break;target.images.push(pic);target.body+=(target.body.trim()?'\n\n':'')+'[IMG:'+target.images.length+'@85]';}
mark();render();note(r.note||'Word 题目已导入，发布前请校对。');
}catch(e){note('Word 导入失败：'+(e?.message||e),true);}finally{busyImport=false;}
}
function addPage(){
if(!draft)return;
if(pageStore().length>=50){note('每个主环节最多 50 页。',true);return;}
const item=createPage();
if(branchSet(stage).length)item.branch=branch;
pageStore().push(item);pageIndex=pages().length-1;mark();render();
}
async function clickAction(button){
const act=button.dataset.act;
if(act==='geoImport'&&role==='teacher'&&draft){
 const i=Number($('#geoChoice').value);geoChoice=i;button.disabled=true;
 try{const r=await fetch('./geometry6/'+i+'.json');if(!r.ok)throw Error('课时资源未能加载');const data=await r.json();
 for(const item of data)if(item.sourceKind==='geo-play'){item.sourceKind='geo-course';item.title=i===12?'互动课件 · 莫尔工坊、书签与全章快测':'互动课件 · 实验与数学科普'}
 const owned=p=>/^geometry6-/.test(p.id);let old=Object.values(draft.sections).flat().filter(owned);
 if(old.length&&!confirm('替换当天草稿中已加入的第6章课时及其修改？其他自编题目会保留。'))return;
 const sections={};for(const s of STAGES){const list=draft.sections[s.id].filter(p=>!owned(p));const add=data.flatMap((p,j)=>p.stage===s.id?[safePage({...p,id:'geometry6-'+i+'-'+j})]:[]);if(list.length+add.length>50)throw Error('环节页数超过50页，请先整理草稿');sections[s.id]=list.concat(add)}
 draft.sections=sections;if(!draft.title||geoTitles.includes(draft.title))draft.title=geoTitles[i];stage=data[0].stage;branch=data[0].branch||'activity';pageIndex=0;mark();render();await saveDraft();
 }catch(e){note(e.message,true)}finally{button.disabled=false}return;
}
if(act==='shotDraft'&&role==='teacher'&&paper()){
 const target=paper();openClassroomShot(document.body,image=>{
 if(paper()!==target)throw Error('当前题目已切换，请重新截图');
 if(target.images.length>=8)throw Error('本题已有 8 张图片');
 target.images.push(image);target.body+=(target.body?'\n\n':'')+'[IMG:'+target.images.length+'@85]';mark();render();note('截图已插入当前题目');
 });return;
}
if(act==='equationWarmup'&&role==='viewer'&&stage==='warmup'){
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','一元一次方程微练习');
 dialog.style.cssText='inset:0;margin:0;width:100%;max-width:none;height:100%;max-height:none;padding:0;border:0;background:var(--cream)';
 dialog.innerHTML='<header class="topbar"><strong class="brand">课前练习 · 一元一次方程</strong><span class="spacer"></span><button type="button">返回课堂</button></header><iframe title="方程微练习" src="./equation-warmup.html" style="border:0;width:100%;min-height:0;flex:1"></iframe>';
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
 dialog.style.display='flex';dialog.style.flexDirection='column';
 return;
}
if(act==='board'&&role==='viewer'){openBoard();return;}
if(act==='stage'){stageSelect(button.dataset.id);return;}
if(act==='toggleRecall'&&role==='viewer'){
 const selected=filteredPages(published?.sections)[pageIndex];
 if(selected?.branch==='recall'&&recallTemplate(selected)){revealedRecallPageId=revealedRecallPageId===selected.id?null:selected.id;render();}
 return;
}
if(act==='branch'){branchSelect(button.dataset.id);return;}
if(act==='page'){pageIndex=Math.max(0,Math.min(Number(button.dataset.i)||0,pages().length-1));render();return;}
if(act==='reload'){unlockError='';await loadPublic(true);note('已重新读取发布内容。');return;}
if(act==='unlockToday'){await unlockToday();return;}
if(act==='fullscreen'){
 try{
  if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();
 }catch(e){note('浏览器不支持全屏：'+(e?.message||''),true);}
 return;
}
if(act==='previous'||act==='next'){changePage(act==='next'?1:-1);return;}
if(role!=='teacher')return;
if(act==='applyCurriculum'){await fillFromCurriculum();return;}
if(act==='togglePageVisibility'&&stage==='knowledge'&&paper()){
 paper().hidden=paper().hidden!==true;mark();render();return;
}
if(act==='toggleBranchVisibility'&&stage==='knowledge'){
 const subset=pages();if(!subset.length)return;
 const hide=!subset.every(p=>p.hidden===true);
 for(const p of subset)p.hidden=hide;
 mark();render();return;
}
if(act==='add'){addPage();return;}
if(stage==='warmup'&&['warmupUp','warmupDown','warmupRemove'].includes(act)){
 const index=Number(button.dataset.i),store=pageStore();
 if(!Number.isInteger(index)||index<0||index>=store.length)return;
 if(act==='warmupRemove'){if(!window.confirm('删除这一道课前练习？'))return;store.splice(index,1);}
 else{const offset=act==='warmupUp'?-1:1,swap=index+offset;if(swap<0||swap>=store.length)return;[store[index],store[swap]]=[store[swap],store[index]];}
 pageIndex=0;mark();render();return;
}
if(act==='left'||act==='right'){
const i=pageIndex,j=i+(act==='left'?-1:1),visible=pages();if(j<0||j>=visible.length)return;
const arr=pageStore(),first=arr.indexOf(visible[i]),second=arr.indexOf(visible[j]);
if(first<0||second<0)return;
[arr[first],arr[second]]=[arr[second],arr[first]];pageIndex=j;mark();render();return;
}
if(act==='duplicate'){
const p=paper();if(!p)return;const copy=safePage(p);copy.id=unique();
const store=pageStore(),i=store.indexOf(p);store.splice(i+1,0,copy);
pageIndex++;mark();render();return;
}
if(act==='delete'){
if(!paper()||!window.confirm('删除当前题目页？'))return;
const store=pageStore(),i=store.indexOf(paper());if(i>=0)store.splice(i,1);
pageIndex=Math.max(0,Math.min(pageIndex,pages().length-1));mark();render();return;
}
if(act==='save'){await saveDraft(true);return;}
if(act==='publish'){await publish();return;}
if(act==='withdraw'){await withdraw();return;}
}
document.addEventListener('input',e=>inputChange(e));
document.addEventListener('change',async e=>{
if(e.target.id==='lessonDate'){await changeDate(e.target.value);return;}
if(e.target.id==='curriculumLesson'){selectedLessonKey=e.target.value;return;}
if(e.target.id==='curriculumImport'){await importCatalogFile(e.target.files?.[0]);return;}
if(e.target.dataset.warmupFile&&role==='teacher'&&stage==='warmup'){
 const i=Number(e.target.dataset.i);
 if(!Number.isInteger(i)||i<0||i>=pages().length)return;
 pageIndex=i;
 if(e.target.dataset.warmupFile==='image')await importPicture(e.target.files?.[0]);
 if(e.target.dataset.warmupFile==='ocr')await importPicture(e.target.files?.[0],true);
 if(e.target.dataset.warmupFile==='word')await importWord(e.target.files?.[0]);
 pageIndex=0;return;
}
if(e.target.id==='fileImage'){await importPicture(e.target.files?.[0]);}
if(e.target.id==='fileOCR'){await importPicture(e.target.files?.[0],true);}
if(e.target.id==='fileWord'){await importWord(e.target.files?.[0]);}
});
document.addEventListener('paste',async e=>{
if(role!=='teacher'||(e.target.id!=='pageBody'&&e.target.dataset.warmupBody===undefined))return;
const item=Array.from(e.clipboardData?.items||[]).find(it=>it.type.startsWith('image/'));
if(item){e.preventDefault();if(stage==='warmup')pageIndex=Number(e.target.dataset.warmupBody)||0;await importPicture(item.getAsFile());if(stage==='warmup')pageIndex=0;}
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)clickAction(b).catch(x=>note(x.message||String(x),true));});
document.addEventListener('keydown',e=>{
if(role!=='viewer'||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||''))return;
if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();changePage(e.key==='ArrowRight'?1:-1);}
if(/^[1-6]$/.test(e.key))stageSelect(STAGES[Number(e.key)-1].id);
});
document.addEventListener('fullscreenchange',()=>{full=!!document.fullscreenElement;document.body.classList.toggle('fullscreen-mode',full);const b=$('[data-act="fullscreen"]');if(b)b.textContent=full?'退出全屏':'全屏';});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
boot();
})();