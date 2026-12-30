/** Cross-domain data graphics: the engine owns layout, labels and theme. */
function graphicPercentUnit(input){
  const unit=(input.unit??'').normalize('NFKC').trim();
  if(unit)return /^(?:%|百分比|百分数|percent(?:age)?s?|pct|(?:百分比|百分数|占比|比例|percent(?:age)?)\s*\(\s*%\s*\)|\(\s*%\s*\))$/i.test(unit);
  return /(?:\(\s*(?:%|百分比|百分数)\s*\)|\[\s*%\s*\]|单位\s*[:：]\s*%)$/.test((input.title??'').normalize('NFKC').trim());
}
function graphicPercentTotal(items){return Number(items.reduce((sum,item)=>sum+item.value,0).toPrecision(15));}
function graphicPercentTolerance(items){
  // A JSON number may lose trailing zeroes, so allow its displayed precision,
  // but cap accumulated rounding at half a percentage point.
  return Math.min(0.5,items.reduce((sum,{value})=>{const [digits,e='0']=String(value).split('e');const places=Math.max(0,(digits.split('.')[1]?.length??0)-Number(e));return sum+0.5*10**-places;},0));
}
function semanticGraphic(input){
  if(input?.kind==='panel')return semanticPanel(input);
  if(input&&['comparison','status'].includes(input.kind))return semanticDataGraphic(input);
  if(!input||Object.keys(input).some(k=>!['type','kind','title','items','unit'].includes(k)))throw Error('Unknown graphic field');
  if(!['bars','donut','vectors'].includes(input.kind)||!Array.isArray(input.items)||input.items.length<1||input.items.length>12)throw Error('Graphic needs bars/donut/vectors and 1–12 items');
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const title=input.title??'图解',unit=input.unit??'';if(typeof title!=='string'||title.length>100||typeof unit!=='string'||unit.length>20)throw Error('Invalid graphic title/unit');
  const tones=['primary','secondary','accent','warning','muted'];
  const items=input.items.map((x,i)=>{if(!x||Object.keys(x).some(k=>!['label','value','x','y','tone'].includes(k))||typeof x.label!=='string'||!x.label.trim()||x.label.length>80||x.tone!==undefined&&!tones.includes(x.tone))throw Error('Invalid graphic item');const keys=input.kind==='vectors'?['x','y']:['value'];for(const k of keys)if(typeof x[k]!=='number'||!Number.isFinite(x[k])||Math.abs(x[k])>1e9)throw Error('Graphic requires bounded numeric values');if(input.kind!=='vectors'&&x.value<0)throw Error('Use nonnegative graphic values');return {...x,tone:x.tone??tones[i%tones.length]};});
  const tone=x=>'var(--vie-'+x.tone+')',num=x=>Number(x.toPrecision(5)).toString(),total=items.reduce((s,x)=>s+(x.value??0),0),max=Math.max(1,...items.map(x=>x.value??Math.hypot(x.x,x.y)));
  let graphic='';
  if(input.kind==='bars')graphic='<div class="graphic-bars">'+items.map(x=>`<div class="graphic-item"><div class="graphic-line"><span>${esc(x.label)}</span><strong>${num(x.value)} ${esc(unit)}</strong></div><div class="graphic-track"><div style="width:${100*x.value/max}%;background:${tone(x)}"></div></div></div>`).join('')+'</div>';
  else if(input.kind==='donut'){
    if(/^(?:百分点|percentage\s*points?|p\.?p\.?)$/i.test(unit.normalize('NFKC').trim())||!unit.trim()&&/\(\s*百分点\s*\)$/.test(title.normalize('NFKC').trim()))throw Error('Percentage points measure differences, not parts of a whole; use bars or a signed chart instead of a donut.');
    const percent=graphicPercentUnit(input),percentTotal=percent?graphicPercentTotal(items):0;
    // A declared percentage is already a share of its stated denominator.
    // Allow only a small rounding discrepancy; never make unknown categories up.
    if(percent&&(items.some(x=>x.value>100)||Math.abs(percentTotal-100)>graphicPercentTolerance(items)+1e-12))throw Error(`Percentage donut totals ${percentTotal}%: provide a complete same-denominator composition (100%, allowing rounding at the given precision, capped at 0.5 percentage points). For partial shares or rates use bars/table; do not normalize or invent a remainder.`);
    if(total<=0)throw Error('Donut total must be positive');let start=0;const slices=items.map((x,i)=>{const end=i===items.length-1?100:start+100*x.value/total,s=`${tone(x)} ${start}% ${end}%`;start=end;return s;});
    graphic=`<div class="graphic-split"><div class="graphic-donut" role="img" aria-label="${esc(title)}" style="background:conic-gradient(${slices.join(',')})"><div><strong>${percent?percentTotal:num(total)}</strong><span>${percent?'%':esc(unit)}</span></div></div><div class="graphic-list">${items.map(x=>`<div class="graphic-line"><span><i style="background:${tone(x)}"></i>${esc(x.label)}</span><strong>${percent?`${x.value}%`:`${num(x.value)} <small>${(100*x.value/total).toFixed(1)}%</small>`}</strong></div>`).join('')}</div></div>`;
    if(percent&&percentTotal!==100)graphic+=`<small class="graphic-note">提供的比例合计 ${percentTotal}%，接近 100%；扇区按合计闭合，标签保留原值。</small>`;
  }else{
    const scale=145/max;graphic=`<div class="graphic-split"><svg viewBox="0 0 360 360" role="img" aria-label="${esc(title)}"><path d="M20 180H340M180 340V20" stroke="var(--vie-muted)" opacity=".5"/><text x="333" y="173" fill="var(--vie-ink)" font-size="14">x</text><text x="190" y="25" fill="var(--vie-ink)" font-size="14">y</text>${items.map((x,i)=>{const px=180+x.x*scale,py=180-x.y*scale,angle=Math.atan2(-x.y,x.x)*180/Math.PI;return `<g stroke="${tone(x)}" fill="${tone(x)}"><path d="M180 180L${px} ${py}" stroke-width="3"/><path d="M-11 -5L0 0L-11 5Z" transform="translate(${px} ${py}) rotate(${angle})"/></g>`;}).join('')}</svg><div class="graphic-list">${items.map(x=>`<div class="graphic-line"><span><i style="background:${tone(x)}"></i>${esc(x.label)}</span><strong>(${num(x.x)}, ${num(x.y)}) ${esc(unit)}</strong></div>`).join('')}</div></div>`;
  }
  return validateFigureDefinition({title,html:'<div class="graphic">'+graphic+'</div>',height:360,css:'.graphic{font-size:14px;line-height:1.6}.graphic-split{display:grid;grid-template-columns:minmax(180px,1fr) minmax(180px,1.2fr);gap:24px;align-items:center}.graphic-list,.graphic-bars{display:grid;gap:14px}.graphic-line{display:flex;gap:12px;justify-content:space-between;align-items:baseline;flex-wrap:wrap}.graphic-line>span{overflow-wrap:anywhere}.graphic-line strong{font-variant-numeric:tabular-nums}.graphic-line i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:7px}.graphic-line small{color:var(--vie-muted);margin-left:8px}.graphic-track{height:12px;border-radius:6px;background:var(--vie-layer);overflow:hidden;margin-top:5px}.graphic-track>div{height:100%;border-radius:6px}.graphic-donut{width:220px;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;justify-self:center}.graphic-donut>div{width:65%;height:65%;border-radius:50%;background:var(--vie-bg);display:flex;flex-direction:column;justify-content:center;align-items:center}.graphic-donut strong{font-size:25px}.graphic svg{width:100%}@media(max-width:520px){.graphic-split{grid-template-columns:minmax(0,1fr);gap:18px}.graphic-donut{width:min(220px,90%)}}'});
}

/** Declarative local readings and optional per-target commit. Only data is
 * serialized into the sandbox. No expression strings or generated handlers. */
function semanticPanel(input){
  const allowed=(o,fields)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).every(k=>fields.includes(k));
  const label=(x,n)=>typeof x==='string'&&x.trim()&&x.length<=n;
  if(!allowed(input,['type','kind','title','controls','items','commit','note'])||!label(input.title,100)||input.note!==undefined&&!label(input.note,200))throw Error('Panel needs a title, controls and items; optional commit and note');
  if(!Array.isArray(input.controls)||input.controls.length<1||input.controls.length>4)throw Error('Panel needs 1–4 local controls');
  const controls=input.controls.map(validateControlSpec),byKey=new Map(controls.map(c=>[c.key,c]));
  if(byKey.size!==controls.length||controls.some(c=>c.bind||!c.label.trim()))throw Error('Panel controls need unique local keys, labels and no bind');
  const {items,commit,note}=input;
  if(!Array.isArray(items)||items.length<1||items.length>8)throw Error('Panel needs 1–8 readings');
  const used=new Set();
  for(const item of items){
    if(!allowed(item,['label','key','offset','unit','format'])||!label(item.label,64)||!byKey.has(item.key))throw Error('Panel reading needs label and key of a local control');
    if(item.unit!==undefined&&!label(item.unit,16)||item.offset!==undefined&&(!Number.isFinite(item.offset)||Math.abs(item.offset)>1e9))throw Error('Invalid panel unit or numeric offset');
    if(item.format!==undefined){
      const c=byKey.get(item.key);
      if(typeof item.format!=='string'||!/^(hex|bin)(?::(?:[1-9]|[12]\d|3[0-2]))?$/.test(item.format)||![c.min,c.max,c.step,c.value,item.offset??0].every(Number.isSafeInteger))throw Error('Use hex[:width] or bin[:width] with an integer control and offset');
    }
    used.add(item.key);
  }
  if(commit!==undefined){
    if(!allowed(commit,['label','by','value','initial'])||!label(commit.label,48)||byKey.get(commit.by)?.kind!=='select'||!byKey.has(commit.value)||commit.by===commit.value)throw Error('Panel commit needs label, by (a selector key) and value (another control key)');
    if(commit.initial!==undefined){const c=byKey.get(commit.value);assertSliderValue({...c,options:c.options?.map(o=>o.value)},commit.initial,'Panel initial value');}
    used.add(commit.by);used.add(commit.value);
  }
  if(used.size!==controls.length)throw Error('Every panel control must drive a reading or commit');
  const payload=JSON.stringify({root:'#vie-panel',controls,items,commit,note}).replace(/</g,'\\u003c');
  return validateFigureDefinition({title:input.title,height:320,html:'<div id="vie-panel"></div>',js:'VIE.ui.panel('+payload+');'});
}
/** Lightweight, generic state and pair/group comparison cards; no generated JS. */
function semanticDataGraphic(input){
  const allowed=['type','kind','title','items','unit','subtitle','note','metrics'];
  if(Object.keys(input).some(k=>!allowed.includes(k)))throw Error('Unknown data graphic field');
  const isStatus=input.kind==='status',items=input.items;
  const string=(v,max,name)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Invalid '+name);return v;};
  const opt=(v,max,name)=>v===undefined||v===''?'':string(v,max,name);
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const title=string(input.title,100,'title'),unit=opt(input.unit,20,'unit'),subtitle=opt(input.subtitle,120,'subtitle'),note=opt(input.note,200,'note');
  const tones=['primary','secondary','accent','warning','muted','success','danger'];
  const tone=(v,d='muted')=>{if(v!==undefined&&!tones.includes(v))throw Error('Invalid tone');return v??d;};
  const number=(v,name)=>{if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1e9)throw Error('Invalid '+name+'; use a known finite numeric value');return v;};
  if(!Array.isArray(items)||items.length<(isStatus?1:2)||items.length>(isStatus?24:12))throw Error('Invalid data graphic items');
  const clean=items.map(i=>{
    if(!i||typeof i!=='object'||Object.keys(i).some(k=>!(isStatus?['label','status','tone']:['group','label','value','tone']).includes(k)))throw Error('Invalid data graphic item');
    const label=string(i.label,80,'item label');
    if(isStatus)return {label,status:string(i.status,40,'item status'),tone:tone(i.tone)};
    const value=number(i.value,'comparison value');if(value<0)throw Error('Comparison values must be nonnegative; use a signed chart instead');
    return {label,group:string(i.group,80,'comparison group'),value,tone:tone(i.tone)};
  });
  const metrics=input.metrics??[];
  if(!Array.isArray(metrics)||metrics.length>4)throw Error('Use at most four measured metrics');
  const measured=metrics.map(m=>{
    if(!m||typeof m!=='object'||Object.keys(m).some(k=>!['label','value','unit','tone'].includes(k)))throw Error('Invalid metric');
    return {label:string(m.label,80,'metric label'),value:number(m.value,'metric value'),unit:opt(m.unit,20,'metric unit'),tone:tone(m.tone,'primary')};
  });
  let html=subtitle?'<div class="dg-sub">'+esc(subtitle)+'</div>':'';
  if(isStatus){
    html+='<div class="dg-status">'+clean.map(i=>'<div class="dg-cell dg-'+i.tone+'"><strong>'+esc(i.label)+'</strong><span>'+esc(i.status)+'</span></div>').join('')+'</div>';
  }else{
    const byGroup=new Map();clean.forEach(i=>{if(!byGroup.has(i.group))byGroup.set(i.group,[]);byGroup.get(i.group).push(i);});
    const maximum=Math.max(...clean.map(i=>i.value),Number.EPSILON);
    if(unit)html+='<div class="dg-unit">单位：'+esc(unit)+'</div>';
    html+='<div class="dg-groups">'+[...byGroup].map(([group,rows])=>'<section class="dg-group"><strong>'+esc(group)+'</strong>'+rows.map(i=>'<div class="dg-row"><span>'+esc(i.label)+'</span><div class="dg-track"><div class="dg-fill dg-'+i.tone+'" style="width:'+100*i.value/maximum+'%"></div></div><b>'+esc(i.value)+'</b></div>').join('')+'</section>').join('')+'</div>';
  }
  if(measured.length)html+='<div class="dg-metrics">'+measured.map(m=>'<div class="dg-metric"><span>'+esc(m.label)+'</span><strong class="dg-'+m.tone+'">'+esc(m.value)+(m.unit?' '+esc(m.unit):'')+'</strong></div>').join('')+'</div>';
  if(note)html+='<div class="dg-note">'+esc(note)+'</div>';
  return validateFigureDefinition({title,height:280,html:'<div class="dg">'+html+'</div>',css:'.dg{display:grid;gap:12px;font-size:14px;line-height:1.5;color:var(--vie-ink);min-width:0}.dg-sub,.dg-unit,.dg-note{font-size:12px;color:var(--vie-muted);overflow-wrap:anywhere}.dg-primary{--dg-color:var(--vie-primary)}.dg-secondary{--dg-color:var(--vie-secondary)}.dg-accent{--dg-color:var(--vie-accent)}.dg-warning{--dg-color:var(--vie-warning)}.dg-muted{--dg-color:#87919e}.dg-success{--dg-color:#18864b}.dg-danger{--dg-color:#b73a3e}.dg-status{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(112px,100%),1fr));gap:6px}.dg-cell{display:flex;flex-direction:column;gap:2px;min-width:0;overflow-wrap:anywhere;padding:7px 9px;border:1px solid color-mix(in srgb,var(--dg-color) 30%,transparent);border-radius:9px;background:color-mix(in srgb,var(--dg-color) 9%,transparent);color:var(--vie-ink)}.dg-cell span{font-size:11px;color:var(--vie-muted)}.dg-groups{display:grid;gap:9px}.dg-group{display:grid;gap:3px;min-width:0}.dg-group>strong{font-size:14px;overflow-wrap:anywhere}.dg-row{display:grid;grid-template-columns:clamp(48px,20%,112px) minmax(0,1fr) clamp(58px,22%,100px);gap:6px;align-items:center;font-size:13px;min-width:0}.dg-row>span{overflow-wrap:anywhere;max-width:10em;color:var(--vie-muted)}.dg-row>b{font-weight:550;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.dg-track{height:16px;min-width:0}.dg-fill{height:100%;background:var(--dg-color);border-radius:5px}.dg-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(110px,100%),1fr));gap:8px 16px;border-top:1px solid var(--vie-stroke,#e3e5e7);padding-top:12px}.dg-metric{min-width:0;overflow-wrap:anywhere}.dg-metric span{display:block;font-size:12px;color:var(--vie-muted)}.dg-metric strong{font-size:19px;color:var(--dg-color,var(--vie-ink));font-variant-numeric:tabular-nums}.dg-metric strong.dg-primary{color:var(--vie-ink)}.dg-note{margin-top:-3px}@media(max-width:350px){.dg-row{grid-template-columns:clamp(38px,20%,112px) minmax(0,1fr) clamp(50px,22%,100px);font-size:12px}.dg-track{height:14px}.dg-metric strong{font-size:17px}}'});
}
