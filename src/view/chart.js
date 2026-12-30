/** Prefer a compact segmented group only when choices are short and few. */
function choiceUsesSegments(options){const widths=options.map(o=>Array.from(o.label,c=>c.codePointAt(0)>127?2:1).reduce((a,b)=>a+b,0));return options.length<=3&&widths.every(w=>w<=12)&&widths.reduce((a,b)=>a+b,0)<=24;}
function chartChoiceMarkup(c,value,esc){
  const compact=choiceUsesSegments(c.options),label=esc(c.label),key=esc(c.key);
  const buttons=compact?'<div class="vie-segmented" role="group" aria-label="'+label+'">'+c.options.map(o=>'<button type="button" data-chart-key="'+key+'" value="'+o.value+'" aria-pressed="'+(o.value===value)+'">'+esc(o.label)+'</button>').join('')+'</div>':'';
  return '<div class="vie-choice" data-vie-segments="'+compact+'" data-count="'+c.options.length+'">'+buttons+'<select class="vie-choice-select" aria-label="'+label+'" data-chart-key="'+key+'">'+c.options.map(o=>'<option value="'+o.value+'"'+(o.value===value?' selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select></div>';
}
function chartControlMarkup(c,value){
  const esc=x=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const input=c.kind==='select'?chartChoiceMarkup(c,value,esc):'<input type="'+(c.kind==='toggle'?'checkbox':c.kind==='number'?'number':'range')+'" '+(c.kind==='toggle'?'role="switch" '+(value===1?'checked':''):'min="'+c.min+'" max="'+c.max+'" step="'+c.step+'" value="'+value+'"')+' aria-label="'+esc(c.label)+'" data-chart-key="'+c.key+'">';
  const slider=!c.kind||c.kind==='slider';
  const mid=Number((c.min+(c.max-c.min)/2).toPrecision(10));
  const ticks=slider?'<div class="vie-reading-ticks" aria-hidden="true">'+[c.min,mid,c.max].map(v=>'<span>'+esc(v)+'</span>').join('')+'</div>':'';
  const fields=slider?'<div class="vie-parameter-fields'+(c.unit?' has-unit':'')+'">'+input+'<input type="number" class="vie-parameter-number" min="'+c.min+'" max="'+c.max+'" step="'+c.step+'" value="'+value+'" aria-label="'+esc(c.label)+' 数值" data-chart-number="'+c.key+'">'+(c.unit?'<span class="vie-parameter-unit">'+esc(c.unit)+'</span>':'')+ticks+'</div>':input;
  return '<div class="vie-control'+(slider?' vie-reading-slider':'')+'"><span class="vie-control-label"><span>'+esc(c.label)+'</span><output data-chart-value="'+c.key+'"'+(slider?' hidden':'')+'></output></span>'+fields+'</div>';
}
/** Local chart parameters use the same reading-card shell as document controls.
 * The existing data-chart-* events keep chart state and calculations unchanged. */
function chartHasLocalChanges(controls,values){return controls.some(c=>values[c.key]!==c.value);}
function chartParameterPanelMarkup(controls,values){
  if(!controls.length)return '';
  return '<section class="vie-general-chart-controls vie-parameter-panel" role="group" aria-label="参数"><div class="vie-parameter-grid" data-count="'+controls.length+'">'+controls.map(c=>chartControlMarkup(c,values[c.key])).join('')+'</div><div class="vie-chart-parameter-actions"'+(chartHasLocalChanges(controls,values)?'':' hidden')+'><button class="vie-context-button" type="button" data-chart-reset aria-label="复位参数" title="恢复初始参数"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2.7 6.5M3 5v6h6"/></svg></button></div></section>';
}
/** Choose human-scale ticks without snapping or widening the actual domain. */
function chartTickValues(min,max,count){
  const span=max-min,approx=span/Math.max(2,count-1),unit=10**Math.floor(Math.log10(approx));
  const step=([1,2,2.5,5,10].find(n=>n*unit>=approx)??10)*unit;
  const epsilon=Math.max(Number.EPSILON*Math.max(Math.abs(min),Math.abs(max))*2,step*1e-10);
  const ticks=[],first=Math.ceil((min-epsilon)/step),last=Math.floor((max+epsilon)/step);
  for(let j=first;j<=last&&ticks.length<9;j++){
    const value=j*step;
    if(value<min-epsilon||value>max+epsilon)continue;
    const clamped=Math.max(min,Math.min(max,value));
    if(ticks.at(-1)!==clamped)ticks.push(clamped);
    if(j+1===j)break;
  }
  if(ticks.length<2)return {ticks:[min,max],step:span};
  if(ticks[0]-min>.5*step)ticks.unshift(min);
  if(max-ticks.at(-1)>.5*step)ticks.push(max);
  return {ticks,step};
}
function chartTickLabel(value,step){
  if(value===0)return '0';
  const power=Math.floor(Math.log10(Math.abs(value))),stepPower=Math.floor(Math.log10(step));
  const digits=Math.max(1,Math.min(15,power-stepPower+2));
  return power>=5||power<-3?Number(value.toPrecision(digits)).toExponential():String(Number(value.toPrecision(digits)));
}
/** Visual presentation only: measure the actual plot container, not the window.
 * Dense/specialized plots retain their conservative legacy layout. */
function chartVisualProfile(width,spec){
  const rows=spec.series??[],points=rows.reduce((n,r)=>n+(r.points?.length??0),0);
  const dense=rows.length>2||(spec.regions?.length??0)>0||points>16;
  const sparse=!dense&&rows.length===1&&['stem','scatter'].includes(rows[0].mark)&&points>0&&points<=8;
  const W=Math.max(dense?300:280,Math.min(760,Math.round(Number(width)||640)));
  const compact=W<420,wide=W>=560&&!dense;
  const H=dense?320:wide?Math.min(430,Math.max(320,Math.round(W*.56))):compact?260:320;
  const labelSize=wide?20:compact?13:16;
  return {W,H,L:dense?58:compact?50:60,R:compact&&!dense?18:22,
    T:sparse?labelSize+14:18,B:compact&&!dense?49:53,
    xTicks:W<300?3:W<420?4:W<560?5:6,yTicks:compact&&!dense?4:5,
    tickSize:wide?14:12,axisSize:wide?15:12,labelSize,
    primaryStroke:wide?(sparse?4:3.5):2.8,secondaryStroke:wide?2.5:2,
    markerRadius:wide&&sparse?4.8:3.6,sparse,dense,kind:wide?'wide':compact?'compact':'regular'};
}
/** Direct labels for real sparse stem/scatter values, only if ALL visible
 * labels fit. Preserve the original markers/tooltips when space is tight.
 * This never changes samples, domains, geometry or coordinates. */
function chartSparseValueLabels(markers,profile,area,baselinePx,mark,format,measure){
  if(!profile.sparse||!markers.length||markers.length>8)return [];
  const f=profile.labelSize,r=profile.markerRadius+2,pad=3;
  const left=area.left+2,right=area.right-2,top=Math.max(2,area.top-f-9),bottom=area.bottom-2;
  const overlap=(a,b)=>a.left<b.right+pad&&a.right+pad>b.left&&a.top<b.bottom+pad&&a.bottom+pad>b.top;
  const visible=markers.map((m,index)=>({...m,index,cx:Number(m.cx),cy:Number(m.cy)}))
    .filter(m=>Number.isFinite(m.x)&&Number.isFinite(m.y)&&Number.isFinite(m.cx)&&Number.isFinite(m.cy)&&m.cx>=area.left&&m.cx<=area.right&&m.cy>=area.top&&m.cy<=area.bottom);
  if(!visible.length)return [];
  const obstacles=visible.flatMap(m=>{
    const point={left:m.cx-r,right:m.cx+r,top:m.cy-r,bottom:m.cy+r};
    if(mark!=='stem'||!Number.isFinite(baselinePx))return [point];
    const y0=Math.max(area.top,Math.min(baselinePx,m.cy)),y1=Math.min(area.bottom,Math.max(baselinePx,m.cy)),half=profile.primaryStroke/2+1;
    return y1>y0?[point,{left:m.cx-half,right:m.cx+half,top:y0,bottom:y1}]:[point];
  });
  const result=[];
  for(const m of visible){
    const text=format(m.y),estimated=measure?.(text,f),tw=Math.max(f*.7,Number.isFinite(estimated)?estimated: [...text].length*f*.83)+2;
    if(tw>right-left)return [];
    const center=Math.max(left+tw/2,Math.min(right-tw/2,m.cx));
    const dist=r+pad+4;
    const above=[center,m.cy-dist,'middle'],below=[center,m.cy+dist+f,'middle'];
    const onRight=[m.cx+dist,m.cy+f*.35,'start'],onLeft=[m.cx-dist,m.cy+f*.35,'end'];
    const candidates=mark==='stem'&&m.cy>baselinePx?[below,onRight,onLeft,above]:[above,onRight,onLeft,below];
    let found;
    for(const [x,y,anchor]of candidates){
      const bx=anchor==='start'?x:anchor==='end'?x-tw:x-tw/2,rect={left:bx,right:bx+tw,top:y-f*.95,bottom:y+f*.23};
      if(rect.left<left||rect.right>right||rect.top<top||rect.bottom>bottom||obstacles.some(o=>overlap(o,rect))||result.some(l=>overlap(l.rect,rect)))continue;
      found={x,y,anchor,text,value:m.y,rect};break;
    }
    if(!found)return [];
    result.push(found);
  }
  return result;
}
function mountChart(root,input,options={}){
  const spec=validateChartSpec(input),esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const colors={primary:'var(--vie-primary,#4d82d6)',secondary:'var(--vie-secondary,#149f91)',accent:'var(--vie-accent,#d58b16)',muted:'var(--vie-muted,#8c91a4)',warning:'var(--vie-warning,#cf6854)'};
  const lineStyle=index=>index?['7 4','3 4','10 4 2 4'][((index-1)%3)]:undefined;
  const legendMark=(s,i)=>s.mark==='scatter'?'width:8px;height:8px;border-radius:50%;background:'+colors[s.tone]:s.mark==='stem'?'width:7px;height:12px;border-radius:0;border-left:2px solid '+colors[s.tone]:'width:17px;height:0;vertical-align:middle;border-radius:0;border-top:2px '+(lineStyle(i)?'dashed':'solid')+' '+colors[s.tone];
  const legend=spec.series.length+spec.regions.length>1||spec.series[0].label!==spec.title
    ?'<div class="vie-general-chart-legend" aria-label="图例">'+spec.series.map((s,i)=>'<span><i aria-hidden="true" style="'+legendMark(s,i)+'"></i>'+esc(s.label)+'</span>').join('')+spec.regions.map(r=>'<span><i aria-hidden="true" style="border-radius:3px;background:'+colors[r.tone]+';opacity:.45"></i>'+esc(r.label)+'</span>').join('')+'</div>'
    :'';
  let values;try{values=validateChartState(spec,options.initialState);}catch{values=validateChartState(spec);}
  const visibleControls=spec.controls.filter(c=>!c.bind);
  const scope='chart-'+Math.random().toString(36).slice(2),clip=scope+'-clip';
  root.innerHTML=`<section class="vie-general-chart"><header><h3>${esc(spec.title)}</h3></header><div data-chart-plot></div>${legend}${chartParameterPanelMarkup(visibleControls,values)}${spec.note?`<p class="vie-general-chart-note">${esc(spec.note)}</p>`:''}<p data-chart-error role="status"></p></section>`;
  const concise=n=>n!==0&&(Math.abs(n)>=1e5||Math.abs(n)<1e-3)?n.toExponential(2):Number(n.toPrecision(4)).toString();
  let measureCtx;try{measureCtx=root.ownerDocument.createElement('canvas').getContext('2d');}catch{}
  const labelWidth=(text,size)=>{if(!measureCtx)return NaN;measureCtx.font='650 '+size+'px system-ui';return measureCtx.measureText(text).width;};
  let scheduled=0,disposed=false;const schedule=()=>{if(!scheduled&&!disposed)scheduled=root.ownerDocument.defaultView.requestAnimationFrame(()=>{scheduled=0;draw();});};
  function draw(){
    const profile=chartVisualProfile(root.querySelector('[data-chart-plot]').clientWidth||root.clientWidth||640,spec);
    const {W,H,L,R,T,B}=profile,w=W-L-R,h=H-T-B;
    const sx=x=>L+chartAxisFraction(spec.x,x)*w,sy=y=>T+h-(y-spec.y.min)/(spec.y.max-spec.y.min)*h;
    let svg=`<svg viewBox="0 0 ${W} ${H}" data-chart-profile="${profile.kind}" role="img" aria-label="${esc(spec.title)}"><title>${esc(spec.title)}</title><defs><clipPath id="${clip}"><rect x="${L}" y="${T}" width="${w}" height="${h}"/></clipPath></defs>`;
    const xTicks=spec.x.scale==='log'?{ticks:chartLogTicks(spec.x,profile.xTicks)}:chartTickValues(spec.x.min,spec.x.max,profile.xTicks),yTicks=chartTickValues(spec.y.min,spec.y.max,profile.yTicks);
    const labels=[],grid=[];
    const tickStyle='font-size:'+profile.tickSize+'px;font-variant-numeric:tabular-nums';
    const tickLine=(d,zero)=>`<path d="${d}" class="vie-general-chart-grid"${zero?' data-chart-zero="true" style="stroke:var(--vie-muted,#718096);stroke-width:1.05;opacity:.55"':' style="opacity:.58"'}/>`;
    for(const tick of xTicks.ticks){const x=sx(tick).toFixed(2);if(tick!==spec.x.min)grid.push(tickLine(`M${x} ${T}V${T+h}`,tick===0));labels.push(`<text x="${x}" y="${T+h+20}" style="${tickStyle}" text-anchor="middle">${spec.x.scale==='log'?chartLogTickLabel(tick,xTicks.ticks):chartTickLabel(tick,xTicks.step)}</text>`);}
    for(const tick of yTicks.ticks){const y=sy(tick).toFixed(2);if(tick!==spec.y.min)grid.push(tickLine(`M${L} ${y}H${L+w}`,tick===0));labels.push(`<text x="${L-8}" y="${Number(y)+4}" style="${tickStyle}" text-anchor="end">${chartTickLabel(tick,yTicks.step)}</text>`);}
    svg+=`<g aria-hidden="true">${grid.join('')}${labels.join('')}</g>`;
    svg+=`<g clip-path="url(#${clip})">`;
    for(const r of spec.regions)svg+=`<polygon points="${r.points.map(([x,y])=>sx(x)+','+sy(y)).join(' ')}" fill="${colors[r.tone]}" fill-opacity=".13"/>`;
    let gaps=0,limited=false,numericLimited=false;
    const cursors=[],directLabels=[];
    for(const [index,s] of spec.series.entries()){
      // Sample the selected abscissa on the actual curve. Never interpolate
      // across a break or snap to a neighbouring sample on a steep curve.
      const focus=s.cursor===undefined?undefined:values[s.cursor];
      const tracked=Number.isFinite(focus)&&focus>=spec.x.min&&focus<=spec.x.max;
      const series=tracked?{...s,keyPoints:[...(s.keyPoints??[]),focus]}:s;
      const {path,markers,samples:ps,gaps:missing,limited:bounded,numericLimited:overflow}=chartSeriesGeometry(series,spec,values,sx,sy);
      limited ||= bounded;numericLimited ||= overflow;gaps+=missing;
      const mark=s.mark??'line',dash=mark==='line'||mark==='step'?lineStyle(index):undefined;
      if(path)svg+=`<path data-chart-mark="${mark}" d="${path}" stroke="${colors[s.tone]}" stroke-width="${index?profile.secondaryStroke:profile.primaryStroke}" stroke-linecap="round" stroke-linejoin="round"${dash?' stroke-dasharray="'+dash+'"':''} fill="none"><title>${esc(s.label)}</title></path>`;
      for(const point of markers)svg+=`<circle data-chart-point="${mark}" cx="${point.cx}" cy="${point.cy}" r="${profile.markerRadius}" fill="${colors[s.tone]}"><title>${esc(s.label)} · x ${concise(point.x)} · y ${concise(point.y)}</title></circle>`;
      if(profile.sparse)for(const l of chartSparseValueLabels(markers,profile,{left:L,right:L+w,top:T,bottom:T+h},sy(s.baseline??0),mark,v=>String(v).length<=10?String(v):'≈'+concise(v),labelWidth)){
        directLabels.push(`<text data-chart-value-label="true" x="${l.x.toFixed(2)}" y="${l.y.toFixed(2)}" text-anchor="${l.anchor}" style="font-size:${profile.labelSize}px;font-weight:650;fill:${colors[s.tone]};font-variant-numeric:tabular-nums;paint-order:stroke fill;stroke:var(--vie-bg,#fff);stroke-width:2px;stroke-linejoin:round" pointer-events="none">${esc(l.text)}</text>`);
      }
      // Key-point markers represent actual sampled values only: never fill a gap
      // or infer extrema that the underlying series does not contain.
      if(s.keyPoints?.length)for(const x of s.keyPoints.slice(0,W<420?3:6)){
        const hit=ps.find(point=>Object.is(point[0],x)||point[0]===x);
        if(!hit||!Number.isFinite(hit[1])||hit[1]<spec.y.min||hit[1]>spec.y.max)continue;
        svg+=`<circle data-chart-key-point="true" cx="${sx(x).toFixed(2)}" cy="${sy(hit[1]).toFixed(2)}" r="3.6" fill="var(--vie-bg,#fff)" stroke="${colors[s.tone]}" stroke-width="1.8"><title>${esc(s.label)} · x ${concise(x)} · y ${concise(hit[1])}</title></circle>`;
      }
      if(tracked){
        const y=ps.find(point=>point[0]===focus)?.[1];
        if(!Number.isFinite(y)||y<spec.y.min||y>spec.y.max)continue;
        const cx=sx(focus).toFixed(2),cy=sy(y).toFixed(2),color=colors[s.tone];
        const label=esc(s.label)+' · x '+concise(focus)+' · y '+concise(y);
        cursors.push(`<g data-chart-cursor="${s.cursor}"><path d="M${L} ${cy}H${cx}V${T+h}" stroke="${color}" stroke-width="1.3" stroke-dasharray="4 4" opacity=".75" fill="none"/><circle cx="${cx}" cy="${cy}" r="5.5" fill="${color}" stroke="var(--vie-bg,#fff)" stroke-width="2"><title>${label}</title></circle></g>`);
      }
    }
    svg+=`</g><path d="M${L} ${T}V${T+h}H${L+w}" class="vie-general-chart-axis"/><text x="${L+w/2}" y="${H-8}" style="font-size:${profile.axisSize}px;font-weight:600;fill:var(--vie-ink,#273447)" text-anchor="middle">${esc(spec.x.label)}</text><text x="16" y="${T+h/2}" style="font-size:${profile.axisSize}px;font-weight:600;fill:var(--vie-ink,#273447)" text-anchor="middle" transform="rotate(-90 16 ${T+h/2})">${esc(spec.y.label)}</text>${cursors.join('')}${directLabels.join('')}</svg>`;
    // Draw over the axes and outside the plot clip so endpoint dots stay whole.
    root.querySelector('[data-chart-plot]').innerHTML=svg;
    for(const c of visibleControls){root.querySelector(`[data-chart-value="${c.key}"]`).textContent=c.kind==='toggle'?(values[c.key]===1?'开':'关'):c.kind==='select'?(c.options.find(o=>o.value===values[c.key])?.label??concise(values[c.key])):concise(values[c.key])+(c.unit?' '+c.unit:'');for(const el of root.querySelectorAll(`[data-chart-key="${c.key}"],[data-chart-number="${c.key}"]`)){if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(Number(el.value)===values[c.key]));else if(el.type==='checkbox')el.checked=values[c.key]===1;else if(el.tagName==='SELECT')el.value=String(values[c.key]);else if(el!==root.ownerDocument.activeElement)el.value=values[c.key];updateRangePresentation(el);}}
    const resetActions=root.querySelector('.vie-chart-parameter-actions');if(resetActions)resetActions.hidden=!chartHasLocalChanges(visibleControls,values);
    root.querySelector('[data-chart-error]').textContent=numericLimited?'部分表达式超出数值安全上限而未绘制；请核对稳定写法或实际量程。':limited?'采样分辨率已达上限，请缩小横轴范围查看细节。':gaps?'定义域之外的部分未绘制。':'';
  }
  const commit=(key,value)=>{try{const next=validateChartState(spec,{...values,[key]:value});options.onChange?.({...next});values=next;schedule();}catch(error){root.querySelector('[data-chart-error]').textContent=error.message;}};
  const inputEvent=e=>{const target=e.target,key=target.dataset.chartKey;if(!key||target.tagName==='BUTTON'||target.tagName==='SELECT'||target.type==='number')return;commit(key,target.type==='checkbox'?(target.checked?1:0):Number(target.value));};
  const numberEvent=e=>{const el=e.target,key=el.dataset.chartNumber??el.dataset.chartKey;if(el.tagName==='SELECT'&&key&&e.type==='change'){commit(key,Number(el.value));return;}if(el.type!=='number'||!key)return;if(el.value!==''&&el.validity.valid)commit(key,Number(el.value));else el.value=values[key];};
  const numberKey=e=>{const el=e.target,key=el.dataset.chartNumber??el.dataset.chartKey;if(el.type!=='number'||!key)return;if(e.key==='Enter'){e.preventDefault();numberEvent(e);el.blur();}else if(e.key==='Escape'){e.preventDefault();el.value=values[key];el.blur();}};
  const click=e=>{const choice=e.target.closest('button[data-chart-key]');if(choice){commit(choice.dataset.chartKey,Number(choice.value));return;}if(!e.target.closest('[data-chart-reset]'))return;const next=validateChartState(spec,{...values,...Object.fromEntries(visibleControls.map(c=>[c.key,c.value]))});options.onChange?.({...next});values=next;draw();};
  root.addEventListener('input',inputEvent);root.addEventListener('change',numberEvent);root.addEventListener('focusout',numberEvent);root.addEventListener('keydown',numberKey);root.addEventListener('click',click);const resize=new ResizeObserver(schedule);resize.observe(root);draw();
  return {snapshot:()=>({...values}),update(value){const next=validateChartState(spec,value);if(JSON.stringify(next)===JSON.stringify(values))return;values=next;schedule();},dispose(){disposed=true;root.ownerDocument.defaultView.cancelAnimationFrame(scheduled);resize.disconnect();root.removeEventListener('input',inputEvent);root.removeEventListener('change',numberEvent);root.removeEventListener('focusout',numberEvent);root.removeEventListener('keydown',numberKey);root.removeEventListener('click',click);root.replaceChildren();}};

}
