/** Transparent, bounded quality metadata. This is not a visual or scientific certification. */
/** Initial-state bounded probes only. Report numerical safety-limit omissions,
 * not genuine mathematical domain gaps. No added model call or rejection. */
function chartNumericLimitAudit(props,values){
  const params=Object.fromEntries([...props.controls,...(props.inputs??[])].map(c=>[c.key,c.bind?values[c.bind]:c.value]));
  const samples=Array.from({length:9},(_,i)=>chartAxisBetween(props.x,props.x.min,props.x.max,i/8));
  let hits=0,probes=0,affected=0;
  for(const row of props.series){
    if(!row.expr)continue;
    let count=0;
    const explicitBreaks=new Set(row.breaks??[]);
    for(const x of new Set([...samples,...(row.keyPoints??[]).slice(0,4)])){
      if(explicitBreaks.has(x))continue;
      probes++;
      try{evaluate(row.expr,{...params,x});}catch(e){if(e?.code==='VIE_NUMERIC_LIMIT')count++;}
    }
    if(count){hits+=count;affected++;}
  }
  return hits?{hits,probes,affected}:null;
}
function analyzeSceneQuality(source) {
  const parser=new VIEStream();parser.push(source);parser.finish();const snap=parser.snapshot();
  if(snap.errors.length||!snap.complete)return {status:'rejected',checks:['schema'],issues:snap.errors.slice(0,3)};
  const issues=[],templates=[],numericCharts=[];
  let schematic=false,generatedFigures=0;
  const visit=nodes=>{for(const node of nodes){
    if(node.type==='InteractiveScene')templates.push(node.props.template);
    if(node.type==='Chart'){const found=chartNumericLimitAudit(node.props,snap.values);if(found)numericCharts.push({nodeId:node.id,...found});}
    if(node.type==='GenerativeFigure')generatedFigures++;
    if(node.type==='ScienceMap')schematic=true; // Declared polygons are not independently verified scientific data.
    if(node.type==='Diagram'||node.type==='Animation'){
      schematic=true;
      if(node.props.accuracy==='validated')issues.push({code:'SELF_DECLARED_ACCURACY',message:'输入标记 validated 不等于获得独立专业校核。'});
      if(node.props.representation==='pitch-circles')issues.push({code:'PITCH_CIRCLE_SCHEMATIC',message:'仅为分度圆示意，不能宣称已绘制真实齿形。'});
    }
    visit(node.children??[]);
  }};visit(snap.tree);
  if(numericCharts.length)issues.push({code:'VIE_CHART_NUMERIC_LIMIT',message:'初始参数的有界抽查发现曲线数值触及安全上限，可能缺线。核对稳定等价表达或真实量程；真实数学间断不要补线。',charts:numericCharts.slice(0,4)});
  if(templates.includes('worm'))issues.push({code:'PROJECTED_WORM_GEOMETRY',message:'蜗杆使用结构投影示意；只计算理想速比。'});
  return {status:issues.length?'review':generatedFigures?'generated':schematic?'schematic':'ready',checks:['schema','bounded-data','isolated-figure-contract'],templates,generatedFigures,issues,
    scope:'代码规则检查；不代表像素验收或独立科学认证'};
}
