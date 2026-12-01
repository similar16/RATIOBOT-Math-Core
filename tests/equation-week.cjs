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
  const keys = () => Object.keys(w.localStorage).filter(key => key.startsWith(prefix+'A:day')&&key.includes('_game-'));
  if (mode==='solo') {
    assert.equal(await w.testPick(false),''); assert.equal(keys().length,0);
    for (let i=1;i<=3;i++) {assert.equal(await w.testPick(true),''); assert.equal(keys().length,Math.min(i,2));}
    assert.match(w.document.querySelector('#notice').textContent,/2\/2 题/);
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
    assert.equal(first.api.record('equations','D1-1'),'');
    now=start; first.api.refresh();
    first.el('select').value='D1';first.el('[data-eqw=d]').click();first.el('[data-eqw="i"]').click();
    assert.deepEqual(first.nav,[['specialPractice','D1'],['wordProblems',undefined]]);
    const {api}=first;
    const day=86400000;
    const doSet=id=>api.record('equations',id), doModel=id=>api.record('model',id);
    const markGame=async()=>{for(const [k,v] of await play('solo'))first.w.localStorage.setItem(k,v);first.api.refresh();};
    assert.equal(doSet('D1-0'),'');assert.equal(doSet('D7-1'),'');
    assert.match(doSet('D1-1'),/1\/2 套/);assert.equal(doSet('D1-1'),'');
    assert.match(first.el('[data-eqw=d]').textContent,/1\/2 套/);
    assert.match(doSet('D1-2'),/2\/2 套/);assert.equal(doSet('D2-1'),'');
    await markGame();await play('pk');
    assert.match(first.el('[data-eqw=g]').textContent,/2\/2 题/);
    first.offline(true);
    assert.match(doModel('TB-I20'),/1\/2 题/);assert.equal(doModel('TB-I20'),'');
    assert.match(doModel('G10-05'),/2\/2 题/);await tick();
    assert.equal(first.el('[data-eqw=claim]').disabled,true,'one complete day cannot earn the reward');
    assert.equal(remote.A[prefix+'day0_model-TB-I20'],undefined);
    first.offline(false);first.w.dispatchEvent(new first.w.Event('online'));await tick();
    assert.equal(remote.A[prefix+'day0_model-TB-I20'],now);
    now=start+day-1;assert.equal(doSet('D6-50'),'');
    now=start+2*day;
    assert.match(doSet('D1-1'),/1\/2 套/);assert.match(doSet('D6-50'),/2\/2 套/);
    await markGame();await tick();assert.match(doModel('TB-I20'),/1\/2 题/);await tick();
    assert.match(first.el('.eqw-top').textContent,/2 \/ 3 项/);
    assert.equal(first.el('[data-eqw=claim]').disabled,true,'one application on the second date is insufficient');
    const secondDevice=hub();await tick();
    assert.match(secondDevice.el('[data-eqw="i"]').textContent,/1\/2 题/);
    assert.equal(secondDevice.api.record('model','TB-I20'),'');
    assert.match(secondDevice.api.record('model','G10-05'),/2\/2 题/);await tick();
    first.w.dispatchEvent(new first.w.Event('online'));await tick();
    assert.equal(first.el('[data-eqw=claim]').disabled,false,'all three can finish on the same two nonconsecutive dates');
    assert.doesNotMatch(first.el('.eqw-top').parentNode.textContent,/刻度尺|线段 AB|至少 4 天/);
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
    const stats=first.w.EquationWeek.progress;
    const legacy=stats({equations:start,error1:start,error2:start,model:start+day});
    assert.equal(legacy.perDay[0].equations,1);assert.equal(legacy.games,1);
    const spread={};
    for(let i=0;i<6;i++){
      const marks=[['equations-D2-1','equations-D2-2'],['game-1-0-L','game-1-1-L'],['model-TB-I20','model-G10-05']][i%3];
      for(const key of marks)spread['day'+i+'_'+key]=start+i*day;
    }
    assert.equal(stats(spread).eligible,true,'different categories may use different pairs of dates, and two errors can have the same cause');
    delete spread['day3_equations-D2-1'];
    assert.equal(stats(spread).eligible,false);
    console.log('PASS two sets or problems per Shanghai date on two dates per activity, exercise identities, cross-device counts and archived claim');
  } finally {for(const dom of rooms)dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
