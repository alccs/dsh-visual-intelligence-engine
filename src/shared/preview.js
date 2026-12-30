function previewDocumentBlock(block) {
  return block?.type==='learning'&&(block.questions||block.numeric!==undefined||block.quiz&&!block.stages?.length)
    ? {type:'text',body:'题组正在校验…'} : block;
}

/** Decode only complete document blocks. Incomplete executable strings never run. */
class DocumentPreview {
  constructor(){this.reset();}
  reset(){this.header=undefined;this.title=undefined;this.raw='';this.bytes=0;this.cursor=0;this.depth=0;this.quoted=false;this.escape=false;this.begin=-1;this.blocks=[];this.array=false;this.closed=false;this.source='';this.stableSource='';this.pendingDecoder=null;this.pendingStart=-1;this.pendingSignature='';this.waitingQuestions=false;}
  update(raw){
    if(typeof raw!=='string'){this.reset();return '';}
    const append=raw.startsWith(this.raw);
    // A replacement prefix is a different draft: never carry old content,
    // title or pending decoder into its provisional surface.
    if(!append)this.reset();
    if(raw.length>245760)return this.source;
    if(raw===this.raw)return this.source;
    const offset=append?this.raw.length:0;
    const last=raw.charCodeAt(offset-1),first=raw.charCodeAt(offset);
    const joinsPair=last>=0xd800&&last<=0xdbff&&first>=0xdc00&&first<=0xdfff;
    const bytes=(append?this.bytes:0)+new TextEncoder().encode(raw.slice(joinsPair?offset-1:offset)).length-(joinsPair?3:0);
    if(bytes>245760)return this.source;
    this.bytes=bytes;
    this.raw=raw;
    if(!this.array){
      const matches=raw.matchAll(/"blocks"\s*:\s*\[/g);let found=false;
      for(const m of matches){
        try{const prefix=raw.slice(0,m.index).trim().replace(/,$/,'');const header=JSON.parse(prefix+'}');if(header.title!==undefined&&typeof header.title!=='string'||Object.keys(header).some(k=>!DOCUMENT_CONTRACT.fields.filter(x=>x!=='blocks').includes(k)))continue;this.header=header;this.title=header.title??'交互图解';this.array=true;this.cursor=m.index+m[0].length;this.depth=2;found=true;break;}catch{}
      }
      if(!found)return this.source;

    }
    for(;this.cursor<raw.length&&!this.closed;this.cursor++){
      const c=raw[this.cursor];
      if(this.quoted){if(this.escape)this.escape=false;else if(c==='\\')this.escape=true;else if(c==='"')this.quoted=false;continue;}
      if(c==='"'){this.quoted=true;continue;}
      if(c==='{'||c==='['){if(this.depth===2&&c==='{')this.begin=this.cursor;this.depth++;}
      else if(c==='}'||c===']'){
        this.depth--;
        if(this.depth===2&&this.begin>=0){
          try{
            const block=JSON.parse(raw.slice(this.begin,this.cursor+1));
            const preview=previewDocumentBlock(block);
            // Validate the prefix against the actual declared layout. This
            // preserves group validation and never activates scored questions.
            if(preview!==block)validateDocumentSpec({...this.header,blocks:[...this.blocks,block]},{partialArticle:true});
            // A final numeric exercise is allowed in an article, but its answers
            // and placeholder must not be appended to the validated prose prefix.
            const candidate=preview!==block&&this.header.layout==='article'&&block.numeric!==undefined?this.blocks:[...this.blocks,preview];
            const next=documentSceneSource({...this.header,blocks:candidate},{partialArticle:true});
            if(preview!==block)this.waitingQuestions=true;
            this.blocks=candidate;this.source=next;this.stableSource=next;this.pendingSignature='';
          }catch{this.closed=true;this.source=this.stableSource||this.source;}
          this.begin=-1;
        }
        if(this.depth<2)this.closed=true;
      }
    }
    // Preview a completed HTML field while its JavaScript is still being generated.
    // The internal marker is never accepted on public document input.
    if(!this.closed&&this.begin>=0){
      if(this.pendingStart!==this.begin){this.pendingStart=this.begin;this.pendingDecoder=new IncrementalToolArguments({fields:['type','title','html','css','state','bindings'],maxRaw:65000,maxValue:32768});}
      const decoder=this.pendingDecoder,fields=decoder.update(raw.slice(this.begin));
      if(!decoder.invalid&&(!fields.type||fields.type==='figure')&&fields.html?.trim()&&!(decoder.inString&&decoder.currentField==='html')){
        try{
          const block={type:'figure',title:fields.title??this.title,html:fields.html,css:decoder.inString&&decoder.currentField==='css'?'':fields.css??'',js:''};
          for(const key of ['state','bindings'])if(fields[key])try{block[key]=JSON.parse(fields[key]);}catch{}
          const signature=JSON.stringify(block);
          if(signature!==this.pendingSignature){const source=documentSceneSource({...this.header,blocks:[...this.blocks,block]},{partialArticle:true}),lines=source.split('\n').filter(Boolean).map(s=>JSON.parse(s));const figures=lines.filter(e=>e.op==='node.put'&&e.type==='GenerativeFigure');figures.at(-1).props.preview=true;this.source=lines.map(e=>JSON.stringify(e)).join('\n')+'\n';this.pendingSignature=signature;}
        }catch{}
      }
    }
    if(this.closed&&raw.trimEnd().endsWith('}')){
      try{
        const full=JSON.parse(raw);
        // A complete JSON document is authoritative, irrespective of field
        // ordering. Some models emit controls/derive/title after blocks; the
        // streaming prefix may have stopped at a forward binding. Revalidate
        // the final object rather than staying stuck on the earlier header.
        const blocks=full.blocks.map(previewDocumentBlock),waiting=blocks.some((block,i)=>block!==full.blocks[i]);
        if(waiting)validateDocumentSpec(full);
        const safeBlocks=full.layout==='article'?blocks.filter((block,i)=>block===full.blocks[i]||full.blocks[i]?.numeric===undefined):blocks;
        const next=documentSceneSource({...full,blocks:safeBlocks});
        this.source=next;this.stableSource=next;this.waitingQuestions=waiting;this.pendingSignature='';
        this.title=full.title??this.title;
      }catch{/* Retain the last validated prefix until the host returns diagnostics. */}
    }
    return this.source;
  }
}

function sourceFromArguments(fields,documentPreview){
  if(fields.source)return fields.source;
  if(fields.document!==undefined||fields.spec){
    const specText=fields.document??fields.spec;
    if(!fields.kind){const source=documentPreview.update(specText);if(documentPreview.array||source&&!specText.trimEnd().endsWith('}'))return source;}
    // Avoid reparsing a large unfinished JSON/code string for every token.
    if(!specText.trimEnd().endsWith('}'))return '';
    try{
      const spec=JSON.parse(specText);
      if(fields.kind)return visualSceneSource(fields.kind,spec);
      if(!Array.isArray(spec.blocks))return storySceneSource(spec);
      const blocks=spec.blocks.map(previewDocumentBlock);
      documentPreview.waitingQuestions=blocks.some((block,index)=>block!==spec.blocks[index]);
      const safeBlocks=spec.layout==='article'?blocks.filter((block,i)=>block===spec.blocks[i]||spec.blocks[i]?.numeric===undefined):blocks;
      return documentSceneSource({...spec,blocks:safeBlocks});
    }catch{}
    return fields.kind?'':documentPreview.source;
  }
  if(fields.preset){try{return makePresetSource(fields.preset);}catch{}}
  if(fields.query&&fields.templateId){try{return buildTemplateScene({templateId:fields.templateId,parameters:fields.parameters?JSON.parse(fields.parameters):{}}).source;}catch{}}
  return '';
}
