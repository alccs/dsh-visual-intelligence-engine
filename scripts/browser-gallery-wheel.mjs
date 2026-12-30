/** Browser-level gallery scroll repro: real plugin Gallery + constrained, clipped DSH-like slot seat. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {browserDriver} from './browser-driver.mjs';
import {VERSION} from './version-info.mjs';
const b=browserDriver('gallery-wheel'),checks=[];
const doc={title:'Long illustrated answer',layout:'article',blocks:Array.from({length:4},(_,i)=>[
 {type:'visual',kind:'Diagram',spec:{title:'Diagram '+(i+1),width:360,height:180,shapes:[{k:'line',x1:20,y1:80,x2:340,y2:80,tone:'muted'},{k:'circle',cx:60+i*70,cy:80,r:12,tone:'primary',fill:true},{k:'text',x:180,y:140,t:'Point '+(i+1),anchor:'middle'}]}},
 {type:'text',body:'Explanation '+(i+1)+'. '+('Meaningful figure explanation for vertical overflow. ').repeat(10)}
]).flat()};
function pass(label,condition){assert.ok(condition,label);checks.push(label);console.log('PASS '+label);}
const settle=()=>b.ev('(async()=>{await new Promise(r=>setTimeout(r,250));return true})()');
const measure=()=>b.ev("(()=>{const g=document.querySelector('#wheel-seat [data-vie-gallery]'),r=g.getBoundingClientRect(),clip=document.querySelector('#wheel-host').getBoundingClientRect();return {top:g.scrollTop,height:g.clientHeight,scrollHeight:g.scrollHeight,bottom:r.bottom,clipBottom:clip.bottom,viewport:getComputedStyle(g).maxHeight}})()");
// agent-browser's separate mouse wheel command dispatches at (0,0) on
// this Windows build, irrespective of mouse move. Target the isolated test
// browser through CDP directly so Chromium creates a trusted mouseWheel event.
const cdpEndpoint=value=>typeof value==='string'&&/^(ws|http):\/\//.test(value)?value:value&&typeof value==='object'?Object.values(value).map(cdpEndpoint).find(Boolean):undefined;
async function openWheelDriver(){
  let url=cdpEndpoint(b.run('get','cdp-url'));
  if(!url)throw Error('Test browser CDP URL missing');
  if(/^http:\/\//.test(url)){const version=await fetch(new URL('/json/version',url));url=(await version.json()).webSocketDebuggerUrl;}
  if(!/^ws:\/\/(?:localhost|127\.0\.0\.1):\d+\//.test(url))throw Error('Refuse non-local test browser CDP endpoint');
  const ws=new WebSocket(url),pending=new Map();let serial=0;
  await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('CDP connection timeout')),5000);ws.addEventListener('open',()=>{clearTimeout(timeout);resolve();},{once:true});ws.addEventListener('error',()=>{clearTimeout(timeout);reject(Error('CDP connection error'));},{once:true});});
  ws.addEventListener('message',event=>{const reply=JSON.parse(event.data),entry=pending.get(reply.id);if(!entry)return;pending.delete(reply.id);clearTimeout(entry.timer);if(reply.error)entry.reject(Error(reply.error.message));else entry.resolve(reply.result);});
  const command=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const id=++serial,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP '+method+' timed out'));},5000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params,...sessionId?{sessionId}:{}}));});
  let sessionId;
  if(url.includes('/devtools/browser/')){
    const {targetInfos}=await command('Target.getTargets'),target=targetInfos.find(t=>t.type==='page'&&t.url.includes('VIE-Interactive-'));
    if(!target){ws.close();throw Error('Isolated demo target not found');}
    sessionId=(await command('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
  }
  return {send:(x,y,deltaY)=>command('Input.dispatchMouseEvent',{type:'mouseWheel',x,y,deltaX:0,deltaY,pointerType:'mouse'},sessionId),close:()=>ws.close()};
}
let wheelDriver;
async function wheel(delta){
 const p=b.ev("(()=>{const r=document.querySelector('#wheel-seat [data-vie-gallery]').getBoundingClientRect();return [Math.floor(r.left+6),Math.floor(r.top+Math.min(150,r.height/2))]})()");
 await wheelDriver.send(p[0],p[1],delta);settle();
}
try{
 b.open('reactive');b.run('set','viewport','390','750');
 b.ev(`(()=>{const host=document.createElement('section');host.id='wheel-host';Object.assign(host.style,{position:'fixed',inset:'90px 0 100px',overflow:'hidden',zIndex:'500',background:'white',display:'flex',flexDirection:'column'});
 const view=document.createElement('div');view.style.cssText='display:flex;flex:1;flex-direction:column;min-height:0';host.append(view);
 const seat=document.createElement('div');seat.id='wheel-seat';seat.style.cssText='display:block';view.append(seat);document.body.append(host);document.body.style.overflow='hidden';
 const Gallery=VIE.createVIEGallery(React,VIEDemo.bridge),rows=[{id:'wheel-article',callId:'wheel-article',title:'Long illustrated answer',source:VIE.documentSceneSource(${JSON.stringify(doc)})}];
 const root=ReactDOM.createRoot(seat);root.render(React.createElement(Gallery,{sessionId:'wheel-fixture',useConversation:selector=>selector({views:{get:()=>rows}})}));window.wheelFixtureRoot=root;return true})()`);
 b.run('wait','#wheel-seat [data-vie-gallery]');settle();const initial=measure();
 console.log('initial',JSON.stringify(initial));
 pass('gallery viewport is bounded by clipped host and has real overflow',initial.height>100&&initial.scrollHeight>initial.height+100&&initial.bottom<=initial.clipBottom+1);
 wheelDriver=await openWheelDriver();
 b.ev("window.galleryWheelEvents=[];document.querySelector('#wheel-seat [data-vie-gallery]').addEventListener('wheel',e=>window.galleryWheelEvents.push({trusted:e.isTrusted,deltaY:e.deltaY}),{passive:true});true");
 await wheel(600);const down=measure();console.log('down',JSON.stringify(down));pass('trusted mouse wheel changes gallery scrollTop',down.top>100&&b.ev("window.galleryWheelEvents.some(e=>e.trusted&&e.deltaY===600)"));
 await wheel(-600);const up=measure();pass('wheel upward scrolls back',up.top<down.top);
 b.run('set','viewport','320','520');settle();const resized=measure();console.log('resized',JSON.stringify(resized));pass('resize shrinks scrollport without clipping it',resized.height<initial.height&&resized.bottom<=resized.clipBottom+1&&resized.scrollHeight>resized.height);
 await wheel(800);pass('wheel remains functional after host resize',measure().top>up.top);
 b.ev("document.querySelector('#wheel-seat [data-vie-gallery]').focus();true");b.run('press','Home');settle();pass('keyboard Home returns to gallery start',measure().top<20);
 b.ev("document.querySelector('#wheel-seat .vie-native-reading button[aria-expanded]').scrollIntoView({block:'nearest'});true");
 b.run('click','#wheel-seat .vie-native-reading button[aria-expanded=false]');settle();
 pass('expanded graph retains zoom control',b.ev("!!document.querySelector('#wheel-seat [role=dialog] .vie-visual-zoom')&&document.querySelector('#wheel-seat [role=dialog] .vie-visual-zoom').getClientRects().length>0"));
 b.run('press','Escape');settle();
 pass('expand collapse returns to scrollable gallery',b.ev("!document.querySelector('#wheel-seat [role=dialog]')")&&measure().scrollHeight>measure().height);
 b.ev("(()=>{const h=document.querySelector('#wheel-host'),g=h.querySelector('[data-vie-gallery]');h.style.overflow='auto';h.firstElementChild.style.flex='0 0 100%';const end=document.createElement('div');end.style.flex='0 0 180px';h.append(end);h.scrollTop=0;g.scrollTop=g.scrollHeight;return true})()");settle();
 pass('outer conversation starts at top',b.ev("document.querySelector('#wheel-host').scrollTop===0"));
 await wheel(120);
 pass('wheel at gallery end exposes content behind the composer',b.ev("document.querySelector('#wheel-host').scrollTop>50"));
 assert.equal(b.run('errors').errors?.length??0,0,'no page errors');
 fs.writeFileSync(path.join(b.root,'docs/validation/gallery-wheel-browser.json'),JSON.stringify({version:VERSION,checks,initial,down,resized,scope:'real plugin gallery under clipped conversation.view-like seat, trusted Chrome CDP coordinate-targeted wheel events',externalModelRequests:0},null,2));
}finally{try{wheelDriver?.close();}catch{}try{b.close();}catch{}}
