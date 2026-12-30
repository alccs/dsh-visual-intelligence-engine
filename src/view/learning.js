/** Runs inside the opaque figure. Topic-neutral stages and local understanding checks. */
/** Plain, trusted DOM only; common scalar subscript labels such as T_AB and |T|max. */
function learningReadoutLabel(node,label){
  const match=/^([A-Za-z\u0370-\u03ff][A-Za-z\u0370-\u03ff0-9]{0,7}|\|[A-Za-z\u0370-\u03ff][A-Za-z\u0370-\u03ff0-9]{0,7}\|)(?:_([A-Za-z0-9]{1,12})|(max|min|avg|rms))$/u.exec(label);
  if(!match){node.textContent=label;return;}
  const sub=node.ownerDocument.createElement('sub');sub.textContent=match[2]??match[3];node.replaceChildren(node.ownerDocument.createTextNode(match[1]),sub);
}
function learningReadoutValue(value){
  return value!==undefined&&value!==null&&!(typeof value==='string'&&(!value.trim()||/^(?:—|–|-|未计算|未知|N\/A)$/i.test(value.trim())));
}

function mountLearning(options){
  options={...validateLearningDefinition(options,true),root:options.root};
  const root=typeof options.root==='string'?document.querySelector(options.root):options.root;
  if(!root)throw Error('Learning root not found');
  if(options.numeric)return mountNumericExercise(root,options);
  if(options.questions)return mountQuestionSet(root,options);
  const stages=options.stages??[],quiz=options.quiz,key=options.key??'learning';
  if(!/^[a-zA-Z][\w-]{0,30}$/.test(key)||!Array.isArray(stages)||stages.length>8||(!stages.length&&!quiz))throw Error('Invalid learning configuration');
  if(quiz&&(!Array.isArray(quiz.options)||quiz.options.length<2||quiz.options.length>6||!Number.isInteger(quiz.correct)||quiz.correct<0||quiz.correct>=quiz.options.length))throw Error('Invalid learning quiz');
  const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
  const card=el('section','vie-learn'),heading=el('header','vie-learn-heading'),title=el('strong','',options.title??'交互演示');if(options.title!==VIE.title)heading.append(title);
  if(options.legend)heading.append(el('small','',options.legend));if(heading.childNodes.length)card.append(heading);
  let stageIndex=0,answer=-1;
  const saved=()=>{const v=VIE.state[key]??{};stageIndex=Number.isInteger(v.stage)&&v.stage>=0&&v.stage<stages.length?v.stage:0;answer=Number.isInteger(v.answer)&&v.answer>=0&&v.answer<(quiz?.options.length??0)?v.answer:-1;};saved();
  const commit=()=>VIE.setState({...VIE.state,[key]:{stage:stageIndex,answer}});
  let panel,tabs,description,caption,readouts;
  if(stages.length){
    card.classList.add('vie-learn--stages');
    const stageStyle=el('style');stageStyle.textContent="/* Compact stages only; numeric questions, generic charts and SDK controls are unchanged. */\n.vie-learn.vie-learn--stages{gap:8px}\n.vie-learn--stages .vie-learn-panel{min-width:0;max-width:100%}\n[data-vie-runtime] #vie-root .vie-learn--stages .vie-learn-tabs,.vie-learn--stages .vie-learn-tabs{\n display:flex;flex-wrap:wrap;justify-content:flex-start;align-items:center;gap:5px;\n padding:0 0 8px;border:0;border-bottom:1px solid var(--vie-stroke,#ddd);border-radius:0;background:transparent;margin:0;\n}\n[data-vie-runtime] #vie-root .vie-learn--stages .vie-learn-tabs button,.vie-learn--stages .vie-learn-tabs button{\n flex:0 1 auto;max-width:100%;min-height:32px;padding:4px 10px;border:1px solid transparent;border-radius:7px;\n background:transparent;box-shadow:none;font:500 13px/1.45 system-ui,-apple-system,\"Segoe UI\",\"Microsoft YaHei\",sans-serif;color:var(--vie-muted,#555);white-space:normal;overflow-wrap:anywhere;\n}\n[data-vie-runtime] #vie-root .vie-learn--stages .vie-learn-tabs button[aria-selected=true],.vie-learn--stages .vie-learn-tabs button[aria-selected=true]{\n background:color-mix(in srgb,var(--vie-primary,#333) 8%,transparent);color:var(--vie-ink,#222);font-weight:650;border-color:color-mix(in srgb,var(--vie-primary,#333) 15%,var(--vie-stroke,#ddd));box-shadow:none;\n}\n.vie-learn--stages .vie-learn-tabs button:focus-visible{outline:2px solid var(--vie-primary,#333);outline-offset:2px}\n.vie-learn--stages .vie-learn-description{padding:0;margin:0;background:transparent;border:0;border-radius:0;line-height:1.65;overflow-wrap:anywhere}\n.vie-learn--stages .vie-learn-description strong{color:var(--vie-ink,#222);font-weight:650;font-size:14px}\n.vie-learn--stages .vie-learn-description p{margin:.2em 0 0;font-size:14px;color:var(--vie-ink,#222)}\n.vie-learn--stages .vie-learn-readouts{display:flex;align-items:baseline;flex-wrap:wrap;gap:5px 17px;min-width:0;margin:4px 0 0;padding:0}\n.vie-learn--stages .vie-learn-readouts>div{display:inline-flex;align-items:baseline;flex-wrap:wrap;gap:4px;max-width:100%;min-width:0;border:0;background:transparent;padding:0}\n.vie-learn--stages .vie-learn-readouts dt{color:var(--vie-muted,#555);font-size:13px}\n.vie-learn--stages .vie-learn-readouts dt sub{font-size:.73em;line-height:0}\n.vie-learn--stages .vie-learn-readouts dd{display:inline-flex;align-items:baseline;flex-wrap:wrap;gap:4px;margin:0;font-size:15px;font-weight:650;font-variant-numeric:tabular-nums;color:var(--vie-ink,#222);overflow-wrap:anywhere}\n.vie-learn--stages .vie-learn-readouts dd small{font-size:12px;font-weight:400;color:var(--vie-muted,#555)}\n.vie-learn--stages [hidden]{display:none!important}\n@media(max-width:440px){.vie-learn--stages .vie-learn-tabs button,[data-vie-runtime] #vie-root .vie-learn--stages .vie-learn-tabs button{min-height:36px;padding:5px 7px;font-size:12px}}\n@media(forced-colors:active){.vie-learn--stages .vie-learn-tabs button[aria-selected=true]{border-color:Highlight;color:Highlight;forced-color-adjust:auto}}\n";card.append(stageStyle);
    panel=el('div','vie-learn-panel');panel.id='vie-learning-panel-'+key;panel.setAttribute('role','tabpanel');panel.tabIndex=0;
    tabs=el('div','vie-learn-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',options.title??'学习阶段');
    stages.forEach((stage,i)=>{const b=el('button','',stage.label??String(i+1));b.type='button';b.id='vie-learning-tab-'+key+'-'+i;b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);b.onclick=()=>{stageIndex=i;draw();commit();};tabs.append(b);});
    tabs.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?stages.length-1:(stageIndex+(e.key==='ArrowRight'?1:stages.length-1))%stages.length;tabs.children[next].click();tabs.children[next].focus();};
    description=el('div','vie-learn-description');description.setAttribute('aria-live','polite');caption=el('p');description.append(el('strong'),caption);card.append(panel,tabs,description);
    if(options.readouts?.length){
      const element=el('dl','vie-sdk-readouts vie-learn-readouts'),rows=new Map();element.setAttribute('aria-label','当前读数');element.hidden=true;
      options.readouts.forEach(item=>{const wrap=el('div'),label=el('dt'),dd=el('dd'),number=el('span','vie-learn-value'),unit=el('small','vie-learn-unit',item.unit??'');learningReadoutLabel(label,item.label);unit.hidden=!item.unit;wrap.hidden=true;dd.append(number,unit);wrap.append(label,dd);element.append(wrap);rows.set(item.id,{wrap,number});});card.append(element);readouts={element,rows};
    }
  }
  if(options.note)card.append(el('small','vie-learn-note',options.note));
  let choices,feedback;
  if(quiz){
    const field=el('fieldset','vie-learn-quiz');field.append(el('legend','',quiz.question));choices=el('div','vie-learn-choices');
    quiz.options.forEach((choice,i)=>{const label=el('label'),input=el('input');input.type='radio';input.name='vie-learning-quiz-'+key;input.value=String(i);input.onchange=()=>{answer=i;draw();commit();};label.append(input,el('span','',choice.label));choices.append(label);});
    feedback=el('div','vie-learn-feedback');feedback.setAttribute('role','status');field.append(choices,feedback);card.append(field);
  }
  function draw(){
    if(panel){const stage=stages[stageIndex],shared=options.baseHtml!==undefined;
      // Every stage is a complete projection of the immutable base, including jumps backwards.
      panel.innerHTML=String(shared?(root.clientWidth<440?(options.baseMobileHtml??options.baseHtml):options.baseHtml):(root.clientWidth<440?(stage.mobileHtml??stage.html??''):(stage.html??'')));
      if(shared)for(const patch of stage.patches){
        const target=panel.querySelector('[id="'+patch.target+'"]');if(!target||target.namespaceURI!=='http://www.w3.org/2000/svg')throw Error('VIE_LEARNING_INVALID: missing SVG target '+patch.target);
        for(const [name,value]of Object.entries(patch.attrs??{}))target.setAttribute(name,String(value));if(patch.text!==undefined)target.textContent=patch.text;
        if(patch.visible===false)target.style.display='none';
        if(patch.visible===true){
          target.style.display='';if(target.getAttribute('display')?.trim().toLowerCase()==='none')target.removeAttribute('display');
          target.style.visibility='visible';
        }
      }
      if(readouts){let available=0;for(const item of options.readouts??[]){const value=stage.values?.[item.id],row=readouts.rows.get(item.id),visible=learningReadoutValue(value);row.wrap.hidden=!visible;row.number.textContent=visible?String(value):'';if(visible)available++;}readouts.element.hidden=!available;}
      panel.setAttribute('aria-labelledby',tabs.children[stageIndex].id);[...tabs.children].forEach((b,i)=>{b.setAttribute('aria-selected',String(i===stageIndex));b.tabIndex=i===stageIndex?0:-1;});description.firstChild.textContent=stage.title??stage.label??'';caption.textContent=stage.caption??'';caption.hidden=!caption.textContent;description.firstChild.hidden=!description.firstChild.textContent;description.hidden=caption.hidden&&description.firstChild.hidden;}
    if(choices){[...choices.querySelectorAll('input')].forEach((input,i)=>{input.checked=i===answer;});feedback.hidden=answer<0;feedback.dataset.correct=String(answer===quiz.correct);feedback.textContent=answer<0?'':(answer===quiz.correct?'回答正确。':'再想一想。')+(quiz.options[answer].feedback??'');}
  }
  const restore=()=>{saved();draw();};window.addEventListener('vie:statechange',restore);root.replaceChildren(card);draw();
  let width=root.clientWidth;const resize=new ResizeObserver(()=>{if(root.clientWidth!==width){width=root.clientWidth;draw();}});resize.observe(root);
  return {dispose(){resize.disconnect();window.removeEventListener('vie:statechange',restore);root.replaceChildren();}};
}

/** Shared, local-only exercise runner. Answers and score survive remounting. */
function mountQuestionSet(root,options){
 const qs=options.questions,key=options.key,el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
 let index=0,answers=qs.map(()=>-1),done=false;
 function restore(){const v=VIE.state[key]??{};index=Number.isInteger(v.index)?Math.max(0,Math.min(qs.length-1,v.index)):0;answers=qs.map((q,i)=>Number.isInteger(v.answers?.[i])&&v.answers[i]>=0&&v.answers[i]<q.options.length?v.answers[i]:-1);done=v.done===true&&answers.every(x=>x>=0);}
 const save=()=>VIE.setState({...VIE.state,[key]:{index,answers:[...answers],done}});
 const score=()=>answers.filter((a,i)=>a===qs[i].correct).length;
 function draw(){
  const card=el('section','vie-questions');
  if(done){const completed=el('h3','','本组完成');completed.tabIndex=-1;card.append(completed,el('strong','vie-question-result',score()+' / '+qs.length),el('p','muted','答对 '+score()+' 题，共 '+qs.length+' 题。'));const again=el('button','vie-question-next','重新做一遍');again.type='button';again.onclick=()=>{index=0;answers=qs.map(()=>-1);done=false;draw();save();};card.append(again);root.replaceChildren(card);return;}
  const q=qs[index],picked=answers[index],locked=picked>=0,top=el('div','vie-question-top');top.append(el('span','vie-question-pill','第 '+(index+1)+' / '+qs.length+' 题'),el('span','vie-question-pill','得分 '+score()));
  const progress=el('progress','vie-question-progress');progress.max=qs.length;progress.value=answers.filter(x=>x>=0).length;progress.setAttribute('aria-label','答题进度');
  const heading=el('h3','vie-question-stem',q.question),choices=el('div','vie-question-options');card.append(top,progress,heading,choices);
  q.options.forEach((o,i)=>{const b=el('button','vie-question-option');b.type='button';b.disabled=locked;b.append(el('span','vie-question-letter',String.fromCharCode(65+i)),el('span','',o.label));if(locked&&i===q.correct)b.classList.add('is-correct');if(locked&&i===picked&&picked!==q.correct)b.classList.add('is-wrong');b.onclick=()=>{if(answers[index]>=0)return;answers[index]=i;draw();save();root.querySelector('.vie-question-next')?.focus();};choices.append(b);});
  if(locked){const feedback=el('div','vie-question-feedback');feedback.setAttribute('role','status');feedback.append(el('strong','',picked===q.correct?'答对了。':'正确答案是 '+String.fromCharCode(65+q.correct)+'。'));const explanation=q.explanation??q.options[picked].feedback??q.options[q.correct].feedback;if(explanation)feedback.append(el('p','',explanation));card.append(feedback);}
  const foot=el('div','vie-question-foot'),next=el('button','vie-question-next',index===qs.length-1?'查看结果 →':'下一题 →');next.type='button';next.disabled=!locked;next.onclick=()=>{if(answers[index]<0)return;if(index===qs.length-1)done=true;else index++;draw();save();root.querySelector('h3')?.focus();};heading.tabIndex=-1;foot.append(next);card.append(foot);root.replaceChildren(card);
 }
 const onState=()=>{const before=JSON.stringify([index,answers,done]);restore();if(JSON.stringify([index,answers,done])!==before)draw();};window.addEventListener('vie:statechange',onState);restore();draw();return {dispose(){window.removeEventListener('vie:statechange',onState);root.replaceChildren();}};
}


let numericFeedbackSequence=0; /** Local numeric practice, explicit check and a sign control for mobile keyboards. */
function mountNumericExercise(root,options) {
  const spec=validateNumericExercise(options.numeric),doc=root.ownerDocument,abort=new AbortController(),key=options.key??'learning';
  const serialized=JSON.stringify(spec);let hash=2166136261;for(let i=0;i<serialized.length;i++)hash=Math.imul(hash^serialized.charCodeAt(i),16777619);
  const revision=serialized.length+':'+(hash>>>0).toString(16);
  const el=(tag,className,text)=>{const node=doc.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node};
  const on=(n,event,fn)=>n.addEventListener(event,fn,{signal:abort.signal});
  root.replaceChildren();
  const style=el('style');style.textContent=".vie-numeric-exercise{display:grid;gap:12px;width:100%;min-width:0;margin:0}.vie-numeric-question{margin:0;font-size:16px;font-weight:600;overflow-wrap:anywhere}.vie-numeric-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:end;min-width:0}.vie-numeric-field{display:grid;gap:4px;min-width:0;font-weight:550}.vie-numeric-label{overflow-wrap:anywhere;white-space:normal}.vie-numeric-input{font:inherit;font-variant-numeric:tabular-nums;box-sizing:border-box;display:block;min-width:0;width:100%;min-height:44px;padding:8px 10px;border:1px solid var(--vie-stroke,#ccc);border-radius:9px;background:var(--vie-bg,#fff);color:var(--vie-ink,#222)}.vie-numeric-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}.vie-numeric-sign,.vie-numeric-reset,.vie-numeric-check{font:inherit;min-width:44px;min-height:44px}.vie-numeric-sign:focus-visible,.vie-numeric-input:focus-visible{outline:2px solid var(--vie-primary);outline-offset:2px}.vie-numeric-result,.vie-numeric-summary,.vie-numeric-explanation{overflow-wrap:anywhere;margin:0}.vie-numeric-result{grid-column:1/-1;font-size:13px}.vie-numeric-explanation{padding:12px;border-radius:10px;background:var(--vie-layer,#f7f7f7)}.vie-numeric-summary{font-size:13px;color:var(--vie-muted,#626874)}.vie-numeric-summary:empty{display:none}.vie-numeric-input[aria-invalid=true]{border-color:var(--vie-warning,#b94836)}.vie-numeric-exercise [hidden]{display:none!important}";
  const form=el('form','vie-numeric-exercise'),question=el('p','vie-numeric-question',spec.question);
  form.append(question);
  const feedbackPrefix="vie-numeric-feedback-"+(++numericFeedbackSequence); const fields=spec.fields.map((f,index)=>{
    const row=el('div','vie-numeric-row'),label=el('label','vie-numeric-field'),name=el('span','vie-numeric-label',f.label+(f.unit?'（'+f.unit+'）':'')),input=el('input','vie-numeric-input');
    input.type='text'; input.inputMode='decimal'; input.autocomplete='off';input.spellcheck=false;input.maxLength=80;
    input.setAttribute('aria-label',f.label+(f.unit?' ('+f.unit+')':''));
    label.append(name,input);
    const sign=el('button','vie-numeric-sign','±');sign.type='button';sign.setAttribute('aria-label','切换'+f.label+'的正负号');
    const result=el('p','vie-numeric-result');result.id=feedbackPrefix+'-'+index;result.hidden=true;
    row.append(label,sign,result);form.append(row);
    return {input,sign,result,field:f};
  });
  const actions=el('div','vie-numeric-actions'),submit=el('button','vie-numeric-check primary','检查答案'),reset=el('button','vie-numeric-reset','清空'),summary=el('p','vie-numeric-summary'),explanation=el('p','vie-numeric-explanation');
  submit.type='button';reset.type='button';summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');explanation.hidden=true;
  actions.append(submit,reset);form.append(actions,summary,explanation);root.append(style,form);
  let checked=false,localSequence=0;
  const values=()=>fields.map(f=>f.input.value);
  const clearFeedback=()=>{
    fields.forEach(({result,input})=>{result.hidden=true;result.textContent='';input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby')});
    explanation.hidden=true;explanation.textContent='';
    submit.disabled=values().some(v=>parseNumericAnswer(v)===null);
    summary.textContent=submit.disabled?'请填写所有有效数值。':'';
  };
  const commit=()=>VIE.setState({...VIE.state,[key]:{numericRevision:revision,numericSequence:++localSequence,values:values(),checked}});
  const invalidate=()=>{checked=false;clearFeedback();commit()};
  const reveal=()=>{
    const graded=gradeNumericExercise(spec,values());
    if(!graded){checked=false;clearFeedback();return;}
    checked=true;
    const n=graded.reduce((sum,item)=>sum+Number(item.correct),0);
    fields.forEach(({result,input,field},i)=>{
      const item=graded[i];
      result.hidden=false;input.setAttribute('aria-describedby',result.id);
      result.textContent=item.correct?'正确':'不正确，参考值：'+field.answer+(field.unit?' '+field.unit:'');
      if(item.correct)input.removeAttribute('aria-invalid');else input.setAttribute('aria-invalid','true');
    });
    summary.textContent='答对 '+n+' / '+graded.length+' 项'+(n===graded.length?'，全部正确。':'。');
    if(spec.explanation){explanation.hidden=false;explanation.textContent=spec.explanation}
  };
  const restore=()=>{
    const saved=VIE.state[key],valid=saved?.numericRevision===revision&&Array.isArray(saved.values)&&saved.values.length===fields.length&&saved.values.every(v=>typeof v==='string'&&v.length<=80);
    // The parent echoes state asynchronously; never overwrite a newer local edit
    // with a late initial or older reply. Outer reset reloads the iframe entirely.
    const incoming=valid&&Number.isSafeInteger(saved.numericSequence)&&saved.numericSequence>=0?saved.numericSequence:0;
    if(localSequence>0&&(!valid||incoming<localSequence))return;
    localSequence=Math.max(localSequence,incoming);
    const next=valid?saved.values:fields.map(()=>''),nextChecked=valid&&saved.checked===true&&!!gradeNumericExercise(spec,next);
    if(JSON.stringify(values())===JSON.stringify(next)&&checked===nextChecked)return;
    fields.forEach((f,i)=>{f.input.value=next[i]});checked=Boolean(nextChecked);clearFeedback();if(checked)reveal();
  };
  for(const item of fields){
    on(item.input,'input',invalidate);
    on(item.sign,'click',()=>{
      const s=item.input.value.trim().normalize('NFKC').replace(/^[\u2212\ufe63]/,'-');
      item.input.value=s.startsWith('-')?s.slice(1):'-'+s.replace(/^\+/,'');
      invalidate();item.input.focus();
    });
  }
  // The generated iframe deliberately lacks allow-forms. Check locally on
  // click/Enter, without requesting a sandbox permission or navigation.
  const check=()=>{if(gradeNumericExercise(spec,values())){reveal();commit()}else{checked=false;clearFeedback()}};
  on(submit,'click',check);
  for(const item of fields)on(item.input,'keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!submit.disabled)check()}});
  on(form,'submit',e=>{e.preventDefault();check()});
  on(reset,'click',()=>{fields.forEach(f=>{f.input.value=''});invalidate();fields[0].input.focus()});
  window.addEventListener('vie:statechange',restore,{signal:abort.signal});
  clearFeedback();restore();
  return {dispose(){abort.abort();root.replaceChildren()}};
}
