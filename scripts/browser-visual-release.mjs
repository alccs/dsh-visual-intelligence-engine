import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {browserDriver} from './browser-driver.mjs';
const b=browserDriver('visual-release'),checks=[],root=b.root;
const pass=(name,value)=>{assert.ok(value,name);checks.push(name);console.log('PASS '+name)};
const waitFor=(code)=>{for(let i=0;i<20;i++){if(b.ev(code))return true;b.frames()}return false};
const source={title:'宽幅标注',blocks:[{type:'figure',title:'宽幅标注',html:'<svg viewBox="0 0 900 180" style="width:100%;height:auto" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="10" width="880" height="160" fill="#ddd"/><text x="30" y="80" font-size="16">左端数据</text><text x="720" y="80" font-size="16">右端数据</text></svg><div style="position:relative;height:70px"><button style="position:absolute;left:0;top:0">甲</button><button style="position:absolute;left:0;top:0">乙</button><button style="position:absolute;left:0;top:0">丙</button></div>',js:''}]};
try{
 b.open();b.run('set','viewport','320','900');
 b.ev('VIEDemo.setSource(VIE.documentSceneSource('+JSON.stringify(source)+'),"visual-release-probe");true');
 pass('tiny rendered text is detected',waitFor('document.querySelector("iframe")?.dataset.vieSmallText==="true"&&!!document.querySelector(".vie-figure-small-text button")'));
 const before=b.ev('Number(document.querySelector("iframe").dataset.vieMinFont)');
 pass('multiple overlapping controls are shown with only one user message',waitFor('document.querySelector("[data-vie-layout-warning]")?.textContent==="部分操作控件可能相互遮挡。"'));
 b.run('click','.vie-figure-small-text button');
 pass('existing expand dialog is reachable from the readability hint',waitFor('document.querySelector(".vie-generated-figure[role=dialog]")?.getAttribute("aria-modal")==="true"'));
 pass('remaining tiny labels keep an explicit warning in expanded view',waitFor('document.querySelector("iframe")?.dataset.vieSmallText==="true"&&document.querySelector(".vie-figure-small-text")?.textContent==="展开后仍有细小标注。"'));
 b.run('screenshot','--full',path.join(root,'screenshots','visual-reading-320.png'));
 b.run('press','Escape');
 pass('Escape restores compact card and warning without widening page',waitFor('!document.querySelector(".vie-generated-figure[role=dialog]")&&!!document.querySelector(".vie-figure-small-text button")&&document.documentElement.scrollWidth<=innerWidth'));
 pass('no browser errors',!b.run('errors').errors?.length);
 fs.writeFileSync(path.join(root,'docs','validation','visual-release-browser.json'),JSON.stringify({passed:true,checks,originalFontPx:before,realDevice:false,externalModelRequests:0},null,2));
}finally{try{b.close()}catch{}}