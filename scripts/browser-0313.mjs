/** Compact parameter layout and real input behavior across native and sandbox views. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {browserDriver} from './browser-driver.mjs';import {sdkExamples} from './sdk-examples.mjs';import {VERSION} from './version-info.mjs';
const b=browserDriver('0313'),checks=[],layouts=[];
const pass=(name,ok)=>{assert.ok(ok,name);checks.push(name);console.log('PASS '+name);};
const box=selector=>{const info=b.run('get','box',selector);return info.box??info;};
const insideX=(outer,inner)=>Number.isFinite(outer.x)&&Number.isFinite(inner.x)&&inner.width>0&&inner.x>=outer.x-1&&inner.x+inner.width<=outer.x+outer.width+1;
const rect='[data-vie-primitive="rect"] rect',range='#stage input[type=range][aria-label="宽度"]',number='#stage input[type=number][aria-label="宽度 数值"]';
const attr=(selector,name)=>{b.enter();const v=b.value(b.run('get','attr',selector,name));b.main();return v;};
const mount=(document,id)=>{b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify(document)+'),'+JSON.stringify(id)+')');b.run('wait','iframe[data-vie-ready="true"]');b.run('snapshot','-i');b.frames();};
const metrics=()=>b.ev(`(()=>{const panel=document.querySelector('#stage .vie-parameter-panel'),grid=panel?.querySelector('.vie-parameter-grid'),r=document.querySelector(${JSON.stringify(range)}),p=panel?.getBoundingClientRect(),g=document.querySelector('#stage .vie-generated-figure')?.getBoundingClientRect();return {width:innerWidth,panelWidth:p.width,columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,ranges:[...panel.querySelectorAll('input[type=range]')].map(e=>e.getBoundingClientRect().width),below:p.top>=g.bottom-1,overflow:document.documentElement.scrollWidth>innerWidth,within:[...panel.querySelectorAll('input')].every(e=>{const q=e.getBoundingClientRect();return q.left>=p.left&&q.right<=p.right+1}),center:Math.abs((r.getBoundingClientRect().left+panel.querySelector('.vie-control').getBoundingClientRect().width/2)-(p.left+p.width/2))};})()`);
try{
 b.open('sdk-parameters');b.run('set','viewport','1080','1200');b.run('snapshot','-i');b.run('wait','iframe[data-vie-ready="true"]');
 pass('two parameters sit beneath the graphic in two compact columns',(()=>{const m=metrics();layouts.push(m);return m.columns===2&&m.below&&m.ranges.every(w=>w>140&&w<=240)&&m.within&&!m.overflow;})());
 b.run('fill',number,'150');pass('numeric drafts do not redraw an intermediate value',Number(attr(rect,'width'))===160);b.run('press','Enter');b.frames();
 pass('numeric Enter commits the same bound geometry as the slider',Number(attr(rect,'width'))===150&&b.ev('Number(document.querySelector('+JSON.stringify(range)+').value)')===150);
 b.run('fill',number,'999');b.run('press','Tab');b.frames();pass('out-of-range numeric input restores the valid value',Number(attr(rect,'width'))===150&&b.ev('document.querySelector('+JSON.stringify(number)+').value')==='150');
 b.run('fill',number,'120');b.run('press','Escape');b.frames();pass('Escape cancels an uncommitted numeric edit',Number(attr(rect,'width'))===150&&b.ev('document.querySelector('+JSON.stringify(number)+').value')==='150');
 b.run('focus',range);b.run('press','Home');b.frames();b.ev('document.querySelector('+JSON.stringify(range)+').scrollIntoView({block:"center"});true');b.frames();
 const r=b.ev('(()=>{const r=document.querySelector('+JSON.stringify(range)+').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()'),y=String(Math.round(r.y+r.h/2));
 b.run('mouse','move',String(Math.round(r.x+7)),y);b.run('mouse','down');b.run('mouse','move',String(Math.round(r.x+r.w*.72)),y,'--steps','8');b.run('mouse','up');b.frames();
 const size=b.ev('Number(document.querySelector('+JSON.stringify(range)+').value)');
 pass('real pointer drag updates rectangle and numeric mirror',size>100&&Number(attr(rect,'width'))===size&&b.ev('Number(document.querySelector('+JSON.stringify(number)+').value)')===size);
  pass('collapsed figure hides redundant reset',b.ev('document.querySelector(".vie-generated-figure > header .vie-figure-actions").children.length===1'));
 b.run('click','.vie-generated-figure > header button[aria-expanded="false"]');b.frames();
 b.run('click','.vie-figure-expanded > header button[title="恢复整幅图的初始状态"]');b.run('wait','iframe[data-vie-ready="true"]');b.run('click','.vie-figure-expanded > header button[aria-expanded="true"]');b.frames();b.frames();pass('figure reset restores all associated numeric fields',Number(attr(rect,'width'))===160&&b.ev('document.querySelector('+JSON.stringify(number)+').value')==='160');
 for(const width of [760,390,320]){b.run('set','viewport',String(width),'1200');b.frames();const m=metrics();layouts.push(m);pass('compact controls fit the container at '+width,m.columns===(m.panelWidth<=600?1:2)&&m.below&&m.within&&!m.overflow&&m.ranges.every(w=>w>100&&w<=240));}
 b.ev('document.querySelector("#stage").scrollIntoView({block:"start"});true');b.ev('(async()=>{await new Promise(r=>setTimeout(r,450));return true})()');b.frames();b.run('wait','iframe[data-vie-ready="true"]');b.enter();b.run('wait','svg.vie-sdk-svg');
 pass('320 px keeps the area label inside the actual diagram viewport',insideX(box('.vie-sdk-viewport'),box('[data-vie-primitive="label"] text')));
 b.main();b.run('screenshot','--full',path.join(b.root,'screenshots/parameters-mobile-'+VERSION+'.png'));
 b.run('set','viewport','1080','1200');const single=JSON.parse(JSON.stringify(sdkExamples.parameters));single.controls=single.controls.slice(0,1);delete single.blocks[0].bindings.height;single.blocks[0].state={height:80};mount(single,'single-parameter');
 pass('single parameter fills its centered row inside the rounded panel below the figure',(()=>{
   const m=metrics();layouts.push(m);
   const framed=b.ev("(()=>{const p=getComputedStyle(document.querySelector('#stage .vie-parameter-panel'));return p.borderRadius==='18px'&&p.borderTopWidth==='1px'})()");
   return framed&&m.columns===1&&m.center<2&&m.ranges[0]>m.panelWidth*.65&&m.within&&m.below&&!m.overflow;
 })());
 const four=JSON.parse(JSON.stringify(sdkExamples.parameters));four.controls.push({key:'alpha',label:'不透明度',min:.1,max:1,value:1,step:.1},{key:'choice',label:'样式',kind:'select',min:1,max:2,value:1,step:1,options:[{label:'实线',value:1},{label:'虚线',value:2}]});four.blocks[0].bindings={...four.blocks[0].bindings,alpha:'alpha',choice:'choice'};mount(four,'four-parameters');
 pass('four controls form two rows with retained select styling',b.ev('document.querySelectorAll("#stage .vie-parameter-grid>.vie-control").length===4&&getComputedStyle(document.querySelector("#stage .vie-parameter-grid")).gridTemplateColumns.split(" ").length===2&&document.querySelector("#stage .vie-segmented button").getAttribute("aria-pressed")==="true"'));
 b.run('click','#theme');b.frames();pass('dark theme retains neutral controls and valid geometry',Number(attr(rect,'width'))===160&&b.ev('getComputedStyle(document.querySelector('+JSON.stringify(number)+')).borderRadius')==='10px');b.run('click','#theme');
 mount(sdkExamples.parameters,'compact-final');b.ev('document.querySelector("#stage").scrollIntoView({block:"start"});true');b.frames();b.run('screenshot','--full',path.join(b.root,'screenshots/parameters-'+VERSION+'.png'));
 const chart={title:'共享参数与曲线',blocks:[{type:'chart',title:'y = a x',x:{min:0,max:10,label:'x'},y:{min:0,max:30,label:'y'},series:[{label:'曲线',expr:'a*x'}],controls:[{key:'a',label:'斜率',min:1,max:3,step:.1,value:1}]}]};
 b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify(chart)+'),"local-chart")');b.run('snapshot','-i');const before=b.ev('document.querySelector("[data-chart-plot] path[stroke-width]").getAttribute("d")');
 b.run('fill','[data-chart-number="a"]','2.5');b.run('press','Enter');b.frames();pass('native chart numeric entry changes the actual curve',b.ev('document.querySelector("[data-chart-plot] path[stroke-width]").getAttribute("d")')!==before&&b.ev('document.querySelector("[data-chart-key=a]").value')==='2.5');
 b.run('fill','[data-chart-number="a"]','2.55');b.run('press','Tab');b.frames();pass('native chart rejects step mismatch without losing state',b.ev('document.querySelector("[data-chart-number=a]").value')==='2.5');

    const choices=(key,label,count=6)=>({key,label,kind:'select',min:0,max:count-1,step:1,value:1,options:Array.from({length:count},(_,value)=>({label:String(value)+' 档',value}))});
    const manyControls=[choices('a','参数 A'),choices('b','参数 B'),choices('c','参数 C'),choices('s','小组',3)];
    const selectChart={type:'chart',title:'多选参数',x:{min:0,max:5,label:'x'},y:{min:0,max:50,label:'y'},series:[{label:'输出',expr:'a*x+b+c+s'}],bindings:{a:'a',b:'b',c:'c',s:'s'}};
    b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify({title:'选择控件',controls:manyControls,blocks:[selectChart]})+'),"choice-density")');
    b.run('wait','select[aria-label="参数 A"]');b.frames();
    const measured=()=>b.ev(`(()=>{const p=document.querySelector('#stage .vie-parameter-panel');const visible=e=>!!e.getClientRects().length;return {selects:[...p.querySelectorAll('select')].filter(visible).map(e=>[e.getAttribute('aria-label'),e.options.length]),buttons:[...p.querySelectorAll('.vie-segmented button')].filter(visible).length,largeButtons:[...p.querySelectorAll('.vie-choice[data-count="6"] button')].length,overflow:p.scrollWidth>p.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1,fit:[...p.querySelectorAll('select')].filter(visible).every(e=>e.getBoundingClientRect().right<=p.getBoundingClientRect().right+1)}})()`);
    let m=measured();pass('3 groups of six choices use just three accessible dropdowns',m.selects.filter(x=>x[1]===6).length===3&&m.largeButtons===0&&(m.buttons===3||m.selects.some(x=>x[0]==='小组'&&x[1]===3))&&!m.overflow&&m.fit);
    const beforeChoice=b.ev('document.querySelector("[data-chart-plot] path[stroke-width]").getAttribute("d")');
    b.run('focus','select[aria-label="参数 A"]');b.run('press','End');b.frames();
    pass('native dropdown keyboard updates the bound curve and number state',b.ev('VIEDemo.context.figures.block1.state.a===5')===true&&b.ev('document.querySelector("[data-chart-plot] path[stroke-width]").getAttribute("d")')!==beforeChoice&&b.ev('document.querySelector(\'select[aria-label="参数 A"]\').value')==='5');
    b.ev('VIEDemo.remount()');b.frames();pass('dropdown state survives remount',b.ev('VIEDemo.context.figures.block1.state.a===5')===true);
    for(const width of [390,320]){b.run('set','viewport',String(width),'1200');b.frames();m=measured();pass('many options stay compact at '+width,m.selects.filter(x=>x[1]===6).length===3&&m.largeButtons===0&&!m.overflow&&m.fit);}
    // Force actual container width without changing values or relying on a viewport heuristic.
    b.ev("document.querySelector('#stage .vie-choice[data-count=\"3\"]').style.width='150px';true");b.frames();
    pass('small choice switches to one visible dropdown in a narrow control container',b.ev("(()=>{const c=document.querySelector('#stage .vie-choice[data-count=\"3\"]');return c.querySelector('select').getClientRects().length>0&&c.querySelector('.vie-segmented').getClientRects().length===0&&c.querySelector('select').value==='1'})()"));
    b.run('set','viewport','1080','1200');b.frames();
    const localChoices={title:'局部选项',blocks:[{...selectChart,bindings:undefined,series:[{label:'输出',expr:'a*x+2'}],controls:[choices('a','局部参数')]}]};
    b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify(localChoices)+'),"local-choice-density")');b.run('wait','select[data-chart-key="a"]');b.frames();b.run('focus','select[data-chart-key="a"]');b.run('press','End');b.frames();
    pass('chart-local dropdown commits numeric state',b.ev('VIEDemo.context.figures.block1.state.a===5')===true);
    b.run('click','[data-chart-reset]');b.frames();pass('chart-local reset synchronizes dropdown and hides action',b.ev('VIEDemo.context.figures.block1.state.a===1&&document.querySelector("select[data-chart-key=a]").value==="1"&&document.querySelector(".vie-chart-parameter-actions").hidden')===true);
 
 const base={...sdkExamples.parameters,controls:[{key:'size',label:'位置',min:40,max:200,value:80,step:1}],blocks:[{type:'figure',height:240,bindings:{size:'size'},html:'<div id="p"></div><button id="apply" onclick="document.querySelector(\'#p circle\').setAttribute(\'cx\',VIE.state.size)">应用参数</button>',js:'const g=VIE.svg({root:"#p",width:360,height:160});g.circle({at:[80,80],radius:8});'}]};
 mount(base,'html-click');b.run('focus','#stage input[type=range]');b.run('press','End');b.frames();b.enter();b.run('click','#apply');b.main();b.frames();pass('HTML event handler can change the bound SVG geometry',Number(attr('[data-vie-primitive="circle"] circle','cx'))===200);
 base.blocks[0].html='<div id="p"></div><script>VIE.onState(s=>document.querySelector("#p circle")?.setAttribute("cx",s.size),{immediate:false});</script>';mount(base,'html-state');b.run('focus','#stage input[type=range]');b.run('press','End');b.frames();pass('HTML script subscription remains reactive with JS initialization',Number(attr('[data-vie-primitive="circle"] circle','cx'))===200);
 b.ev('VIEDemo.select("sdk-animation")');b.run('wait','iframe[data-vie-ready="true"]');b.enter();const transport=b.value(b.run('get','html','.vie-sdk-transport'));b.main();pass('animation transport remains a separate control group',String(transport).includes('type="range"')&&b.ev('document.querySelectorAll("#stage .vie-parameter-panel").length')===0);
 const nativeAnimation={blocks:[{type:'visual',kind:'Animation',spec:{title:'独立时间轴',width:520,height:220,shapes:[{id:'point',k:'circle',cx:80,cy:100,r:8}],motions:[{id:'point',kind:'translate',dx:300,dy:0}],duration:4}}]};
 b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify(nativeAnimation)+'),"native-timeline")');b.run('wait','[data-vie-scrub]');b.frames();
 pass('native playback timeline can use the available row width',b.ev('document.querySelector("[data-vie-scrub]").getBoundingClientRect().width>240&&document.querySelectorAll("#stage .vie-parameter-panel").length===0'));
 pass('no browser errors',!(b.run('errors').errors??[]).length);
 fs.writeFileSync(path.join(b.root,'docs/validation/0313-browser.json'),JSON.stringify({version:VERSION,checks:checks.length,layouts,results:checks,externalModelRequests:0},null,2)+'\n');
}finally{b.close();}
