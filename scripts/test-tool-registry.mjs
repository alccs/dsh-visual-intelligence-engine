/** Exercise the current Harness turn loop and its real tool registry with a local model fixture. */
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync} from 'node:fs';
import {createRequire,registerHooks} from 'node:module';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {assessmentLesson} from './assessment-examples.mjs';

const root=path.resolve(import.meta.dirname,'..');
const runtime=path.resolve(process.env.VIE_DSH_RUNTIME??path.join(root,'.validation/runtime-0.2.2-rc.1'));
const requireRuntime=createRequire(path.join(runtime,'package.json'));
const load=name=>import(pathToFileURL(requireRuntime.resolve('@deepseek-ai/'+name)));
const peerUrls=new Map(['@deepseek-ai/dsh-tools','zod'].map(name=>[name,pathToFileURL(requireRuntime.resolve(name)).href]));
const hook=registerHooks({resolve(name,context,next){
  if(peerUrls.has(name))return {url:peerUrls.get(name),shortCircuit:true};
  return next(name,context);
}});
const {Context}=await load('cordis');
const {default:LlmRuntime,LlmAdapter,createUserMessage}=await load('dsh-llm');
const dshVersion=JSON.parse(readFileSync(path.join(runtime,'node_modules/@deepseek-ai/dsh/package.json'),'utf8')).version;
const {default:LegacySessionStore,SessionId}=await load('dsh-session');
const SessionStore=LegacySessionStore??(await load('dsh-session-store')).default;
const SessionData=LegacySessionStore?null:(await load('dsh-session-data-persisted')).default;
const pluginPath=process.env.VIE_PLUGIN_ENTRY??path.join(root,'package/lib/index.js');
const VIE=await import(pathToFileURL(pluginPath));
mkdirSync(path.join(root,'.validation'),{recursive:true});
process.env.DSH_HOME=mkdtempSync(path.join(root,'.validation/registry-home-'));
const requests=[];
const responses=[];
const visualArguments=JSON.stringify({query:'解释蜗杆传动原理',templateId:'lab.worm'});

class FixtureAdapter extends LlmAdapter {
  async resolveModel(provider,id){return {provider,id,name:id,defaultMaxTokens:2048};}
  async *stream(request){
    requests.push(request);
    const response=responses.shift();
    assert.ok(response,'unexpected model request');
    if(response==='visual'||response.document){
      const text=response.text;
      if(text){
        yield {type:'block-start',index:0,blockType:'text'};
        yield {type:'text-delta',index:0,text};
        yield {type:'block-end',index:0,block:{type:'text',text}};
      }
      const index=text?1:0,argumentsText=response.document?JSON.stringify({document:response.document}):visualArguments;
      const block={type:'tool-call',id:'fixture-'+requests.length,name:response.document?'vie_explain':'vie_auto',arguments:argumentsText};
      yield {type:'block-start',index,blockType:'tool-call'};
      yield {type:'tool-call-delta',index,id:block.id,name:block.name,argumentsDelta:argumentsText};
      yield {type:'block-end',index,block};
      yield {type:'finish',reason:{kind:'tool-calls'}};
    }else{
      yield {type:'block-start',index:0,blockType:'text'};
      yield {type:'text-delta',index:0,text:'Local fixture response.'};
      yield {type:'block-end',index:0,block:{type:'text',text:'Local fixture response.'}};
      yield {type:'finish',reason:{kind:'stop'}};
    }
  }
}

async function verify({bridge=false,preview=true,mode='auto',lesson=false}={}){
  const ctx=new Context();
  try{
    await ctx.plugin(LlmRuntime);
    if(SessionData)await ctx.plugin(SessionData);
    await ctx.plugin(SessionStore);
    for(const name of ['session-projection','system-prompt','tools']){
      await ctx.plugin((await load('dsh-'+name)).default);
    }
    await ctx.plugin(await load(SessionData?'dsh-tool-registry-native':'dsh-tool-executor-native'));
    await ctx.plugin((await load('dsh-agent')).default);
    await ctx.plugin((await load('dsh-agent-loop')).default,SessionData?{}:{agents:[]});
    if(bridge)ctx.provide('dshGo',{panel(){}});
    ctx.tools.register({
      name:'pwsh',description:'Inert fixture tool',
      parameters:{type:'object',properties:{}},
      output:{schema:{type:'string'},render:(_args,value)=>[{type:'text',text:value}]},
      execute:async()=> 'fixture'
    });
    const fiber=ctx.plugin(VIE,{visualMode:mode,...(preview?{}:{mobileImagePreviews:false}),fastMaxRequests:lesson?4:2});
    await fiber.await();
    await new Promise(setImmediate);
    ctx.llm.registerAdapter(['fixture'],new FixtureAdapter());
    const handle=SessionData?await ctx.agents.create({sessionId:SessionId('fixture'),agentOptions:{provider:'fixture',model:'fixture'}}):null;
    if(handle)ctx.effect(()=>()=>handle.dispose());
    const agent=handle?.agent??await ctx.agentLoop.create(SessionId('fixture'),{provider:'fixture',model:'fixture'});

    async function turn(text,...script){
      const first=requests.length;
      responses.push(...script);
      agent.followup(createUserMessage({source:{kind:'user'},content:[{type:'text',text}]}));
      await agent.whenIdle();
      const events=agent.session.snapshotEvents();
      const end=events.findLast(event=>event.type==='turn/end');
      assert.equal(end?.data.reason.kind,'completed',JSON.stringify(end?.data.reason));
      assert.equal(responses.length,0);
      return {sent:requests.slice(first),events};
    }
    const toolNames=request=>(request.tools??[]).map(tool=>tool.name);
    const ordinary=await turn('帮我查看运行日志','text');
    assert.ok(toolNames(ordinary.sent[0]).includes('pwsh'));
    assert.equal(toolNames(ordinary.sent[0]).includes('vie_auto'),mode!=='off');
    if(mode==='off'){
      await turn('解释蜗杆传动原理','text');
      return;
    }
    if(lesson){
      const [review,quiz]=assessmentLesson;
      const legacy=structuredClone(quiz.document);
      delete legacy.blocks[0].mode;
      const result=await turn('先批改上一课，再讲解方程，最后出六道无提示测验，交卷后统一批改。',
        {document:review.document},{document:legacy,text:review.text},'text');
      const cards=result.events.filter(event=>event.type==='tool/result'&&event.data.meta?.learningOutputs);
      assert.deepEqual(cards.map(event=>event.data.meta.learningOutputs),[['review'],['quiz']]);
      assert.match(cards[1].data.meta.source,/"type":"Assessment"/);
      assert.doesNotMatch(cards[1].data.meta.source,/"answers":/);
      assert.ok(result.sent.some(request=>JSON.stringify(request).includes('批改卡已提交')));
      return;
    }
    const visual=await turn('解释蜗杆传动原理','visual','text');
    assert.ok(toolNames(visual.sent[0]).includes('vie_auto'));
    assert.ok(!toolNames(visual.sent[0]).includes('pwsh'));
    assert.deepEqual(toolNames(visual.sent[1]),[]);
    const meta=visual.events.findLast(event=>event.type==='tool/result')?.data.meta;
    assert.equal(meta?.valid,true);
    assert.ok(meta.source.includes('surface.end'));
    assert.equal(meta.nativePreviewStatus,bridge&&preview?'image-provided':undefined);
    assert.ok(!visual.sent.some(request=>JSON.stringify(request).includes('此主机支持dsh-go原生图片')));
    const resumed=await turn('帮我查看运行日志','text');
    assert.ok(toolNames(resumed.sent[0]).includes('pwsh'));
    const restoreVIE=agent.ctx.tools.restrict({deny:['vie_explain','vie_auto']});
    try{
      const unavailable=await turn('解释蜗杆传动原理','text');
      assert.ok(toolNames(unavailable.sent[0]).includes('pwsh'));
      assert.ok(!toolNames(unavailable.sent[0]).includes('vie_auto'));
    }finally{
      restoreVIE();
    }
  }finally{
    await ctx.fiber.dispose();
  }
}

try{
  for(const options of [{},{bridge:true},{bridge:true,preview:false},{mode:'off'},{mode:'study',lesson:true}]){
    await verify(options);
    console.log('PASS Harness '+dshVersion+' real turns '+JSON.stringify(options));
  }
}finally{
  hook.deregister();
}
