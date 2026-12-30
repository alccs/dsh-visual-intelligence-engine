import assert from 'node:assert/strict';
import {browserDriver} from './browser-driver.mjs';
import {scienceMapFixture} from './science-map-fixtures.mjs';
const b=browserDriver('science-map');
function openMap(name,serial){
 const spec=scienceMapFixture(name);
 b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify({title:spec.title,blocks:[{type:'scienceMap',spec}]})+'),'+JSON.stringify(serial)+')');
 b.run('wait','[data-science-plot]');b.frames();
 return spec;
}
function state(){return b.ev('VIEDemo.context.figures.block1.state')}
function metric(){return b.ev("(()=>{const wrap=document.querySelector('[data-vie-science-map]'),svg=wrap.querySelector('svg'),panel=wrap.querySelector('.vie-science-controls');return {pageOverflow:document.documentElement.scrollWidth-innerWidth,wrapOverflow:wrap.scrollWidth-wrap.clientWidth,panelOverflow:panel.scrollWidth-panel.clientWidth,svgWidth:svg.clientWidth,view:svg.getAttribute('viewBox'),bad:/NaN|Infinity|<script|<foreignObject/i.test(svg.innerHTML),pointer:!!svg.querySelector('[data-science-probe]')}})()")}
const out=[];
try{
 b.open('fast');
 for(const width of [390,320,850]){
  b.run('set','viewport',String(width),'1100');const spec=openMap('Fe-C','ind-fe-'+width),m=metric();assert(m.pointer&&!m.bad);assert(m.wrapOverflow<=1&&m.panelOverflow<=1&&m.svgWidth>=200,JSON.stringify(m));
  // Trusted renderer responds to native input events. Test actual visible component, not fake root.
  b.ev("(()=>{const el=document.querySelector('[data-chart-key=x]');el.value='3';el.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
  b.ev("(()=>{const el=document.querySelector('[data-chart-key=y]');el.value='1200';el.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
  b.frames();assert.deepEqual(state(),{x:3,y:1200});
  const t=b.ev("document.querySelector('.vie-science-status').textContent");assert(t.includes('38.4%')&&t.includes('61.6%'),t);
  out.push({domain:'Fe-C',width,...m,state:state(),status:t});
 }
 b.run('set','viewport','320','1000');const p=openMap('pump','ind-pump-touch');
 const touch=(dx,dy,drag=false)=>b.ev('(()=>{const svg=document.querySelector("[data-science-plot]"),c=svg.querySelector("[data-science-probe]"),r=svg.getBoundingClientRect(),start=new DOMPoint(Number(c.getAttribute("cx")),Number(c.getAttribute("cy"))).matrixTransform(svg.getScreenCTM()),id=314;const fire=(type,target,x,y)=>target.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:"touch",isPrimary:true,bubbles:true,button:0,clientX:x,clientY:y}));fire("pointerdown",'+(drag?'c':'svg')+',start.x,start.y);fire("pointermove",svg,start.x+'+dx+',start.y+'+dy+');fire("pointerup",svg,start.x+'+dx+',start.y+'+dy+');return true})()');
 const before=state();touch(0,30,false);b.frames();assert.deepEqual(state(),before,'swipe should cancel pending non-probe tap');
 touch(30,10,true);b.frames();const after=state();assert.notDeepEqual(after,before,'probe touch drag must move');
 assert(metric().wrapOverflow<=1);
 const status=b.ev("document.querySelector('.vie-science-status').textContent");
 assert(!status.includes('%'),'generic pump region must not invent fractions');
 const select=b.ev("(()=>{const e=document.querySelector('[data-science-select]');e.value='2';e.dispatchEvent(new Event('change',{bubbles:true}));return true})()");b.frames();assert.deepEqual(state(),{x:5,y:10});assert(b.ev("document.querySelector('.vie-science-status').textContent").includes('未声明'));
 // Expand and collapse with persistent local state; native figure can remount.
 const expand=b.ev("(()=>{const e=[...document.querySelectorAll('button[aria-expanded=false]')].find(e=>e.closest('.vie-shell')||e.closest('.vie-native-frame'));if(e){e.click();return true;}return false;})()");
 assert(expand,'native expand control');b.frames();assert.deepEqual(state(),{x:5,y:10});const reach=b.ev("(()=>{const wrap=document.querySelector('.vie-science-svg-wrap');const max=wrap.scrollWidth-wrap.clientWidth;wrap.scrollLeft=max;const right=wrap.scrollLeft;wrap.scrollLeft=0;return {max,right,left:wrap.scrollLeft};})()");assert(reach.max>0&&reach.right>=reach.max-1&&reach.left===0,'expanded mobile map both edges reachable');b.run('press','Escape');b.frames();assert.deepEqual(state(),{x:5,y:10});assert(!b.ev("!!document.querySelector('.vie-native-frame[role=dialog]')"));
 out.push({domain:'pump',width:320,before,after,unknown:state(),status,overflow:metric(),expand});

 // Real model regression: optional ticks, precise input/presets independent of coarse range step.
 for(const width of [320,390]){
  b.run('set','viewport',String(width),'1000');const precise=scienceMapFixture('Fe-C');delete precise.axes.x.ticks;delete precise.axes.y.ticks;
  precise.axes.x.step=1;precise.axes.y.step=100;precise.initial=[.45,800];precise.presets=[['Off-grid sample',.45,750]];
  b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify({title:precise.title,blocks:[{type:'scienceMap',spec:precise}]})+'),"precision-'+width+'")');b.run('wait','[data-science-plot]');b.frames();
  const aligned=()=>{const v=b.ev('Object.fromEntries(["x","y"].map(k=>{const r=document.querySelector("[data-chart-key="+k+"]"),n=document.querySelector("[data-chart-number="+k+"]");return [k,{r:Number(r.value),n:Number(n.value),valid:r.validity.valid&&n.validity.valid}]}))'),s=state();for(const k of ['x','y'])assert(v[k].valid&&v[k].r===s[k]&&v[k].n===s[k],JSON.stringify({v,s}));};
  const enter=(k,v)=>b.ev('(()=>{const e=document.querySelector("[data-chart-number='+k+']");e.focus();e.value='+JSON.stringify(String(v))+';e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));return e.validity.valid})()');
  aligned();b.ev("(()=>{const e=document.querySelector('[data-science-select]');e.value='0';e.dispatchEvent(new Event('change',{bubbles:true}));return true})()");assert.deepEqual(state(),{x:.45,y:750});aligned();
  assert(enter('y',727));assert.deepEqual(state(),{x:.45,y:727});aligned();assert(enter('x',.77));assert.deepEqual(state(),{x:.77,y:727});aligned();
  assert(b.ev("!!document.querySelector('[data-science-probe]') && /727/.test(document.querySelector('.vie-science-status').textContent)"));
  b.ev("(()=>{const e=document.querySelector('[data-chart-key=x]');e.focus();e.value='2';e.dispatchEvent(new Event('input',{bubbles:true}));return true})()");assert.deepEqual(state(),{x:2,y:727});aligned();
  b.ev("(()=>{const e=document.querySelector('[data-chart-key=x]');e.focus();e.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));return true})()");assert.deepEqual(state(),{x:3,y:727});aligned();assert(metric().pointer&&metric().wrapOverflow<=1);out.push({domain:'precision without ticks',width,state:state()});
 }
 const preciseErrors=b.run('errors').errors??[];assert.equal(preciseErrors.length,0,JSON.stringify(preciseErrors));

 console.log(JSON.stringify(out,null,2));
}finally{b.close();}
