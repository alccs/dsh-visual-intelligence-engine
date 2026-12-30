/* VIE v__VIE_VERSION__ — DSH Host entry. */
import { defineTool } from '@deepseek-ai/dsh-tools';
import { Script as VIEJavaScriptParser } from 'node:vm';
const VIE_SKILL_CONTENT=/* @asset assets/visual-lab-skill.md */ "";
const VIE_COMPONENT_REFERENCE=/* @asset assets/components-reference.md */ "";
/* @include shared/host-prose-policy.js */
/* @include shared/catalog.js */
/* @include shared/identity.js */
/* @include shared/build-info.js */
/* @include shared/diagnostics.js */
/* @include shared/experiments.js */
/* @include shared/science-map.js */
/* @include shared/chart.js */
/* @include shared/chart-sampling.js */
/* @include shared/graphics.js */
/* @include shared/sdk-geometry.js */
/* @include shared/sdk-preflight.js */
/* @include shared/document.js */
/* @include shared/flow-layout.js */
/* @include shared/protocol.js */
/* @include shared/quality.js */
/* @include render-feedback.js */
/* @include workflow.js */
/* @include mode.js */
/* @include document-tool.js */
/* @include mobile/native.js */
/* @include shared/science-map-render.js */
/* @include mobile/preview.js */
/** A valid protocol and a useful teaching visual are separate claims. */
function defineVisualTool(definition){
  return defineTool({...definition,output:{...definition.output,presentationMeta:(args,value)=>vieMobilePresentation(definition.output.presentationMeta(args,value))},execute:async(...args)=>{
    const started=Date.now(),value=await definition.execute(...args);
    if(value.meta?.kind==='vie'){
      value.meta.engineVersion=VIE_ENGINE_VERSION;value.meta.buildId=VIE_BUILD_ID;
      const exec=args[1];
      if(value.meta.presentationVersion===undefined)try{value.meta={...appearance(args[0]),...value.meta};}catch{}
      if(exec?.callId&&!value.meta.anchorCallId)value.meta.anchorCallId=String(exec.callId);
      value.meta.quality=value.meta.valid?analyzeSceneQuality(value.meta.source):{status:'rejected',checks:['schema'],issues:[{code:'SCENE_REJECTED',message:value.meta.error??value.meta.errors?.[0]??'场景无效'}]};
      if(value.meta.quality.status==='review')value.note+='；范围提示：'+value.meta.quality.issues.map(x=>x.message).join(' ');
    }
    if(value.meta?.kind==='vie'){
      value.meta=vieMobilePresentation(value.meta);
      value.meta.hostMs=Math.max(0,Date.now()-started);
    }
    return value;
  }});
}
/** Host plugin: DSH canonical tool-output projections; declarative content only. */
export const name='dsh-Visual-Interactive-Engine';
export const inject=['tools'];
export const OUTPUT_SCHEMA={type:'object',additionalProperties:false,properties:{note:{type:'string',required:true},meta:{type:'json',required:true}}};
/** Default flow is a separate chronological Chat node outside the folded work-process.
 * 'process' is explicitly opt-in and may be folded by DSH; it is NOT native paragraph inline. */
export const PRESENTATION_PARAMETERS={
  placement:{type:'string',enum:['flow','start','tail','process'],description:'Default flow follows each call; start groups before prose; tail/process opt-in.'},
  more:{type:'boolean',description:'Legacy optional continuation hint; later graphics/repairs remain available within the request budget.'},
  caption:{type:'string',description:'Optional short factual takeaway/figure caption (max 140 characters). Do not duplicate the entire explanation.'}
};
function appearance(args){
  if(args?.placement!==undefined&&!['flow','start','tail','process'].includes(args.placement))throw Error('Invalid placement');
  if(args?.more!==undefined&&typeof args.more!=='boolean')throw Error('Invalid more');
  if(args?.caption!==undefined&&(typeof args.caption!=='string'||args.caption.length>140))throw Error('Invalid caption');
  return {presentationVersion:3,placement:args?.placement??'flow',more:args?.more===true,...(args?.caption?.trim()?{caption:args.caption.trim()}:{})};
}

export const PARAMETERS={
  title:{type:'string',description:'A short Chinese title for the interactive explanation.'},
  source:{type:'string',description:'Complete VIE v1 JSONL event stream, one compact JSON object per line. Start with surface.begin, then node.put, state.init/state.derive, finish with surface.end. Put source early in the arguments so the UI can preview as it streams.'},
  ...PRESENTATION_PARAMETERS
};
export function createVIEImplementation(){
  return defineVisualTool({
    name:'vie_render',
    description:'Advanced VIE JSONL stream. Prefer vie_explain. Emit surface.begin, node.put/state.*, surface.end; source streams incrementally. Generated scripts belong only in isolated GenerativeFigure nodes. Max80 nodes/256KB. Default flow follows each call, separated by native prose. Load dsh-vie skill for the advanced protocol.',
    parameters:PARAMETERS,
    output:{
      schema:OUTPUT_SCHEMA,
      render:(_args,value)=>[{type:'text',text:value.note}],
      presentationMeta:(_args,value)=>value.meta
    },
    isConcurrencySafe:()=>true,
    execute: async args=>{
      const title=typeof args.title==='string'?args.title.slice(0,120):'交互可视化';
      let display;try{display=appearance(args);}catch(e){return {note:'VIE 展示参数无效：'+e.message,meta:{kind:'vie',source:'',title,valid:false,error:String(e.message)}};}
      if(typeof args.source!=='string'||new TextEncoder().encode(args.source).length>LIMITS.bytes){return {note:'VIE rejected oversized/invalid source',meta:{kind:'vie',source:'',title,valid:false,errors:['Invalid/oversized source']}};}
      const stream=new VIEStream();stream.push(args.source);stream.finish();
      const snap=stream.snapshot();
      const valid=snap.complete&&snap.tree.length>0&&snap.errors.length===0;
      return {note:valid?`已创建交互界面：${title}`:`VIE 校验未通过：${snap.errors.slice(0,3).join('; ')||'没有有效组件'}`,meta:{kind:'vie',title,source:valid?args.source:'',valid,errors:snap.errors.slice(0,12),...display}};
    },
    presentCall:()=>({card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 交互界面',kind:'other'}),
    presentResult:(_args,result)=>result.isError?undefined:{card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 可交互',kind:'other'}
  });
}
/** Lightweight path: the model spends its tokens on explaining the subject,
 * and chooses a prebuilt interactive experiment with a handful of parameters. */
export function createQuickImplementation(){
 return defineVisualTool({
  name:'vie_quick',
  description:'Optional fast prebuilt experiment. Choose preset and essential inputs; runtime handles UI and calculations. Presets: bitwise,timer,ohm,fraction,probability,vector,motion,quadratic,data,can. Other subjects use vie_explain. Data must be user supplied or labeled as example. Default flow follows the call position.',
  parameters:{
    preset:{type:'string',enum:['motion','quadratic','data','can','bitwise','timer','ohm','fraction','probability','vector'],description:'Required. Which validated teaching experiment to show.'},
    speed:{type:'number',description:'Optional initial m/s for motion (0..40).'},
    time:{type:'number',description:'Optional initial seconds (0..10).'},
    a:{type:'number',description:'Optional quadratic coefficient (-3..3, step 0.1).'},
    dataset:{type:'string',description:'Only for data: optional JSON string {labels:[...],values:[...],unit:,title:}. Provide this ONLY for real data supplied by the user. Otherwise clearly label the demonstration dataset. Max 1200 characters.'},
    clockMHz:{type:'number',description:'CAN peripheral APB1 clock in MHz, default 36.'},
    prescaler:{type:'number',description:'CAN BRP, integer, default 4.'},
    bs1:{type:'number',description:'Scheme A BS1 time quanta, default 14.'},
    bs2:{type:'number',description:'Scheme A BS2 time quanta, default 3.'},
    compareBs1:{type:'number',description:'Scheme B BS1 time quanta, default 15.'},
    compareBs2:{type:'number',description:'Scheme B BS2 time quanta, default 2.'},
    sjw:{type:'number',description:'CAN SJW time quanta, default 1.'},
    ...PRESENTATION_PARAMETERS
  },
  output:{schema:OUTPUT_SCHEMA,render:(_args,value)=>[{type:'text',text:value.note}],presentationMeta:(_args,value)=>value.meta},
  isConcurrencySafe:()=>true,
  execute:async args=>{
    try{
      const display=appearance(args);
      const preset=args.preset;
      if(!Object.hasOwn(PRESET_CATALOG,preset))throw Error('Unknown preset');
      const parameters={};
      for(const name of PRESET_CATALOG[preset].parameters){
        if(args[name]!==undefined)parameters[name]=args[name];
      }
      if(preset==='data' && args.dataset!==undefined){if(typeof args.dataset!=='string'||args.dataset.length>1200)throw Error('Invalid dataset');Object.assign(parameters,JSON.parse(args.dataset));}
      const source=makePresetSource(preset,parameters);
      return {note:`已呈现交互实验：${PRESET_CATALOG[preset].label}`,meta:{kind:'vie',mode:'preset',preset,title:PRESET_CATALOG[preset].label,source,valid:true,...display}};
    }catch(e){return {note:`快速实验参数不合法：${e.message}`,meta:{kind:'vie',valid:false,source:'',error:String(e.message)}};}
  },
  presentCall:()=>({card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 即时实验',kind:'other'}),
  presentResult:(_args,result)=>result.isError?undefined:{card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 交互实验',kind:'other'}
 });
}
/** Flexible path for common subjects: structured facts instead of SVG coordinates. */
export function createComposeImplementation(){
 return defineVisualTool({
  name:'vie_compose',
  description:VIE_VISUAL_POLICY+' Compatibility tool for Flow/RelationGraph/Timeline/Diagram/Animation. spec is JSON. Prefer automatic Flow/Timeline layouts; use vie_explain figure for arbitrary geometry. Diagram supports numeric {$bind:"/path",scale?,offset?}. Animation supports rotate/translate, at most 3 motions per shape and integer cycles -20..20 except 0. Not a physical solver. Max spec64KB.',
  parameters:{state:{type:'string',description:'Optional JSON object of declared numeric state paths, e.g. {"/x":100}; max 4096 bytes.'},derive:{type:'string',description:'Optional JSON object mapping state paths to safe numeric expressions; max 4096 bytes.'},kind:{type:'string',enum:['Flow','RelationGraph','Timeline','Diagram','Animation'],description:'Semantic visual form.'},spec:{type:'string',description:'Compact JSON object for the selected kind, containing facts and labels; never JavaScript, CSS, HTML or arbitrary SVG.'},...PRESENTATION_PARAMETERS},
  output:{schema:OUTPUT_SCHEMA,render:(_args,value)=>[{type:'text',text:value.note}],presentationMeta:(_args,value)=>value.meta},
  isConcurrencySafe:()=>true,
  execute:async args=>{
    try{
      const display=appearance(args);
      if(!VISUAL_KINDS.includes(args.kind)||typeof args.spec!=='string'||new TextEncoder().encode(args.spec).length>65536)throw Error('Invalid visual arguments');
      const parsed=JSON.parse(args.spec);
      for(const key of ['state','derive'])if(args[key]!==undefined&&(typeof args[key]!=='string'||new TextEncoder().encode(args[key]).length>4096))throw Error('Invalid '+key+' argument');
      const source=visualSceneSource(args.kind,parsed,{state:args.state===undefined?{}:JSON.parse(args.state),derive:args.derive===undefined?{}:JSON.parse(args.derive)});
      const stream=new VIEStream();stream.push(source);stream.finish();
      const snap=stream.snapshot();if(!snap.complete||snap.errors.length)throw Error(snap.errors[0]||'Invalid visual scene');
      return {note:`已创建${args.kind}交互图：${parsed.title??'通用示意'}`,meta:{kind:'vie',mode:'compose',title:parsed.title??'通用示意',source,valid:true,...display}};
    }catch(e){return {note:`通用可视化参数无效：${e.message}`,meta:{kind:'vie',valid:false,source:'',error:String(e.message)}};}
  },
  presentCall:()=>({card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 通用可视化',kind:'other'}),
  presentResult:(_args,result)=>result.isError?undefined:{card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 图文解释',kind:'other'}
 });
}
export function createStoryImplementation(){
 return defineVisualTool({
  name:'vie_story',
  description:VIE_VISUAL_POLICY+' Compatibility tool for 1–4 ordered visual panels: spec JSON {title,panels:[{kind,spec,caption?}]}. Keep captions short; opening/takeaway paragraphs remain accepted for historical compatibility. Use vie_explain for new documents and put explanations in Harness prose.',
  parameters:{spec:{type:'string',description:'Serialized JSON story with 1–4 panels, each validated by the generic visual catalog. Short visual captions only; explanations go in Harness prose. Maximum 192KB UTF-8 bytes.'},...PRESENTATION_PARAMETERS},
  output:{schema:OUTPUT_SCHEMA,render:(_a,v)=>[{type:'text',text:v.note}],presentationMeta:(_a,v)=>v.meta},
  isConcurrencySafe:()=>true,
  execute:async args=>{try{
    const display=appearance(args);
    if(typeof args.spec!=='string'||new TextEncoder().encode(args.spec).length>196608)throw Error('Invalid story input');
    const spec=JSON.parse(args.spec),source=storySceneSource(spec);
    const stream=new VIEStream();stream.push(source);stream.finish();const snap=stream.snapshot();if(!snap.complete||snap.errors.length)throw Error(snap.errors.join('; ')||'Invalid story');
    return {note:`已生成图文解释：${spec.title??'交互讲解'}`,meta:{kind:'vie',mode:'story',title:spec.title??'交互讲解',source,valid:true,...display}};
  }catch(e){return {note:`组合图文参数无效：${e.message}`,meta:{kind:'vie',valid:false,source:'',error:String(e.message)}};}
  },presentCall:()=>({card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 图文联动',kind:'other'}),presentResult:(_a,r)=>r.isError?undefined:{card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 图文讲解',kind:'other'}
 });
}
/** Unified single-call routing: a strong match chooses a validated template.
 * Unknown/ambiguous topics fail closed with ranked hints; no fabricated diagram.
 * Explicit templateId is a model choice, still fully schema-validated.
 */
export function createAutoImplementation(){
 return defineVisualTool({
  name:'vie_auto',
  description:autoTemplateGuide(),
  parameters:{
    query:{type:'string',description:'User subject, max500 characters.'},
    templateId:{type:'string',enum:TEMPLATE_IDS,description:'Optional explicit shortcut ID.'},
    parameters:{type:'string',description:'Optional exact-template parameters as JSON object string, max2000 bytes. Omit unspecified fields for illustrative defaults; no fabricated measurements or cross-template field aliases.'},
    spec:{type:'string',description:'Legacy visual/story JSON string, max192KB.'},
    ...PRESENTATION_PARAMETERS
  },
  output:{schema:OUTPUT_SCHEMA,render:(_a,v)=>[{type:'text',text:v.note}],presentationMeta:(_a,v)=>v.meta},
  isConcurrencySafe:()=>true,
  execute:async args=>{let id,params,stage='query';try{
    const display=appearance(args);
    if(typeof args.query!=='string'||!args.query.trim()||args.query.length>500)throw Error('Query must contain 1–500 characters');
    const routing=routeTemplate(args.query);
    if(routing.reason==='user requested no visual')throw Error('User requested text only');
    id=args.templateId|| (routing.status==='matched'?routing.id:null);
    if(!id)throw Error('No shortcut matched. This topic is still supported: use vie_explain for graphics and explain in Harness prose. Candidate shortcuts: '+routing.candidates.map(c=>c.id).join(', '));
    stage='parameters';
    if(args.parameters!==undefined&&(typeof args.parameters!=='string'||new TextEncoder().encode(args.parameters).length>2000))throw Error('Invalid parameters size');
    try{params=args.parameters===undefined?{}:JSON.parse(args.parameters);}catch{throw Error('Invalid parameters JSON object string');}
    stage='spec';
    if(args.spec!==undefined&&(typeof args.spec!=='string'||new TextEncoder().encode(args.spec).length>196608))throw Error('Invalid spec size');
    let spec;try{spec=args.spec===undefined?undefined:JSON.parse(args.spec);}catch{throw Error('Invalid spec JSON object string');}
    const t=Object.hasOwn(TEMPLATE_REGISTRY,id)?TEMPLATE_REGISTRY[id]:null;
    stage=t?.family==='compose'||t?.family==='story'||spec!==undefined?'spec':'parameters';
    const scene=buildTemplateScene({templateId:id,parameters:params,spec});
    const p=new VIEStream();p.push(scene.source);p.finish();const snap=p.snapshot();
    if(!snap.complete||snap.errors.length)throw Error(snap.errors[0]||'Invalid scene');
    return {note:'已呈现交互解释：'+scene.title,meta:{kind:'vie',mode:'auto',title:scene.title,templateId:id,route:routing.status==='matched'&&id===routing.id?routing.confidence:'explicit',source:scene.source,valid:true,...display}};
  }catch(e){
    const selected=Object.hasOwn(TEMPLATE_REGISTRY,id)?id:null;
    const hint=autoTemplateFailureHint(selected,params),error=String(e.message);
    const textOnly=error==='User requested text only';
    const repairHint=textOnly?'Do not submit a visual; answer in native prose.':hint.repairHint;
    const errorCode=textOnly?'VIE_TEMPLATE_TEXT_ONLY':selected?'VIE_TEMPLATE_INVALID':'VIE_TEMPLATE_ROUTE';
    const errorPath=selected?(hint.unknownParameters.length?'parameters':stage):'templateId';
    return {note:'VIE 自动路由失败：'+error+'。'+repairHint,meta:{kind:'vie',mode:'auto',source:'',valid:false,error,errorCode,errorPath,templateId:selected,allowedParameters:hint.allowedParameters,unknownParameters:hint.unknownParameters,unknownParameterCount:hint.unknownParameterCount,unknownParametersOmitted:hint.unknownParametersOmitted,repairHint}};
  }
  },
  presentCall:()=>({card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 智能匹配',kind:'other'}),
  presentResult:(_a,r)=>r.isError?undefined:{card:'generic',title:'Visual Interactive Engine（智能图文交互引擎） · 图文解释',kind:'other'}
 });
}
export function apply(ctx,{mobileImagePreviews=true,...options}={}){
  if(typeof mobileImagePreviews!=='boolean')throw Error('Invalid mobileImagePreviews option');
  const workflowOptions=visualWorkflowOptions(options),feedback=createRenderFeedbackRegistry();
  ctx.effect?.(()=>()=>feedback.dispose());
  let activeMode=createVIEMode(workflowOptions.visualMode),bridgeActive=false,workflow;
  const register=implementation=>ctx.tools.register({
    ...implementation,
    execute:async(...args)=>{
      const started=Date.now(),result=await implementation.execute(...args);
      if(result.meta?.valid&&result.meta.source){
        result.meta={...result.meta,source:flowPresentationSource(result.meta.source,workflow?.state(args[1]?.agent)?.effectiveMode??activeMode.get(args[1]?.agent))};
        if(mobileImagePreviews&&bridgeActive){
          await attachVIEImagePreview(result.meta);
          result.meta.hostMs=Math.max(0,Date.now()-started);
        }
      }
      feedback.expect(args[1],result);
      if(result.meta?.valid&&(workflow?.researchConclude(args[1])||workflow?.studyExitConclude({agent:args[1]?.agent,name:implementation.name,arguments:args[0]},result.meta)))args[1]?.concludeTurn?.();
      return result;
    }
  });
  register(createExplainImplementation((agent,turnNumber)=>{
    const turn=workflow?.state(agent);
    return turn?.active&&(turnNumber===undefined||turn.turn===turnNumber)?turn.learning:undefined;
  }));
  register(createQuickImplementation());register(createVIEImplementation());
  register(createComposeImplementation());register(createStoryImplementation());register(createAutoImplementation());
  const finish=async mode=>{
  // 0.4 captures provider-owned tool declarations before assembly; older runtimes have no ToolStep.
  let stepSDK;
  if(typeof ctx.tools?.setHosts==='function'&&typeof ctx.tools?.getRegistration==='function'){
    try{stepSDK=await import('@deepseek-ai/dsh-tools/pipeline');}
    catch(error){
      if(!['ERR_MODULE_NOT_FOUND','ERR_PACKAGE_PATH_NOT_EXPORTED'].includes(error?.code)||!String(error.message).includes('dsh-tools'))throw error;
      ctx.logger?.warn?.('VIE: optional per-step declaration API unavailable; the execution gate remains active.');
    }
  }
  activeMode=mode;
  installVIEDshGo(ctx,mode,active=>{bridgeActive=active;});
  ctx.inject?.(['systemPrompt'],services=>{
    // Preserve the difference between an explicit operator cap and the default.
    const installed=installVisualWorkflow(services,options,mode,feedback,stepSDK?.ToolStep);
    workflow=installed;
    services.effect?.(()=>()=>{if(workflow===installed)workflow=undefined;});
  });
  ctx.inject?.(['skills'],services=>{
    services.skills.register({name:'dsh-vie',description:'Advanced optional authoring reference. Direct vie_explain/vie_auto calls require no skill load; load this only when explicitly requested. Any subject.',source:'bundled',content:VIE_SKILL_CONTENT+'\n\n'+VIE_COMPONENT_REFERENCE});
  });
  };
  if(typeof ctx.on==='function')return installVIESessionMode(ctx,workflowOptions.visualMode,feedback).then(finish);
  finish(createVIEMode(workflowOptions.visualMode));
}

/** Primary route: compose explanation and generated interactions for any topic. */
export function createExplainImplementation(learningFor){
  return defineVisualTool({
    name:'vie_explain',
    description:VIE_VISUAL_POLICY+' Native document {title,controls?,derive?,layout?:stack|grid|article,blocks:[...]}; derive has at most 8 keys. Chart accepts 1–6 series, at most 4 controls, 4 shared bindings and 8 derived inputs; group same-style scatter points or use a bounded linked figure when needed. For article, follow each visual (or local group) with one or more text blocks {type:"text",title?,body} including after the last visual. No final prose repetition. Safe article prose: headings, emphasis, lists, simple TeX/tables; no HTML, links or fenced code. Live {{/shared/duty|integer}}%, {{/derived/average|fixed:2}} V. Article group {type:"group",layout:"grid"|"stack",title?,blocks:[2–4 related visuals]} counts each child. No nested group/learning/text. One graphic per distinct relation; no need to design later views before delivering the first. Blocks: learning {title,questions?:[{title?,question,options:[{label,feedback?}],correct,explanation?}],baseHtml?:shared static SVG,stages?:[{label,html? OR patches?:[{target:id,attrs?,text?,visible?}],title?,caption?,values?}],readouts?:[{id,label,unit?}],quiz?:{question,options:[{label,feedback?}],correct}} for any topic, no JS needed; questions (1–32), stages, quiz or numeric required. Independent numeric exercise {type:"learning",title?,numeric:{question,fields:[{label,answer,unit?,tolerance?}],explanation?}}: 1–6 finite numeric fields, absolute tolerance default 0; no quiz/questions/stages/mode:"assessment", only post-submit feedback. Questions use a single scored step-by-step card, correct is a required zero-based option index.'+VIE_ASSESSMENT_HELP+' graphic {kind:panel,title,controls,items:[{label,key,unit?,offset?,format?:hex:4|bin:8}],commit?:{label,by:selectKey,value:otherKey,initial?}} previews local values and applies only to the chosen target. Text accepts |hex:4 or |bin:8. graphic {kind:bars|donut|vectors,title,items:[{label,value}] OR vectors [{label,x,y}],unit?}; graphic {kind:comparison,title,unit,items:[{group,label,value,tone?}],note?} 2–12 nonnegative entries, shared axis; graphic {kind:status,title,items:[{label,status,tone?}],note?}; chart {title,x:{min,max,label?,scale?:linear|log},y:{min,max,label?},series:[{label,expr OR points:[[x,y],...],mark?:line|step|stem|scatter,baseline?:number,keyPoints?:[x],breaks?:[x],cursor?:boundKey (expr only, moving point at x=input)}],controls?,bindings?,regions?:[{label,points}],note?}; Log x uses positive raw coordinates in actual x units, not exponents. step/stem/scatter require points; step x ordered. Use stems for discrete spectra; either coordinate of stem/scatter can bind a local key. visual {kind:Flow|RelationGraph|Timeline|Diagram|Animation,spec}; scienceMap {type:"scienceMap",spec:{title,subtitle?,axes:{x,y:{label,unit?,min,max,step,decimals?,ticks?}},regions:[{id,name,fill:"#RRGGBB",polygon:[[x,y],...],phase? OR mix?:[leftName,rightName],label?:[x,y,text]}],lines?:[{name,points}],landmarks?:[[label,x,y,dx?,dy?]],boundaries?:[{name,x0,x1,y,note?}],presets?:[[label,x,y]],initial:[x,y],colors?,legend?,lookup?}}: known 2D coordinate regions/sections with a movable point. Linear mix only when explicitly justified by physical model and a unique horizontal section; unknown or boundary does not imply fractions. Label approximation/model limits and units. Arbitrary mechanism, 3D, animation or unsupplied polygon data still require figure/other appropriate visual. figure {title,html,css?,js?,state?,height?,bindings?} for SVG/Canvas/WebGL. Flow spec {title,presentation?:overview|guided,nodes:[{id,label,detail?}],edges:[{from,to,label?}]}. Label feedback cycles. Controls [{key,label,min,max,value,step?,kind?:slider|number|select|toggle,options?:[{label,value}]}]; numeric toggle 0/1. derive:{s:"A*sin(w*t)"}; unique keys. Chart-level bindings map local keys to bare shared/derived keys; series use expr and do not repeat bindings. Use ** (not ^) for powers; use atan2(y,x), not atan(y/x). PI or unbound pi is the mathematical constant; an explicitly bound lowercase pi stays a variable. Figure bindings use /shared/key or /derived/key; Diagram coordinates use {$bind:"/derived/s",scale?,offset?}. Figures have no network imports. VIE.svg({root:"#plot",width:520,height:280}) supplies arrow({from:[x,y],to:[x,y]}), circle({cx,cy,r}), label({at:[x,y],text}); VIE.canvas({root,height?,draw:({ctx,width,height,state})=>{...}}) redraws on changes; use VIE.onState for other dynamic figures. For complex Canvas layouts, figure.height sizes the frame, not the Canvas; when needed, set Canvas height (e.g. 300) or CSS height/min-height. At narrow widths reduce padding, wrap labels using measureText, and keep a usable plot area. Prefer DOM readouts and native controls. VIE.scene3d({root,height:300}) has offline Three.js, shape methods and orbit. VIE.animate({root,duration:4000,render:({progress})=>{...}}). Async canvas calls VIE.contentReady(canvas). No npm or network. Load the dsh-vie skill once only if explicitly requested. Figure height 80..1000. Max12 blocks/4 figures, figure60KB. Prefer compact native chart/graphic/Flow/Diagram with meaningful native controls when relevant. Use stable sigmoid(z) or tanh(z); check units, extrema, event boundaries and assumptions. Substitute worked values into the general formula; check magnitudes, signs and boundaries. If an event ends participation, stop the active trace or distinguish planned from observed; match captions and state the conditions.',
    parameters:{document:{type:'object',description:'Preferred native object. Use visuals only when they contribute to understanding. Place independent visuals beside native prose. Reserve article for an explicit standalone article request or one point requiring simultaneous linked views. Do not repeat article prose in the final answer. Ordinary single visual/quiz uses native prose as needed.',additionalProperties:false,properties:DOCUMENT_PROPERTIES},spec:{type:'string',description:'Legacy JSON string alternative to document; avoid double escaping.'},visualId:{type:'string',description:'Returned baseline ID for changes.'},baseRevision:{type:'integer',description:'Exact baseline revision for changes.'},changes:{type:'array',description:'Atomic repairs: [{index,block}] or native data [{index,updates:[{path:"/spec/nodes/0/label",value:...}]}]. Paths are relative to the target block (e.g. /questions/0/question), not to the document; replace existing fields only; free JS uses block.',items:{type:'object',additionalProperties:false,properties:{index:{type:'integer',required:true},block:{type:'json'},updates:{type:'array',items:{type:'json'}}}}},...PRESENTATION_PARAMETERS},
    output:{schema:OUTPUT_SCHEMA,render:(_a,v)=>[{type:'text',text:v.note}],presentationMeta:(_a,v)=>v.meta},
    isConcurrencySafe:()=>true,
    execute:createDocumentExecutor(learningFor),
    presentCall:()=>({card:'generic',title:'VIE · 生成主图',kind:'other'}),
    presentResult:(_a,r)=>r.isError?undefined:{card:'generic',title:'VIE · 交互主图',kind:'other'}
  });
}
