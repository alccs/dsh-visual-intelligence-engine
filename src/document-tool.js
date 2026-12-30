/** Per-agent, bounded repair baselines. Durable results always contain a full scene. */
let VIE_BASELINE_STORAGE=null;
const FIELD_CODE_KEYS=['js','html','mobileHtml','baseHtml','baseMobileHtml'];
function fieldChoices(node){
 if(!node||typeof node!=='object')return 'no object at this level';
 if(Array.isArray(node))return 'array length '+node.length+', valid indexes '+(node.length?'0..'+(node.length-1):'(none)');
 const keys=Object.keys(node).filter(key=>!FIELD_CODE_KEYS.includes(key));
 if(!keys.length)return 'no editable fields here';
 return 'available fields: '+keys.slice(0,6).join(', ')+(keys.length>6?', …(+'+(keys.length-6)+' more)':'');
}
function applyVisualFieldUpdates(block,updates,index){
 const fail=(message)=>{const text=String(message);const error=Error('VIE_PATCH_INVALID: '+(text.length>400?text.slice(0,397)+'…':text));error.code='VIE_PATCH_INVALID';error.path='blocks['+index+']';throw error;};
 if(!block||!['learning','graphic','chart','visual'].includes(block.type))fail('field updates require a native data block; replace a free figure with {index,block}');
 if(!Array.isArray(updates)||updates.length<1||updates.length>16)fail('updates needs 1–16 existing-field replacements');
 const next=JSON.parse(JSON.stringify(block)),seen=new Set();
 for(const update of updates){
  if(!update||Object.keys(update).some(k=>!['path','value'].includes(k))||typeof update.path!=='string'||update.path.length>240||!update.path.startsWith('/')||!Object.hasOwn(update,'value')||seen.has(update.path)||/~(?![01])/g.test(update.path))fail('use unique JSON-pointer paths and a value');
  seen.add(update.path);const keys=update.path.slice(1).split('/').map(k=>k.replace(/~1/g,'/').replace(/~0/g,'~'));
  if(keys.some(k=>!k||['__proto__','constructor','prototype','js','html','mobileHtml','baseHtml','baseMobileHtml'].includes(k))||['type','kind'].includes(keys[0]))fail('code, identity and prototype fields require a full block replacement');
  let parent=next,traversed='';
  for(let i=0;i<keys.length;i++){
   const key=keys[i],at=traversed+'/'+key;
   if(!parent||typeof parent!=='object'||!Object.hasOwn(parent,key)||Array.isArray(parent)&&! /^(?:0|[1-9]\d*)$/.test(key)){const shownPath=update.path.length>96?update.path.slice(0,93)+'…':update.path;const shownAt=at.length>96?at.slice(0,93)+'…':at;fail('path does not identify an existing field: '+shownPath+' at '+shownAt+'; '+fieldChoices(parent)+'. Paths are relative to the target block, e.g. /questions/0/question.');}
   if(i===keys.length-1)parent[key]=JSON.parse(JSON.stringify(update.value));else{parent=parent[key];traversed=at;}
  }
 }
 return next;
}
function createDocumentExecutor(learningFor=()=>undefined){
  const agents=new WeakMap(),unscoped=new Map(),namespace=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);let sequence=0;
  const cache=exec=>{if(!exec?.agent)return unscoped;let value=agents.get(exec.agent);if(!value){value=new Map();const session=exec.agent?.session?.id;if(session&&VIE_BASELINE_STORAGE)try{for(const [id,entry] of VIE_BASELINE_STORAGE.load(session))value.set(id,entry);}catch{}agents.set(exec.agent,value);}return value;};
  const save=(store,id,value)=>{store.delete(id);store.set(id,value);while(store.size>4)store.delete(store.keys().next().value);};
  return async(args,exec)=>{
    const store=cache(exec);let candidate,id,revision=1,display,anchorCallId=exec?.callId;
    try{
      display=appearance(args);
      if(args.changes!==undefined){
        if(args.document!==undefined||args.spec!==undefined)throw Error('Choose a document OR changes');
        const base=store.get(args.visualId);if(!base)throw Error('REPAIR_BASE_MISSING: baseline expired or belongs to another agent; submit document');
        if(args.baseRevision!==base.revision)throw Error('STALE_REVISION: use baseRevision '+base.revision);
        if(!Array.isArray(args.changes)||args.changes.length<1||args.changes.length>12)throw Error('Changes require 1..12 block replacements');
        candidate=normalizeLearningDocumentAlias(JSON.parse(JSON.stringify(base.document)));id=args.visualId;revision=base.revision+1;display=appearance({...base.display,...args});anchorCallId=base.anchorCallId??anchorCallId;
        const oldVisualUnits=documentVisualUnits(candidate);
        const seen=new Set();
        for(const change of args.changes){
          if(!change||Object.keys(change).some(k=>!['index','block','updates'].includes(k))||!Number.isInteger(change.index)||change.index<0||change.index>=candidate.blocks.length||seen.has(change.index)||(change.block!==undefined)===(change.updates!==undefined))throw Error('Each change needs a unique existing zero-based index and either block or updates');
          seen.add(change.index);candidate.blocks[change.index]=change.updates!==undefined?applyVisualFieldUpdates(candidate.blocks[change.index],change.updates,change.index):change.block;
        }
        if(documentVisualUnits(candidate)>oldVisualUnits){const error=Error('A local repair cannot increase the baseline visual units');error.code='VIE_REPAIR_COST_GROWTH';throw error;}
      }else{
        if((args.document!==undefined)===(args.spec!==undefined))throw Error('Provide exactly one document object or legacy spec string');
        if(args.document!==undefined)candidate=args.document;
        else{if(typeof args.spec!=='string'||new TextEncoder().encode(args.spec).length>245760)throw Error('Invalid/oversized document spec');candidate=JSON.parse(args.spec);}
        id='visual-'+namespace+'-'+(++sequence);
      }
      if(new TextEncoder().encode(JSON.stringify(candidate)).length>245760)throw Error('Visual document exceeds 240KB');
      candidate=normalizeLearningDocumentAlias(candidate);
      if(args.changes===undefined){
        const learning=learningFor(exec?.agent,exec?.turn);
        const isNewQuiz=block=>block?.type==='learning'&&(block.questions||block.quiz||block.numeric)&&block.answers===undefined;
        if(learning?.numeric&&candidate.blocks?.some(block=>isNewQuiz(block)&&!block.numeric&&(!block.stages?.length||block.questions))){
          throw Error('VIE_LEARNING_INVALID: 用户要求数值计算填空，请提交独立 learning.numeric 数值练习，保留讲解和阶段演示。');
        }
        if(learning?.noQuiz&&candidate.blocks?.some(isNewQuiz)){
          throw Error('VIE_LEARNING_INVALID: the user asked to omit the quiz; use an explanation without questions');
        }
        if(learning?.deferred){
          candidate=withAssessmentMode(candidate);
          if(!learning.steps.includes('review')&&candidate.blocks?.some(block=>block?.mode==='assessment'&&block.answers!==undefined)){
            throw Error('VIE_LEARNING_INVALID: a new assessment must omit answers; answer keys belong in each question');
          }
        }
        if(learning?.steps.includes('lesson')&&candidate.blocks?.some(block=>block?.mode==='assessment'&&block.answers!==undefined)&&candidate.blocks.some(isNewQuiz)){
          throw Error('VIE_LEARNING_INVALID: submit the past review and new quiz separately, with the requested lesson prose between them');
        }
      }
      const document=validateDocumentSpec(candidate);
      const learningOutputs=[];
      if(document.blocks.some(block=>block.type==='learning'&&block.answers!==undefined))learningOutputs.push('review');
      if(candidate.blocks.some(block=>block?.type==='learning'&&block.answers===undefined&&(block.questions||block.numeric||block.quiz&&!block.stages?.length)))learningOutputs.push('quiz');
      const warnings=documentControlDiagnostics(document);
      if(candidate.caption!==undefined)display=appearance({...args,caption:args.caption!==undefined?args.caption:candidate.caption});
      if(document.blocks.some(block=>block.type==='learning'&&block.answers===undefined))delete display.caption;
      for(const {block:figure,path} of documentBlockEntries(document.blocks))if(figure.type==='figure')try{if(figure.js){new VIEJavaScriptParser(figure.js);validateSDKCalls(figure.js);}validateFigureReactivity(figure);}catch(error){error.path=path+'.js';error.message=error.path+(error.code?': SDK arguments: ':': JavaScript syntax: ')+error.message;throw error;}
      const source=documentSceneSource(document),parser=new VIEStream();parser.push(source);parser.finish();const snap=parser.snapshot();
      if(!snap.complete||snap.errors.length)throw Error(snap.errors[0]??'Incomplete scene');
      const nativeCard=vieNativeCard({title:document.title,valid:true,source},candidate);
      save(store,id,{document:JSON.parse(JSON.stringify(candidate)),revision,display,anchorCallId});
      if(exec?.agent?.session?.id&&VIE_BASELINE_STORAGE)try{VIE_BASELINE_STORAGE.save(exec.agent.session.id,[...store]);}catch{}
      const next=learningOutputs.includes('quiz')
        ?'题组已提交。仅交代答题方式，保留用户安排的其他段落。新题的答案和解析由题组按模式揭示。'
        :learningOutputs.includes('review')
          ?'批改卡已提交，成绩由题库和已交答案计算。按照用户要求在Harness正文继续讲解。'
          :document.layout==='article'
            ?'图文文章已包含就地解读，最终回复不要重复段落；若确有额外结论仅简短补充。'
            :'现在在Harness正文解释此图；还需另一概念图可继续调用，再紧跟对应正文，不要求more:true。每张图只表达当前概念，勿把各章节拼在一个SVG。';
      return {note:'图形结构、脚本语法与可确定的SDK参数已校验，已提交Web视图及dsh-go原生卡片元数据；客户端是否显示仍未知，不能仅据此声称渲染成功。dsh-go原生卡片不发送Web回执，回执为空不等于加载失败。visualId='+id+'，revision='+revision+'。'+next+'visualId仅用于局部修改，不能写成图片链接。'+(warnings.length?' 参数提示：'+warnings.map(w=>w.key).join('、')+' 没有声明图形消费者，请补充绑定或移除无效控件；自定义用途需验证。':''),meta:{kind:'vie',mode:'document',title:document.title,source,valid:true,'dsh-go/view':nativeCard,...(warnings.length?{warnings}:{}),...(learningOutputs.length?{learningOutputs}:{}),visualUnits:documentVisualUnits(document),...(document.layout==='article'?{layout:'article',...(typeof VIE_NATIVE_ARTICLE_MARKDOWN!=='undefined'&&VIE_NATIVE_ARTICLE_MARKDOWN?{nativeProseEligibility:VIEHostProsePolicy.classify(document)}:{})}:{}),renderStatus:'submitted',validationScope:'schema-and-script',visualId:id,revision,...display,...anchorCallId?{anchorCallId:String(anchorCallId)}:{}}};
    }catch(error){
      // A parseable invalid draft can be repaired by replacing its failing block.
      // A failed patch never advances or overwrites its validated baseline.
      if(args.changes===undefined&&error.path!=='derive'&&candidate&&id&&Array.isArray(candidate.blocks)&&candidate.blocks.length<=12&&new TextEncoder().encode(JSON.stringify(candidate)).length<=245760)save(store,id,{document:JSON.parse(JSON.stringify(candidate)),revision,display:display??{},anchorCallId});
      const savedId=id??args.visualId,saved=savedId&&store.get(savedId),repair=saved?{visualId:savedId,revision:saved.revision}:{};
      const message=String(error.message),errorPath=error.path??'$',errorCode=error.code?.startsWith('VIE_')?error.code:message.includes('VIE_LEARNING_INVALID')?'VIE_LEARNING_INVALID':message.includes('STALE_REVISION')?'VIE_STALE_REVISION':message.includes('REPAIR_BASE_MISSING')?'VIE_BASE_MISSING':/JavaScript syntax/.test(message)?'VIE_SCRIPT_SYNTAX':error instanceof SyntaxError?'VIE_JSON_SYNTAX':'VIE_INVALID_DOCUMENT';
      const learningHint='Use one learning block with title and stages/questions. If document.type is "learning", every block must be a stage object with html; type belongs on the learning block in the canonical form.';
      const rootLearningError=errorCode==='VIE_LEARNING_INVALID'&&errorPath==='$';
      const rootArticleError=errorCode==='VIE_ARTICLE_ORDER';
      const rootFieldError=errorPath==='derive'||errorCode==='VIE_DOCUMENT_DERIVE_LIMIT'||errorCode==='VIE_INVALID_DOCUMENT'&&!/^blocks\[\d+\]/.test(errorPath);
      const repairHint=errorCode==='VIE_REPAIR_COST_GROWTH'?'Keep the original number of visual units during a local repair; extra figures require a new document and the remaining turn budget.':rootArticleError?'Resubmit the full document with layout article and visual/text pairs. Put explanatory text immediately after each figure; keep quizzes separate.':errorCode==='VIE_STALE_REVISION'?'Use the latest baseRevision from this result; do not overwrite with a stale draft.':errorCode==='VIE_BASE_MISSING'?'Submit the complete document once to create a baseline.':rootLearningError?'Submit a complete canonical document; this root structure cannot be repaired by replacing a single block. '+learningHint:rootFieldError?'Resubmit the complete corrected document object; a root field cannot be fixed by block changes. Reduce document.derive to 0–8 keys when applicable and preserve previously successful separate figures. '+message:saved?'Replace only the block at '+errorPath+' using visualId, baseRevision and changes. Keep successful blocks.'+(errorCode==='VIE_LEARNING_INVALID'?' '+learningHint:''):'Submit a native document object with blocks; avoid JSON-inside-JSON escaping.';
      const hint=errorCode==='VIE_TEXT_INVALID'&&saved
        ?'Replace only the text block using changes:[{index:'+errorPath.match(/\d+/)[0]+',block:{type:"text",title:"…",body:"…"}}]. Fix '+errorPath+'; retain visualId and baseRevision. Keep all figures.'
        :errorCode==='VIE_REACTIVITY_REQUIRED'?'Bind values through VIE.state. Prefer VIE.svg({draw:({g,state})=>{...}}) or VIE.canvas({draw}); explicit VIE.onState callbacks remain supported. '+repairHint:repairHint;
      return {note:'主图未提交：参数或结构无效，并非浏览器渲染失败。'+message+(rootFieldError?'。这是文档根字段错误，请完整提交修正后的 document，不要尝试 blocks 局部 changes；保留此前已成功的独立图。':saved?'。保留草稿 '+savedId+' revision='+saved.revision+((rootLearningError||rootArticleError||rootFieldError)?'；根结构不明确，请重新提交完整document。':'；只替换出错块，不必重写其余图。'):'。请使用原生document对象，避免嵌套JSON转义。'),meta:{kind:'vie',mode:'document',source:'',valid:false,visualUnits:documentVisualUnits(saved?.document??candidate),error:message,errorCode,errorPath,repairHint:hint,...repair,...display,...(saved?.anchorCallId??anchorCallId)?{anchorCallId:String(saved?.anchorCallId??anchorCallId)}:{}}};
    }
  };
}
