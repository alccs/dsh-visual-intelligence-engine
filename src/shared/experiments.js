/** Trusted, deterministic experiment models shared by DSH Host and browser.
 * Model input is bounded data. It cannot provide JavaScript, HTML or a solver.
 */
const EXPERIMENT_CATALOG = Object.freeze({
  planetary: { id:'lab.planetary', title:'行星轮系', timed:true, description:'太阳轮、行星轮、内齿圈与行星架；三种固定工况', terms:['行星轮系','行星齿轮','周转轮系','planetary gear','epicyclic gear'] },
  gears: { id:'lab.gears', title:'齿轮传动', timed:true, description:'外啮合／内啮合的方向与传动比', terms:['齿轮传动','齿轮啮合','齿轮','gear ratio','gear mesh','spur gears'] },
  geartrain: { id:'lab.geartrain', title:'定轴轮系', timed:true, description:'2–6个相邻外啮合的平面定轴轮；齿数、惰轮、方向与总传动比', terms:['定轴轮系','平面轮系','三轮传动','三轮串联','多级齿轮','多轮传动','惰轮','gear train','idler gear'],priority:4 },
  worm: { id:'lab.worm', title:'蜗杆与蜗轮', timed:true, description:'蜗杆头数、蜗轮齿数与减速关系；交错轴结构示意', terms:['蜗杆','蜗轮','worm gear','worm drive'],priority:4 },
  wave: { id:'lab.wave', title:'波的叠加', timed:true, description:'改变振幅与相位，观察相长和相消干涉', terms:['波的叠加','波干涉','相长干涉','相消干涉','wave interference','superposition'] },
  process: { id:'lab.process', title:'流程逐步解释', timed:false, description:'有事实依据的流程、分支与逐步执行', terms:['逐步流程','流程单步','算法单步','step through process','process stepper'] },
  vector: { id:'lab.vector', title:'向量分解', timed:false, description:'拖动向量，观察水平与竖直分量', terms:['向量分解','向量','矢量','vector components','vector projection','vectors'] },
});
const EXPERIMENT_CASES = Object.freeze(['ring-fixed','sun-fixed','carrier-fixed']);
/** One parameter contract supplies admitted fields, defaults, ranges and
 * model guidance. Physical relations are checked after dependent defaults. */
const experimentScalar=(value,min,max,integer=false)=>({value,min,max,integer,type:'number'});
const experimentChoice=(value,choices)=>({value,choices,type:'choice'});
const EXPERIMENT_PROCESS_NODE_FIELDS=Object.freeze(['id','label','detail']);
const EXPERIMENT_PROCESS_EDGE_FIELDS=Object.freeze(['from','to','label']);
const EXPERIMENT_PARAMETERS=Object.freeze({
  planetary:{
    sunTeeth:experimentScalar(36,18,100,true),planetTeeth:experimentScalar(27,18,72,true),
    ringTeeth:experimentScalar(90,54,180,true),planetCount:experimentScalar(3,2,6,true),
    module:experimentScalar(1,.1,10),initialCase:experimentChoice('ring-fixed',EXPERIMENT_CASES),inputSpeed:experimentScalar(1,-20,20)
  },
  gears:{
    driverTeeth:experimentScalar(24,18,100,true),drivenTeeth:experimentScalar(48,18,180,true),
    module:experimentScalar(1,.1,10),mesh:experimentChoice('external',['external','internal']),inputSpeed:experimentScalar(1,-20,20)
  },
  geartrain:{teeth:{value:[20,30,40],type:'teeth',minCount:2,maxCount:6,min:18,max:80},module:experimentScalar(1,.1,10),inputSpeed:experimentScalar(1,-4,4)},
  worm:{starts:experimentScalar(2,1,4,true),wheelTeeth:experimentScalar(40,20,80,true),inputSpeed:experimentScalar(1,-4,4)},
  wave:{amplitudeA:experimentScalar(1,0,2),amplitudeB:experimentScalar(1,0,2),phaseDegrees:experimentScalar(0,0,360),frequencyHz:experimentScalar(.4,.1,2),waveNumber:experimentScalar(2,1,5,true)},
  vector:{magnitude:{...experimentScalar(4,0,5),step:.1},angle:experimentScalar(30,-180,180,true)},
  process:{
    title:{value:'观察、判断与行动',type:'text',max:90},
    nodes:{value:[{id:'observe',label:'观察现象',detail:'先记录已有事实。'},{id:'check',label:'检查条件',detail:'用明确条件决定接下来的路径。'},{id:'act',label:'执行行动',detail:'沿当前分支继续，并检查结果。'}],type:'nodes',minCount:2,maxCount:10},
    edges:{type:'edges',maxCount:18}
  }
});
const EXPERIMENT_RELATIONS=Object.freeze({
  planetary:'ringTeeth=sunTeeth+2*planetTeeth; (sunTeeth+ringTeeth)/planetCount must be integer; sufficient planet clearance. Omit unknown dependent teeth for derivation',
  gears:'internal: drivenTeeth-driverTeeth >= 12 (teaching layout only)',
  process:'Use known steps and valid node IDs; omitted edges link successive nodes'
});
function describeExperimentParameters(template){
  return Object.entries(EXPERIMENT_PARAMETERS[template]).map(([key,p])=>{
    if(p.type==='number')return key+' '+(p.integer?'int ':'')+p.min+'..'+p.max+(p.step?' step '+p.step:'');
    if(p.type==='choice')return key+' '+p.choices.join('|');
    if(p.type==='teeth')return key+' array '+p.minCount+'..'+p.maxCount+' ints '+p.min+'..'+p.max;
    if(p.type==='text')return key+' text <= '+p.max+' chars';
    if(p.type==='nodes')return key+' '+p.minCount+'..'+p.maxCount+' objects {id,label,detail?}';
    return key+' 0..'+p.maxCount+' objects {from,to,label?}';
  }).join(', ')+(EXPERIMENT_RELATIONS[template]?'; '+EXPERIMENT_RELATIONS[template]:'');
}
/** External field names are quoted diagnostics, not instructions. Retain exact
 * short identifier names; redact unsuitable text and bound list size. */
function parameterDiagnostics(keys){
 const shown=keys.slice(0,24).map((key,i)=>/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(key)?key:'<field #'+(i+1)+' redacted>');
 return {names:shown,count:keys.length,omitted:Math.max(0,keys.length-shown.length)};
}
function unsupportedParameterText(keys){
 const d=parameterDiagnostics(keys);
 return JSON.stringify(d.names)+(d.omitted?' (+'+d.omitted+' more fields)':'');
}
function experimentShortcutSkillGuide(){
 return 'vie_auto 仅用于完全匹配的实验。parameters 为 JSON 字符串；未指定的参数可用示意默认值，用户给定参数不得丢弃、猜测或在实验间换义。\n\n'+Object.entries(EXPERIMENT_CATALOG).map(([template,entry])=>'- '+entry.id+'：'+describeExperimentParameters(template)).join('\n')+'\n\n不能匹配时用 vie_explain；通用主题仍然受支持。';
}
function experimentParameters(template,input){
  const contract=EXPERIMENT_PARAMETERS[template];
  experimentKeys(input,Object.keys(contract));
  const defaults=Object.fromEntries(Object.entries(contract).filter(([,p])=>Object.hasOwn(p,'value')).map(([k,p])=>[k,Array.isArray(p.value)?JSON.parse(JSON.stringify(p.value)):p.value]));
  return {...defaults,...input};
}
function validateExperimentParameters(template,p){
  for(const [key,rule] of Object.entries(EXPERIMENT_PARAMETERS[template])){
    if(rule.type==='number'){
      experimentNumber(p[key],rule.min,rule.max,key,rule.integer);
      if(rule.step&&Math.abs(p[key]*(1/rule.step)-Math.round(p[key]*(1/rule.step)))>1e-8)throw Error('Experiment: '+template+' '+key+' uses increments of '+rule.step);
    }else if(rule.type==='choice'){
      if(!rule.choices.includes(p[key]))throw Error('Experiment: unsupported '+key);
    }else if(rule.type==='teeth'){
      if(!Array.isArray(p[key])||p[key].length<rule.minCount||p[key].length>rule.maxCount)throw Error('GearTrain: teeth requires '+rule.minCount+'–'+rule.maxCount+' gears');
      p[key]=p[key].map((z,i)=>experimentNumber(z,rule.min,rule.max,key+'['+i+']',true));
    }else if(rule.type==='text')experimentText(p[key],rule.max,key);
    else if(rule.type==='nodes'){
      if(!Array.isArray(p[key])||p[key].length<rule.minCount||p[key].length>rule.maxCount)throw Error('Experiment: process requires '+rule.minCount+'–'+rule.maxCount+' nodes');
    }else if(rule.type==='edges'&&p[key]!==undefined&&p[key]!==null&&(!Array.isArray(p[key])||p[key].length>rule.maxCount))throw Error('Experiment: too many process edges');
  }
  return p;
}
const experimentObject = x => x!==null && typeof x==='object' && !Array.isArray(x) && Object.getPrototypeOf(x)===Object.prototype;
function experimentKeys(value, allowed, label='parameters') {
  if(!experimentObject(value))throw Error('Experiment: '+label+' must be an object');
  const unknown=Object.keys(value).filter(key=>!allowed.includes(key));
  if(unknown.length)throw Error('Experiment: unsupported '+label+' field'+(unknown.length===1?' ':'s ')+unsupportedParameterText(unknown));
}
function experimentNumber(value, min, max, name, integer=false) {
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max||integer&&!Number.isInteger(value))throw Error(`Experiment: ${name} must be ${integer?'an integer ':''}between ${min} and ${max}`);
  return value;
}
function experimentText(value, max, name) {
  if(typeof value!=='string'||value.length>max||/[\x00-\x08\x0b\x0e-\x1f]/.test(value))throw Error('Experiment: invalid '+name);
  return value;
}
/* @include shared/transmission.js */
function normalizeExperiment(template, input={}) {
  if(!Object.hasOwn(EXPERIMENT_CATALOG,template))throw Error('Experiment: unknown template');
  if(template==='geartrain')return normalizeGearTrain(input);
  if(template==='worm')return normalizeWorm(input);
  if(template==='planetary') {
    const p=experimentParameters(template,input);
    const owns=k=>Object.hasOwn(input,k);
    if(!owns('ringTeeth')&&(owns('sunTeeth')||owns('planetTeeth')))p.ringTeeth=p.sunTeeth+2*p.planetTeeth;
    else if(owns('ringTeeth')&&owns('sunTeeth')&&!owns('planetTeeth'))p.planetTeeth=(p.ringTeeth-p.sunTeeth)/2;
    else if(owns('ringTeeth')&&owns('planetTeeth')&&!owns('sunTeeth'))p.sunTeeth=p.ringTeeth-2*p.planetTeeth;
    validateExperimentParameters(template,p);
    if(p.ringTeeth!==p.sunTeeth+2*p.planetTeeth)throw Error('行星轮系需满足：齿圈齿数 = 太阳轮齿数 + 2 × 行星轮齿数');
    if((p.sunTeeth+p.ringTeeth)%p.planetCount!==0)throw Error('等角度装配需满足：(太阳轮齿数 + 齿圈齿数) / 行星轮个数为整数');
    if(p.planetTeeth+2>=(p.sunTeeth+p.planetTeeth)*Math.sin(Math.PI/p.planetCount))throw Error('相邻行星轮的齿顶间距不足；请减小行星轮或行星轮个数');
    return p;
  }
  if(template==='gears') {
    const p=validateExperimentParameters(template,experimentParameters(template,input));
    if(p.mesh==='internal'&&p.drivenTeeth-p.driverTeeth<12)throw Error('内啮合教学布局要求从动齿圈比主动轮至少多 12 齿；不代表完整干涉校核');
    return p;
  }
  if(template==='wave'||template==='vector')return validateExperimentParameters(template,experimentParameters(template,input));
  const p=validateExperimentParameters(template,experimentParameters(template,input));
  p.nodes=p.nodes.map(node=>{experimentKeys(node,EXPERIMENT_PROCESS_NODE_FIELDS,'node');if(typeof node.id!=='string'||! /^[A-Za-z][A-Za-z0-9_-]{0,43}$/.test(node.id))throw Error('Experiment: invalid node id');return {id:node.id,label:experimentText(node.label,52,'label'),detail:experimentText(node.detail??'',160,'detail')};});
  const ids=new Set(p.nodes.map(n=>n.id));if(ids.size!==p.nodes.length)throw Error('Experiment: duplicate node id');
  p.edges=p.edges??p.nodes.slice(0,-1).map((n,i)=>({from:n.id,to:p.nodes[i+1].id,label:'继续'}));
  validateExperimentParameters(template,p);
  p.edges=p.edges.map(edge=>{experimentKeys(edge,EXPERIMENT_PROCESS_EDGE_FIELDS,'edge');if(!ids.has(edge.from)||!ids.has(edge.to)||edge.from===edge.to)throw Error('Experiment: invalid process edge');return {from:edge.from,to:edge.to,label:experimentText(edge.label??'继续',45,'edge label')};});
  return p;
}
function validateExperimentSpec(spec) {
  experimentKeys(spec,['template','parameters','title'],'scene');
  const parameters=normalizeExperiment(spec.template,spec.parameters??{});
  return {template:spec.template,parameters,title:experimentText(spec.title??(spec.template==='process'?parameters.title:EXPERIMENT_CATALOG[spec.template].title),100,'title')};
}
function experimentSceneSource(template, parameters={}) {
  const spec=validateExperimentSpec({template,parameters});
  const events=[{v:1,op:'surface.begin',id:'experiment-'+template},{v:1,op:'node.put',id:'experiment',type:'InteractiveScene',props:spec},{v:1,op:'surface.end',id:'experiment-'+template}];
  const lines=events.map(e=>JSON.stringify(e)+'\n');
  if(lines.some(line=>new TextEncoder().encode(line).length>6144))throw Error('Experiment: scene exceeds per-event limit');
  return lines.join('');
}
function planetaryRates(parameters, activeCase, inputSpeed=parameters.inputSpeed) {
  const {sunTeeth:s,planetTeeth:p,ringTeeth:r}=parameters;
  let sun=0,ring=0,carrier=0;
  if(activeCase==='ring-fixed'){sun=inputSpeed;carrier=s*sun/(s+r);}
  else if(activeCase==='sun-fixed'){ring=inputSpeed;carrier=r*ring/(s+r);}
  else if(activeCase==='carrier-fixed'){sun=inputSpeed;ring=-s*sun/r;}
  else throw Error('Experiment: unknown planetary case');
  const planet=carrier-s/p*(sun-carrier);
  return {sun,ring,carrier,planet,planetRelative:planet-carrier,residual:s*(sun-carrier)+r*(ring-carrier)};
}
function planetaryPhases(parameters, phase, activeCase=parameters.initialCase) {
  const rates=planetaryRates(parameters,activeCase,1),s=parameters.sunTeeth,p=parameters.planetTeeth,r=parameters.ringTeeth;
  const first=-Math.PI/2;
  const ringInitial=((s+r)*first+p*Math.PI)/r;
  const planets=Array.from({length:parameters.planetCount},(_,i)=>{
    const azimuth=first+2*Math.PI*i/parameters.planetCount;
    const initial=((s+p)*azimuth+p*Math.PI-Math.PI)/p;
    return {azimuth,absolute:initial+rates.planet*phase,relative:initial+(rates.planet-rates.carrier)*phase};
  });
  return {sun:rates.sun*phase,ring:ringInitial+rates.ring*phase,carrier:rates.carrier*phase,planets};
}
function waveSample(parameters,x,time=0) {
  const {amplitudeA:a,amplitudeB:b,phaseDegrees,frequencyHz:f,waveNumber:k}=parameters;
  const phase=phaseDegrees*Math.PI/180,base=k*x-2*Math.PI*f*time;
  const first=a*Math.sin(base),second=b*Math.sin(base+phase);
  return {first,second,sum:first+second,envelope:Math.sqrt(Math.max(0,a*a+b*b+2*a*b*Math.cos(phase)))};
}
/** A persisted UI snapshot is separate from the immutable scene definition. */
function validateExperimentSnapshot(spec, value) {
  experimentKeys(value,['v','template','case','phase','rate','direction','index','history','inputs'],'snapshot');
  if(value.v!==1||value.template!==spec.template)throw Error('Experiment: snapshot version/template mismatch');
  const result={v:1,template:spec.template,case:spec.template==='planetary'?spec.parameters.initialCase:'',phase:0,rate:1,direction:1,index:0,history:[0],inputs:{}};
  if(value.case!==undefined){if(spec.template==='planetary'&&!EXPERIMENT_CASES.includes(value.case)||spec.template!=='planetary'&&value.case!=='')throw Error('Experiment: invalid snapshot case');result.case=value.case;}
  for(const [key,min,max] of [['phase',-1e9,1e9],['rate',.1,2],['direction',-1,1],['index',0,spec.template==='process'?spec.parameters.nodes.length-1:0]])if(value[key]!==undefined)result[key]=experimentNumber(value[key],min,max,key,key==='index');
  if(![-1,1].includes(result.direction))throw Error('Experiment: invalid direction');
  if(value.history!==undefined){if(!Array.isArray(value.history)||value.history.length>64||!value.history.every(i=>Number.isInteger(i)&&i>=0&&i<=(spec.template==='process'?spec.parameters.nodes.length-1:0)))throw Error('Experiment: invalid history');result.history=[...value.history];}
  if(value.inputs!==undefined){
    const allowed=spec.template==='geartrain'?[...spec.parameters.teeth.map((_,i)=>'teeth'+i),'inputSpeed']:spec.template==='worm'?['starts','wheelTeeth','inputSpeed']:spec.template==='wave'?['amplitudeA','amplitudeB','phaseDegrees','frequencyHz']:spec.template==='vector'?['magnitude','angle']:[];
    experimentKeys(value.inputs,allowed,'interactive input');
    for(const [key,number] of Object.entries(value.inputs))experimentNumber(number,-1e6,1e6,key);
    effectiveExperimentParameters(spec,value.inputs);result.inputs={...value.inputs};
  }
  if(spec.template==='process'){
    if(!result.history.length||result.history.at(-1)!==result.index)throw Error('Experiment: history must end at the current node');
    for(let i=1;i<result.history.length;i++)if(!spec.parameters.edges.some(edge=>edge.from===spec.parameters.nodes[result.history[i-1]].id&&edge.to===spec.parameters.nodes[result.history[i]].id))throw Error('Experiment: history contains an undeclared branch');
  }
  return result;
}
function experimentContext(spec,saved){
  const state=validateExperimentSnapshot(spec,saved??{v:1,template:spec.template}),parameters=effectiveExperimentParameters(spec,state.inputs);
  let derived={};
  if(spec.template==='planetary')derived=planetaryRates(parameters,state.case,parameters.inputSpeed*state.direction);
  else if(spec.template==='gears'){const ratio=(parameters.mesh==='internal'?1:-1)*parameters.driverTeeth/parameters.drivenTeeth;derived={ratio,driver:parameters.inputSpeed*state.direction,driven:parameters.inputSpeed*state.direction*ratio};}
  else if(spec.template==='geartrain'){const m=gearTrainModel(parameters,state.phase,parameters.inputSpeed*state.direction);derived={speeds:m.speeds,outputRatio:m.outputRatio,transmissionRatio:m.transmissionRatio};}
  else if(spec.template==='worm')derived=wormModel(parameters,state.phase,parameters.inputSpeed*state.direction);
  else if(spec.template==='wave')derived={envelope:waveSample(parameters,0,state.phase).envelope};
  else if(spec.template==='vector'){const angle=parameters.angle*Math.PI/180;derived={x:parameters.magnitude*Math.cos(angle),y:parameters.magnitude*Math.sin(angle)};}
  else derived={currentNode:parameters.nodes[state.index].id,outgoing:parameters.edges.filter(edge=>edge.from===parameters.nodes[state.index].id)};
  return {template:spec.template,parameters,state,derived};
}
