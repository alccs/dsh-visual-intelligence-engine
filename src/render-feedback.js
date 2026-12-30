/** Runtime reports never send a chat message or execute authored code on Host. */
function createRenderFeedbackRegistry(clock=()=>Date.now()){
 const entries=new Map(),waiters=new Set(),turns=new Map(),observers=new Set();let enabled=false;
 const prune=()=>{for(const [key,e]of entries)if(clock()-e.time>120000)entries.delete(key);while(entries.size>128)entries.delete(entries.keys().next().value);};
 const relevant=(agent,turn)=>{prune();return [...entries.values()].filter(e=>e.sessionId===agent?.session?.id&&(turn===undefined||e.turn===turn));};
 const wake=()=>{for(const done of [...waiters])done();};
 return {
  claim(agent,turn){if(agent?.session?.id){turns.delete(agent.session.id);turns.set(agent.session.id,{turn,started:clock()});while(turns.size>128)turns.delete(turns.keys().next().value);}},
  enable(value){enabled=value;wake();},
  expect(exec,result){
    if(!exec?.agent?.session?.id||!result.meta?.valid||!result.meta.source)return;
    const meta=result.meta;
    let viewNodes;
    try{
      viewNodes=meta.source.trim().split('\n').map(line=>JSON.parse(line)).filter(event=>event.op==='node.put'&&
        ['GenerativeFigure','Flow','RelationGraph','Timeline','Diagram','Animation','Chart','InteractiveScene','InteractiveLab','CanTimingLab','Assessment'].includes(event.type));
    }catch{return;}
    if(!viewNodes.length)return;
    const sessionId=exec.agent.session.id,sourceKey=vieSourceIdentity(meta.source);
    if(meta.visualId)for(const [key,entry]of entries)if(entry.sessionId===sessionId&&entry.visualId===meta.visualId)entries.delete(key);
    entries.set(JSON.stringify([sessionId,sourceKey]),{
      sessionId,sourceKey,turn:exec.turn??turns.get(sessionId)?.turn,started:turns.get(sessionId)?.started??clock(),
      visualId:meta.visualId,revision:meta.revision,anchorCallId:meta.anchorCallId??exec.callId,
      nativeCard:meta['dsh-go/view']?'provided':'not-provided',
      nodes:viewNodes.map(node=>node.id),
      repairNodes:viewNodes.filter(node=>node.type!=='Assessment').map(node=>node.id),
      reports:new Map(),time:clock(),consumed:false
    });
    prune();
  },
  receive(agent,value){if(!value||typeof value!=='object'||typeof value.sourceKey!=='string'||typeof value.nodeId!=='string'||!['waiting','preview','ready','error'].includes(value.status)||value.error!==undefined&&(typeof value.error!=='string'||value.error.length>1200))return false;const entry=entries.get(JSON.stringify([agent?.session?.id,value.sourceKey]));if(!entry||clock()-entry.time>120000||!entry.nodes.includes(value.nodeId))return false;const prior=entry.reports.get(value.nodeId);const rank={waiting:0,preview:1,ready:2,error:3};if(prior?.status==='error'&&value.status!=='error'||prior&&prior.status!=='error'&&value.status!=='error'&&rank[value.status]<rank[prior.status]||prior?.status==='ready'&&['preview','waiting'].includes(value.status))return false;
    const metrics={};if(value.metrics!==undefined){if(!value.metrics||typeof value.metrics!=='object'||Array.isArray(value.metrics))return false;for(const key of ['previewMs','readyMs','visibleMs']){const n=value.metrics[key];if(n===undefined||n===null)continue;if(!Number.isFinite(n)||n<0||n>3600000)return false;metrics[key]=n;}}
    if(['waiting','error'].includes(value.status))for(const key of Object.keys(metrics))delete metrics[key];
    const warnings=typeof cleanFigureWarnings==='function'?cleanFigureWarnings(value.warnings):[];
    entry.reports.set(value.nodeId,{nodeId:value.nodeId,status:value.status,metrics,...warnings.length?{warnings}:{},...value.status==='error'?{error:String(value.error??'Runtime error').slice(0,1200)}:{}});for(const observer of observers)try{observer(agent,{turn:entry.turn,status:value.status,observedMs:Math.max(0,clock()-entry.started),metrics,visualId:entry.visualId,revision:entry.revision});}catch{}wake();return true;},
  onReport(observer){if(typeof observer!=='function')throw Error('Expected a render observer');observers.add(observer);return ()=>observers.delete(observer);},
  hasRepairError(agent,turn){return enabled&&relevant(agent,turn).some(e=>e.repairNodes.some(id=>e.reports.get(id)?.status==='error'));},
  mayRepair(agent,turn){return enabled&&relevant(agent,turn).some(e=>e.repairNodes.some(id=>e.reports.get(id)?.status!=='ready'));},
  async wait(agent,turn,signal){if(!enabled||!relevant(agent,turn).some(entry=>entry.repairNodes.length)||signal?.aborted)return;await new Promise(resolve=>{let timer;const done=()=>{const rows=relevant(agent,turn);if(!enabled||signal?.aborted||rows.every(e=>e.repairNodes.every(id=>e.reports.get(id)?.status==='ready')||[...e.reports.values()].some(r=>r.status==='error'))){clearTimeout(timer);waiters.delete(done);signal?.removeEventListener('abort',abort);resolve();}};const abort=()=>{clearTimeout(timer);waiters.delete(done);resolve();};waiters.add(done);signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>{waiters.delete(done);signal?.removeEventListener('abort',abort);resolve();},300);done();});},
  take(agent,turn){return relevant(agent,turn).map(e=>{const failed=[...e.reports.values()].filter(r=>r.status==='error'),freshFailure=failed.length>0&&!e.consumed;if(freshFailure)e.consumed=true;return {visualId:e.visualId,revision:e.revision,anchorCallId:e.anchorCallId,sourceKey:e.sourceKey,nativeCard:e.nativeCard,webAcknowledgement:e.reports.size?'observed':'not-observed',status:failed.length?'error':e.nodes.every(id=>e.reports.get(id)?.status==='ready')?'ready':[...e.reports.values()].some(r=>r.status==='preview')?'preview':[...e.reports.values()].some(r=>r.status==='waiting')?'waiting':'submitted',freshFailure,reports:[...e.reports.values()]};});},
  dispose(){enabled=false;entries.clear();turns.clear();observers.clear();wake();}
 };
}
