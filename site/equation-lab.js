/* Guided observations use the same stage objects and checker as equation practice. */
(function (root) {
  'use strict';
  const rules = [
    {id:'D1', title:'去分母', short:'等式两边同乘一个非零数。', steps:['找出各分母的公倍数。','两边每一项都乘，包括原来没有分母的项。']},
    {id:'D2', title:'去括号', short:'把括号外的因数分配给括号内的每一项。', steps:['连同符号读出括号前的因数。','逐项相乘，写出每一项的新符号。']},
    {id:'D3', title:'移项', short:'两边同时加上或减去同一个式子，可以把一项移到另一边。', steps:['把含未知数的项移到一边，常数项移到另一边。','移过等号的项变号，留在原边的项保留原符号。']},
    {id:'D4', title:'合并同类项', short:'分别化简等号两边。', steps:['在同一边找同类项，连同符号读出系数。','系数相加，字母和相应的指数不变。']},
    {id:'D5', title:'系数化为一', short:'等式两边都除以未知数的系数。', steps:['读出未知数的系数，包括它的符号。','两边都除以这个非零系数，写出方程的解。']},
    {id:'D6', title:'混合练习', short:'观察方程的形式，逐行变形。', steps:['先看是否需要去分母、去括号。','移项、合并同类项，再将未知数的系数化为一。']}
  ];
  function chapters(originalRules) {
    return [
      {title:'第2章 · 有理数', rules:originalRules.filter(r=>!r.id.startsWith('alg_'))},
      {title:'第3章 · 代数式', rules:originalRules.filter(r=>r.id.startsWith('alg_'))},
      {title:'第4章 · 一元一次方程', rules}
    ];
  }

  // These distractors illustrate individual errors for three identified bank examples.
  const examples = [
    {index:0, errors:{
      clear:['5-(x+1)=5x','左边的常数也要乘 5。'],
      expand:['25-x+1=5x','括号前的负号也作用于常数项。'],
      move:['-x+5x=-25+1','右边的项移到左边时，连同符号一起改变。'],
      combine:['-4x=-24','左边两项的系数都是负数。'],
      unit:['x=-4','两边同除以负数，注意商的符号。']
    }},
    {index:3, errors:{
      clear:['3(x+1)-1=2(2-3x)','等号左边单独的常数也要乘 6。'],
      expand:['3x+1-6=-6x+4','左边括号里的第二项也要乘 3。'],
      move:['3x-6x=4-3+6','右边带负号的未知数项移到左边后要变号。'],
      combine:['9x=1','右边的常数要连同各自的符号一起计算。'],
      unit:['x=\\frac{9}{7}','用右边的常数除以未知数的系数，注意分子和分母的位置。']
    }},
    {index:4, alternate:'\\frac{10x-3}{4}=\\frac{10x+1}{5}+2', errors:{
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
  function mount(host, code, openPractice) {
    const engine=root.MathIsleEquationEngine;
    const topic=engine.topics.find(item=>item.code===code);
    const questions=engine.getSet('D6',1);
    const math=tex=>root.katex.renderToString(tex,{trust:false,output:'htmlAndMathml'});
    let sample=0, position=0;
    function draw() {
      const example=examples[sample], q=questions[example.index];
      const stages=code==='D6'?q.stages:q.stages.filter(s=>s.focus===topic.id);
      const step=stages[position], rule=rules.find(r=>r.title===step.label);
      const [error,hint]=example.errors[step.focus];
      const alternate=step.focus==='clear' && example.alternate;
      const choices=shuffle([step.target,error,...(alternate?[alternate]:[])]);
      host.innerHTML='<div class="eq-lab-head"><span>示例 '+(sample+1)+' / '+examples.length+'</span><button type="button" data-example>换一道</button></div>'+
        '<div class="eq-lab-formula">'+math(step.tex)+'</div>'+
        '<h4>'+(stages.length>1?'第 '+(position+1)+' / '+stages.length+' 步 · ':'')+step.label+'</h4>'+
        '<p>'+(alternate?'选择一种可行的变形。可以先把小数分母化为整数。':'哪一行完成了这一步？')+'</p>'+
        '<div class="eq-lab-choices">'+choices.map((v,i)=>'<button type="button" data-choice="'+i+'">'+math(v)+'</button>').join('')+'</div>'+
        '<div class="eq-lab-feedback" role="status"></div><div class="eq-lab-actions">'+
        '<button type="button" data-next hidden>下一步</button><button type="button" data-practice>去练 '+code+' '+topic.name+'</button></div>';
      const status=host.querySelector('[role=status]'), next=host.querySelector('[data-next]');
      host.querySelectorAll('[data-choice]').forEach(button=>{
        button.onclick=()=>{
          const chosen=choices[Number(button.dataset.choice)];
          const correct=engine.checkStep(step,...sides(chosen)).ok;
          button.dataset.result=correct?'correct':'wrong';
          if(!correct){status.textContent=hint+' 再选一次。';return;}
          host.querySelectorAll('[data-choice]').forEach(b=>{b.disabled=true;});
          status.textContent='正确。'+rule.short;
          if(alternate) {
            status.textContent=chosen===alternate?'正确。先将分子和分母同时扩大 10 倍，再把等式两边同乘 20，可得到':'正确。也可以先改写两个分数，得到';
            status.insertAdjacentHTML('beforeend','<div class="eq-lab-formula">'+math(chosen===alternate?step.target:alternate)+'</div>');
          }
          next.hidden=false;
          next.textContent=position+1<stages.length?'下一步':'再试一例';
        };
      });
      function changeExample(){sample=(sample+1)%examples.length;position=0;draw();}
      host.querySelector('[data-example]').onclick=changeExample;
      next.onclick=()=>{if(position+1===stages.length)return changeExample();position++;draw();};
      host.querySelector('[data-practice]').onclick=()=>openPractice(code);
    }
    draw();
  }
  root.EquationRuleLab={chapters,mount};
})(window);
