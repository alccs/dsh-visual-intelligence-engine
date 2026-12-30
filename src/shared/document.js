/** Topic-independent document and generated-figure contract. No topic allowlist. */
/* @include shared/learning.js */
/* @include shared/assessment.js */
/** Walk one bounded group level without treating group headings as figures. */
function* documentBlockEntries(blocks){
  if(!Array.isArray(blocks))return;
  for(const [i,block] of blocks.entries()){
    const path='blocks['+i+']';yield {block,path};
    if(block?.type==='group'&&Array.isArray(block.blocks))for(const [j,child] of block.blocks.entries())yield {block:child,path:path+'.blocks['+j+']'};
  }
}
function documentVisualUnits(document){
  try{document=normalizeLearningDocumentAlias(document);}catch{}
  if(!document||document.layout!=='article'&&(document.controls?.length||isLearningQuestionGroup(document.blocks)))return 1;
  // A malformed, repairable non-prose slot still reserves one visual unit.
  // Count it before validation so repairing its type does not create free visuals.
  const units=[...documentBlockEntries(document.blocks)].filter(({block:b})=>{
    if(!b||typeof b!=='object'||Array.isArray(b))return true;
    if(b.type==='group')return !Array.isArray(b.blocks)||!b.blocks.length;
    return b.type!=='text'||!!b.kind;
  }).length;
  return Math.max(1,units);
}
function validateFigureState(input={}){
  const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
  let nodes=0;
  const visit=(v,depth)=>{
    if(++nodes>256||depth>6)throw Error('Figure state is too complex');
    if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return;
    if(typeof v==='string'&&v.length<=2000)return;
    if(Array.isArray(v)&&v.length<=128){v.forEach(x=>visit(x,depth+1));return;}
    if(plain(v)&&Object.keys(v).length<=32){for(const [k,x]of Object.entries(v)){if(k.length>80||['__proto__','constructor','prototype'].includes(k))throw Error('Invalid figure state key');visit(x,depth+1);}return;}
    throw Error('Figure state must contain bounded JSON data');
  };
  if(!plain(input))throw Error('Figure state must be an object');visit(input,0);
  if(new TextEncoder().encode(JSON.stringify(input)).length>8192)throw Error('Figure state exceeds 8KB');
  return JSON.parse(JSON.stringify(input));
}
function validateFigureDefinition(input,internalPreview=false){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.getPrototypeOf(input)!==Object.prototype)throw Error('Figure requires an object');
  for(const key of Object.keys(input))if(!DOCUMENT_CONTRACT.blocks.figure.fields.includes(key)&&key!=='type'&&!(internalPreview&&key==='preview'))throw Error('Unknown figure field: '+key);
  const bounded=(value,max,label)=>{if(typeof value!=='string'||new TextEncoder().encode(value).length>max)throw Error('Figure '+label+' exceeds limit or is not text');return value;};
  const result={title:bounded(input.title??'交互图解',300,'title'),html:bounded(input.html??'',16384,'html'),css:bounded(input.css??'',8192,'css'),js:bounded(input.js??'',32768,'js'),height:input.height??360,state:validateFigureState(input.state??{})};
  if(internalPreview&&input.preview!==undefined){if(typeof input.preview!=='boolean'||input.preview&&result.js)throw Error('Invalid static preview');result.preview=input.preview;}
  if(input.bindings!==undefined){
    if(!input.bindings||typeof input.bindings!=='object'||Array.isArray(input.bindings)||Object.keys(input.bindings).length>8)throw Error('Invalid figure bindings');
    result.bindings={};for(const [key,ref]of Object.entries(input.bindings)){if(!/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(key)||['constructor','prototype','__proto__'].includes(key)||typeof ref!=='string'||!/^\/(shared|derived)\/[A-Za-z][A-Za-z0-9_]{0,19}$/.test(ref))throw Error('Invalid figure binding');result.bindings[key]=ref;}
  }
  if(!result.html.trim())throw Error('Figure html must not be empty');
  validateLearningCalls(result.js);
  if(!Number.isInteger(result.height)||result.height<80||result.height>1000)throw Error('Figure height must be 80–1000 (values below 160 display at 160)');result.height=Math.max(160,result.height);
  if(/<(?:iframe|frame|object|embed|base)\b|<meta\b[^>]*http-equiv\s*=\s*["']?refresh/i.test(result.html))throw Error('Figure must be self-contained; nested browsing contexts and refresh are not supported');
  if(new TextEncoder().encode(JSON.stringify(result)).length>60000)throw Error('Figure exceeds serialized 60KB limit');
  return result;
}
/** A model sometimes uses the broad word "visual" for an engine-rendered
 * graphic. Admit only unambiguous STATIC graphic aliases, using the complete
 * existing graphic validator. Never discard fields or reinterpret a visual
 * spec, interactive panel, unknown kind or invalid graphic. */
function normalizeStaticGraphicAlias(block,strict=false){
  if(!block||typeof block!=='object'||Array.isArray(block)||Object.getPrototypeOf(block)!==Object.prototype||
     block.type!=='visual'||!['bars','donut','vectors','comparison','status'].includes(block.kind)||
     Object.hasOwn(block,'spec')||Object.keys(block).some(key=>!DOCUMENT_CONTRACT.blocks.graphic.fields.includes(key)))return block;
  const candidate={...block,type:'graphic'};
  try{semanticGraphic(candidate);}catch(error){if(strict)throw error;return block;}
  return candidate;
}
function normalizeGraphicDocumentAliases(document){
  if(!Array.isArray(document.blocks)||document.blocks.length>12)return document;
  let changed=false;
  const normalize=block=>{const next=normalizeStaticGraphicAlias(block);changed||=next!==block;return next;};
  const blocks=document.blocks.map(block=>{
    if(block?.type!=='group'||!Array.isArray(block.blocks)||block.blocks.length>4)return normalize(block);
    const children=block.blocks.map(normalize);
    return children.some((child,i)=>child!==block.blocks[i])?{...block,blocks:children}:block;
  });
  return changed?{...document,blocks}:document;
}
function normalizeLearningDocumentAlias(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.getPrototypeOf(input)!==Object.prototype)return input;
  if(input.type===undefined)return normalizeGraphicDocumentAliases(input);
  if(input.type!=='learning')throw Error('Unknown document type: '+String(input.type));
  const {type,...document}=input;
  const blocks=document.blocks;
  if(!Array.isArray(blocks)||blocks.every(block=>block?.type==='learning'))return document;
  const stageFields=new Set(['label','title','caption','html','mobileHtml']);
  // Preserve invalid required fields so validation and repair use the same block.
  const stages=blocks.every(block=>block&&typeof block==='object'&&!Array.isArray(block)&&
    Object.keys(block).every(key=>stageFields.has(key)));
  if(!stages){
    const error=Error('document.type:"learning" requires typed learning blocks or stage objects with html');
    error.code='VIE_LEARNING_INVALID';
    throw error;
  }
  return {...document,blocks:[{
    type:'learning',
    title:typeof document.title==='string'&&document.title.trim()?document.title:'交互演示',
    stages:blocks.map((stage,index)=>({
      label:stage.label??stage.title??String(index+1),
      ...(stage.title===undefined?{}:{title:stage.title}),
      ...(stage.caption===undefined?{}:{caption:stage.caption}),
      html:stage.html,
      ...(stage.mobileHtml===undefined?{}:{mobileHtml:stage.mobileHtml})
    }))
  }]};
}
/** The logical block, its repair index and its slot budget stay intact. Only
 * the wire format needs fragments. Keep separators verbatim, never trim. */
function documentTextParts(body,compact=false){
  if(body.length<=TEXT_LIMIT)return [body];
  const parts=[],slots=[...body.matchAll(/\\?\{\{[^{}]*\}\}/g)];
  const graphemes=new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(body);
  let start=0,slot=0;
  while(body.length-start>TEXT_LIMIT){
    const chunk=compact?'':body.slice(start,start+TEXT_LIMIT);
    const paragraph=[...chunk.matchAll(/\n[ \t]*\r?\n/g)].at(-1);
    const preferred=paragraph?paragraph.index+paragraph[0].length:chunk.lastIndexOf('\n')+1;
    // Escaped literals can contain newlines. If that leaves no legal break,
    // retry at the last whole grapheme instead of breaking the placeholder.
    const boundary=offset=>{
      let end=graphemes.containing(start+offset).index;
      while(slot<slots.length&&slots[slot].index+slots[slot][0].length<=end)slot++;
      if(slots[slot]?.index<end)end=graphemes.containing(slots[slot].index).index;
      return end;
    };
    let end=preferred?boundary(preferred):start;
    if(end<=start)end=boundary(TEXT_LIMIT);
    if(end<=start)throw Error('A single grapheme or live text slot cannot fit in '+TEXT_LIMIT+' UTF-16 units');
    parts.push(body.slice(start,end));start=end;
  }
  parts.push(body.slice(start));
  return parts;
}
function validateDocumentText(block,path,values,article){
  for(const field of ['body','title']){
    const value=block[field],max=field==='body'?DOCUMENT_BODY_LIMIT:100;
    if(value===undefined&&field==='title')continue;
    try{
      if(typeof value!=='string')throw Error('Expected a string, received '+(value===null?'null':Array.isArray(value)?'array':typeof value));
      if(value.length>max)throw Error('String length '+value.length+' exceeds '+max+' UTF-16 units');
      if(article&&field==='body'&&!value.trim())throw Error('Article explanation must contain nonempty prose');
      for(const ref of templatePaths(value,max))if(!Object.hasOwn(values,ref))
        throw Error('Unknown '+(article?'article ':'')+'text binding: '+ref);
      if(field==='body'&&value.length>TEXT_LIMIT)for(const part of documentTextParts(value))templatePaths(part);
    }catch(error){
      error.code='VIE_TEXT_INVALID';error.path=path+'.'+field;
      error.message=error.path+': '+error.message;throw error;
    }
  }
}
/** Article blocks are ordinary validated nodes with an additional reading-order
 * contract. Only the local incremental compiler may publish a visual-first
 * prefix that has not yet received its accompanying prose. */
function validateArticleBlocks(blocks,partial){
  const error=(index,message)=>{const e=Error(message);e.code='VIE_ARTICLE_ORDER';if(index!==undefined)e.path='blocks['+index+']';throw e;};
  let expectText=false,visuals=0;
  for(const [i,block] of blocks.entries()){
    if(block.type==='text'){
      // A reading section may span several paragraphs, subheadings, lists or
      // tables. Keep each block intact for progressive rendering and revisions.
      expectText=false;
    }else{
      if(block.type==='learning'){
        if(block.numeric&&i===blocks.length-1&&visuals>0&&!expectText)continue; // final unmet practice follows complete visual/prose pairs
        error(i,'Keep scored assessments separate; only one final numeric exercise may follow the completed lesson');
      }
      if(expectText)error(i,'Put a text explanation after the preceding visual before adding another visual');
      expectText=true;
      visuals+=block.type==='group'?block.blocks.length:1;
      if(visuals>4)error(i,'Use at most four focused visuals in an article, including group children');
    }
  }
  if(!partial&&(!visuals||expectText))error(undefined,'Article requires a visual and its following text explanation; finish the final figure with a text block');
}
function validateDocumentSpec(input,{partialArticle=false}={}){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.getPrototypeOf(input)!==Object.prototype)throw Error('Document requires an object');
  input=normalizeLearningDocumentAlias(input);
  if(input.caption!==undefined){if(typeof input.caption!=='string'||input.caption.length>140)throw Error('document.caption must be text of at most 140 characters');const {caption,...rest}=input;input=rest;}
  if(input.title===undefined){const first=isLearningQuestionGroup(input.blocks)?'选择题练习':input.blocks?.[0]?.title;input={...input,title:typeof first==='string'&&first.trim()?first.trim().slice(0,100):'交互图解'};}
  for(const key of Object.keys(input))if(!DOCUMENT_CONTRACT.fields.includes(key))throw Error('Unknown document field: '+key);
  if(typeof input.title!=='string'||!input.title.trim()||input.title.length>100)throw Error('Document requires a short title');
  if(!Array.isArray(input.blocks)||input.blocks.length<1||input.blocks.length>12)throw Error('Document requires 1–12 ordered blocks');
  if(isLearningQuestionGroup(input.blocks))input={...input,blocks:[{type:'learning',title:input.title,questions:input.blocks.map((b,i)=>{try{const q=validateLearningDefinition(b);return {...q.quiz,title:q.title};}catch(error){error.path='blocks['+i+']';throw error;}})}]};
  const controls=input.controls===undefined?[]:validateChartSpec({title:'shared',controls:input.controls,series:[{label:'validation',expr:'x'}]}).controls;
  if(controls.some(c=>c.bind))throw Error('Document controls cannot contain bind');
  const derive=input.derive??{};
  const deriveError=(message)=>{const e=Error(message);e.path='derive';e.code='VIE_DOCUMENT_DERIVE_LIMIT';throw e;};
  if(!derive||typeof derive!=='object'||Array.isArray(derive)||Object.getPrototypeOf(derive)!==Object.prototype)deriveError('document.derive must be an object mapping 0–8 unique derived keys to numeric expressions');
  if(Object.keys(derive).length>8)deriveError('document.derive has '+Object.keys(derive).length+' keys; maximum 8. Remove constant/redundant derived values, inline expressions, or use one bounded figure for linked geometry. Resubmit the full document.');
  const formulas={},state=Object.fromEntries(controls.map(c=>['/shared/'+c.key,c.value]));
  for(const [key,expr]of Object.entries(derive)){if(!/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(key)||['x','constructor','prototype','__proto__'].includes(key)||controls.some(c=>c.key===key)||typeof expr!=='string'||expr.length>300)throw Error('Invalid derived key/expression');formulas['/derived/'+key]=expr;}
  const issues=validateFormulas({state,formulas});if(issues.length)throw Error(issues.join('; '));
  const computed=computeDerived({state,formulas});if(computed.failures.size)throw Error('Initial derived value unavailable: '+[...computed.failures.values()].join('; '));
  const values=computed.values;
  const resolve=ref=>{const key=Object.hasOwn(state,'/shared/'+ref)?'/shared/'+ref:'/derived/'+ref;if(!Object.hasOwn(values,key))throw Error('Unknown shared binding: '+ref);return key;};
  if(input.layout!==undefined&&!['stack','grid','article'].includes(input.layout))throw Error('Unknown document layout');
  let figures=0,maps=0;
  const validateBlock=(raw,path,insideGroup=false)=>{try{
    let block=raw;
    if(insideGroup&&block?.type==='learning')throw Error('Local visual groups cannot contain learning blocks');
    if(block?.type==='learning'){
      if(input.layout==='article'&&block.numeric!==undefined&&!block.questions&&!block.quiz&&block.mode!=='assessment'){
        const lesson=validateLearningDefinition(block);
        return {type:'learning',...lesson}; // keep canonical data to identify the final quiz through revalidation
      }
      if(input.layout==='article'&&(block.questions||block.quiz||block.numeric!==undefined||block.mode==='assessment')){const error=Error('Keep quizzes and scored assessments in a separate learning document');error.code='VIE_ARTICLE_ORDER';throw error;}
      if(block.mode==='assessment'){
        const {type,mode,...assessment}=block;
        return {type,mode,...validateAssessment(assessment)};
      }
      const lesson=validateLearningDefinition(block);
      block={type:'figure',title:lesson.title,html:'<div id="vie-lesson"></div>',js:'VIE.mountLearning('+JSON.stringify({...lesson,root:'#vie-lesson'})+');'};
    }
    // Normalize only unambiguous legacy aliases, then apply the regular validators.
    if(block&&block.type===undefined&&['text','figure','chart','experiment'].includes(block.kind)){const {kind,...rest}=block;block={type:kind,...rest};}
    if(block&&block.type===undefined&&block.kind===undefined&&typeof block.html==='string'&&Object.keys(block).every(k=>DOCUMENT_CONTRACT.blocks.figure.fields.includes(k)))block={type:'figure',...block};
    if(block&&['Flow','RelationGraph','Timeline','Diagram','Animation'].includes(block.kind)&&block.spec&&(!block.type||block.type==='visual')){const {title,...rest}=block;block={...rest,type:'visual',spec:{...block.spec,...(!block.spec.title&&title?{title}:{})}};}
    if(!block||typeof block!=='object'||Array.isArray(block))throw Error('Invalid document block');
    block=normalizeStaticGraphicAlias(block,true);
    const contract=DOCUMENT_CONTRACT.blocks[block.type];if(contract)for(const key of Object.keys(block))if(!contract.fields.includes(key))throw Error('Unknown '+block.type+' field: '+key);
    if(insideGroup&&!['graphic','chart','visual','figure','experiment'].includes(block.type))throw Error('Group children must be existing visual blocks; nested groups, text and quizzes are not supported');
    if(block.type==='group'){
      if(input.layout!=='article')throw Error('Local visual groups require article layout');
      if(Object.keys(block).some(k=>!['type','layout','title','blocks'].includes(k)))throw Error('Unknown group field');
      if(!['stack','grid'].includes(block.layout)||!Array.isArray(block.blocks)||block.blocks.length<2||block.blocks.length>4)throw Error('Group needs stack or grid layout and two to four visual blocks');
      if(block.title!==undefined&&(typeof block.title!=='string'||!block.title.trim()||block.title.length>100))throw Error('Invalid group title');
      if(block.title)for(const ref of templatePaths(block.title))if(!Object.hasOwn(values,ref))throw Error('Unknown article group title binding: '+ref);
      return {type:'group',layout:block.layout,...(block.title===undefined?{}:{title:block.title}),blocks:block.blocks.map((child,j)=>validateBlock(child,path+'.blocks['+j+']',true))};
    }
    if(block.type==='graphic'){if(++figures>4)throw Error('Use at most four figures per document');return {type:'figure',...semanticGraphic(block)};}
    if(block.type==='figure'){
      if(++figures>4)throw Error('Use at most four figures per document');
      const {type,...spec}=block;
      if(spec.bindings){const bindings={},initial={...spec.state};for(const [key,ref]of Object.entries(spec.bindings)){const path=ref.startsWith('/')?ref:resolve(ref);if(!Object.hasOwn(values,path))throw Error('Unknown figure shared input: '+ref);bindings[key]=path;initial[key]=values[path];}spec.bindings=bindings;spec.state=initial;}
      return {type,...validateFigureDefinition(spec)};
    }
    if(block.type==='text'){
      for(const key of Object.keys(block))if(!['type','title','body'].includes(key))throw Error('Unknown text block field');
      validateDocumentText(block,path,values,input.layout==='article');
      return {type:'text',...(block.title===undefined?{}:{title:block.title}),body:block.body};
    }
    if(block.type==='chart'){
      const {type,bindings,...spec}=block;
      // Legacy/model authoring sometimes repeats a chart binding inside an
      // expression series. A Chart has one shared parameter namespace. Promote
      // only explicit, compatible maps; never invent/drop a conflicting target.
      const merged=Object.create(null);
      function mergeBindings(map,where){
        if(!map||typeof map!=='object'||Array.isArray(map)||Object.getPrototypeOf(map)!==Object.prototype)throw Error('Invalid '+where+' object');if(Object.keys(map).length>4){const e=Error('Chart supports at most four shared bindings; received '+Object.keys(map).length+'. Bind only necessary local keys; use one bounded linked figure for larger linked geometry.');e.path='bindings';throw e;}
        for(const [key,ref] of Object.entries(map)){
          if(!/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(key)||['x','constructor','prototype','__proto__'].includes(key)||typeof ref!=='string')throw Error('Invalid '+where+' key or target: '+key);
          if(Object.hasOwn(merged,key)&&merged[key]!==ref)throw Error('Conflicting chart binding '+key+' at '+where+': '+merged[key]+' vs '+ref);
          merged[key]=ref;
        }
        if(Object.keys(merged).length>4){const e=Error('Chart supports at most four shared bindings; received '+Object.keys(merged).length+'. Bind only necessary local keys; use a bounded linked figure or separate focused charts if more are required.');e.path='bindings';throw e;}
      }
      if(bindings!==undefined)mergeBindings(bindings,'chart.bindings');
      if(Array.isArray(spec.series))spec.series=spec.series.map((series,index)=>{
        if(!series||typeof series!=='object'||Array.isArray(series)||!Object.hasOwn(series,'bindings'))return series;
        const where='chart.series['+index+'].bindings';
        if(typeof series.expr!=='string'||series.points!==undefined)throw Error(where+' requires a formula series (expr)');
        if(Object.getPrototypeOf(series)!==Object.prototype)throw Error('Invalid chart series object');
        mergeBindings(series.bindings,where);
        const {bindings:_bindings,...rest}=series;return rest;
      });
      if(Object.keys(merged).length){
        spec.controls=[...(spec.controls??[])];spec.inputs=[...(spec.inputs??[])];
        for(const [key,ref]of Object.entries(merged)){const path=resolve(ref),c=controls.find(c=>c.key===ref);if(c)spec.controls.push({...c,key,bind:path});else spec.inputs.push({key,bind:path,value:values[path]});}
      }
      const clean=validateChartSpec(spec);
      for(const c of clean.controls.filter(c=>c.bind)){const original=controls.find(x=>'/shared/'+x.key===c.bind);if(!original||['min','max','step','value','kind','options'].some(k=>JSON.stringify(c[k])!==JSON.stringify(original[k])))throw Error('Shared chart bounds must match document control');}
      for(const p of clean.inputs??[])if(!Object.hasOwn(formulas,p.bind)||p.value!==values[p.bind])throw Error('Unknown/mismatched derived chart input');
      return {type,...clean};
    }
    if(block.type==='scienceMap'){
      if(++maps>4)throw Error('Use at most four scientific maps per document');
      return {type:'scienceMap',spec:validateScienceMapSpec(block.spec)};
    }
    if(block.type==='visual'){
      for(const key of Object.keys(block))if(!['type','kind','spec'].includes(key))throw Error('Unknown visual block field');
      const spec=validateVisualSpec(block.kind,block.spec);
      for(const shape of spec.shapes??[])for(const value of Object.values(shape))if(value&&typeof value==='object'&&value.$bind&&!Object.hasOwn(values,value.$bind))throw Error('Unknown diagram binding: '+value.$bind);
      return {type:'visual',kind:block.kind,spec};
    }
    if(block.type==='experiment'){
      const {type,...spec}=block;return {type,...validateExperimentSpec(spec)};
    }
    throw Error('Unknown document block type: '+block.type);
  }catch(error){if(typeof error.path==='string'&&error.path.startsWith(path+'.'))throw error;error.path=path+(error.path?(raw?.type==='chart'?'.':'.spec.')+error.path:'');error.message=error.path+': '+error.message;throw error;}};
  const blocks=input.blocks.map((raw,index)=>validateBlock(raw,'blocks['+index+']'));
  if(input.layout==='article')validateArticleBlocks(blocks,partialArticle);
  return {title:input.title,...controls.length?{controls}:{},...(Object.keys(derive).length?{derive:{...derive}}:{}),...(input.layout?{layout:input.layout}:{}),blocks};
}
/** Inspect declared consumers only; never infer bindings from labels or code. */
function documentBindingsUsed(spec,blocks=spec.blocks,includeProse=true){
  const used=new Set(),derive=spec.derive??{},controls=spec.controls??[];
  const consume=ref=>{
    if(typeof ref!=='string'||used.has(ref))return;
    used.add(ref);
    if(ref.startsWith('/derived/')){
      for(const name of mathExpressionReferences(derive[ref.slice(9)])){
        if(isMathConstant(name,Object.hasOwn(derive,name)||controls.some(c=>c.key===name)))continue;
        if(Object.hasOwn(derive,name))consume('/derived/'+name);
        else if(controls.some(c=>c.key===name))consume('/shared/'+name);
      }
    }
  };
  const boundShapes=value=>{if(!value||typeof value!=='object')return;if(typeof value.$bind==='string')consume(value.$bind);for(const child of Object.values(value))boundShapes(child);};
  for(const {block} of documentBlockEntries(blocks)){
    if(includeProse&&block.type==='group'&&block.title)templatePaths(block.title).forEach(consume);
    else if(block.type==='figure')Object.values(block.bindings??{}).forEach(consume);
    else if(block.type==='chart')[...block.controls,...(block.inputs??[])].forEach(c=>consume(c.bind));
    else if(block.type==='visual')boundShapes(block.spec);
    else if(includeProse&&block.type==='text')for(const text of [block.title,block.body])if(text)templatePaths(text,DOCUMENT_BODY_LIMIT).forEach(consume);
  }
  return used;
}
function documentControlDiagnostics(spec){
  const used=documentBindingsUsed(spec),controls=spec.controls??[];
  return controls.flatMap((c,i)=>used.has('/shared/'+c.key)?[]:[{code:'VIE_UNUSED_CONTROL',severity:'warning',path:'controls['+i+']',key:c.key,message:'Control '+c.key+' has no declared visual consumer.',repairHint:'Add figure/chart bindings or Diagram $bind referencing '+c.key+' (directly or through derive), or remove this control. Custom code-based consumers cannot be proven by this check; verify their behavior in the browser.'}]);
}
function documentSceneSource(input,{partialArticle=false,compactText=false}={}){
  const spec=validateDocumentSpec(input,{partialArticle}),article=spec.layout==='article',sceneId=article?'article-scene':'document-scene',events=[{v:1,op:'surface.begin',id:sceneId}];
  // Place a single shared panel at the first *declared visual consumer*, not
  // the first arbitrary chapter. A group is one reading unit even when a
  // child consumes the value. Preserve explicitly requested legacy stack/grid.
  const controls=spec.controls??[],firstVisual=spec.blocks.findIndex(b=>b.type!=='text');
  const firstConsumer=spec.blocks.findIndex(block=>{
    if(block.type==='text')return false;
    const used=documentBindingsUsed(spec,[block],false);
    return controls.some(c=>used.has('/shared/'+c.key));
  });
  const anchor=firstConsumer>=0?firstConsumer:partialArticle?-1:firstVisual;
  const showControls=controls.length>0&&(!partialArticle||anchor>=0);
  const adjacent=article||!spec.layout;
  const controlOrder=adjacent&&anchor>=0?anchor+0.5:spec.blocks.length+1;
  // During an unfinished introductory/static prefix keep state and live text
  // available without showing a slider before its associated graphic exists.
  for(const c of controls)events.push({v:1,op:'state.init',path:'/shared/'+c.key,value:c.value});
  for(const [key,expr]of Object.entries(spec.derive??{}))events.push({v:1,op:'state.derive',path:'/derived/'+key,expr});
  if(spec.layout==='grid')events.push({v:1,op:'node.put',id:'document-grid',order:0,type:'Row',props:{}});
  const put=(id,order,type,props,parent)=>events.push({v:1,op:'node.put',id,order,...(parent?{parent}:{}),type,props});
  const emitBlock=(block,id,order,parent)=>{
    if(block.type==='learning'&&block.numeric){
      const {type,...lesson}=block;
      const figure=validateFigureDefinition({title:lesson.title,html:'<div id="vie-lesson"></div>',js:'VIE.mountLearning('+JSON.stringify({...lesson,root:'#vie-lesson'})+');'});
      put(id,order,'GenerativeFigure',figure,parent);return;
    }
    if(block.type==='text'&&block.body.length>TEXT_LIMIT){
      put(id,order,'Column',{role:'prose'},parent);
      documentTextParts(block.body,compactText).forEach((body,i)=>put(id+'-p'+(i+1),i,'Text',{
        ...(i===0&&block.title!==undefined?{title:block.title}:{}),body
      },id));
      return;
    }
    if(block.type==='group'){
      // Stable local container. Its children are ordinary native visuals, not
      // a new renderer or HTML collage. Optional heading precedes the row.
      const compatibleType=child=>child.type==='visual'?child.kind:child.type;
      const sharedGrid=block.layout==='grid'&&block.blocks.every(child=>compatibleType(child)===compatibleType(block.blocks[0]));
      put(id,order,'Column',sharedGrid?{role:'visual-group'}:{},parent);
      if(block.title)put(id+'-title',0,'Text',{title:block.title},id);
      const layoutId=id+'-layout';put(layoutId,1,block.layout==='grid'?'Row':'Column',{},id);
      block.blocks.forEach((child,i)=>emitBlock(child,id+'-g'+(i+1),i,layoutId));
      return;
    }
    const {type,mode,...data}=block;
    const nodeType=type==='text'?'Text':type==='figure'?'GenerativeFigure':type==='chart'?'Chart':type==='scienceMap'?'ScienceMap':type==='experiment'?'InteractiveScene':type==='learning'?'Assessment':data.kind;
    const props=type==='visual'||type==='scienceMap'?data.spec:data;
    put(id,order,nodeType,props,parent);
  };
  const emitControls=()=>{
    put('document-controls',controlOrder,'Row',{role:'parameters'});
    controls.forEach((c,i)=>put('shared-'+c.key,i,CONTROL_TYPES[c.kind??'slider'],{label:c.label,bind:'/shared/'+c.key,default:c.value,min:c.min,max:c.max,step:c.step,...(c.unit?{unit:c.unit}:{}),...(c.options?{options:c.options}:{})},'document-controls'));
  };
  spec.blocks.forEach((block,i)=>{
    emitBlock(block,'block'+(i+1),i,spec.layout==='grid'?'document-grid':undefined);
    if(showControls&&adjacent&&anchor===i)emitControls();
  });
  if(showControls&&(!adjacent||anchor<0))emitControls();
  const nodeCount=events.filter(e=>e.op==='node.put').length;
  if(nodeCount>LIMITS.nodes){
    // Natural paragraph cuts can leave spare capacity. Pack the exact same
    // text once more before deciding the scene cannot fit the protocol.
    if(!compactText)return documentSceneSource(input,{partialArticle,compactText:true});
    const longest=spec.blocks.reduce((best,b,i)=>b.type==='text'&&b.body.length>(spec.blocks[best]?.body?.length??0)?i:best,-1);
    const path='blocks['+longest+'].body';
    const error=Error(path+': document needs '+nodeCount+' nodes after splitting text (maximum '+LIMITS.nodes+'). Shorten this body ('+spec.blocks[longest].body.length+' UTF-16 units).');
    error.code='VIE_TEXT_INVALID';error.path=path;throw error;
  }
  events.push({v:1,op:'surface.end',id:sceneId});
  const source=events.map(e=>JSON.stringify(e)+'\n').join('');
  if(new TextEncoder().encode(source).length>262144)throw Error('Document exceeds 256KB');
  return source;
}
