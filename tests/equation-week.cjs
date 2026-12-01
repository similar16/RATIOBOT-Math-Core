/* Exercise real solo picks and the activity card across dates, devices and accounts. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = process.env.SITE_DIR || 'site';
const script = fs.readFileSync(path.join(root, 'equation-week.js'), 'utf8');
const gameHtml = fs.readFileSync(path.join(root, 'games/equation-spotlight/index.html'), 'utf8');
const prefix = 'rb_202612_eq_';
const rooms = [];
const remote = {A:{display_name:'A'}, B:{display_name:'B'}};
let now = Date.parse('2026-12-01T12:00:00+08:00');
const tick = () => new Promise(resolve => setImmediate(resolve));

function browser(html, route) {
  const dom = new JSDOM(html, {url:'https://school.example/'+route, runScripts:'outside-only', pretendToBeVisual:true});
  rooms.push(dom);
  dom.window.Date.now = () => now;
  dom.window.eval(script);
  return dom.window;
}

function hub() {
  const w = browser('<section id="equationWeekHome"></section><section id="equationWeekGrowth"></section><details><section id="equationWeekArchive"></section></details>', '');
  let account = 'A', offline = false;
  const nav = [];
  const client = {
    async getUser() {
      if (offline) throw Error('offline');
      return {data:{user:{id:account,user_metadata:{...remote[account]}}}};
    },
    async getSession() {return {data:{session:{access_token:account,user:{id:account}}}};},
    async updateMilestones(token, patch) {
      Object.assign(remote[token],patch); return {id:token,user_metadata:{...remote[token]}};
    },
  };
  const api = w.EquationWeek.mount({identity:()=>account, profileKey:()=>account, auth:()=>client,
    go:(id,opts)=>nav.push([id,opts?.equationCode])});
  api.refresh();
  const el = selector => w.document.querySelector('#equationWeekHome '+selector);
  return {w, api, el, nav, offline(value){offline=value;}, login(id){account=id;api.refresh();}};
}

async function play(mode) {
  const w = browser(gameHtml, 'games/equation-spotlight/index.html?mode='+mode+'&from=ratiobot&quest=equation-week#play');
  w.sessionStorage.setItem(prefix+'game_owner',JSON.stringify({uid:'A',profile:'A'}));
  w.localStorage.setItem('ratiobot_student_db_v8',JSON.stringify({current:'A'}));
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const scripts = [...w.document.scripts].filter(s => !s.src && (!s.type || s.type==='text/javascript'));
  for (const s of scripts) {
    let text = s.textContent;
    if (text.includes('function applyMove(')) {
      text += `\nwindow.testPick = async (correct) => {
        const lane = game.lanes[0], question=lane.questions.length-1, record=lane.questions[question];
        const q=card(game,record,0);
        return send({type:'pick',game:game.id,side:0,question,attempt:record.picks.length,
          step:correct?q.error:(q.error===0?1:0),token:correct?q.targets[0]:0});
      };`;
    }
    w.eval(text);
  }
  const keys = () => Object.keys(w.localStorage).filter(key => key.startsWith(prefix+'A:day')&&key.includes('_error'));
  if (mode==='solo') {
    assert.equal(await w.testPick(false),''); assert.equal(keys().length,0);
    for (let i=1;i<=3;i++) {assert.equal(await w.testPick(true),''); assert.equal(keys().length,Math.min(i,2));}
    assert.match(w.document.querySelector('#notice').textContent,/2 类错误/);
  } else {
    await w.testPick(true);
    assert.equal(keys().length,0);
  }
  return keys().map(key=>[key,w.localStorage.getItem(key)]);
}

(async()=>{
  try {
    const first=hub(), {start,end}=first.w.EquationWeek;
    await tick();
    assert.equal(first.el('[data-eqw=d]').disabled,true);
    assert.equal(first.api.record('equations'),'');
    now=start; first.api.refresh();
    first.el('select').value='D1';first.el('[data-eqw=d]').click();first.el('[data-eqw="i"]').click();
    assert.deepEqual(first.nav,[['specialPractice','D1'],['wordProblems',undefined]]);
    assert.match(first.api.record('equations'),/已完成/);
    assert.equal(first.api.record('equations'),'');
    assert.equal(first.el('[data-eqw=claim]').disabled,true);

    const day=86400000;
    const markGame=async()=>{for(const [k,v] of await play('solo')) first.w.localStorage.setItem(k,v);first.api.refresh();};
    await markGame(); await play('pk');
    assert.match(first.el('[data-eqw=g]').textContent,/2\/2/);
    first.offline(true);first.api.record('model');await tick();
    assert.equal(first.el('[data-eqw=claim]').disabled,true);
    assert.equal(remote.A[prefix+'day0_model'],undefined);
    first.offline(false);first.w.dispatchEvent(new first.w.Event('online'));await tick();
    assert.equal(remote.A[prefix+'day0_model'],now);
    now=start+day-1;
    assert.equal(first.api.record('equations'),'');
    now=start+day;
    first.api.record('equations');first.api.record('model');await markGame();await tick();
    assert.match(first.el('.eqw-top').textContent,/2 \/ 4 天/);
    assert.equal(first.el('[data-eqw=claim]').disabled,true,'two dense days cannot stand in for four days');
    assert.doesNotMatch(first.el('.eqw-top').parentNode.textContent,/刻度尺|线段 AB/);
    now=start+day*3;first.api.record('equations');
    now=start+day*5;first.api.record('model');await tick();
    assert.equal(first.el('[data-eqw=claim]').disabled,false);
    assert.match(first.el('[data-eqw=claim]').textContent,/神秘基础道具/);
    const next=hub();await tick();
    assert.equal(next.el('[data-eqw=claim]').disabled,false);
    now=end;next.api.refresh();
    assert.equal(next.api.record('model'),'');
    const archive=next.w.document.querySelector('#equationWeekArchive');
    assert.equal(next.w.document.querySelector('#equationWeekHome').hidden,true);
    assert.equal(next.w.document.querySelector('#equationWeekGrowth').hidden,true);
    archive.querySelector('[data-eqw=claim]').click();await tick();
    assert.equal(remote.A[prefix+'ruler'],end);
    assert.equal(remote.A.display_name,'A');
    assert.equal(archive.querySelector('[data-eqw=claim]'),null);
    assert.match(archive.querySelector('summary').textContent,/神秘基础道具 ×1/);
    assert.doesNotMatch(archive.textContent,/刻度尺/);
    const tool=archive.querySelector('details'),slider=tool.querySelector('input');
    slider.value='7.5';slider.dispatchEvent(new next.w.Event('input'));
    assert.match(tool.querySelector('output').textContent,/7.5 个单位/);
    next.login('B');await tick();
    assert.equal(archive.hidden,false);
    assert.match(archive.textContent,/未达成/);
    assert.deepEqual(remote.B,{display_name:'B'});
    const legacy=first.w.EquationWeek.progress({equations:start,error1:start,error2:start,model:start+day});
    assert.equal(legacy.count,2);assert.equal(legacy.games,1);
    const missingGame=first.w.EquationWeek.progress({day0_equations:start,day1_equations:start+day,day2_model:start+2*day,day3_model:start+3*day});
    assert.equal(missingGame.count,4);assert.equal(missingGame.eligible,false);
    console.log('PASS four Shanghai practice dates, daily limits, game picks, mystery reward, archived claims and account isolation');
  } finally {for(const dom of rooms)dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
