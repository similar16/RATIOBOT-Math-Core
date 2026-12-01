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
  const w = browser('<section id="equationWeekHome"></section><section id="equationWeekGrowth"></section>', '');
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
  const keys = () => Object.keys(w.localStorage).filter(key => key.startsWith(prefix+'A:error'));
  if (mode==='solo') {
    assert.equal(await w.testPick(false),''); assert.equal(keys().length,0);
    for (let i=1;i<=3;i++) {assert.equal(await w.testPick(true),''); assert.equal(keys().length,i);}
    assert.match(w.document.querySelector('#notice').textContent,/3 类错误/);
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
    const marks=await play('solo');
    await play('pk');
    for (const [key,at] of marks) first.w.localStorage.setItem(key,at);
    first.w.dispatchEvent(new first.w.Event('online')); await tick();
    assert.match(first.el('[data-eqw=g]').textContent,/3\/3/);
    first.offline(true);first.api.record('model');await tick();
    assert.equal(first.el('[data-eqw=claim]').disabled,false);
    assert.equal(remote.A[prefix+'model'],undefined);
    first.offline(false);first.w.dispatchEvent(new first.w.Event('online'));await tick();
    assert.equal(remote.A[prefix+'model'],now);
    const next=hub();await tick();
    assert.equal(next.el('[data-eqw=claim]').disabled,false);
    now=end;next.api.refresh();
    assert.equal(next.api.record('model'),'');
    next.el('[data-eqw=claim]').click(); await tick();
    assert.equal(remote.A[prefix+'ruler'],end);
    assert.equal(remote.A.display_name,'A');
    assert.equal(next.w.document.querySelector('#equationWeekHome').hidden,true);
    const tool=next.w.document.querySelector('#equationWeekGrowth details');
    assert.match(tool.textContent,/刻度尺 ×1/);
    const slider=tool.querySelector('input');slider.value='7.5';slider.dispatchEvent(new next.w.Event('input'));
    assert.match(tool.querySelector('output').textContent,/7.5 个单位/);
    next.login('B');await tick();
    assert.equal(next.w.document.querySelector('#equationWeekGrowth').hidden,true);
    assert.deepEqual(remote.B,{display_name:'B'});
    first.w.dispatchEvent(new first.w.Event('online'));await tick();
    assert.equal(first.w.document.querySelectorAll('#equationWeekGrowth details').length,1);
    console.log('PASS equation week dates, solo game scoring, cross-device progress, account isolation, late claim and ruler');
  } finally {for(const dom of rooms)dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
