/** Dedicated conversation target: complete scenes, independent of Chat folding. */
const VIE_GALLERY_TARGET='vie-gallery';
function createVIEGalleryDefinition(){
  const update=(ctx,match)=>{
    const event=match.event,meta=event.data.meta,old=ctx.state;
    const revision=vieResultRevision(meta);
    if(old?.revision>revision)return old;
    const valid=meta.valid===true&&event.data.message?.isError!==true&&typeof meta.source==='string'&&new TextEncoder().encode(meta.source).length<=LIMITS.bytes;
    // Match the chat projection: one successful logical revision is immutable.
    // Retain legacy updates that are anchored by callId alone.
    if(valid&&meta.visualId&&old?.source&&old.revision===revision&&meta.source!==old.source)return old;
    if(!valid)return old?{...old,error:'修订未提交，保留原图。'}:{anchor:event.seq,callId:match.id,title:String(meta.title??'VIE 图解').slice(0,100),source:'',error:'图形参数需要修复。'};
    return {anchor:old?.anchor??event.seq,callId:old?.callId??String(meta.anchorCallId??event.data.message?.source?.callId??match.id),title:String(meta.title??'VIE 图解').slice(0,100),source:meta.source,revision,caption:String(meta.caption??'').slice(0,140)};
  };
  return {kind:'vie-gallery-item',target:VIE_GALLERY_TARGET,
    match(event){const meta=event.data?.meta;if(event.type!=='tool/result'||meta?.kind!=='vie')return null;const id=meta.visualId??meta.anchorCallId??event.data.message?.source?.callId;return typeof id==='string'&&id.length>0&&id.length<=200?{id,role:'start'}:null;},
    start(ctx,match){return update({...ctx,state:undefined},match);},update,publication:()=> 'immediate',
    buildViewNode(ctx){return {key:ctx.key,id:ctx.id,kind:'vie-gallery-item',target:VIE_GALLERY_TARGET,anchorSeq:ctx.state.anchor,location:ctx.start?.location??{kind:'unresolved'},visibility:'visible',data:ctx.state};}
  };
}
function createVIEGalleryViewDefinition(){
  return {target:VIE_GALLERY_TARGET,create(){
    const nodes=new Map();let items=[];
    const snapshot=()=>{items=[...nodes.values()].filter(n=>n.visibility!=='hidden').sort((a,b)=>a.anchorSeq-b.anchorSeq).slice(-32).map(n=>({...n.data,id:n.id}));return items;};
    return {empty:items,replace({nodes:values}){nodes.clear();values.forEach(n=>nodes.set(n.key,n));return snapshot();},apply({upserts}){if(!upserts.length)return items;upserts.forEach(n=>nodes.set(n.key,n));return snapshot();}};
  },isActive:items=>items.length>0};
}
/** The host's conversation.view slot can be wrapped by a non-flex seat.
 * Own the scrollport height without rewriting the host DOM or consuming any
 * wheel event. A measured upper bound covers a clipped intermediate wrapper. */
function fitVIEGalleryViewport(element){
  if(!element?.ownerDocument?.defaultView)return ()=>{};
  const win=element.ownerDocument.defaultView,doc=element.ownerDocument;
  let request=0,disposed=false,previous;
  const refresh=()=>{
    request=0;if(disposed||!element.isConnected||!element.getClientRects().length)return;
    const box=element.getBoundingClientRect();
    if(box.width<=0)return;
    let bottom=win.innerHeight;
    const viewport=win.visualViewport;
    if(viewport)bottom=Math.min(bottom,viewport.offsetTop+viewport.height);
    for(let p=element.parentElement;p&&p!==doc.documentElement;p=p.parentElement){
      const style=win.getComputedStyle(p);
      if(!/^(auto|scroll|hidden|clip)$/.test(style.overflowY))continue;
      const bounds=p.getBoundingClientRect();
      if(bounds.height>0&&p.clientHeight>0)
        bottom=Math.min(bottom,bounds.top+p.clientTop+p.clientHeight-(parseFloat(style.paddingBottom)||0));
    }
    const height=Math.floor(bottom-Math.max(0,box.top));
    // Hidden tabs report zero while switching. Wait for the next observer;
    // do not commit a zero-height scrollport that would never recover.
    if(height>0&&height!==previous){previous=height;element.style.setProperty('--vie-gallery-viewport-height',height+'px');}
  };
  const schedule=()=>{if(!disposed&&!request)request=win.requestAnimationFrame(refresh);};
  const Observer=win.ResizeObserver,observer=Observer?new Observer(schedule):null;
  for(let p=element;p&&p!==doc.documentElement;p=p.parentElement)observer?.observe(p);
  win.addEventListener('resize',schedule,{passive:true});
  win.visualViewport?.addEventListener('resize',schedule,{passive:true});
  win.visualViewport?.addEventListener('scroll',schedule,{passive:true});
  schedule();
  return ()=>{disposed=true;if(request)win.cancelAnimationFrame(request);observer?.disconnect();win.removeEventListener('resize',schedule);win.visualViewport?.removeEventListener('resize',schedule);win.visualViewport?.removeEventListener('scroll',schedule);element.style.removeProperty('--vie-gallery-viewport-height');};
}
function createVIEGallery(React,bridge){
  const View=makeReactView(React,{VIEStream,SceneStore,evaluate,derivedValue,interpolateText,
    assessments:bridge.assessments,getSceneStore:(key,source)=>bridge.getStore(key,source)});
  const empty=[];
  return function VIEGallery(props){
    const items=props.useConversation(value=>value.views.get(VIE_GALLERY_TARGET)??empty);
    const [selected,setSelected]=React.useState(''),gallery=React.useRef(null);
    React.useLayoutEffect(()=>fitVIEGalleryViewport(gallery.current),[]);
    const item=items.find(x=>x.id===selected)??items.at(-1);
    return React.createElement('section',{className:'vie-mobile-gallery','data-vie-gallery':true,ref:gallery,tabIndex:0,role:'region','aria-label':'VIE 图解'},[
      React.createElement('header',{key:'header'},[
        React.createElement('h3',{key:'title'},'VIE 图解'),
        React.createElement('p',{key:'hint'},'选择一张图进行本地交互。完整解释请查看聊天正文。'),
        items.length>0&&React.createElement('label',{key:'selector'},['图解 ',React.createElement('select',{key:'select','aria-label':'选择 VIE 图解',value:item?.id??'',onChange:e=>setSelected(e.target.value)},items.map((x,i)=>React.createElement('option',{key:x.id,value:x.id},(i+1)+' · '+x.title)))])
      ]),
      !item?React.createElement('p',{key:'empty',role:'status'},'本会话尚无 VIE 图解；可先在聊天中生成一张图。'):React.createElement('div',{key:JSON.stringify([props.sessionId,item.id])},[
        item.error&&React.createElement('p',{key:'error',role:'status'},item.error),
        item.source&&React.createElement(View,{key:'view',source:item.source,title:item.title,callId:bridge.sceneKey(props.sessionId,item.callId),inputActions:props.inputActions}),
        item.caption&&React.createElement('p',{key:'caption'},item.caption)
      ])
    ]);
  };
}
