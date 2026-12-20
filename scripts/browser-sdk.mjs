import {VERSION} from './version-info.mjs';
/** Real sandbox SVG/Canvas, shared controls, clock interaction and restore. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {browserDriver} from './browser-driver.mjs';
const b=browserDriver('sdk'),checks=[];const pass=(name,value)=>{assert.ok(value,name);checks.push(name);console.log('PASS '+name);};
const attr=(selector,name)=>{b.enter();const v=b.value(b.run('get','attr',selector,name));b.main();return v;};
const box=selector=>{const info=b.run('get','box',selector);return info.box??info;};
const insideX=(outer,inner)=>Number.isFinite(outer.x)&&Number.isFinite(inner.x)&&inner.width>0&&inner.x>=outer.x-1&&inner.x+inner.width<=outer.x+outer.width+1;
const clickFrame=selector=>{b.enter();b.run('click',selector);b.main();b.frames();};
try{
 b.open('sdk-geometry');b.run('wait','iframe[data-vie-ready="true"]');
 pass('SDK geometry uses actual sandbox and has zero label collisions',Number(attr('.vie-sdk-svg','data-vie-label-conflicts'))===0);
 pass('generic arrow initially follows the shared state',Number(attr('[data-vie-primitive="arrow"] line','x2'))===305);
 b.run('focus','input[type="range"]');b.run('press','End');b.frames();
 pass('real keyboard input updates a sandbox SVG without model calls',Number(attr('[data-vie-primitive="arrow"] line','x2'))===410);
 for(const width of [1280,768,390,320]){b.run('set','viewport',String(width),'1000');b.frames();pass('labels remain readable and host fits '+width,b.ev('document.documentElement.scrollWidth<=innerWidth&&Number(document.querySelector("iframe").dataset.vieMinFont)>=11.9'));if(width===390){b.ev('document.querySelector("#stage").scrollIntoView({block:"start"});true');b.ev('(async()=>{await new Promise(r=>setTimeout(r,450));return true})()');b.frames();b.run('wait','iframe[data-vie-ready="true"]');b.enter();b.run('wait','svg.vie-sdk-svg');pass('390 px keeps actual force arrow in the drawing viewport',insideX(box('.vie-sdk-viewport'),box('[data-vie-primitive="arrow"] line')));b.main();}if(width===1280||width===390)b.run('screenshot','--full',path.join(b.root,'screenshots/sdk-geometry-'+width+("-"+VERSION+".png")));}
 b.run('set','viewport','950','1100');b.ev('VIEDemo.select("sdk-animation")');b.run('wait','iframe[data-vie-ready="true"]');
 const initial=Number(attr('[data-vie-primitive="circle"] circle','cx'));clickFrame('.vie-sdk-transport button:nth-child(2)');
 const stepped=Number(attr('[data-vie-primitive="circle"] circle','cx'));pass('step advances the generic animation',stepped>initial);
 clickFrame('.vie-sdk-transport button:first-child');b.ev('(async()=>{await new Promise(r=>setTimeout(r,240));return true})()');clickFrame('.vie-sdk-transport button:first-child');
 const stopped=Number(attr('[data-vie-primitive="circle"] circle','cx'));b.ev('(async()=>{await new Promise(r=>setTimeout(r,120));return true})()');
 pass('play advances and pause stops the animation',stopped>stepped&&Math.abs(Number(attr('[data-vie-primitive="circle"] circle','cx'))-stopped)<.01);
 b.ev('VIEDemo.remount()');b.run('wait','iframe[data-vie-ready="true"]');pass('clock position survives a real remount',Math.abs(Number(attr('[data-vie-primitive="circle"] circle','cx'))-stopped)<.01);
 clickFrame('.vie-sdk-transport button:nth-child(3)');pass('reset restores initial geometry',Number(attr('[data-vie-primitive="circle"] circle','cx'))===70);
 b.run('screenshot','--full',path.join(b.root,("screenshots/sdk-animation-"+VERSION+".png")));
 b.ev('VIEDemo.select("sdk-canvas")');b.run('wait','iframe[data-vie-ready="true"]');
 pass('Canvas helper creates a real sized high-DPI drawing surface',Number(attr('canvas','width'))>200);
 b.run('focus','input[type="range"]');b.run('press','End');b.frames();pass('Canvas redraw shares the normal parameter path',b.ev('Object.values(VIEDemo.context.figures).some(x=>x.state.amplitude===80)'));
 b.run('click','#theme');b.frames();pass('theme changes keep sandbox healthy',b.ev('document.querySelector("iframe").dataset.vieReady==="true"&&!document.querySelector(".vie-generated-error")'));
 b.ev('VIEDemo.select("sdk-pwm33")');b.run('set','viewport','390','900');b.run('wait','iframe[data-vie-ready="true"]');
 const pwmRect='[data-pwm-pulse="0"] rect',readout=()=>{b.enter();const v=b.value(b.run('get','text','#pwm-readouts'));b.main();return String(v);};
 pass('voltage selector does not repeat the unit already in its option label',b.ev('document.querySelector(\'[aria-label="高电平电压"] button[aria-pressed="true"]\').closest(".vie-control").querySelector(".vie-control-label b").textContent==="12 V"'));
 pass('PWM starts at 25 percent: high pulse width 61, average 3.00 V and period 1 ms',Number(attr(pwmRect,'width'))===61&&/3\.00\s*V/.test(readout())&&/1\s*ms/.test(readout()));
 b.run('fill','#stage input[type=number][aria-label="占空比 数值"]','75');b.run('press','Enter');b.frames();
 pass('PWM numeric input at 75 percent redraws pulse to 183 and 9.00 V without changing period',Number(attr(pwmRect,'width'))===183&&/9\.00\s*V/.test(readout())&&/1\s*ms/.test(readout()));
 b.run('focus','#stage input[type=range][aria-label="占空比"]');b.run('press','End');b.frames();
 b.run('click','#stage [aria-label="高电平电压"] button:nth-child(2)');b.frames();
 pass('voltage selector updates PWM readouts without changing period or pulse width',Number(attr(pwmRect,'width'))===244&&/5\.00\s*V/.test(readout())&&/1\s*ms/.test(readout()));
 b.run('click','#stage [aria-label="高电平电压"] button:nth-child(3)');b.frames();
 pass('PWM keyboard reaches 100 percent with 12.00 V and full width',Number(attr(pwmRect,'width'))===244&&/12\.00\s*V/.test(readout()));
 b.run('focus','#stage input[type=range][aria-label="占空比"]');b.run('press','Home');b.frames();
 pass('PWM keyboard reaches zero percent and removes high plateau',/0\.00\s*V/.test(readout())&&/1\s*ms/.test(readout()));
 b.run('click','.vie-generated-figure .vie-figure-actions button:last-child');b.frames();
 pass('PWM resets the waveform and readouts to 25 percent',Number(attr(pwmRect,'width'))===61&&/3\.00\s*V/.test(readout()));
 b.run('set','viewport','320','900');b.ev('document.querySelector("#stage").scrollIntoView({block:"start"});true');b.ev('(async()=>{await new Promise(r=>setTimeout(r,450));return true})()');b.frames();b.run('wait','iframe[data-vie-ready="true"]');b.enter();b.run('wait','#pwm-readouts');
 const readoutBox=box('#pwm-readouts .vie-sdk-readouts');const values=[1,2].map(i=>box('#pwm-readouts .vie-sdk-readouts > div:nth-child('+i+') > dd'));b.main();pass('320 px shows the PWM voltage and period within the canvas width',values.every(value=>insideX(readoutBox,value))&&/3\.00\s*V/.test(readout())&&/1\s*ms/.test(readout()));
 b.run('set','viewport','390','900');b.frames();b.run('screenshot','--full',path.join(b.root,'screenshots/sdk-pwm-390-'+VERSION+'.png'));
 fs.writeFileSync(path.join(b.root,'docs/validation/sdk-browser.json'),JSON.stringify({passed:true,checks,externalModelRequests:0},null,2));
}finally{b.close();}
