/** Measured-budget multiline labels, with full text retained in aria/detail. */
function wrappedText(x,y,label,width,fontSize=13,maxLines=3,extra=''){
  const lines=[];let line='',units=0;const capacity=Math.max(3,(width-16)/fontSize);
  for(const char of Array.from(label)){const size=/[\u2e80-\uffff]/u.test(char)?1:.58;if(units+size>capacity&&line){lines.push(line);line='';units=0;}line+=char;units+=size;}
  if(line)lines.push(line);
  if(lines.length>maxLines){lines.length=maxLines;lines[maxLines-1]=lines[maxLines-1].slice(0,-1)+'…';}
  const step=fontSize*1.23,top=y-(lines.length-1)*step/2;
  return `<text font-size="${fontSize}" text-anchor="middle" ${extra}>${lines.map((value,i)=>`<tspan x="${x}" y="${(top+i*step).toFixed(2)}">${esc(value)}</tspan>`).join('')}</text>`;
}
/** A colour is a label attribute only when stated, never a guess about status. */
const flowHues={红:'#dc4444',绿:'#129856',黄:'#e1a600',蓝:'#327bdc',橙:'#e37526',紫:'#8852c7',red:'#dc4444',green:'#129856',yellow:'#e1a600',blue:'#327bdc',orange:'#e37526',purple:'#8852c7'};
function flowHue(node,nodes){
  if(node.role&&node.role!=='default')return null;
  const match=node.label.trim().toLowerCase().match(/^(red\b|green\b|yellow\b|blue\b|orange\b|purple\b|[红绿黄蓝橙紫])(.)?/u);
  if(!match)return null;
  const [,name,suffix]=match;
  // A shared noun distinguishes parallel colour names from unrelated words.
  if(name.length===1&&suffix&&!/[色\s\d，：、:]/u.test(suffix)&&!nodes.some(n=>n!==node&&n.label[0]!==name&&flowHues[n.label[0]]&&n.label[1]===suffix))return null;
  return flowHues[name];
}
const flowCharWidth=ch=>/\s/u.test(ch)?.35:/[il.,'|!]/u.test(ch)?.38:/[0-9a-z]/u.test(ch)?.66:/[A-Z]/u.test(ch)?.85:1.05;
function flowLines(label,width,size){
  const lines=[];let line='',used=0;
  for(const ch of label??''){
    const w=flowCharWidth(ch)*size;
    if(line&&used+w>width){lines.push(line);line='';used=0;}
    line+=ch;used+=w;
  }
  if(line)lines.push(line);
  return lines;
}
function flowText(lines,x,y,size,attrs){
  const top=y-(lines.length-1)*size*.65+size*.34;
  return `<text font-size="${size}" text-anchor="middle" ${attrs}>${lines.map((s,i)=>`<tspan x="${x}" y="${(top+i*size*1.3).toFixed(2)}">${esc(s)}</tspan>`).join('')}</text>`;
}
/** Consecutive ranks share a gap. Non-adjacent edges get exterior lanes with
 * their own label space, so an arrow never doubles back through a node. */
function flowSVG(spec,selected,compact=false){
  const {rows,ranks}=layoutFlow(spec),columns=Math.max(...rows.map(r=>r.length));
  const links=spec.edges.map((e,i)=>({...e,i,fromRank:ranks[e.from],toRank:ranks[e.to]}));
  const outside=links.filter(e=>e.toRank!==e.fromRank+1),inside=links.filter(e=>e.toRank===e.fromRank+1);
  const font=compact?12:14,small=12,step=16,margin=compact?8:14;
  const gaps=rows.slice(1).map((_,r)=>Math.max(34,...inside.filter(e=>e.fromRank===r).map(e=>Math.min(140,Math.ceil(Array.from(e.label??'').reduce((sum,ch)=>sum+flowCharWidth(ch)*small,0))+20))));
  const gapTotal=gaps.reduce((a,b)=>a+b,0);
  const horizontal=!compact&&spec.layout!=='vertical'&&columns===1&&
    (spec.layout==='horizontal'||rows.length<=4&&gapTotal+rows.length*108<=620);
  const railSpace=horizontal||!outside.length?0:20+12*(outside.length-1);
  const W=horizontal?Math.max(640,rows.length*108+gapTotal+margin*2):Math.max(compact?256:640,columns*(compact?86:156)+railSpace+margin*2);
  const content=W-railSpace-margin*2,locations=new Map(),tones=new Map();
  const cardWidth=horizontal?Math.min(154,(content-gapTotal)/rows.length):0;
  let x=(W-cardWidth*rows.length-gapTotal)/2;
  rows.forEach((row,r)=>row.forEach((id,i)=>{
    const space=content/row.length,w=horizontal?cardWidth:Math.min(space-(row.length>1?10:0),row.length===1?(compact?194:258):192);
    const node=spec.nodes.find(n=>n.id===id),hue=flowHue(node,spec.nodes);
    const lines=flowLines(node.label,w-(hue?36:16),font);
    locations.set(id,{cx:horizontal?x+w/2:margin+space*(i+.5),w,lines,hue,height:Math.max(compact?46:54,Math.ceil(lines.length*font*1.3)+20)});
    tones.set(id,row.length>1?['primary','secondary','accent'][i%3]:'muted');
    if(horizontal)x+=w+(gaps[r]??0);
  }));
  let y=margin;
  if(horizontal){
    const h=Math.max(...Array.from(locations.values(),a=>a.height),...inside.map(e=>flowLines(e.label,gaps[e.fromRank]-12,small).length*step*2+16));
    for(const a of locations.values()){a.y=y;a.h=h;}
    y+=h;
    for(const e of outside){
      e.lines=flowLines(e.label,W-2*margin,small);e.rail=y+24;e.ly=e.rail+15;e.lx=W/2;
      y=e.rail+e.lines.length*step+6;
    }
  }else{
    for(const [r,row] of rows.entries()){
      // Enter a multi-column destination from above, clear of all siblings.
      for(const e of outside.filter(e=>e.toRank===r&&row.length>1)){e.entry=y+4;y+=18;}
      const h=Math.max(...row.map(id=>locations.get(id).height));
      for(const id of row){const a=locations.get(id);a.y=y;a.h=h;}
      y+=h;
      for(const e of outside.filter(e=>e.fromRank===r)){
        const a=locations.get(e.from);
        e.lines=flowLines(e.label,content-16,small);e.lx=margin+content/2;
        e.rail=y+16;e.ly=e.rail+8+e.lines.length*step/2;
        y=e.rail+e.lines.length*step+12;
      }
      if(r===rows.length-1)continue;
      const lanes=[];
      for(const e of inside.filter(e=>e.fromRank===r)){
        const a=locations.get(e.from),b=locations.get(e.to);
        const width=content/Math.max(row.length,rows[r+1].length);
        e.lx=row.length>rows[r+1].length?a.cx:b.cx;
        e.lines=flowLines(e.label,width-12,small);
        let lane=lanes.find(l=>l.every(other=>Math.abs(other.lx-e.lx)>=width-1));
        if(!lane){lane=[];lanes.push(lane);}
        lane.push(e);
      }
      y+=12;
      for(const lane of lanes){
        const h=Math.max(12,...lane.map(e=>e.lines.length*step+4));
        for(const e of lane)e.ly=y+h/2;
        y+=h;
      }
      y+=14;
    }
  }
  const H=y+margin,labels=[];
  const edges=links.map(e=>{
    const a=locations.get(e.from),b=locations.get(e.to),ay=a.y+a.h/2,by=b.y+b.h/2,outer=outside.indexOf(e);
    let path,tx,ty,angle;
    if(outer>=0){
      if(horizontal){
        tx=b.cx-(e.from===e.to?18:0);ty=b.y+b.h;angle=-90;
        path=`M${a.cx+(e.from===e.to?18:0)} ${ty}V${e.rail}H${tx}V${ty}`;
        e.ly+=(e.lines.length-1)*step/2;
      }else{
        const rail=W-margin-outer*12;
        path=`M${a.cx+a.w*.25} ${a.y+a.h}V${e.rail}H${rail}`;
        if(e.entry!==undefined){
          tx=b.cx+b.w*.25;ty=b.y;angle=90;path+=`V${e.entry}H${tx}V${ty}`;
        }else{
          tx=b.cx+b.w/2;ty=by;angle=180;path+=`V${ty}H${tx}`;
        }
      }
    }else if(horizontal){
      const start=a.cx+a.w/2;tx=b.cx-b.w/2;ty=ay;angle=0;
      e.lines=flowLines(e.label,tx-start-12,small);e.lx=(start+tx)/2;e.ly=ay-8-e.lines.length*step/2;
      path=`M${start} ${ay}H${tx}`;
    }else{
      tx=b.cx;ty=b.y;angle=90;
      const start=a.y+a.h,bend=rows[e.fromRank].length>rows[e.toRank].length?ty-11:start+10;
      path=`M${a.cx} ${start}V${bend}H${tx}V${ty}`;
    }
    if(e.label)labels.push(`<g class="vie-flow-edge-label" data-vie-edge-label="${e.i}"><title>${esc(e.label)}</title>${flowText(e.lines,e.lx,e.ly,small,'fill="var(--vie-ink,#35435a)" stroke="var(--vie-bg,#fff)" stroke-width="5" paint-order="stroke" stroke-linejoin="round"')}</g>`);
    // Inline arrowheads also work when another SVG with the same defs is hidden.
    const arrow=e.kind==='line'?'':`<path class="vie-flow-arrow" d="M-9 -4L0 0L-9 4Z" transform="translate(${tx} ${ty}) rotate(${angle})" fill="currentColor"/>`;
    return `<g color="var(--vie-muted,#788698)"><path data-vie-flow-edge="${e.i}" ${e.from===e.to?'data-vie-self-loop="true"':''} ${outer>=0?'data-vie-outer-edge="true"':''} d="${path}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><title>${esc(e.label??'')}</title></path>${arrow}</g>`;
  }).join('');
  const cards=spec.nodes.map(n=>{
    const a=locations.get(n.id),active=n.id===selected;
    const tone=n.role&&n.role!=='default'?roleTone[n.role]:tones.get(n.id);
    const ink=a.hue??color(tone),tinted=tone!=='muted'||!!a.hue;
    const fill=a.hue?`color-mix(in srgb,${ink} 10%,var(--vie-bg,#fff))`:bg(tone);
    const stroke=active?ink:tinted?`color-mix(in srgb,${ink} 55%,var(--vie-bg,#fff))`:'var(--vie-stroke,#dce2eb)';
    const dot=a.hue?`<circle cx="${a.cx-a.w/2+15}" cy="${a.y+a.h/2}" r="5" fill="${ink}"/>`:'';
    return `<g data-vie-item="${esc(n.id)}" data-vie-flow-rank="${ranks[n.id]}" tabindex="0" role="button" aria-pressed="${active}" aria-label="${esc(n.label)}" class="vie-svg-item${active?' is-active':''}"><title>${esc(n.label)}</title><rect x="${a.cx-a.w/2}" y="${a.y}" width="${a.w}" height="${a.h}" rx="11" fill="${fill}" stroke="${stroke}" stroke-width="${active?2:1.2}"/>${dot}${flowText(a.lines,a.cx+(a.hue?8:0),a.y+a.h/2,font,'font-weight="600" fill="var(--vie-ink,#35435a)"')}</g>`;
  }).join('');
  const minWidth=columns>1||W>640?` style="min-width:${W}px"`:' style="min-width:0!important"';
  return svgOpen(W,H,spec.title).replace('class="vie-visual-svg"',`class="vie-visual-svg vie-flow-svg ${compact?'vie-visual-mobile-svg':'vie-visual-desktop-svg'}"${minWidth}`)+edges+labels.join('')+cards+'</svg>';
}

function flowMarkup(spec,selected,input){
  const state=validateFlowState(spec,input),current=spec.nodes.find(n=>n.id===state.history.at(-1)),nodes=new Map(spec.nodes.map(n=>[n.id,n]));
  const navigable=state.presentation==='guided'||spec.presentation==='guided'||spec.nodes.some(n=>spec.edges.filter(e=>e.from===n.id).length>1);
  const mode=!navigable?'':`<div class="vie-flow-modes" role="group" aria-label="流程图阅读方式"><button type="button" data-vie-flow-action="overview" aria-pressed="${state.presentation==='overview'}">全景总览</button><button type="button" data-vie-flow-action="guided" aria-pressed="${state.presentation==='guided'}">逐步引导</button></div>`;
  const head=`<header class="vie-flow-heading"><div><strong>${esc(spec.title)}</strong>${spec.subtitle?`<p>${esc(spec.subtitle)}</p>`:''}</div>${mode}</header>`;
  if(state.presentation==='overview'){
    const tree=wideFlowTree(spec);
    const found=nodes.get(selected),info=found?`<aside class="vie-flow-detail" role="status"><strong>${esc(found.label)}</strong><span>${esc(found.detail??'已选中此节点；连线表示声明的关系。')}</span></aside>`:'<p class="vie-visual-hint">点击节点查看说明</p>';
    return `<section class="vie-visual-panel vie-flow-panel" data-vie-visual="Flow" data-vie-flow-presentation="overview">${head}<div class="vie-visual-content vie-flow-scroll" tabindex="0" aria-label="流程图；宽图可横向滚动查看">${tree?flowTreeMarkup(spec,selected,tree):flowSVG(spec,selected)+flowSVG(spec,selected,true)}</div>${info}</section>`;
  }
  const outgoing=spec.edges.filter(e=>e.from===current.id),choice=state.choice??(outgoing.length===1?outgoing[0].to:undefined),target=nodes.get(choice),finished=outgoing.length===0,limited=state.history.length>=64;
  const history=`<nav class="vie-flow-rail" aria-label="已走过的流程路径">${state.history.map((id,i)=>`<button type="button" data-vie-flow-action="seek" data-vie-flow-index="${i}" ${i===state.history.length-1?'aria-current="step"':''}><span>${i+1}</span><span>${esc(nodes.get(id).label)}</span></button>`).join('')}</nav>`;
  const roots=layoutFlow(spec).roots,rootChoices=roots.length>1&&state.history.length===1?`<div class="vie-flow-roots" role="group" aria-label="选择流程起点">${roots.map(id=>`<button type="button" data-vie-flow-action="root" data-vie-flow-target="${esc(id)}" aria-pressed="${id===current.id}">${esc(nodes.get(id).label)}</button>`).join('')}</div>`:'';
  const options=outgoing.length?`<div class="vie-flow-choices" role="group" aria-label="选择下一条路径">${outgoing.map((edge,i)=>`<button type="button" data-vie-flow-action="choice" data-vie-flow-target="${esc(edge.to)}" aria-pressed="${choice===edge.to}"><span><strong>${esc(edge.label||nodes.get(edge.to).label)}</strong>${edge.label?`<small>${esc(nodes.get(edge.to).label)}</small>`:''}</span><span class="vie-flow-choice-mark" aria-hidden="true">${choice===edge.to?'✓':'→'}</span></button>`).join('')}</div>`:'';
  const preview=target?`<div class="vie-flow-result" aria-live="polite"><strong>下一步：${esc(target.label)}</strong>${target.detail?`<p>${esc(target.detail)}</p>`:''}</div>`:'';
  return `<section class="vie-visual-panel vie-flow-panel" data-vie-visual="Flow" data-vie-flow-presentation="guided">${head}<div class="vie-flow-guided">${history}<div class="vie-flow-work">${rootChoices}<h3 data-vie-flow-current tabindex="-1">${esc(current.label)}</h3>${current.detail?`<p class="vie-flow-description">${esc(current.detail)}</p>`:''}${options}${preview}${finished?'<p class="vie-flow-terminal" role="status">当前路径已到终点，可返回查看其他分支。</p>':''}${limited&&!finished?'<p class="vie-flow-terminal" role="status">已记录 64 步，请重新开始查看；没有自动跳过循环。</p>':''}<footer class="vie-flow-footer"><span>已查看 ${state.history.length} 个节点</span><div><button type="button" data-vie-flow-action="back" ${state.history.length<2?'disabled':''}>上一步</button>${finished||limited?'<button type="button" data-vie-flow-action="restart">重新开始</button>':`<button type="button" class="vie-flow-next" data-vie-flow-action="next" ${!choice?'disabled':''}>下一步 →</button>`}</div></footer></div></div></section>`;
}
/** CSS tree connections follow parent groups; conditions live inside their own node card. */
function flowTreeMarkup(spec,selected,tree){
  const nodes=new Map(spec.nodes.map(n=>[n.id,n]));
  const draw=(id,incoming,depth,tone='primary')=>{
    const node=nodes.get(id),children=tree.children.get(id),split=depth===0&&children.length>1&&children.length<=3,hasCondition=!!incoming?.label,different=hasCondition&&incoming.label!==node.label;
    const condition=different?`<span class="vie-flow-tree-condition" data-vie-flow-condition>${esc(incoming.label)}</span>`:'';
    const childList=children.length?`<ul class="vie-flow-tree-children ${split?'is-split':'is-stack'}" style="--vie-flow-columns:${children.length}">${children.map((e,i)=>draw(e.to,e,depth+1,depth===0?['primary','secondary','accent'][i%3]:tone)).join('')}</ul>`:'';
    return `<li class="vie-flow-tree-node${depth===0?' is-root':''}${split?' has-split':''}" data-vie-flow-node="${esc(id)}" ${incoming?`data-vie-flow-edge="${incoming.index}" data-vie-flow-parent="${esc(incoming.from)}"`:''} style="--vie-flow-branch:${color(tone)}"><button type="button" data-vie-item="${esc(id)}" class="vie-flow-tree-card" aria-pressed="${id===selected}" aria-label="${esc(node.label)}">${condition}<strong ${hasCondition&&!different?'data-vie-flow-condition':''}>${esc(node.label)}</strong></button>${childList}</li>`;
  };
  return `<div class="vie-flow-tree" role="group" aria-label="按父分支分组的完整流程"><ul class="vie-flow-tree-roots">${tree.roots.map(id=>draw(id,null,0)).join('')}</ul></div>`;
}
