/** Shared presentation controls; content remains authored by the model. */
function installFigureUI(api){
 const rootOf=value=>{const root=typeof value==='string'?document.querySelector(value):value??document.getElementById('vie-root');if(!root?.append)throw Error('VIE.ui: root not found');return root;};
 const itemsOf=(items,max)=>{if(!Array.isArray(items)||!items.length||items.length>max)throw Error('VIE.ui: invalid item count');const ids=new Set();for(const item of items){if(!item||typeof item.id!=='string'||!item.id||item.id.length>80||ids.has(item.id))throw Error('VIE.ui: item IDs must be unique');ids.add(item.id);}return items;};
 const text=value=>String(value??'').slice(0,160);
 api.ui={
  panel({root,controls,items,commit,note}){
   const element=document.createElement('div'),slots=[],updates=[];
   element.className='vie-live-panel';rootOf(root).append(element);
   const add=(parent,tag,caption,cls)=>{
    const el=document.createElement(tag);if(cls)el.className=cls;
    if(caption!==undefined)el.textContent=text(caption);parent.append(el);return el;
   };
   const source=controls.find(c=>c.key===commit?.value),selector=controls.find(c=>c.key===commit?.by);
   const defaults=()=>Object.fromEntries(controls.map(c=>[c.key,c.value]));
   const initial=()=>selector?.options.map(()=>commit.initial??null)??[];
   let state=defaults(),applied=initial(),seq=0;
   const selected=()=>selector.options.findIndex(o=>o.value===state[selector.key]);
   const format=item=>{
    const n=Number((state[item.key]+(item.offset??0)).toPrecision(13));
    if(!item.format)return String(n);
    const [base,width]=item.format.split(':');
    return (n<0?'-':'')+(base==='hex'?'0x':'0b')+Math.abs(n).toString(base==='hex'?16:2).toUpperCase().padStart(Number(width)||1,'0');
   };
   const cards=add(element,'dl',undefined,'vie-sdk-readouts');
   for(const item of items){
    const row=add(cards,'div');add(row,'dt',item.label);
    const line=add(row,'dd'),output=add(line,'span',undefined,'vie-sdk-readout-value');
    if(item.unit)add(line,'small',' '+item.unit);
    updates.push(()=>{output.textContent=format(item)});
   }
   if(selector){
    const targets=add(element,'div',undefined,'vie-live-targets');
    targets.setAttribute('aria-live','polite');
    for(const opt of selector.options){
      const slot=add(targets,'div');add(slot,'span',opt.label);
      slots.push(add(slot,'strong'));
    }
   }
   const render=()=>{
    for(const update of updates)update();
    slots.forEach((slot,i)=>{
     slot.parentNode.dataset.selected=String(i===selected());
     slot.textContent=applied[i]==null?'—':String(applied[i])+(source.unit?' '+source.unit:'');
    });
   };
   const save=()=>{render();api.setState({...api.state,panel:{seq:++seq,values:{...state},applied:[...applied]}})};
   for(const c of controls){
    const box=add(element,'div',undefined,'vie-live-input');
    const heading=add(box,'div'),title=add(heading,'span',c.label);
    const options=c.options??(c.kind==='toggle'?[{value:0,label:'关'},{value:1,label:'开'}]:null);
    if(options){
     const group=add(box,'div',undefined,'vie-live-options');group.setAttribute('role','group');group.setAttribute('aria-label',title.textContent);
     for(const option of options){
      const button=add(group,'button',option.label);button.type='button';
      button.onclick=()=>{state[c.key]=option.value;save()};
      updates.push(()=>button.setAttribute('aria-pressed',String(state[c.key]===option.value)));
     }
    }else{
     const number=c.kind==='number';
     const input=add(box,'input');input.type=number?'number':'range';input.setAttribute('aria-label',title.textContent);
     for(const attr of ['min','max','step'])input[attr]=String(c[attr]);
     const output=add(heading,'output');
     updates.push(()=>{input.value=String(state[c.key]);output.textContent=String(state[c.key])+(c.unit?' '+c.unit:'')});
     input.addEventListener(number?'change':'input',()=>{
      if(!input.value||!input.validity.valid||!Number.isFinite(input.valueAsNumber)){render();return}
      state[c.key]=input.valueAsNumber;save();
     });
    }
   }
   const actions=add(element,'div',undefined,'vie-live-options');
   if(commit){
    const apply=add(actions,'button',commit.label);apply.type='button';apply.dataset.vieButton='primary';
    apply.onclick=()=>{applied[selected()]=state[commit.value];save()};
   }
   const reset=add(actions,'button','复位');reset.type='button';
   reset.onclick=()=>{state=defaults();applied=initial();save()};
   if(note)add(element,'small',note);
   const valid=(c,v)=>Number.isFinite(v)&&v>=c.min&&v<=c.max&&(!c.options||c.options.some(o=>o.value===v))&&Math.abs((v-c.min)/c.step-Math.round((v-c.min)/c.step))<1e-6;
   const restore=()=>{
    const prior=api.state.panel;
    if(!prior||!Number.isSafeInteger(prior.seq)||prior.seq<=seq||!controls.every(c=>valid(c,prior.values?.[c.key]))||
       !Array.isArray(prior.applied)||prior.applied.length!==slots.length||!prior.applied.every(v=>v===null||valid(source,v)))return;
    seq=prior.seq;state={...prior.values};applied=[...prior.applied];render();
   };
   render();restore();
   const stop=api.onState(restore,{immediate:false});
   return {element,dispose:api.onDispose(()=>{stop();element.remove()})};
  },
  toolbar(options={}){
   const items=itemsOf(options.items,16),root=rootOf(options.root),element=document.createElement('div'),buttons=new Map();let disposed=false;
   element.className='vie-sdk-toolbar';element.setAttribute('role','group');element.setAttribute('aria-label',text(options.label??'图形操作'));
   const set=(id,patch={})=>{const row=buttons.get(id);if(!row)throw Error('VIE.ui.toolbar: unknown item');if(patch.variant!==undefined){row.button.dataset.vieButton=['primary','secondary','ghost'].includes(patch.variant)?patch.variant:'secondary';}if(patch.label!==undefined)row.button.textContent=text(patch.label);if(patch.disabled!==undefined)row.button.disabled=!!patch.disabled;if(patch.pressed!==undefined)row.button.setAttribute('aria-pressed',String(!!patch.pressed));};
   for(const item of items){if(typeof item.onClick!=='function')throw Error('VIE.ui.toolbar: onClick required');const button=document.createElement('button');button.type='button';button.dataset.vieAction=item.id;buttons.set(item.id,{button,item});set(item.id,{label:item.label??item.id,variant:item.variant??'secondary',disabled:item.disabled,pressed:item.pressed});button.addEventListener('click',()=>{if(!disposed&&!button.disabled)try{item.onClick(api.state);}catch(error){api.reportError(error);}});element.append(button);}
   root.append(element);const dispose=api.onDispose(()=>{disposed=true;buttons.clear();element.remove();});return {element,set,dispose};
  },
  readouts(options={}){
   const items=itemsOf(options.items,24),root=rootOf(options.root),element=document.createElement('dl'),rows=new Map();let disposed=false;
   element.className='vie-sdk-readouts';element.setAttribute('aria-label',text(options.label??'当前读数'));
   const set=(id,patch={})=>{
    const row=rows.get(id);if(!row)throw Error('VIE.ui.readouts: unknown item');row.config={...row.config,...patch};
    row.label.textContent=text(row.config.label??id);
    const value=typeof row.config.value==='function'?row.config.value(api.state):row.config.value;
    row.number.textContent=text(value??'—');
    row.unit.textContent=row.config.unit?' '+text(row.config.unit):'';row.unit.hidden=!row.config.unit;
    if(row.config.primary===true)row.wrap.dataset.vieTone='primary';else delete row.wrap.dataset.vieTone;
   };
   for(const item of items){
    const wrap=document.createElement('div'),label=document.createElement('dt'),value=document.createElement('dd');
    const number=document.createElement('span'),unit=document.createElement('small');
    number.className='vie-sdk-readout-value';unit.className='vie-sdk-readout-unit';
    value.append(number,unit);wrap.append(label,value);element.append(wrap);rows.set(item.id,{config:{...item},label,number,unit,wrap});
   }
   const draw=()=>{if(disposed)return;try{for(const id of rows.keys())set(id);}catch(error){api.reportError(error);}};
   root.append(element);draw();const stop=api.onState(draw,{immediate:false});const dispose=api.onDispose(()=>{disposed=true;stop();rows.clear();element.remove();});return {element,set,dispose};
  }
 };
}
