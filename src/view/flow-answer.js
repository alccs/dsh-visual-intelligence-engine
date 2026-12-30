/** One chronological Chat node per logical visual, alongside native assistant prose. */
const VIE_FLOW_KIND='vie-flow-answer';
/** Harness with a foldedReplies setting already owns intermediate reply visibility. */
function registerVIEProseFallback(ctx){
  const register=()=>ctx.uiConversation.events.register(createVIEProseDefinition());
  let disposeFallback=register();
  ctx.inject?.(['configForms'],scope=>{
    const settings=scope.configForms.get('ui-chat');
    return scope.effect(()=>{
      const sync=()=>{
        const replies=settings.getSnapshot().value?.foldedReplies;
        if(replies==='all'||replies==='final'){
          disposeFallback?.();
          disposeFallback=null;
        }else if(!disposeFallback)disposeFallback=register();
      };
      const unsubscribe=settings.subscribe(sync);
      sync();
      return ()=>unsubscribe();
    });
  });
}
/** Publish only public prose outside the completed-process disclosure.
 * Reuse Harness's assistant-step renderer (Markdown/math/links), never VIE text.
 * Original events remain intact in the diagnostic process transcript.
 */
function createVIEProseDefinition(){
  function update(context,match){
    const state=context.state??{};
    const event=match.event;
    if(event.type==='llm/retry')return {};
    if(event.type==='assistant/live-chunk')return {...state,firstText:state.firstText??event.seq};
    return {...state,settled:event.seq};
  }
  return {kind:'vie-flow-prose',target:'chat',
    match(event){
      if(!Number.isSafeInteger(event.data?.turn)||!Number.isSafeInteger(event.data?.step))return null;
      const chunk=event.data.chunk;
      if(event.type==='assistant/message'||event.type==='llm/retry'||
        event.type==='assistant/live-chunk'&&chunk?.type==='text-delta'&&chunk.text?.trim()){
        return {id:event.data.turn+':'+event.data.step,role:'start'};
      }
      return null;
    },
    start(context,match){return update({...context,state:undefined},match);},update,
    publication:match=>match.event.type==='assistant/live-chunk'?'animation-frame':'immediate',
    buildViewNode(context){
      const loc=context.start?.location??context.matches[0]?.location,turn=loc?.turn;
      const hidden=()=>context.current?.get('chat')?{...context.current.get('chat'),visibility:'hidden'}:null;
      // The native response is visible while the turn runs. Its replacement for
      // collapsed history keeps the first text anchor, even if a later tool
      // call streamed before the enclosing assistant message settled.
      if(loc?.kind!=='step'||turn?.status!=='closed')return hidden();
      if(turn.data?.get(VIE_TURN_KIND)?.flow!==true)return hidden();
      const data=loc.step.data.get('assistant-step');
      if(!data||data.status==='running')return hidden();
      const answer=turn.data.get('turn-process');
      // The native final answer already survives folding; do not repeat it.
      if(answer?.answerStep===data.step)return hidden();
      if(!answer&&turn.steps.at(-1)?.step===data.step&&!data.blocks.some(b=>b.kind==='tool-call'))return hidden();
      const blocks=data.blocks.filter(b=>b.kind==='text'&&b.text?.trim());
      if(!blocks.length)return hidden();
      const seq=context.state?.firstText??context.state?.settled;
      if(seq===undefined)return hidden();
      return {key:context.key,id:context.id,kind:'assistant-step',target:'chat',anchorSeq:Math.max(0,seq-0.02),location:loc,groupTree:'turn',visibility:'visible',data:{...data,blocks}};
    }
  };
}
function flowVIECall(event){
  if(event.type==='tool/result'&&event.data.meta?.kind==='vie')return {id:String(event.data.meta.anchorCallId??event.data.message?.source?.callId??''),result:true};
  if(event.type==='tool/call'&&VIE_TOOL_NAMES.has(event.data.name))return {id:String(event.data.callId),name:event.data.name,raw:event.data.arguments};
  if(event.type==='assistant/live-chunk'&&event.data.chunk?.type==='tool-call-delta'){
    const c=event.data.chunk;return {id:String(c.id??''),name:c.name,raw:c.argumentsDelta,append:true};
  }
  if(event.type==='assistant/message'){
    const content=event.data.message?.content??[];
    const calls=content.filter(b=>b.type==='tool-call'&&VIE_TOOL_NAMES.has(b.name));
    // A host step renders public prose as one native reply. Where a single
    // call precedes its first public text block, persist the message as its
    // anchor so cold history agrees with the real streamed order. Prose first:
    // defer to the following tool/call. Parallel calls keep individual nodes.
    if(calls.length===1){
      const c=calls[0],textIndex=content.findIndex(b=>b.type==='text'&&b.text?.trim());
      if(textIndex<0||content.indexOf(c)<textIndex)return {id:String(c.id??''),name:c.name,raw:c.arguments};
    }
  }
  return null;
}
function createVIEFlowDefinition(){
  function update(context,match){
    const event=match.event,call=flowVIECall(event),old=context.state;
    const s=old?{...old}:{anchor:event.seq,callId:call.id,raw:'',name:call.name,decoder:new IncrementalToolArguments({fields:['source','spec','document','kind','preset','placement','query','templateId','parameters','visualId','changes']}),preview:new DocumentPreview(),item:null};
    if(call.result){
      const meta=event.data.meta,latestCallId=String(event.data.message?.source?.callId??call.id);
      const revision=vieResultRevision(meta);
      if(s.item?.revision>revision)return s;
      // Equal successful revisions are immutable. Replay/late transport must
      // not replace their data, nor reinsert pre-repair source at the old slot.
      if(meta.valid===true&&s.item?.source&&!s.item.pending&&s.item.revision===revision&&
        meta.visualId&&s.item.visualId===meta.visualId&&typeof meta.source==='string'&&meta.source!==s.item.source)return s;
      if(effectiveVIEPlacement(meta)!=='flow'){s.item=null;return s;}
      const valid=meta.valid===true&&event.data.message?.isError!==true&&typeof meta.source==='string'&&new TextEncoder().encode(meta.source).length<=LIMITS.bytes;
      if(!valid&&s.item?.source&&!s.item.pending){s.item={...s.item,latestCallId,repairError:String(meta.error??'修订失败').slice(0,500)};return s;}
      s.item={callId:s.callId,latestCallId,visualId:meta.visualId,source:valid?meta.source:'',title:String(meta.title??'交互解释').slice(0,120),caption:String(meta.caption??'').slice(0,140),pending:false,...valid?{revision}:{error:String(meta.error??meta.errors?.[0]??'图解校验失败').slice(0,500)}};
      return s;
    }
    // Terminal results are authoritative. A delayed chunk/echo of its original
    // arguments or a repair must never hide an already interactive article.
    if(s.item&&!s.item.pending)return s;
    s.name=call.name??s.name;if(!VIE_TOOL_NAMES.has(s.name))return s;
    const piece=call.raw??'';
    if(typeof piece!=='string'||piece.length>1048576||call.append&&(s.overflow||s.raw.length+piece.length>1048576)){
      s.overflow=true;return s;
    }
    s.overflow=false;s.raw=call.append?s.raw+piece:call.raw??s.raw;
    const fields=s.decoder.update(s.raw);
    if(fields.placement&&fields.placement!=='flow'||fields.visualId||fields.changes){s.item=null;return s;}
    const source=sourceFromArguments(fields,s.preview);
    // An echoed completed call must not overwrite a terminal validated result.
    if(!s.item||s.item.pending)s.item={callId:s.callId,source,title:s.preview.title??'交互解释',pending:true,waitingQuestions:s.preview.waitingQuestions};
    return s;
  }
  return {kind:VIE_FLOW_KIND,target:'chat',
    match(event){if(!Number.isSafeInteger(event.data?.turn))return null;const call=flowVIECall(event);return call?.id?{id:call.id,role:'start'}:null;},
    start(context,match){return update({...context,state:undefined},match);},update,
    publication:match=>match.event.type==='assistant/live-chunk'?'animation-frame':'immediate',
    buildViewNode(context){
      const s=context.state;if(!s?.item){const current=context.current?.get('chat');return current?{...current,visibility:'hidden',data:{items:[]}}:null;}
      const location=context.start?.location??context.matches[0]?.location??{kind:'unresolved'};
      const interrupted=s.item.pending&&location.turn?.status==='closed';
      const item=interrupted?{...s.item,pending:false,interrupted:true}:s.item;
      return {key:context.key,id:context.id,kind:VIE_FLOW_KIND,target:'chat',anchorSeq:Math.max(0,s.anchor-0.04),location,visibility:'visible',groupTree:'turn',data:{items:[item]}};
    }
  };
}
