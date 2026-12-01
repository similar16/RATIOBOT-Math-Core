/* One dated activity. A student's independent milestones are grow-only account data. */
(function (root) {
  'use strict';
  const start = Date.parse('2026-12-02T00:00:00+08:00');
  const end = Date.parse('2026-12-07T21:00:00+08:00');
  const active = at => at >= start && at < end;
  const prefix = 'rb_202612_eq_';
  const contextKey = prefix + 'game_owner';
  const kinds = Array.from({length:10}, (_,i) => 'error' + i);
  const tasks = ['equations', ...kinds, 'model'];
  const days = Array.from({length:6}, (_,i) => i);
  const dayOf = at => Math.floor((at - start) / 86400000);
  const dated = (day,task) => 'day' + day + '_' + task;
  // Read the original single-credit timestamps too, so an older client still contributes on its actual date.
  const milestones = [...tasks, ...days.flatMap(day => tasks.map(task => dated(day,task))), 'ruler'];
  function valid(key,at) {
    if (!Number.isSafeInteger(at)) return false;
    if (key === 'ruler') return at >= start;
    return active(at) && (!key.startsWith('day') || key.startsWith('day'+dayOf(at)+'_'));
  }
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
    const perDay = days.map(day => {
      const has = task => !!state[dated(day,task)] || (state[task] && dayOf(state[task]) === day);
      const errors = Math.min(2,kinds.filter(has).length);
      const equations = !!has('equations'), model = !!has('model');
      return {errors,equations,model,done:equations || model || errors === 2};
    });
    const count = perDay.filter(d => d.done).length;
    const equations = perDay.filter(d => d.equations).length;
    const games = perDay.filter(d => d.errors === 2).length;
    const models = perDay.filter(d => d.model).length;
    return {perDay,count,equations,games,models,eligible:count>=4 && equations>=2 && games>=2 && models>=2,owned:!!state.ruler};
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
      const at=Date.now(), day=dayOf(at), state=read(uid), key=kinds[kind];
      if (!active(at) || progress(state).perDay[day].errors>=2 ||
          (state[key] && dayOf(state[key])===day) || !remember(uid,dated(day,key),at)) return '';
      const n = progress(read(uid)).perDay[day].errors;
      return n===2 ? '今日已找对 2 类错误. 返回 RATIOBOT 同步练习日.' : '今日已找对 1 / 2 类错误.';
    } catch {return '本机未能保存任务进度，请检查浏览器存储后重试.';}
  }
  function mount({identity,profileKey,auth,go}) {
    const home = document.getElementById('equationWeekHome');
    const growth = document.getElementById('equationWeekGrowth');
    const archive = document.getElementById('equationWeekArchive');
    let mountedUid = '', busy = false, again = false, syncMessage = '', retryTimer;
    const names = ['去分母','去括号','移项','合并同类项','系数化为一','混合练习'];
    function render() {
      const uid = identity(), now = Date.now();
      const state = read(uid), p = progress(state);
      const upcoming = now < start, expired = now >= end;
      const today = p.perDay[dayOf(now)];
      const dayLabel = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric'});
      for (const node of [home,growth,archive]) {
        if (!node) continue;
        node.hidden = !uid || (node===archive ? !expired : expired);
        if (node.hidden) {node.replaceChildren();continue;}
        const choice = node.querySelector('select')?.value || 'D6';
        const details = node.querySelector('details')?.open || false;
        const position = node.querySelector('input[type=range]')?.value || '5';
        const off = upcoming ? ' disabled' : '';
        const reward = p.owned ? '<details><summary>已领取第六章神秘基础道具 ×1 · 使用道具</summary><label>移动 B 点，读出线段 AB 的长度 <input type="range" min="0" max="10" step="0.5" value="5" aria-label="移动 B 点"></label><div class="eqw-scale"><i></i></div><div class="eqw-ticks"><span>0</span><span>5</span><span>10</span></div><output></output></details>' :
          p.eligible ? '<button type="button" class="primary" data-eqw="claim">领取第六章神秘基础道具 ×1</button>' :
          expired ? '<p>本期已结束 · 未达成领取条件</p>' : '<button type="button" class="primary" data-eqw="claim" disabled>达标后领取神秘基础道具 ×1</button>';
        const daysDone = n => Math.min(n,2)+'/2 天';
        const calendar = days.map(day => '<span class="'+(p.perDay[day].done?'done':'')+'">'+dayLabel.format(start+day*86400000)+(p.perDay[day].done?' ✓':'')+'</span>').join('');
        const head = '<div class="eqw-top"><h3>方程限时任务</h3><strong>练习日 '+Math.min(p.count,4)+' / 4 天</strong></div>';
        if (expired) {
          node.innerHTML = head+'<p>12 月 2–7 日 · D 专项 '+daysDone(p.equations)+' · 找茬 '+daysDone(p.games)+' · I 解决问题 '+daysDone(p.models)+'</p>'+reward+'<small role="status" class="eqw-sync"></small>';
        } else {
          node.innerHTML = head+
            '<p>12 月 2–7 日，7 日 21:00 截止（北京时间）. 任选至少 4 天，三项各练满 2 天. 可以隔天做，已点亮的日期会保留.</p>'+
            '<div class="eqw-days" aria-label="练习日期">'+calendar+'</div>'+
            '<ul><li><span><b>D 专项练习 · '+daysDone(p.equations)+'</b>当天完成 1 套 5 题，错步全部订正也计入.</span><span><select aria-label="选择 D 专项">'+names.map((n,i)=>'<option value="D'+(i+1)+'">D'+(i+1)+' '+n+'</option>').join('')+'</select> <button type="button" class="ghost small" data-eqw="d"'+off+'>'+(today?.equations?'今日已完成':'去练习')+'</button></span></li>'+
            '<li><span><b>方程找茬 · '+daysDone(p.games)+'</b>当天在单人模式找对 2 类不同错误，可以分局累计.</span><button type="button" class="ghost small" data-eqw="g"'+off+'>今日找茬 '+(today?.errors||0)+'/2</button></li>'+
            '<li><span><b>I 解决问题 · '+daysDone(p.models)+'</b>当天完成 1 道应用题的求解和检验，可以用提示.</span><button type="button" class="ghost small" data-eqw="i"'+off+'>'+(today?.model?'今日已完成':'去做一题')+'</button></li></ul>'+
            '<p>四天安排参考：第 1、3 天找茬后做一套 D，第 2、4 天各做一道 I. 也可以分六天，每天只做一项.</p>'+reward+'<small role="status" class="eqw-sync"></small>';
          node.querySelector('select').value=choice;
        }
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
      const at=Date.now(), day=dayOf(at);
      if(!['equations','model'].includes(key)||!uid||!active(at)||!remember(uid,dated(day,key),at))return '';
      syncMessage='已记录，正在同步.';render();void sync();
      return '限时任务 · '+(key==='equations'?'D 专项练习':'I 解决问题')+'今日已完成.';
    }
    function launch(direct){
      const uid=identity();if(!uid)return;
      openGameFor(uid,profileKey());
      const url=new URL('games/equation-spotlight/index.html',document.baseURI);
      url.searchParams.set('from','ratiobot');url.searchParams.set('v','eq-week-202612-days');
      if(direct){url.searchParams.set('mode','solo');url.searchParams.set('quest','equation-week');url.hash='play';}
      root.location.assign(url.href);
    }
    for(const node of [home,growth,archive])node?.addEventListener('click',e=>{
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
    for(const boundary of [...days.map(d=>start+d*86400000),end]){const wait=boundary-Date.now();if(wait>=0&&wait<2147483647)setTimeout(render,wait+50);}
    return {refresh,launch,record};
  }
  root.EquationWeek={start,end,active,progress,mount,gameOwner,recordError};
})(typeof window==='undefined'?globalThis:window);
