import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {browserDriver} from './browser-driver.mjs';
import {VERSION} from './version-info.mjs';
const b=browserDriver('article-compact'),checks=[];
const diagram={type:'visual',kind:'Diagram',spec:{title:'Position on an axis',width:360,height:180,shapes:[{k:'line',x1:20,y1:90,x2:340,y2:90,tone:'muted'},{k:'circle',cx:{$bind:'/shared/distance',scale:3.2,offset:20},cy:90,r:9,tone:'secondary',fill:true},{k:'text',x:180,y:145,t:'{{/shared/distance|integer}} m',anchor:'middle'}]}};
const article={title:'Motion illustrated',layout:'article',controls:[{key:'distance',label:'Distance',min:0,max:100,value:25,step:1,unit:'m'}],blocks:[diagram,{type:'text',body:'Position: **{{/shared/distance|integer}} m**.'},{type:'chart',title:'Distance-time relation',x:{min:0,max:1,label:'Time (s)'},y:{min:0,max:100,label:'Distance (m)'},series:[{label:'Distance',expr:'d*x'}],bindings:{d:'distance'}},{type:'text',body:'At 1 s: {{/shared/distance|integer}} m.'}]};
const frame='.vie-native-reading[data-vie-reading-kind=Diagram]',chart='.vie-native-reading[data-vie-reading-kind=Chart]';
function pass(name,condition){assert.ok(condition,name);checks.push(name);console.log('PASS '+name);}
function q(code){return b.ev('(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return ('+code+');})()');}
function render(doc,label){b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify(doc)+'),'+JSON.stringify(label)+');true');b.frames();}
function tap(s){b.run('click',s);b.frames();}
try{
 b.open('reactive');b.run('set','viewport','1080','1050');render(article,'article-compact');b.run('wait',frame);
 pass('title and accessible expand are in one header',q("document.querySelector('"+frame+" > header h3').textContent==='Position on an axis'&&document.querySelector('"+frame+" > header button[aria-label=\"展开图形\"]')!==null"));
 pass('no duplicate heading or default static zoom toolbar',q("!document.querySelector('"+frame+" .vie-visual-heading').getClientRects().length&&!document.querySelector('"+frame+" .vie-visual-zoom').getClientRects().length"));
 pass('chart has one visible title and no empty reset header',q("!document.querySelector('"+chart+" .vie-general-chart > header').getClientRects().length&&document.querySelector('"+chart+" > header h3').textContent==='Distance-time relation'"));
 pass('shared slider uses full width and actual min/mid/max',q("Array.from(document.querySelectorAll('.vie-reading-ticks span')).map(x=>x.textContent).join(',')==='0,50,100'&&document.querySelector('.vie-reading-slider input[type=range]').getBoundingClientRect().width>240"));
 pass('shared control is a rounded card and single slider spans its content width',q("(()=>{const panel=document.querySelector('.vie-parameter-panel'),slider=panel.querySelector('input[type=range]'),style=getComputedStyle(panel);return style.borderRadius==='18px'&&style.borderTopWidth==='1px'&&slider.getBoundingClientRect().width>panel.getBoundingClientRect().width*.65})()"));
 tap(frame+' > header button');
 pass('expanded dialog has zoom controls',q("document.querySelector('"+frame+"[role=dialog]')!==null&&document.querySelector('"+frame+" .vie-visual-zoom').getClientRects().length>0"));
 tap(frame+' [data-vie-zoom=in]');
 pass('zoom changes actual SVG size',q("document.querySelector('"+frame+" [data-vie-zoom-value]').textContent==='125%'&&document.querySelector('"+frame+" .vie-visual-content>svg').style.width==='125%'"));
 b.run('press','Escape');b.frames();
 pass('collapse fits SVG and hides zoom',q("!document.querySelector('"+frame+" .vie-visual-zoom').getClientRects().length&&document.querySelector('"+frame+" .vie-visual-content>svg').style.width==='100%'"));
 tap(frame+' > header button');
 pass('reopen restores expanded zoom',q("document.querySelector('"+frame+" [data-vie-zoom-value]').textContent==='125%'"));
 b.run('press','Escape');b.frames();
 b.run('fill','.vie-reading-slider input[type=number]','75');b.run('press','Tab');b.frames();
 pass('shared input updates diagram and both prose sections',q("document.querySelector('"+frame+" .vie-visual-content svg').textContent.includes('75 m')&&Array.from(document.querySelectorAll('[data-vie-article-prose]')).every(x=>x.textContent.includes('75 m'))"));
 const long={...article,blocks:[diagram,{type:'text',title:'One heading',body:'a'.repeat(1397)+'**👩🏽‍🔬 {{/shared/distance|integer}} m**\r\n\r\n1. '+"`"+'b'.repeat(1450)+"`"+'\n2. Last'}]};
 render(long,'long-article');
 const prose="[data-vie-article-prose=block2]";
 pass('wire fragments render as one heading, one paragraph and one ordered list',q("(()=>{const e=document.querySelector('"+prose+"');return e&&document.querySelectorAll('[data-vie-article-prose]').length===1&&[...e.children].map(c=>c.tagName).join()==='H3,P,OL'&&e.querySelectorAll('li').length===2&&e.querySelector('code').textContent.length===1450&&e.querySelector('strong').textContent==='👩🏽‍🔬 25 m'})()"));
 b.run('fill','.vie-reading-slider input[type=number]','60');b.run('press','Tab');b.frames();
 pass('live reference inside emphasis spanning a fragment still updates',q("document.querySelector('"+prose+" strong').textContent==='👩🏽‍🔬 60 m'"));
 render(article,'compact-restored');
 for(const width of [390,320]){
  b.run('set','viewport',String(width),'1000');b.frames();
  pass('cards and slider fit '+width+' viewport',q("document.documentElement.scrollWidth<=innerWidth+1&&Array.from(document.querySelectorAll('.vie-native-reading,.vie-reading-slider')).every(x=>x.scrollWidth<=x.clientWidth+1)"));
  b.run('screenshot',path.join(b.root,'screenshots/compact-article-'+width+'-'+VERSION+'.png'),'--full');
 }
 render({title:'Legacy diagram',controls:article.controls,blocks:[diagram]},'legacy-compact-test');b.run('wait','.vie-native-frame');
 pass('legacy stack retains a unified header and ordinary inline zoom',q("!document.querySelector('.vie-shell--reading')&&document.querySelector('.vie-native-frame.vie-native-reading > header .vie-reading-expand').getClientRects().length>0&&document.querySelector('.vie-visual-zoom').getClientRects().length>0"));
 tap('.vie-native-frame [data-vie-zoom=in]');
 pass('legacy inline zoom changes actual SVG width',q("document.querySelector('.vie-native-frame [data-vie-zoom-value]').textContent==='125%'&&document.querySelector('.vie-native-frame .vie-visual-content>svg').style.width==='125%'"));
 tap('.vie-native-frame > header .vie-reading-expand');
 pass('legacy expand opens a real dialog',q("document.querySelector('.vie-native-frame[role=dialog]')!==null&&document.querySelector('.vie-native-frame .vie-reading-expand').getAttribute('aria-expanded')==='true'"));
 b.run('press','Escape');b.frames();
 pass('legacy Escape restores inline view and zoom',q("document.querySelector('.vie-native-frame[role=dialog]')===null&&document.querySelector('.vie-native-frame .vie-reading-expand').getAttribute('aria-expanded')==='false'&&document.querySelector('.vie-native-frame [data-vie-zoom-value]').textContent==='125%'"));
 pass('legacy shared parameter panel is framed too',q("(()=>{const p=document.querySelector('.vie-parameter-panel');return p&&getComputedStyle(p).borderRadius==='18px'&&getComputedStyle(p).borderTopWidth==='1px'})()"));
 assert.equal(b.run('errors').errors?.length??0,0,'page errors');
 fs.writeFileSync(path.join(b.root,'docs/validation/article-compact-browser.json'),JSON.stringify({version:VERSION,checks,externalModelRequests:0},null,2));
}finally{try{b.close();}catch{}}
