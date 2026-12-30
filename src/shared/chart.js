/** Real-coordinate positive logarithmic x transform, shared across renderers. */
function chartAxisFraction(axis,value){
  if(axis.scale!=='log')return (value-axis.min)/(axis.max-axis.min);
  if(!(value>0)||!Number.isFinite(value))return NaN;
  return (Math.log10(value)-Math.log10(axis.min))/(Math.log10(axis.max)-Math.log10(axis.min));
}
function chartAxisBetween(axis,min,max,fraction){
  if(fraction===0)return min;if(fraction===1)return max;
  if(axis.scale!=='log')return min+(max-min)*fraction;
  // Subnormal values round to a sparse positive lattice; clamp rounding, never emit zero.
  return Math.min(max,Math.max(min,10**(Math.log10(min)+(Math.log10(max)-Math.log10(min))*fraction)));
}
function chartLogTicks(axis,count){
  const low=Math.log10(axis.min),high=Math.log10(axis.max),first=Math.ceil(low-1e-12),last=Math.floor(high+1e-12);
  const n=Math.max(2,Math.min(9,Math.floor(count)||4));
  const stride=Math.max(1,Math.ceil((last-first)/Math.max(1,n-1))),ticks=[];
  const add=(list,t)=>{if(t>0&&Number.isFinite(t)&&t>=axis.min&&t<=axis.max&&(!list.length||t>list.at(-1)))list.push(t);};
  for(let k=first;k<=last&&ticks.length<n;k+=stride)add(ticks,10**k);
  if(ticks.length>=2)return ticks;
  // Fractional powers may round to the same subnormal float; keep only strictly
  // increasing representable coordinates. The validated two bounds always exist.
  const fallback=[];
  for(let i=0;i<n;i++)add(fallback,chartAxisBetween(axis,axis.min,axis.max,i/(n-1)));
  return fallback.length>=2?fallback:[axis.min,axis.max];
}
function chartLogTickLabel(value,ticks){
  const nearest=Math.min(...ticks.filter(t=>t!==value).map(t=>Math.abs(t-value)/value));
  const digits=Math.max(3,Math.min(15,Math.ceil(-Math.log10(nearest))+2));
  return String(Number(value.toPrecision(Number.isFinite(digits)?digits:3)));
}
/** General data/formula plot, independent of subject or experiment catalogs. */
/** Canonicalize only an explicitly labeled, unambiguous horizontal-axis symbol. */
function normalizeChartIndependentVariable(expr,label,names){
  const bare=/^([A-Za-z])$/.exec(label.trim());
  const labeled=/^(.+?)\s+([A-Za-z])\s*(?:\([^()]{1,24}\)|（[^（）]{1,24}）|\[[^\[\]]{1,24}\])$/.exec(label.trim());
  // Unit suffixes disambiguate labels; ordinary prose and multiple axis names do not.
  const alias=bare?.[1]??(labeled&&!/(?:^|[^A-Za-z_0-9])[A-Za-z](?=$|[^A-Za-z_0-9])/.test(labeled[1])?labeled[2]:null);
  if(!alias||alias==='x'||names.has(alias)||Object.hasOwn(MATH_FNS,alias)||isMathConstant(alias)||alias==='if')return expr;
  // Keep scientific-notation numbers whole so e/E are not confused with identifiers.
  const tokens=/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*/g;
  const refs=[...expr.matchAll(tokens)].filter(m=>/^[A-Za-z_]/.test(m[0]));
  if(!refs.some(m=>m[0]===alias))return expr;
  if(refs.some(m=>m[0]==='x'))throw Error('Ambiguous chart horizontal variable: use x OR the explicit axis symbol '+alias+', not both');
  for(const m of refs){
    const name=m[0],isCall=/^\s*\(/.test(expr.slice(m.index+name.length));
    if(name===alias){if(isCall)throw Error('Unknown function: '+alias);continue;}
    if(isCall?(name==='if'||Object.hasOwn(MATH_FNS,name)):(names.has(name)||isMathConstant(name,names.has(name))))continue;
    throw Error('Unbound variable: '+name);
  }
  return expr.replace(tokens,token=>token===alias?'x':token);
}
function validateChartSpec(input){
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
  const text=(x,max=100)=>{if(typeof x!=='string'||x.length>max)throw Error('Chart requires bounded text');return x;};
  const num=x=>{if(typeof x!=='number'||!Number.isFinite(x)||Math.abs(x)>1e9)throw Error('Chart requires finite bounded numbers');return x;};
  const keys=(x,allowed,where='chart')=>{if(!object(x))throw Error('Invalid '+where+' object');const unknown=Object.keys(x).find(k=>!allowed.includes(k));if(unknown!==undefined)throw Error('Unknown '+where+' field: '+unknown);};
  const points=(p,min,mark)=>{
    if(!Array.isArray(p)||p.length<min||p.length>256)throw Error('Chart points need '+min+'–256 pairs');
    return p.map((v,i)=>{
      if(!Array.isArray(v)||v.length!==2)throw Error('Chart point requires [x,y]');
      return v.map((coordinate,j)=>{
        if(typeof coordinate!=='string'||!['line','stem','scatter','step'].includes(mark)){const n=num(coordinate);if(j===0&&x.scale==='log'&&n<=0)throw Error('Log x requires positive coordinates');return n;}
        if(j===0&&mark==='step')throw Error('Chart step x coordinates must be fixed numbers');
        if(!names.has(coordinate))throw Error('Chart points['+i+']['+j+'] requires a number or declared local binding');
        if(j===0&&x.scale==='log'&&!(variables[coordinate]>0))throw Error('Log x requires a positive initial bound coordinate');
        return coordinate;
      });
    });
  };
  const tone=x=>{if(x!==undefined&&!['primary','secondary','accent','muted','warning'].includes(x))throw Error('Invalid chart tone');return x??'primary';};
  keys(input,['title','x','y','series','regions','controls','inputs','note']);
  function axis(a,defaultMin,defaultMax,allowScale=false){
    a=a??{};keys(a,allowScale?['min','max','label','scale']:['min','max','label']);
    const out={min:num(a.min??defaultMin),max:num(a.max??defaultMax),label:text(a.label??'')};
    if(a.scale!==undefined){if(!['linear','log'].includes(a.scale))throw Error('Chart x scale must be linear or log');out.scale=a.scale;}
    if(out.scale==='log'){
      if(!(out.min>0&&out.max>out.min&&Math.log10(out.max)-Math.log10(out.min)>1e-9))throw Error('Log x requires positive increasing bounds');
    }else if(out.max<=out.min||out.max-out.min<1e-9)throw Error('Chart axis must have increasing bounds');
    return out;
  }
  const x=axis(input.x,0,10,true),y=axis(input.y,0,10);
  const controls=(input.controls??[]);if(!Array.isArray(controls)||controls.length>4)throw Error('Chart supports up to four controls');
  const names=new Set();const cleanControls=controls.map(c=>{const out=validateControlSpec(c);if(names.has(out.key))throw Error('Duplicate chart parameter');names.add(out.key);return out;});
  const inputs=input.inputs??[];if(!Array.isArray(inputs)||inputs.length>8){const e=Error('Chart derived inputs support 0–8 entries; received '+(Array.isArray(inputs)?inputs.length:'non-array')+'. Bind only values required by the plot.');e.path='inputs';throw e;}
  const cleanInputs=inputs.map(p=>{keys(p,['key','bind','value']);if(!/^[A-Za-z][A-Za-z0-9_]{0,19}$/.test(p.key)||['x','constructor','prototype','__proto__'].includes(p.key)||names.has(p.key)||typeof p.bind!=='string'||!/^\/derived\/[A-Za-z][A-Za-z0-9_]{0,19}$/.test(p.bind))throw Error('Invalid chart derived input');names.add(p.key);return {key:p.key,bind:p.bind,value:num(p.value)};});
  const variables=Object.fromEntries([...cleanControls,...cleanInputs].map(c=>[c.key,c.value]));
  if(!Array.isArray(input.series)||input.series.length<1||input.series.length>6){const e=Error('Chart needs 1–6 series; received '+(Array.isArray(input.series)?input.series.length:'non-array')+'. Combine same-style points into one scatter series, remove redundant curves, or separate focused charts.');e.path='series';throw e;}
  const series=input.series.map((s,index)=>{
    keys(s,['label','expr','points','tone','keyPoints','breaks','mark','baseline','cursor'],'chart series['+index+']');
    const mark=s.mark===undefined?'line':s.mark;
    if(!['line','step','stem','scatter'].includes(mark))throw Error('Unknown chart mark');
    const out={label:text(s.label),tone:tone(s.tone??['primary','secondary','accent','warning','muted','primary'][index]),...(s.mark!==undefined?{mark}:{})};
    if((s.expr!==undefined)===(s.points!==undefined))throw Error('Choose chart expression OR points');
    if(s.cursor!==undefined){
      if(s.expr===undefined||!names.has(s.cursor))throw Error('Chart series['+index+'].cursor requires expr and the local key of a chart control or binding');
      out.cursor=s.cursor;
    }
    if(mark!=='line'&&s.expr!==undefined)throw Error('Chart step, stem and scatter marks require discrete points');
    if(s.baseline!==undefined&&mark!=='stem')throw Error('Chart baseline requires stem mark');
    if(mark==='stem'){
      out.baseline=num(s.baseline===undefined?0:s.baseline);
      if(out.baseline<y.min||out.baseline>y.max)throw Error('Chart stem baseline must be inside y axis bounds');
    }
    if(s.expr!==undefined){
      out.expr=normalizeChartIndependentVariable(text(s.expr,300),x.label,names);
      for(const field of ['keyPoints','breaks'])if(s[field]!==undefined){
        if(!Array.isArray(s[field])||s[field].length>32||s[field].some(v=>typeof v!=='number'||!Number.isFinite(v)||v<x.min||v>x.max))throw Error('Invalid chart '+field);
        out[field]=[...new Set(s[field])].sort((a,b)=>a-b);
      }
      // Keep the original endpoint/midpoint syntax checks and also probe explicit
      // key points. For local domains, search a bounded grid and break intervals.
      // A finite key point inside a shared axis range must not be rejected.
      let valid=false;const tried=new Set();
      const probe=q=>{if(tried.has(q))return;tried.add(q);try{evaluate(out.expr,{...variables,x:q});valid=true;}catch(e){if(!/Numeric overflow|Division by zero/.test(e.message))throw e;}};
      for(const q of [x.min,x.scale==='log'?chartAxisBetween(x,x.min,x.max,.5):(x.min+x.max)/2,x.max,...(out.keyPoints??[])])probe(q);
      if(!valid){
        const cuts=[x.min,...(out.breaks??[]).filter(q=>q>x.min&&q<x.max),x.max];
        for(let i=1;i<cuts.length&&!valid;i++)probe(x.scale==='log'?chartAxisBetween(x,cuts[i-1],cuts[i],.5):(cuts[i-1]+cuts[i])/2);
        for(let i=1;i<64&&!valid;i++)probe(x.scale==='log'?chartAxisBetween(x,x.min,x.max,i/64):x.min+(x.max-x.min)*i/64);
      }
      if(!valid)throw Error('Chart expression has no finite sample; provide a finite keyPoint or adjust the axis domain');
    }else{
      if(s.keyPoints!==undefined||s.breaks!==undefined)throw Error('Chart keyPoints and breaks require an expression');
      out.points=points(s.points,mark==='stem'||mark==='scatter'?1:2,mark);
      if(mark==='step'&&out.points.some((pair,i)=>i>0&&pair[0]<out.points[i-1][0]))throw Error('Chart step points must be ordered by nondecreasing x');
    }
    return out;
  });
  const regions=input.regions??[];if(!Array.isArray(regions)||regions.length>8)throw Error('Too many chart regions');
  return {title:text(input.title),x,y,series,controls:cleanControls,...(cleanInputs.length?{inputs:cleanInputs}:{}),regions:regions.map(r=>{keys(r,['label','points','tone']);return {label:text(r.label),points:points(r.points,3),tone:tone(r.tone)};}),note:text(input.note??'',600)};
}
function validateChartState(spec,value={}){
  if(value===null)value={};
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid chart state');
  const out={};for(const c of spec.controls){const v=value[c.key]??c.value;assertSliderValue({...c,...(c.options?{options:c.options.map(o=>o.value)}:{})},v,'Chart parameter');out[c.key]=v;}
  for(const p of spec.inputs??[])out[p.key]=value[p.key]===undefined?p.value:typeof value[p.key]==='number'&&Number.isFinite(value[p.key])?value[p.key]:NaN;
  if(Object.keys(value).some(k=>![...spec.controls,...(spec.inputs??[])].some(c=>c.key===k)))throw Error('Unknown chart parameter');
  return out;
}
