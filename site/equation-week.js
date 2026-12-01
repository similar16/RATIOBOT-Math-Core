/* One dated activity. A student's independent milestones are grow-only account data. */
(function (root) {
  'use strict';
  const start = Date.parse('2026-12-02T00:00:00+08:00');
  const end = Date.parse('2026-12-07T21:00:00+08:00');
  const active = at => at >= start && at < end;
  const prefix = 'rb_202612_eq_';
  const contextKey = prefix + 'game_owner';
  const kinds = Array.from({length:10}, (_,i) => 'error' + i);
  const milestones = ['equations', ...kinds, 'model', 'ruler'];
  const valid = (key,at) => Number.isSafeInteger(at) && (key === 'ruler' ? at >= start : active(at));
  const itemKey = (uid,key) => prefix + uid + ':' + key;
  const sessionValues = new Map();
  function stored(name) {
    try {return Number(root.localStorage.getItem(name) || sessionValues.get(name));}
    catch {return Number(sessionValues.get(name));}
  }
  function read(uid) {
    const state = {};
    if (!uid) return state;
    for (const key of milestones) {
      const at = stored(itemKey(uid,key));
      if (valid(key,at)) state[key] = at;
    }
    return state;
  }
  function remember(uid,key,at) {
    if (!uid || !milestones.includes(key) || !valid(key,at)) return false;
    const name = itemKey(uid,key), old = stored(name);
    if (valid(key,old)) return false;
    try {root.localStorage.setItem(name,String(at));}
    catch {sessionValues.set(name,at);}
    return true;
  }
  function progress(state) {
    const errors = Math.min(3,kinds.filter(key => state[key]).length);
    const count = Number(!!state.equations) + Number(errors === 3) + Number(!!state.model);
    return {errors,count,eligible:count === 3,owned:!!state.ruler};
  }
  function gameOwner() {
    try {
      const context = JSON.parse(root.sessionStorage.getItem(contextKey) || 'null');
      const db = JSON.parse(root.localStorage.getItem('ratiobot_student_db_v8') || 'null');
      return context?.uid && db?.current === context.profile ? context.uid : '';
    } catch {return '';}
  }
  function openGameFor(uid,profile) {
    try {root.sessionStorage.setItem(contextKey,JSON.stringify({uid,profile}));} catch {}
  }
  function recordError(uid,kind) {
    if (!uid || uid !== gameOwner() || !Number.isInteger(kind) || !kinds[kind] || !active(Date.now())) return '';
    try {
      if (progress(read(uid)).errors >= 3 || !remember(uid,kinds[kind],Date.now())) return '';
      const n = progress(read(uid)).errors;
      return n === 3 ? '已找对 3 类错误. 返回 RATIOBOT 即可同步任务进度.' : '本次任务已找对 '+n+' / 3 类错误.';
    } catch {return '本机未能保存任务进度，请检查浏览器存储后重试.';}
  }
  function mount({identity,profileKey,auth,go}) {
    const home = document.getElementById('equationWeekHome');
    const growth = document.getElementById('equationWeekGrowth');
    let mountedUid = '', busy = false, again = false, syncMessage = '', retryTimer;
    const names = ['去分母','去括号','移项','合并同类项','系数化为一','混合练习'];
    function render() {
      const uid = identity(), now = Date.now();
      const state = read(uid), p = progress(state);
      const upcoming = now < start, expired = now >= end;
      for (const node of [home,growth]) {
        if (!node) continue;
        node.hidden = !uid || (expired && !p.eligible && !p.owned) || (node === home && expired && p.owned);
        if (node.hidden) {node.replaceChildren();continue;}
        const off = upcoming || expired ? ' disabled' : '';
        const choice = node.querySelector('select')?.value || 'D6';
        const details = node.querySelector('details')?.open || false;
        const position = node.querySelector('input[type=range]')?.value || '5';
        const ruler = p.owned ? '<details data-ruler><summary>使用第六章基础道具 · 刻度尺 ×1</summary><label>移动 B 点，读出线段 AB 的长度 <input type="range" min="0" max="10" step="0.5" value="5" aria-label="B 点刻度"></label><div class="eqw-scale"><i></i></div><div class="eqw-ticks"><span>0</span><span>5</span><span>10</span></div><output>A 在 0，B 在 5，AB 长 5 个单位.</output></details>' : '';
        node.innerHTML = '<div class="eqw-top"><h3>方程限时任务</h3><strong>'+p.count+' / 3 项</strong></div>'+
          '<p>12 月 2 日至 7 日 21:00（北京时间）. 建议先找茬，再选对应的 D 专项，隔一两天做一道 I 应用题. 也可以自己安排顺序，完成三项领一把第六章刻度尺.</p>'+
          '<ul><li><span><b>D 专项练习</b>任选一套 5 题，错步订正后也算完成.</span><span><select aria-label="选择 D 专项">'+names.map((n,i)=>'<option value="D'+(i+1)+'">D'+(i+1)+' '+n+'</option>').join('')+'</select> <button type="button" class="ghost small" data-eqw="d"'+off+'>'+ (state.equations?'已完成 · 再练':'去练习')+'</button></span></li>'+
          '<li><span><b>方程找茬</b>单人模式点准 3 种不同错因，可以分局累计.</span><button type="button" class="ghost small" data-eqw="g"'+off+'>单人找茬 · '+p.errors+'/3</button></li>'+
          '<li><span><b>I 解决问题</b>完成 1 道需要求解和检验的应用题，可以用提示. 仅看示范不计.</span><button type="button" class="ghost small" data-eqw="i"'+off+'>'+(state.model?'已完成 · 再练':'去做一题')+'</button></li></ul>'+
          (p.owned ? ruler : '<button type="button" class="primary" data-eqw="claim"'+(p.eligible?'':' disabled')+'>'+(p.eligible?'领取第六章刻度尺 ×1':upcoming?'12 月 2 日开放':'完成三项后领取')+'</button>')+
          '<small role="status" class="eqw-sync"></small>';
        node.querySelector('select').value=choice;
        node.querySelector('.eqw-sync').textContent=syncMessage;
        const rulerBox=node.querySelector('details');
        if(rulerBox){
          rulerBox.open=details;
          const slider=rulerBox.querySelector('input');
          slider.value=position;
          slider.oninput=()=>{rulerBox.querySelector('i').style.width=(Number(slider.value)*10)+'%';rulerBox.querySelector('output').textContent='A 在 0，B 在 '+slider.value+'，AB 长 '+slider.value+' 个单位.';};
          slider.oninput();
        }
      }
    }
    // Only this event's timestamp keys are patched. Auth refreshes never replace profile snapshots.
    async function sync() {
      const uid=identity(), client=auth();
      if(!uid||!client)return;
      if(busy){again=true;return;}
      busy=true;again=false;
      try {
        const {data,error}=await client.getUser();
        if(error)throw error;
        if(uid!==identity()||data?.user?.id!==uid)return;
        const remote=data.user.user_metadata||{};
        for(const key of milestones)remember(uid,key,remote[prefix+key]);
        const local=read(uid),patch={};
        for(const [key,at] of Object.entries(local))if(!valid(key,remote[prefix+key]))patch[prefix+key]=at;
        if(Object.keys(patch).length){
          // Bind this request to the captured account even if another tab switches sessions.
          const session=await client.getSession(), token=session.data?.session?.access_token;
          if(!token||session.data.session.user?.id!==uid||identity()!==uid)return;
          const result=await client.updateMilestones(token,patch);
          if(result.id!==uid||!Object.entries(patch).every(([k])=>valid(k.slice(prefix.length),result.user_metadata?.[k])))throw Error('未确认');
        }
        if(uid===identity()){clearTimeout(retryTimer);syncMessage=Object.keys(local).length?'进度已同步.':'';}
      } catch {
        if(uid===identity()){syncMessage='暂未同步，已记录的进度保存在本机.';clearTimeout(retryTimer);retryTimer=setTimeout(sync,45000);}
      } finally {
        busy=false;render();
        if(again){again=false;void sync();}
      }
    }
    function refresh(){
      const uid=identity();
      if(uid!==mountedUid){mountedUid=uid;syncMessage='';clearTimeout(retryTimer);if(uid)void sync();}
      render();
    }
    function record(key){
      const uid=identity();
      if(!['equations','model'].includes(key)||!uid||!active(Date.now())||!remember(uid,key,Date.now()))return '';
      syncMessage='已记录，正在同步.';render();void sync();
      return '限时任务 · '+(key==='equations'?'D 专项练习':'I 解决问题')+'已完成.';
    }
    function launch(direct){
      const uid=identity();if(!uid)return;
      openGameFor(uid,profileKey());
      const url=new URL('games/equation-spotlight/index.html',document.baseURI);
      url.searchParams.set('from','ratiobot');url.searchParams.set('v','eq-week-202612');
      if(direct){url.searchParams.set('mode','solo');url.searchParams.set('quest','equation-week');url.hash='play';}
      root.location.assign(url.href);
    }
    for(const node of [home,growth])node?.addEventListener('click',e=>{
      const action=e.target.closest('[data-eqw]')?.dataset.eqw,uid=identity();
      if(!action||!uid)return;
      if(action==='claim'){
        if(!progress(read(uid)).eligible||!remember(uid,'ruler',Date.now()))return;
        syncMessage='已领取，正在同步.';render();void sync();return;
      }
      if(!active(Date.now())){render();return;}
      if(action==='d')go('specialPractice',{equationCode:node.querySelector('select').value});
      if(action==='i')go('wordProblems');
      if(action==='g')launch(true);
    });
    const revisit=()=>{refresh();if(identity())void sync();};
    root.addEventListener('online',revisit);
    root.addEventListener('pageshow',e=>{if(e.persisted)revisit();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)revisit();});
    root.addEventListener('storage',e=>{if(identity()&&e.newValue&&e.key?.startsWith(prefix+identity()+':')){render();void sync();}});
    for(const boundary of [start,end]){const wait=boundary-Date.now();if(wait>=0&&wait<2147483647)setTimeout(render,wait+50);}
    return {refresh,launch,record};
  }
  root.EquationWeek={start,end,active,progress,mount,gameOwner,recordError};
})(typeof window==='undefined'?globalThis:window);
