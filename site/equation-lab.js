/* Guided observations use the same stage objects and checker as equation practice. */
(function (root) {
  'use strict';
  const rules = [
    {id:'D1', title:'去分母', short:'等式两边同乘一个非零数。', steps:['先求各分母的最小公倍数。','两边每一项都乘，包括原来没有分母的项。']},
    {id:'D2', title:'去括号', short:'把括号外的因数分配给括号内的每一项。', steps:['连同符号读出括号前的因数。','逐项相乘，写出每一项的新符号。']},
    {id:'D3', title:'移项', short:'两边同时加上或减去同一个式子，可以把一项移到另一边。', steps:['把含未知数的项移到一边，常数项移到另一边。','移过等号的项变号，留在原边的项保留原符号。']},
    {id:'D4', title:'合并同类项', short:'分别化简等号两边。', steps:['在同一边找同类项，连同符号读出系数。','系数相加，字母和相应的指数不变。']},
    {id:'D5', title:'系数化为一', short:'等式两边都除以未知数的系数。', steps:['读出未知数的系数，包括它的符号。','两边都除以这个非零系数，写出方程的解。']},
    {id:'D6', title:'混合练习', short:'观察方程的形式，逐行变形。', steps:['先看是否需要去分母、去括号。','移项、合并同类项，再将未知数的系数化为一。']}
  ];
  const property1 = {
    id:'property1', icon:'±', title:'等式的基本性质 1',
    short:'等式两边都加上（或减去）同一个数或整式，所得结果仍是等式。',
    steps:['看清两边加上或减去的对象。','两边的操作和对象要对应。'],
    symbols:['a=b\\quad\\Longrightarrow\\quad a\\pm m=b\\pm m'],
    original:['2x+1','5'],
    options:[
      {label:'保持原样', op:'', result:['2x+1','5']},
      {label:'减去 1', op:'-1', result:['2x','4']},
      {label:'加上 3', op:'+3', result:['2x+4','8']},
      {label:'减去 2x', op:'-2x', result:['1','5-2x']},
      {label:'加上 x+1', op:'+(x+1)', result:['3x+2','x+6']},
      {label:'减去 x+1', op:'-(x+1)', result:['x','4-x']}
    ], practice:'D3'
  };
  const property2 = {
    id:'property2', icon:'×÷', title:'等式的基本性质 2',
    short:'等式两边都乘（或除以）同一个数（除数不能为 0），所得结果仍是等式。',
    steps:['看清两边同乘或同除的数。','做除法前先检查除数。'],
    symbols:['a=b\\quad\\Longrightarrow\\quad am=bm','a=b,\\ m\\ne 0\\quad\\Longrightarrow\\quad \\frac{a}{m}=\\frac{b}{m}'],
    original:['-2x','4'],
    options:[
      {label:'保持原样', op:'', result:['-2x','4']},
      {label:'除以 −2', op:'\\div(-2)', result:['x','-2']},
      {label:'乘以 −2', op:'\\times(-2)', result:['4x','-8']},
      {label:'除以 2', op:'\\div 2', result:['-x','2'], factor:'half'},
      {label:'乘以 1/2', op:'\\times\\frac12', result:['-x','2'], factor:'half'},
      {label:'乘以 0', op:'\\times 0', result:['0','0'], zeroProduct:true},
      {label:'除以 0', op:'\\div 0', undefined:true}
    ], practice:'D5'
  };
  const properties=[property1,property2];
  const math=tex=>root.katex.renderToString(tex,{trust:false,output:'htmlAndMathml'});
  const box=tex=>'<div class="eq-lab-formula">'+math(tex)+'</div>';
  function propertyText(p){
    return '<p class="eq-source">苏科版七上 · 第 107 页</p><p class="eq-law-text">'+p.short+'</p>'+
      p.symbols.map(line=>'<div class="eq-symbols">'+math(line)+'</div>').join('');
  }
  function mountProperty(host,p,openPractice){
    const optionList=p.options.map((o,i)=>'<option value="'+i+'">'+o.label+'</option>').join('');
    host.innerHTML=propertyText(p)+'<section class="eq-manip"><h4>两边怎样变，等式仍成立？</h4>'+
      box(p.original.join('='))+'<div class="eq-operands">'+['左边','右边'].map((side,i)=>
        '<label>'+side+'<select data-side="'+i+'">'+optionList+'</select></label>').join('')+'</div>'+
      '<div data-preview class="eq-symbols"></div><div class="eq-lab-actions"><button type="button" data-test>检验变形</button></div>'+
      '<div class="eq-lab-feedback" role="status"></div></section>'+
      '<div class="eq-lab-actions"><button type="button" data-practice>去练 '+p.practice+' '+(p===property1?'移项':'系数化为一')+'</button></div>';
    const selects=[...host.querySelectorAll('[data-side]')], status=host.querySelector('[role=status]');
    const choices=()=>selects.map(s=>p.options[Number(s.value)]);
    function expression(i,option){
      const side=p.original[i];
      return option.op&&p===property2?'('+side+')'+option.op:side+option.op;
    }
    function preview(){
      status.replaceChildren();
      const [l,r]=choices();
      host.querySelector('[data-preview]').innerHTML=math(expression(0,l)+'\\mathrel{\\overset{?}{=}}'+expression(1,r));
    }
    selects.forEach(s=>s.onchange=preview);
    host.querySelector('[data-test]').onclick=()=>{
      const [l,r]=choices();
      if(l.undefined||r.undefined){status.textContent='除数不能为 0。除以 0 没有意义，两边都这样做也不成立。';return;}
      if(!l.op&&!r.op){status.textContent='先给左边和右边各选一个操作。';return;}
      if(l!==r && !(l.factor&&l.factor===r.factor)){
        status.textContent='检查两边的操作。这样不能用这条性质保证所得结果仍是等式。';return;
      }
      const result=l.result[0]+'='+r.result[1];
      let explanation='两边都'+l.label+'，所得结果仍是等式。';
      if(l!==r)explanation='除以 2 和乘以它的倒数是同一种变形，所得结果仍是等式。';
      if(l.zeroProduct)explanation='同乘 0，所得等式成立。但任意数都满足新等式，从中已无法确定原方程的解。';
      status.innerHTML='<p>'+explanation+'</p>'+box(result);
    };
    host.querySelector('[data-practice]').onclick=()=>openPractice(p.practice);
    preview();
  }

  function chapters(originalRules) {
    return [
      {title:'第2章 · 有理数', rules:originalRules.filter(r=>!r.id.startsWith('alg_'))},
      {title:'第3章 · 代数式', rules:originalRules.filter(r=>r.id.startsWith('alg_'))},
      {title:'第4章 · 一元一次方程', rules:[...properties,...rules]}
    ];
  }

  // These distractors illustrate individual errors for three identified bank examples.
  const examples = [
    {index:2, move:'2-2x', divisor:2,
      expansion:'2(2x-1)=4x-2', combined:'(4-2)x=2x',
      check:[['\\frac{2(-3/2)-1}{3}','-\\frac43'],['\\frac{2(-3/2)+1}{6}-1','-\\frac13-1','-\\frac43']],
      errors:{
      clear:['2(2x-1)=2x+1-1','右边单独的常数也要乘 6。'],
      expand:['4x-1=2x+1-6','括号里的第二项也要乘 2。'],
      move:['4x+2x=1-6+2','右边的正未知数项移到左边需变号。'],
      combine:['6x=-3','左边两项的系数是 4 和负 2。'],
      unit:['x=\\frac{3}{2}','负数除以正数，商为负。']
    }},
    {index:3, move:'-3+6+6x', divisor:9,
      expansion:'2(2-3x)=4-6x', combined:'(3+6)x=9x',
      check:[['\\frac{\\frac79+1}{2}-1','\\frac89-1','-\\frac19'],['\\frac{2-3\\cdot\\frac79}{3}','\\frac{-1/3}{3}','-\\frac19']], errors:{
      clear:['3(x+1)-1=2(2-3x)','等号左边单独的常数也要乘 6。'],
      expand:['3x+1-6=-6x+4','左边括号里的第二项也要乘 3。'],
      move:['3x-6x=4-3+6','右边带负号的未知数项移到左边后要变号。'],
      combine:['9x=1','右边的常数要连同各自的符号一起计算。'],
      unit:['x=\\frac{9}{7}','用右边的常数除以未知数的系数，注意分子和分母的位置。']
    }},
    {index:0, move:'-25+1-5x', divisor:-6,
      expansion:'-(x+1)=-x-1', combined:'(-1-5)x=-6x',
      check:[['5-\\frac{4+1}{5}','4'],['4']], errors:{
      clear:['5-(x+1)=5x','左边的常数也要乘 5。'],
      expand:['25-x+1=5x','括号前的负号也作用于常数项。'],
      move:['-x+5x=-25+1','右边的项移到左边时，连同符号一起改变。'],
      combine:['-4x=-24','左边两项的系数都是负数。'],
      unit:['x=-4','两边同除以负数，注意商的符号。']
    }},
    {index:4, move:'15-40x', divisor:10,
      expansion:'5(10x-3)=50x-15', combined:'(50-40)x=10x',
      check:[['\\frac{5.9-0.3}{0.4}','14'],['\\frac{5.9+0.1}{0.5}+2','12+2','14']], alternate:'\\frac{10x-3}{4}=\\frac{10x+1}{5}+2', errors:{
      clear:['5(10x-3)=4(10x+1)+2','分子、分母同乘时单独的常数不变。整条方程同乘时，单独的常数也要乘。'],
      expand:['50x-3=40x+4+40','左边括号里的第二项也要乘 5。'],
      move:['50x-40x=4+40-15','左边的负常数移到右边要变号。'],
      combine:['10x=51','把右边的三个常数连同符号相加。'],
      unit:['x=\\frac{10}{59}','右边的常数是被除数，未知数的系数是除数。']
    }}
  ];
  function sides(tex) {
    return tex.replace(/\\(?:left|right)/g,'').replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g,'($1)/($2)').split('=');
  }
  function shuffle(items) {
    for (let i=items.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  const reasons={
    clear:'等式的基本性质 2', expand:'乘法分配律', move:'等式的基本性质 1',
    combine:'合并同类项法则', unit:'等式的基本性质 2'
  };
  const alternatives={
    clear:'乘法分配律', expand:'等式的基本性质 2', move:'合并同类项法则',
    combine:'等式的基本性质 1', unit:'等式的基本性质 1'
  };
  function action(example,step,q){
    const [left,right]=step.tex.split('=');
    switch(step.focus){
      case 'clear':{
        const n=q.multiplier.n;
        const parts=example.alternate?example.alternate.split('='):[left,right];
        return {words:example.alternate?'先把各分数的小数分母化成整数，再给两边每一项同乘':'两边每一项都乘',value:String(n),
          formula:n+'\\left('+parts[0]+'\\right)='+n+'\\left('+parts[1]+'\\right)'};
      }
      case 'expand':return {words:'括号外的因数乘括号内每一项，连同符号一起乘。',formula:example.expansion};
      case 'move':{
        const v=example.move;
        return {words:'两边同时加上',value:v,formula:left+'+\\left('+v+'\\right)='+right+'+\\left('+v+'\\right)'};
      }
      case 'combine':return {words:'等号两边分别合并。系数相加，字母部分不变。',formula:example.combined};
      case 'unit':{
        const v=String(example.divisor);
        return {words:'两边同时除以',value:v,formula:'\\frac{'+left+'}{'+v+'}=\\frac{'+right+'}{'+v+'}'};
      }
    }
  }
  function lcmNotation(q){
    return q.denominators.length===1 ? String(q.multiplier.n) : '\\left['+q.denominators.join(',')+'\\right]='+q.multiplier.n;
  }
  function mountLcm(host,q,example,onCorrect){
    const denominators=q.denominators, least=q.multiplier.n;
    const denominatorList=denominators.map(d=>math(String(d))).join('、');
    host.innerHTML='<h5>求分母的最小公倍数</h5>'+
      (example.alternate?'<p>先把每个分数的分子、分母同时乘 10，把小数分母化成整数。</p>'+box(example.alternate):'')+
      '<p>分母有 '+denominatorList+'。</p><form class="eq-lcm-form"><label>最小公倍数 <input type="text" inputmode="numeric" maxlength="16" autocomplete="off"></label>'+
      '<button type="submit">核对</button></form><details class="eq-notes"><summary>帮我列倍数</summary>'+
      '<div data-multiples></div><div class="eq-lab-actions"><button type="button" data-more>再列一轮</button></div></details>'+
      '<div class="eq-lab-feedback" role="status"></div>';
    const form=host.querySelector('form'), input=form.querySelector('input'), status=host.querySelector('[role=status]');
    const more=host.querySelector('[data-more]');
    let round=1n;
    function listMultiples(){
      const rows=denominators.map(d=>{
        const values=[];
        for(let k=1n;k<=round && k*d<=least;k++)values.push(k*d);
        return '<div class="eq-symbols">'+math(String(d))+' 的倍数：'+math(values.join(',\\;'))+'</div>';
      });
      host.querySelector('[data-multiples]').innerHTML=rows.join('');
      more.hidden=denominators.every(d=>round*d>=least);
    }
    listMultiples();
    more.onclick=()=>{round++;listMultiples();};
    input.oninput=()=>{input.removeAttribute('aria-invalid');status.replaceChildren();};
    form.onsubmit=event=>{
      event.preventDefault();
      const raw=input.value.normalize('NFKC').trim();
      const value=/^\d{1,16}$/.test(raw)?BigInt(raw):0n;
      if(value!==least){
        input.setAttribute('aria-invalid','true');
        const missed=denominators.filter(d=>value%d!==0n);
        if(value<=0n)status.textContent='请输入一个正整数。';
        else if(missed.length)status.innerHTML=math(String(value))+' 不能被 '+missed.map(d=>math(String(d))).join('、')+' 整除，再试一次。';
        else status.textContent='这是公倍数。再找一找，有没有更小的正公倍数？';
        return;
      }
      input.removeAttribute('aria-invalid'); input.readOnly=true; form.querySelector('button').disabled=true;
      const divisions=denominators.map(d=>least+'\\div '+d+'='+least/d);
      status.innerHTML='<p>正确。'+(denominators.length===1?'这个分母的最小正倍数是 ':'')+math(lcmNotation(q))+'。'+
        '</p><div class="eq-symbols">'+math(divisions.join('\\qquad '))+'</div>';
      onCorrect();
    };
  }
  function annotatedBoard(q,completed,example){
    function row(tex){
      const [left,right]=tex.split('=');
      return '<tr><td>'+math(left)+'</td><td>'+math('=')+'</td><td>'+math(right)+'</td></tr>';
    }
    const lines=completed.map(step=>{
      const op=action(example,step,q);
      return '<tr><td colspan="3" class="eq-annotation">'+step.label+' · '+reasons[step.focus]+'<br>'+
        (step.focus==='clear'?'分母的最小公倍数：'+math(lcmNotation(q))+'<br>':'')+op.words+
        (op.value?' '+math(op.value):'')+'</td></tr>'+row(step.target);
    }).join('');
    return '<div class="eq-board-scroll"><table class="eq-board" aria-label="逐行解方程"><tbody>'+row(q.tex)+lines+'</tbody></table></div>';
  }
  function options(values,attr,formula=false){
    return values.map((value,i)=>'<button type="button" '+attr+'="'+i+'">'+(formula?math(value):value)+'</button>').join('');
  }
  function mark(button,ok){button.dataset.result=ok?'correct':'wrong';}
  function mount(host,code,openPractice){
    const property=properties.find(p=>p.id===code);
    if(property){mountProperty(host,property,openPractice);return;}
    const engine=root.MathIsleEquationEngine,topic=engine.topics.find(item=>item.code===code);
    const questions=engine.getSet('D6',1);
    let sample=0,position=0;
    const chooseExample=(i)=>{sample=i;position=0;draw();};
    function header(){
      return '<div class="eq-lab-head"><label>示例 <select data-example aria-label="选择示例">'+
        ['手写例（3）','手写例（4）','含负号的括号','小数分母'].map((name,i)=>'<option value="'+i+'"'+(i===sample?' selected':'')+'>'+name+'</option>').join('')+
        '</select></label></div>';
    }
    function bindHeader(){
      host.querySelector('[data-example]').onchange=e=>chooseExample(Number(e.target.value));
      host.querySelector('[data-practice]').onclick=()=>openPractice(code);
    }
    const practice='<button type="button" data-practice>去练 '+code+' '+topic.name+'</button>';
    function verify(q,example){
      const answer=q.stages[q.stages.length-1].target;
      host.innerHTML=header()+'<h4>检验方程的解</h4>'+box(q.tex)+'<p>算得 '+math(answer)+'，怎样检验？</p>'+
        '<div class="eq-lab-choices">'+options(['代入原方程，分别计算左边和右边。','代入最后一行，核对它和刚算出的解。'],'data-verify')+'</div>'+
        '<div class="eq-lab-feedback" role="status"></div><details class="eq-notes"><summary>查看完整板书</summary>'+
        annotatedBoard(q,q.stages,example)+'</details><div class="eq-lab-actions"><button type="button" data-replay>重做本例</button>'+practice+'</div>';
      bindHeader();
      host.querySelector('[data-replay]').onclick=()=>chooseExample(sample);
      host.querySelectorAll('[data-verify]').forEach(b=>b.onclick=()=>{
        const ok=b.dataset.verify==='0',status=host.querySelector('[role=status]');mark(b,ok);
        if(!ok){status.textContent='最后一行来自推导。回到原方程，分别计算左右两边，才能检查中间的变形。';return;}
        const value=example.check[0].at(-1);
        status.innerHTML='<p>把 '+math(answer)+' 代入原方程。</p>'+example.check.map((line,i)=>'<div class="eq-symbols"><b>'+(i?'右边':'左边')+'</b> '+math('='+line.join('='))+'</div>').join('')+
          '<p>两边都等于 '+math(value)+'，所以 '+math(answer)+' 是原方程的解。</p>';
        host.querySelectorAll('[data-verify]').forEach(el=>el.disabled=true);
      });
    }
    function draw(){
      const example=examples[sample],q=questions[example.index];
      const stages=code==='D6'?q.stages:q.stages.filter(s=>s.focus===topic.id);
      if(position===stages.length){verify(q,example);return;}
      const step=stages[position],op=action(example,step,q),reason=reasons[step.focus];
      const [error,hint]=example.errors[step.focus];
      const alt=step.focus==='clear'&&example.alternate;
      const choices=shuffle([step.target,error,...(alt?[alt]:[])]);
      const basis=shuffle([reason,alternatives[step.focus]]);
      const law=step.focus==='move'?property1:['clear','unit'].includes(step.focus)?property2:null;
      const otherHint=step.focus==='clear'?'等号右边移来的项忘记变号。':
        step.focus==='expand'?'未知数的系数和常数颠倒了位置。':
        step.focus==='move'?'同一边的两项合并时，指数相加了。':'去分母时漏乘了原来的常数项。';
      const pitfalls=shuffle([hint,otherHint]);
      host.innerHTML=header()+box(step.tex)+'<h4>'+(stages.length>1?'第 '+(position+1)+' / '+stages.length+' 步 · ':'')+step.label+'</h4>'+
        (step.focus==='clear'?'<section class="eq-manip eq-lcm" data-lcm></section>':'')+
        '<section data-basis'+(step.focus==='clear'?' hidden':'')+'><p>这一步的依据是什么？</p><div class="eq-lab-choices eq-compact">' +options(basis,'data-reason')+'</div>'+
        '<p class="eq-lab-feedback" data-reason-feedback role="status"></p></section>'+
        '<section data-transform hidden><p class="eq-annotation">'+op.words+(op.value?' '+math(op.value):'')+'</p><div class="eq-symbols">'+math(op.formula)+'</div>'+
        (law?'<details class="eq-notes"><summary>查看'+law.title+'</summary>'+propertyText(law)+'</details>':'')+
        '<p>'+(alt?'下面哪些变形可行？任选一种。':'按这个操作，下一行怎么写？')+'</p><div class="eq-lab-choices">'+options(choices,'data-choice',true)+'</div>'+
        '<div class="eq-lab-feedback" data-answer-feedback role="status"></div>'+
        '<details class="eq-notes" data-pitfall><summary>辨一处错</summary>'+box(error)+'<p>这行错在哪里？</p><div class="eq-lab-choices">'+options(pitfalls,'data-cause')+'</div>'+
        '<p class="eq-lab-feedback" data-cause-feedback role="status"></p></details></section>'+
        (code==='D6'&&position?'<details class="eq-notes"><summary>回看已完成的板书</summary>'+annotatedBoard(q,stages.slice(0,position),example)+'</details>':'')+
        '<div class="eq-lab-actions"><button type="button" data-next hidden></button>'+practice+'</div>';
      bindHeader();
      const get=s=>host.querySelector(s),all=s=>[...host.querySelectorAll(s)];
      if(step.focus==='clear'){
        mountLcm(get('[data-lcm]'),q,example,()=>{get('[data-basis]').hidden=false;});
      }
      all('[data-reason]').forEach(b=>b.onclick=()=>{
        const ok=basis[Number(b.dataset.reason)]===reason;mark(b,ok);
        get('[data-reason-feedback]').textContent=ok?'依据正确。':({
          clear:'观察整个等式的两边分别乘了什么。',expand:'观察括号外的因数怎样作用于各项。',
          move:'想一想，怎样在等式两边同时加减同一个整式？',combine:'这里只在等号的同一边化简。',
          unit:'想一想，两边同时除以哪个数能得到未知数本身？'
        })[step.focus];
        if(ok){all('[data-reason]').forEach(el=>el.disabled=true);get('[data-transform]').hidden=false;}
      });
      all('[data-cause]').forEach(b=>b.onclick=()=>{
        const ok=pitfalls[Number(b.dataset.cause)]===hint;mark(b,ok);
        get('[data-cause-feedback]').textContent=ok?'找到了。'+hint:'再对照原式与本步操作，找出最先改变的那一项。';
        if(ok)all('[data-cause]').forEach(el=>el.disabled=true);
      });
      all('[data-choice]').forEach(b=>b.onclick=()=>{
        const chosen=choices[Number(b.dataset.choice)],ok=engine.checkStep(step,...sides(chosen)).ok;
        mark(b,ok);const status=get('[data-answer-feedback]');
        if(!ok){status.textContent=hint+' 再选一次。';return;}
        all('[data-choice]').forEach(el=>el.disabled=true);
        status.textContent='这一步正确。';
        if(alt){
          status.textContent=chosen===alt?'正确。分母化为整数后，两边再同乘 20，得到':'正确。也可以先把两个分数改写成';
          status.insertAdjacentHTML('beforeend',box(chosen===alt?step.target:alt));
        }
        const next=get('[data-next]');next.hidden=false;
        next.textContent=position+1<stages.length?'下一步':code==='D6'||code==='D5'?'代回原方程检验':'再试一例';
      });
      get('[data-next]').onclick=()=>{
        if(position+1===stages.length&&code!=='D6'&&code!=='D5'){chooseExample((sample+1)%examples.length);return;}
        position++;draw();
      };
    }
    draw();
  }
  root.EquationRuleLab={chapters,mount};
})(window);
