/** Whole-domain baseline followed by breadth-first, bounded refinement. */
function sampleChartSeries(series,spec,values={}){
  if(series.points){
    if(!['line','stem','scatter','step'].includes(series.mark??'line'))return series.points;
    // Bind the actual sampled coordinates. No interpolation or broadening
    // of isolated samples. A missing derived value creates a gap, never zero.
    const resolve=v=>typeof v==='number'?v:Object.hasOwn(values,v)&&Number.isFinite(values[v])?values[v]:NaN;
    return series.points.map(([x,y])=>[resolve(x),resolve(y)]);
  }
  const a=spec.x.min,b=spec.x.max,range=spec.y.max-spec.y.min,limit=4096,cache=new Map(),cuts=[a,...(series.breaks??[]).filter(x=>x>a&&x<b),b].sort((x,y)=>x-y);
  let numericLimited=false;const value=x=>{if(cache.has(x))return cache.get(x);let y=null;try{y=evaluate(series.expr,{...values,x});}catch(e){if(e?.code==='VIE_NUMERIC_LIMIT')numericLimited=true;}cache.set(x,y);return y;};
  const points=new Map(),queue=[],breaks=new Set(cuts.slice(1,-1));let limited=false;
  const count=Math.min(320,Math.max(16,Math.floor((limit-128)/(cuts.length-1))-2));
  const log=spec.x.scale==='log';const coord=v=>log?Math.log10(v):v,raw=v=>log?10**v:v;
  for(let part=0;part<cuts.length-1;part++){
    const epsilon=log?Math.min((coord(b)-coord(a))*1e-10,(coord(cuts[part+1])-coord(cuts[part]))/4):Math.min((b-a)*1e-10,(cuts[part+1]-cuts[part])/4),lo=part?(log?raw(coord(cuts[part])+epsilon):cuts[part]+epsilon):a,hi=part<cuts.length-2?(log?raw(coord(cuts[part+1])-epsilon):cuts[part+1]-epsilon):b;
    const xs=[...new Set([...Array.from({length:count+1},(_,i)=>log?chartAxisBetween(spec.x,lo,hi,i/count):lo+(hi-lo)*i/count),...(series.keyPoints??[]).filter(x=>x>=lo&&x<=hi)])].sort((x,y)=>x-y);
    for(const x of xs)points.set(x,value(x));for(let i=0;i<xs.length-1;i++)queue.push([xs[i],xs[i+1],0]);
  }
  for(let cursor=0;cursor<queue.length;cursor++){
    const [x0,x1,depth]=queue[cursor],x=log?chartAxisBetween(spec.x,x0,x1,.5):(x0+x1)/2,y0=value(x0),y1=value(x1),y=value(x);
    const bend=y!==null&&y0!==null&&y1!==null&&Math.abs(y-(y0+y1)/2)>range/800,transition=[y0,y,y1].some(v=>v===null)&&[y0,y,y1].some(v=>v!==null);
    if(!(bend||transition)||depth>=8||x<=x0||x>=x1)continue;
    if(points.size+breaks.size>=limit){limited=true;continue;}
    points.set(x,y);queue.push([x0,x,depth+1],[x,x1,depth+1]);
  }
  for(const x of breaks)points.set(x,null);const out=[...points].sort((a,b)=>a[0]-b[0]);out.limited=limited;out.numericLimited=numericLimited;return out;
}
// Shared, bounded chart geometry for Web and mobile static previews. A stem
// is never rendered as a connecting line; scatter points have no path.
function chartSeriesGeometry(series,spec,values,sx,sy){
  const mark=series.mark??'line',samples=sampleChartSeries(series,spec,values),markers=[];
  let path='',open=false,gaps=0;
  for(const [x,y]of samples){
    const a=sx(x),b=sy(y);
    if(y===null||!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>1e7||Math.abs(b)>1e7){open=false;gaps++;continue;}
    const ax=a.toFixed(2),by=b.toFixed(2);
    if(mark==='stem'){
      path+='M'+ax+' '+sy(series.baseline??0).toFixed(2)+'V'+by;
      markers.push({x,y,cx:ax,cy:by});
    }else if(mark==='scatter'){
      markers.push({x,y,cx:ax,cy:by});
    }else{
      path+=open?(mark==='step'?'H'+ax+'V'+by:'L'+ax+' '+by):'M'+ax+' '+by;
      open=true;
    }
  }
  return {path,markers,samples,gaps,limited:!!samples.limited,numericLimited:!!samples.numericLimited};
}

