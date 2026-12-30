/** One expand control and accessibility contract for every actual figure dialog. */
function VisualExpandButton({buttonRef,expanded,toggle}){
 const label=expanded?'收起图形':'展开图形';
 const icon=h('svg',{viewBox:'0 0 20 20',width:16,height:16,'aria-hidden':true,fill:'none',stroke:'currentColor',strokeWidth:1.55,strokeLinecap:'round',strokeLinejoin:'round'},h('path',{d:expanded?'M3 8h5V3 M17 12h-5v5':'M3 8V3h5 M17 12v5h-5'}));
 return h('button',{ref:buttonRef,type:'button',className:'vie-context-button vie-reading-expand','aria-expanded':expanded,'aria-label':label,title:label,onClick:toggle},icon);
}

/** Native content acknowledges readiness and visible painting through the same bridge. */
function NativeVisualFrame({title,children,nodeId,store,signature,reading=false,kind=''}){
 const container=React.useRef(null),button=React.useRef(null);
 const [expanded,toggle]=useVisualExpansion(container,button);
 React.useEffect(()=>{
  if(!store||!nodeId)return;
  const element=container.current,doc=element.ownerDocument,win=doc.defaultView,started=win.performance.now(),metrics={},frames=new Set();let ready=false,disposed=false;
  store.setFigureError(nodeId,'');
  const later=fn=>{const id=win.requestAnimationFrame(()=>{frames.delete(id);if(!disposed)fn();});frames.add(id);};
  const paint=()=>{if(!ready||metrics.visibleMs!==undefined||doc.hidden)return;const box=element.getBoundingClientRect();if(box.width&&box.height&&box.bottom>0&&box.top<win.innerHeight&&box.right>0&&box.left<win.innerWidth){metrics.visibleMs=win.performance.now()-started;store.setFigureReady(nodeId,metrics);}};
  later(()=>later(()=>{const error=element.querySelector('[role="alert"],.vie-error');if(error){store.setFigureError(nodeId,error.textContent);return;}ready=true;metrics.readyMs=win.performance.now()-started;store.setFigureReady(nodeId,metrics);paint();}));
  const observe=()=>later(()=>later(paint));
  const observer=win.IntersectionObserver?new win.IntersectionObserver(entries=>{if(entries[0]?.isIntersecting)observe();}):null;
  observer?.observe(element);doc.addEventListener('visibilitychange',observe);
  return ()=>{disposed=true;observer?.disconnect();doc.removeEventListener('visibilitychange',observe);for(const id of frames)win.cancelAnimationFrame(id);};
 },[store,nodeId,signature]);
 const compact=reading||kind==='Chart'||kind==='Flow'||kind==='Diagram'||kind==='ScienceMap';
 return h('section',{ref:container,className:'vie-native-frame'+(compact?' vie-native-reading':'')+(expanded?' vie-figure-expanded':''),...compact?{'data-vie-reading-kind':kind}:{} ,role:expanded?'dialog':undefined,'aria-modal':expanded?true:undefined,'aria-label':title||'可视化图形'},[
  h('header',{key:'head',className:'vie-generated-heading','aria-label':'图形查看操作'},[
   compact&&h('h3',{key:'title'},title||'图解'),
   h('div',{className:'vie-figure-actions',key:'actions'},h(VisualExpandButton,{buttonRef:button,expanded,toggle}))
  ]),reading&&kind==='Diagram'&&React.isValidElement(children)?React.cloneElement(children,{expanded}):children
 ]);
}
