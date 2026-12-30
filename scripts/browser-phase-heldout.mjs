/** An ordinary article submitted once, then operated locally in the offline demo. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {browserDriver} from './browser-driver.mjs';

const b=browserDriver('phase-heldout');
const article={
  title:'同步解调为什么要对准相位？',layout:'article',
  controls:[
    {key:'phase',label:'本振相位差',min:0,max:180,step:15,value:0,unit:'°'},
    {key:'boost',label:'低通后增益 ×2',kind:'toggle',value:0}
  ],
  derive:{factor:'(1+boost)*cos(phase*PI/180)/2'},
  blocks:[
    {type:'text',body:'把 DSB-SC 信号与同频、单位幅度的本振相乘，再用理想低通滤波器去掉二倍频项。拖动相位滑块，比较两条波形。'},
    {type:'chart',title:'原信号与解调输出',x:{min:0,max:1,label:'时间 / 周期'},y:{min:-1.2,max:1.2,label:'幅度'},
      bindings:{a:'factor'},series:[
        {label:'原信号',expr:'sin(2*PI*x)'},
        {label:'解调输出',expr:'a*sin(2*PI*x)',keyPoints:[0.25,0.75]}
      ]},
    {type:'text',title:'相位差 {{/shared/phase|integer}}°',body:'理想低通后 y = x cos(φ) / 2。开启额外增益才会把它放大两倍。\n\n当前输出相对于原信号的系数为 **{{/derived/factor|fixed:2}}**。'}
  ]
};

// Use the built host executor with the same dependency stubs as source-checks.
// The browser consumes that result, independently checking the client compiler.
const host=vm.createContext({TextEncoder,console,VIEJavaScriptParser:vm.Script,defineTool:x=>x,args:JSON.stringify({document:article})});
const code=readFileSync(path.join(b.root,'package/lib/index.js'),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/^export\s+/gm,'');
const result=await vm.runInContext(code+';createExplainImplementation().execute(JSON.parse(args),{agent:{}})',host);
assert.equal(result.meta.valid,true,result.note);
assert.equal(result.meta.visualUnits,1);
assert.equal(result.meta.warnings,undefined,'both controls must reach the chart via the derived coefficient');

const slider='#stage .vie-parameter-panel input[type=range]',boost='#stage .vie-parameter-panel input[role=switch]';
function checkLayout(width){
  b.run('set','viewport',String(width),'850');
  b.frames();
  const layout=b.ev(`(()=>{
    const root=document.querySelector('#stage [data-vie-article]');
    const nodes=Array.from(root.querySelectorAll('[data-vie-article-prose],.vie-native-reading,.vie-parameter-panel'));
    const panel=root.querySelector('.vie-parameter-panel'),style=getComputedStyle(panel);
    const boxes=nodes.map(el=>el.getBoundingClientRect());
    return {
      order:nodes.map(el=>el.dataset.vieArticleProse||el.dataset.vieReadingKind||'controls'),
      visible:boxes.every((r,i)=>r.height>0&&r.width>0&&(!i||r.top>=boxes[i-1].bottom-1)),
      fits:document.documentElement.scrollWidth<=innerWidth+1&&nodes.every(el=>el.scrollWidth<=el.clientWidth+1),
      rounded:parseFloat(style.borderRadius)>=16&&parseFloat(style.borderTopWidth)>0,
      controls:Array.from(panel.querySelectorAll('input[type=range],input[role=switch]'),el=>el.getAttribute('aria-label'))
    };
  })()`);
  assert.deepEqual(layout.order,['block1','Chart','controls','block3']);
  assert.deepEqual(layout.controls,['本振相位差','低通后增益 ×2']);
  assert.ok(layout.visible&&layout.fits&&layout.rounded,JSON.stringify({width,layout}));
  console.log('PASS '+width+'px introduction, chart, rounded control panel and explanation');
}

function checkSignal(phase,amplified,expected){
  b.frames();
  // Read the rendered SVG geometry, independent of the formula evaluator.
  const state=b.ev(`(()=>{
    const root=document.querySelector('#stage [data-vie-article]');
    const svg=root.querySelector('[data-chart-plot] svg'),plot=svg.querySelector('clipPath rect').getBBox();
    const explanation=root.querySelector('[data-vie-article-prose=block3]');
    return {
      angle:Number(root.querySelector('input[type=range]').value),gain:root.querySelector('input[role=switch]').checked,
      heading:explanation.querySelector('h3').textContent,readout:explanation.querySelector('strong').textContent,
      points:Array.from(svg.querySelectorAll('[data-chart-key-point]'),point=>[
        (point.cx.baseVal.value-plot.x)/plot.width,1.2-2.4*(point.cy.baseVal.value-plot.y)/plot.height
      ])
    };
  })()`);
  assert.equal(state.angle,phase);
  assert.equal(state.gain,amplified);
  assert.equal(state.heading,'相位差 '+phase+'°');
  assert.equal(state.readout,expected.toFixed(2));
  assert.equal(state.points.length,2);
  for(const [i,[x,y]] of state.points.entries()){
    assert.ok(Math.abs(x-(i?0.75:0.25))<0.001&&Math.abs(y-(i?-expected:expected))<0.001,JSON.stringify(state));
  }
  console.log('PASS '+phase+'° ×'+(amplified?2:1)+' → '+expected);
}

try{
  b.open('reactive');
  assert.equal(b.ev('VIE.documentSceneSource('+JSON.stringify(article)+')'),result.meta.source);
  b.ev('VIEDemo.setSource('+JSON.stringify(result.meta.source)+',"phase-heldout");true');
  b.run('wait',slider);
  checkLayout(1080);
  checkSignal(0,false,0.5);
  for(const amplified of [false,true]){
    if(amplified){
      b.run('click',boost);
      checkSignal(180,true,-1);
    }
    b.run('focus',slider);
    for(let i=0;i<6;i++)b.run('press',amplified?'ArrowLeft':'ArrowRight');
    checkSignal(90,amplified,0);
    b.run('press',amplified?'Home':'End');
    checkSignal(amplified?0:180,amplified,amplified?1:-0.5);
  }
  for(const width of [390,320])checkLayout(width);
  b.run('click',boost);
  checkSignal(0,false,0.5);
  assert.equal(b.run('errors').errors?.length??0,0,'uncaught browser errors');
}finally{try{b.close();}catch{}}
