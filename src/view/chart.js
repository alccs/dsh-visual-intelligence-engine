function chartControlMarkup(c,value){
  const esc=x=>String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const input=c.kind==='select'?'<div class="vie-segmented" role="group" aria-label="'+esc(c.label)+'">'+c.options.map(o=>'<button type="button" data-chart-key="'+c.key+'" value="'+o.value+'" aria-pressed="'+(o.value===value)+'">'+esc(o.label)+'</button>').join('')+'</div>':'<input type="'+(c.kind==='toggle'?'checkbox':c.kind==='number'?'number':'range')+'" '+(c.kind==='toggle'?'role="switch" '+(value===1?'checked':''):'min="'+c.min+'" max="'+c.max+'" step="'+c.step+'" value="'+value+'"')+' aria-label="'+esc(c.label)+'" data-chart-key="'+c.key+'">';
  const slider=!c.kind||c.kind==='slider';
  const fields=slider?'<div class="vie-parameter-fields'+(c.unit?' has-unit':'')+'">'+input+'<input type="number" class="vie-parameter-number" min="'+c.min+'" max="'+c.max+'" step="'+c.step+'" value="'+value+'" aria-label="'+esc(c.label)+' 数值" data-chart-number="'+c.key+'">'+(c.unit?'<span class="vie-parameter-unit">'+esc(c.unit)+'</span>':'')+'</div>':input;
  return '<div class="vie-control"><span class="vie-control-label"><span>'+esc(c.label)+'</span><output data-chart-value="'+c.key+'"'+(slider?' hidden':'')+'></output></span>'+fields+'</div>';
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
function mountChart(root,input,options={}){
  const spec=validateChartSpec(input),esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const colors={primary:'var(--vie-primary,#4d82d6)',secondary:'var(--vie-secondary,#149f91)',accent:'var(--vie-accent,#d58b16)',muted:'var(--vie-muted,#8c91a4)',warning:'var(--vie-warning,#cf6854)'};
  const lineStyle=index=>index?['7 4','3 4','10 4 2 4'][((index-1)%3)]:undefined;
  const legend=spec.series.length+spec.regions.length>1||spec.series[0].label!==spec.title
    ?'<div class="vie-general-chart-legend" aria-label="图例">'+spec.series.map((s,i)=>'<span><i aria-hidden="true" style="width:17px;height:0;vertical-align:middle;border-radius:0;border-top:2px '+(lineStyle(i)?'dashed':'solid')+' '+colors[s.tone]+'"></i>'+esc(s.label)+'</span>').join('')+spec.regions.map(r=>'<span><i aria-hidden="true" style="border-radius:3px;background:'+colors[r.tone]+';opacity:.45"></i>'+esc(r.label)+'</span>').join('')+'</div>'
    :'';
  let values;try{values=validateChartState(spec,options.initialState);}catch{values=validateChartState(spec);}
  const visibleControls=spec.controls.filter(c=>!c.bind);
  const scope='chart-'+Math.random().toString(36).slice(2),clip=scope+'-clip';
  root.innerHTML=`<section class="vie-general-chart"><header><h3>${esc(spec.title)}</h3>${visibleControls.length?'<button type="button" data-chart-reset>复位</button>':''}</header><div data-chart-plot></div>${legend}${visibleControls.length?'<div class="vie-general-chart-controls" role="group" aria-label="参数"><div class="vie-parameter-grid" data-count="'+visibleControls.length+'">'+visibleControls.map(c=>chartControlMarkup(c,values[c.key])).join('')+'</div></div>':''}${spec.note?`<p class="vie-general-chart-note">${esc(spec.note)}</p>`:''}<p data-chart-error role="status"></p></section>`;
  const concise=n=>n!==0&&(Math.abs(n)>=1e5||Math.abs(n)<1e-3)?n.toExponential(2):Number(n.toPrecision(4)).toString();
  let scheduled=0,disposed=false;const schedule=()=>{if(!scheduled&&!disposed)scheduled=root.ownerDocument.defaultView.requestAnimationFrame(()=>{scheduled=0;draw();});};
  function draw(){
    const W=Math.max(300,Math.min(760,root.clientWidth||640)),H=320,L=58,R=22,T=18,B=53,w=W-L-R,h=H-T-B;
    const sx=x=>L+(x-spec.x.min)/(spec.x.max-spec.x.min)*w,sy=y=>T+h-(y-spec.y.min)/(spec.y.max-spec.y.min)*h;
    let svg=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(spec.title)}"><title>${esc(spec.title)}</title><defs><clipPath id="${clip}"><rect x="${L}" y="${T}" width="${w}" height="${h}"/></clipPath></defs>`;
    const xTicks=chartTickValues(spec.x.min,spec.x.max,W<420?4:W<560?5:6),yTicks=chartTickValues(spec.y.min,spec.y.max,5);
    const labels=[],grid=[];
    const tickStyle='font-size:12px;font-variant-numeric:tabular-nums';
    const tickLine=(d,zero)=>`<path d="${d}" class="vie-general-chart-grid"${zero?' data-chart-zero="true" style="stroke:var(--vie-muted,#718096);stroke-width:1.05;opacity:.55"':' style="opacity:.58"'}/>`;
    for(const tick of xTicks.ticks){const x=sx(tick).toFixed(2);if(tick!==spec.x.min)grid.push(tickLine(`M${x} ${T}V${T+h}`,tick===0));labels.push(`<text x="${x}" y="${T+h+20}" style="${tickStyle}" text-anchor="middle">${chartTickLabel(tick,xTicks.step)}</text>`);}
    for(const tick of yTicks.ticks){const y=sy(tick).toFixed(2);if(tick!==spec.y.min)grid.push(tickLine(`M${L} ${y}H${L+w}`,tick===0));labels.push(`<text x="${L-8}" y="${Number(y)+4}" style="${tickStyle}" text-anchor="end">${chartTickLabel(tick,yTicks.step)}</text>`);}
    svg+=`<g aria-hidden="true">${grid.join('')}${labels.join('')}</g>`;
    svg+=`<g clip-path="url(#${clip})">`;
    for(const r of spec.regions)svg+=`<polygon points="${r.points.map(([x,y])=>sx(x)+','+sy(y)).join(' ')}" fill="${colors[r.tone]}" fill-opacity=".13"/>`;
    let gaps=0,limited=false;
    for(const [index,s] of spec.series.entries()){let path='',open=false;const ps=sampleChartSeries(s,spec,values);limited ||= !!ps.limited;
      for(const [x,y]of ps){const a=sx(x),b=sy(y);if(y===null||!Number.isFinite(b)||Math.abs(a)>1e7||Math.abs(b)>1e7){open=false;gaps++;continue;}path+=(open?'L':'M')+a.toFixed(2)+' '+b.toFixed(2);open=true;}
      const dash=lineStyle(index);
      svg+=`<path d="${path}" stroke="${colors[s.tone]}" stroke-width="${index?2:2.8}" stroke-linecap="round" stroke-linejoin="round"${dash?' stroke-dasharray="'+dash+'"':''} fill="none"><title>${esc(s.label)}</title></path>`;
      // Key-point markers represent actual sampled values only: never fill a gap
      // or infer extrema that the underlying series does not contain.
      if(s.keyPoints?.length)for(const x of s.keyPoints.slice(0,W<420?3:6)){
        const hit=ps.find(point=>Object.is(point[0],x)||point[0]===x);
        if(!hit||!Number.isFinite(hit[1])||hit[1]<spec.y.min||hit[1]>spec.y.max)continue;
        svg+=`<circle data-chart-key-point="true" cx="${sx(x).toFixed(2)}" cy="${sy(hit[1]).toFixed(2)}" r="3.6" fill="var(--vie-bg,#fff)" stroke="${colors[s.tone]}" stroke-width="1.8"><title>${esc(s.label)} · x ${concise(x)} · y ${concise(hit[1])}</title></circle>`;
      }
    }
    svg+=`</g><path d="M${L} ${T}V${T+h}H${L+w}" class="vie-general-chart-axis"/><text x="${L+w/2}" y="${H-8}" style="font-size:12px;font-weight:600;fill:var(--vie-ink,#273447)" text-anchor="middle">${esc(spec.x.label)}</text><text x="16" y="${T+h/2}" style="font-size:12px;font-weight:600;fill:var(--vie-ink,#273447)" text-anchor="middle" transform="rotate(-90 16 ${T+h/2})">${esc(spec.y.label)}</text></svg>`;
    root.querySelector('[data-chart-plot]').innerHTML=svg;
    for(const c of visibleControls){root.querySelector(`[data-chart-value="${c.key}"]`).textContent=c.kind==='toggle'?(values[c.key]===1?'开':'关'):c.kind==='select'?(c.options.find(o=>o.value===values[c.key])?.label??concise(values[c.key])):concise(values[c.key])+(c.unit?' '+c.unit:'');for(const el of root.querySelectorAll(`[data-chart-key="${c.key}"],[data-chart-number="${c.key}"]`)){if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(Number(el.value)===values[c.key]));else if(el.type==='checkbox')el.checked=values[c.key]===1;else if(el!==root.ownerDocument.activeElement)el.value=values[c.key];updateRangePresentation(el);}}
    root.querySelector('[data-chart-error]').textContent=limited?'采样分辨率已达上限，请缩小横轴范围查看细节。':gaps?'定义域之外的部分未绘制。':'';
  }
  const commit=(key,value)=>{try{const next=validateChartState(spec,{...values,[key]:value});options.onChange?.({...next});values=next;schedule();}catch(error){root.querySelector('[data-chart-error]').textContent=error.message;}};
  const inputEvent=e=>{const target=e.target,key=target.dataset.chartKey;if(!key||target.tagName==='BUTTON'||target.type==='number')return;commit(key,target.type==='checkbox'?(target.checked?1:0):Number(target.value));};
  const numberEvent=e=>{const el=e.target,key=el.dataset.chartNumber??el.dataset.chartKey;if(el.type!=='number'||!key)return;if(el.value!==''&&el.validity.valid)commit(key,Number(el.value));else el.value=values[key];};
  const numberKey=e=>{const el=e.target,key=el.dataset.chartNumber??el.dataset.chartKey;if(el.type!=='number'||!key)return;if(e.key==='Enter'){e.preventDefault();numberEvent(e);el.blur();}else if(e.key==='Escape'){e.preventDefault();el.value=values[key];el.blur();}};
  const click=e=>{const choice=e.target.closest('button[data-chart-key]');if(choice){commit(choice.dataset.chartKey,Number(choice.value));return;}if(!e.target.closest('[data-chart-reset]'))return;const next=validateChartState(spec,{...values,...Object.fromEntries(visibleControls.map(c=>[c.key,c.value]))});options.onChange?.({...next});values=next;draw();};
  root.addEventListener('input',inputEvent);root.addEventListener('change',numberEvent);root.addEventListener('focusout',numberEvent);root.addEventListener('keydown',numberKey);root.addEventListener('click',click);const resize=new ResizeObserver(schedule);resize.observe(root);draw();
  return {snapshot:()=>({...values}),update(value){const next=validateChartState(spec,value);if(JSON.stringify(next)===JSON.stringify(values))return;values=next;schedule();},dispose(){disposed=true;root.ownerDocument.defaultView.cancelAnimationFrame(scheduled);resize.disconnect();root.removeEventListener('input',inputEvent);root.removeEventListener('change',numberEvent);root.removeEventListener('focusout',numberEvent);root.removeEventListener('keydown',numberKey);root.removeEventListener('click',click);root.replaceChildren();}};

}
