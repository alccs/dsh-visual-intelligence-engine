/** Fixture-free contract smoke checks for a public Git checkout. */
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import assert from 'node:assert/strict';
export async function sourceChecks(root){
 const h=vm.createContext({TextEncoder,console,VIEJavaScriptParser:vm.Script,defineTool:x=>x});
 vm.runInContext(fs.readFileSync(path.join(root,'package/lib/index.js'),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/^export\s+/gm,'')+';this.tool=createExplainImplementation();',h);
 const run=async document=>{h.args=JSON.stringify({document});return h.tool.execute(vm.runInContext('JSON.parse(args)',h),{agent:{}});};
 let checks=0;const check=(name,fn)=>{fn();checks++;console.log('SOURCE CHECK '+name);};
 const pkg=JSON.parse(fs.readFileSync(path.join(root,'package/package.json'),'utf8')),outer=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
 check('package identity and runtime files',()=>{assert.equal(pkg.name,'dsh-visual-interactive-engine');assert.equal(pkg.version,outer.version);for(const file of ['lib/index.js','lib/client.js','lib/client.three.js','cordis.patch.yml','assets/icon.svg'])assert.ok(fs.statSync(path.join(root,'package',file)).size>0,file);});
 const controls=[{key:'size',label:'尺寸',unit:'mm',min:40,max:200,value:80,step:1}],figure={type:'figure',height:240,html:'<div id="plot"></div>',bindings:{size:'size'},js:'VIE.svg({root:"#plot",width:360,height:180,draw:({g,state})=>g.rect({at:[10,10],width:state.size,height:30})});'};
 const managed=await run({controls,blocks:[figure]});
 const articleAgent={},submit=async args=>{
   h.args=JSON.stringify(args);
   return (await h.tool.execute(vm.runInContext('JSON.parse(args)',h),{agent:articleAgent,callId:'article-'+checks})).meta;
 };
 const text=body=>({type:'text',title:'Readout',body});
 const article=body=>({layout:'article',controls,blocks:[figure,text(body),{type:'figure',html:'<svg/>'},text('End')]});
 const nodes=meta=>meta.source.trim().split('\n').map(JSON.parse).filter(n=>n.op==='node.put');
 const body='例'.repeat(1165)+'\n\n'+'a'.repeat(312),first=await submit({document:article(body)});
 check('long article is lossless and retains original block ids and control position',()=>{
   assert.equal(first.valid,true,first.error);
   const all=nodes(first),parts=all.filter(n=>n.parent==='block2');
   assert.deepEqual(all.filter(n=>!n.parent).map(n=>n.id),['block1','document-controls','block2','block3','block4']);
   assert.deepEqual(parts.map(n=>n.props.body.length),[1167,312]);
   assert.equal(parts.map(n=>n.props.body).join(''),body);
   assert.deepEqual(parts.map(n=>n.props.title),['Readout',undefined]);
   assert.equal(first.visualUnits,2);
 });
 const patch=(base,index,block)=>submit({visualId:base.visualId,baseRevision:base.revision,changes:[{index,block}]});
 const changed=await patch(first,1,text('b'.repeat(1484))),last=await patch(changed,3,text('Revised'));
 check('both repair indexes keep their anchors after internal text splitting',()=>{
   assert.equal(last.revision,3);assert.equal(last.anchorCallId,first.anchorCallId);
   assert.equal(nodes(last).filter(n=>n.parent==='block2').map(n=>n.props.body).join(''),'b'.repeat(1484));
   assert.equal(nodes(last).find(n=>n.id==='block4').props.body,'Revised');
 });
 const slot='{{/shared/size|integer}}';
 const dense=('a'.repeat(700)+'\n\n').repeat(100),packed=await run(article(dense));
 check('paragraph preferences cannot exhaust an otherwise sufficient scene budget',()=>{
   assert.equal(packed.meta.valid,true,packed.meta.error);
   assert.equal(nodes(packed.meta).filter(n=>n.parent==='block2').map(n=>n.props.body).join(''),dense);
 });
 const invalidFilter=await run(article('{{/shared/size|'+'f'.repeat(75000)+'}}'));
 check('invalid templates never echo a huge value back to the model',()=>{
   assert.equal(invalidFilter.meta.errorPath,'blocks[1].body');
   assert.ok(invalidFilter.note.length<500);assert.match(invalidFilter.meta.error,/Invalid text filter.*75000/);
 });
 for(const token of ['👩🏽‍🔬','e\u0301','\r\n',slot,'\\'+slot]){
   const value='z'.repeat(1399)+token+' end';
   const {meta}=await run(article(value));
   check('wire boundary preserves '+JSON.stringify(token),()=>{
     assert.equal(meta.valid,true,meta.error);
     const parts=nodes(meta).filter(n=>n.parent==='block2').map(n=>n.props.body);
     assert.equal(parts.join(''),value);assert.ok(parts.some(p=>p.includes(token)));
     assert.ok(parts.every(p=>p.length<=1400));
   });
 }
 for(const [block,field,reason] of [[text(null),'body',/null/],[text(['wrong']),'body',/array/],
   [{...text('OK'),title:12},'title',/number/],[{...text('OK'),title:'x'.repeat(101)},'title',/101.*100/],
   [text('x'.repeat(1400)+'{{/shared/missing}}'),'body',/Unknown article text binding/],
   [text(slot.repeat(6)+'x'.repeat(1400)+slot.repeat(7)),'body',/Too many live text slots/],
   [text('x'.repeat(1400*79)),'body',/nodes/]]){
   const bad=await patch(last,1,block);
   check('text rejects '+reason+' at its actual field without consuming a revision',()=>{
     assert.equal(bad.errorCode,'VIE_TEXT_INVALID');assert.equal(bad.errorPath,'blocks[1].'+field);
     assert.match(bad.error,reason);assert.match(bad.repairHint,/index:1/);assert.equal(bad.revision,3);
   });
 }
 check('managed SVG and compact panel contract',()=>{assert.equal(managed.meta.valid,true,managed.note);assert.equal(managed.meta.warnings,undefined);const nodes=managed.meta.source.trim().split('\n').map(JSON.parse).filter(e=>e.op==='node.put'),panel=nodes.find(n=>n.id==='document-controls'),block=nodes.find(n=>n.id==='block1');assert.equal(panel.props.role,'parameters');assert.ok(panel.order>block.order);assert.equal(nodes.find(n=>n.type==='Slider').props.unit,'mm');});
 const frozen=await run({controls,blocks:[{...figure,js:'const g=VIE.svg({root:"#plot"});g.circle({at:[80,80],radius:8});'}]});
 check('provable frozen drawing diagnosis',()=>assert.equal(frozen.meta.errorCode,'VIE_REACTIVITY_REQUIRED'));
 const html=await run({controls,blocks:[{...figure,html:figure.html+'<button onclick="document.querySelector(\'#plot circle\').setAttribute(\'cx\',VIE.state.size)">应用</button>',js:'const g=VIE.svg({root:"#plot"});g.circle({at:[80,80],radius:8});'}]});
 check('HTML-owned interaction stays compatible',()=>assert.equal(html.meta.valid,true,html.note));
 const unused=await run({controls,blocks:[{type:'graphic',kind:'bars',items:[{label:'A',value:80}]}]});
 check('unused controls return a structured advisory',()=>{assert.equal(unused.meta.valid,true,unused.note);assert.equal(unused.meta.warnings?.[0]?.code,'VIE_UNUSED_CONTROL');assert.equal(unused.meta.warnings[0].path,'controls[0]');});
 check('dsh-go receives a bounded chart while WebUI keeps its source',()=>{const meta=h.tool.output.presentationMeta({},unused);assert.equal(meta.source,unused.meta.source);assert.equal(meta['dsh-go/view'].children[0].type,'chart');assert.ok(Buffer.byteLength(JSON.stringify(meta['dsh-go/view']))<=8192);});
 check('native mode declaration is optional for desktop dependencies',()=>{assert.equal(pkg.dshGo.v,1);assert.ok(pkg.dshGo.contributes.panels.some(p=>p.id==='vie-modes'));assert.ok(!pkg.peerDependencies['@dsh-go/plugin-kit']);});
 const assessment=await run({blocks:[{type:'learning',mode:'assessment',title:'测验',questions:[
   {question:'1 + 1 等于多少？',options:[{label:'2'},{label:'3'},{label:'不知道'}],correct:0,unknown:2}
 ]}]});
 check('deferred questions have a native view and a bounded mobile preview',()=>{
   assert.equal(assessment.meta.valid,true,assessment.note);
   const card=assessment.meta.source.trim().split('\n').map(JSON.parse).find(node=>node.type==='Assessment');
   assert.ok(card);
   assert.equal(card.props.answers,undefined);
   assert.equal(assessment.meta['dsh-go/view'].children[0].label,'测验题数');
 });
 const invalid=await run({blocks:[{type:'figure',html:'<svg/>',js:'const = ;'}]});
 check('script syntax failure is not reported as rendering success',()=>{assert.equal(invalid.meta.valid,false);assert.equal(invalid.meta.errorCode,'VIE_SCRIPT_SYNTAX');assert.equal(invalid.meta.source,'');});
 return checks;
}
