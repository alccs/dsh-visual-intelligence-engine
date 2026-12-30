/** Article Markdown subset. All content is escaped React text / whitelisted MathML. */
function studyArticleId(id){return id==='study-article-scene'||id==='study-document-scene';}
function readingArticleId(id){return id==='article-scene'||studyArticleId(id);}
function studyMath(h,source,display,key){
  const commands={times:'×',cdot:'·',Delta:'Δ',delta:'δ',theta:'θ',alpha:'α',beta:'β',pi:'π',sum:'∑',int:'∫',approx:'≈',le:'≤',ge:'≥',ne:'≠',pm:'±',to:'→',rightarrow:'→',Rightarrow:'⇒',infty:'∞',partial:'∂',sigma:'σ',omega:'ω',mu:'μ',rho:'ρ',left:'',right:'',',':' ',';':' ','!':''};
  const raw=String(source).trim();if(raw.length>400)return raw;
  const symbols={phi:'φ',varphi:'φ',Omega:'Ω',Phi:'Φ',lambda:'λ',gamma:'γ',tau:'τ',epsilon:'ϵ',eta:'η',nu:'ν',psi:'ψ',kappa:'κ',varepsilon:'ε',xi:'ξ',zeta:'ζ'};
  const tokens=raw.match(/\\(?:text|mathrm|operatorname)\{[^\\{}]*\}|\\[A-Za-z]+|\\.|[{}_^]|[0-9]+(?:\.[0-9]+)?|[A-Za-z]|[^\s]/gu)||[];let i=0;
  const el=(t,a,...children)=>h(t,a,...children);
  function atom(depth){
    if(depth>12||i>=tokens.length)throw Error();
    const t=tokens[i++];
    if(/^\\(?:text|mathrm|operatorname)\{/.test(t))return el('mtext',null,t.slice(t.indexOf('{')+1,-1));
    if(t.startsWith('\\')&&Object.hasOwn(symbols,t.slice(1)))return el('mi',null,symbols[t.slice(1)]);
    if(/^\\(?:sin|cos|tan|arcsin|arccos|arctan|ln|log|exp|max|min|lim)$/.test(t))return el('mi',{mathvariant:'normal'},t.slice(1));
    if(t==='\\circ')return el('mo',null,'°');
    if(t==='\\quad'||t==='\\qquad')return el('mspace',{width:t==='\\quad'?'1em':'2em'});
    if(t==='{'){const content=row(depth+1);if(tokens[i++]!=='}')throw Error();return content;}
    if(t==='\\frac'||t==='\\dfrac'||t==='\\tfrac')return el('mfrac',null,atom(depth+1),atom(depth+1));
    if(t==='\\sqrt')return el('msqrt',null,atom(depth+1));
    if(t==='\\boxed')return atom(depth+1);
    if(t==='\\mathrm'&&tokens[i]==='{')return el('mstyle',{mathvariant:'normal'},atom(depth+1));
    if(t.startsWith('\\')){if(!Object.hasOwn(commands,t.slice(1)))throw Error();return el('mo',null,commands[t.slice(1)]);}
    if('}^_'.includes(t))throw Error();
    return el(/^\d/.test(t)?'mn':/^[A-Za-zπΔα-ω]$/u.test(t)?'mi':/^\p{L}$/u.test(t)?'mtext':'mo',null,t);
  }
  function row(depth){const children=[];while(i<tokens.length&&tokens[i]!=='}'){let base=atom(depth),sub,sup;while(tokens[i]==='_'||tokens[i]==='^'){const op=tokens[i++];if(op==='_'){if(sub)throw Error();sub=atom(depth+1);}else{if(sup)throw Error();sup=atom(depth+1);}}if(sub&&sup)base=el('msubsup',null,base,sub,sup);else if(sub||sup)base=el(sub?'msub':'msup',null,base,sub||sup);children.push(base);}return el('mrow',null,...children);}
  let tree;try{tree=row(0);if(i!==tokens.length)throw Error();}catch{return h('code',{key},raw);}
  return h('math',{key,display:display?'block':'inline','aria-label':raw},tree);
}
function studyInline(h,text){
  // Preserve literal code and allow emphasized prose around an inline formula.
  return articleInlineTokens(String(text)).flatMap(({kind,text},i)=>{
    if(kind==='code')return h('code',{key:i},text);
    // Single-dollar math needs paired, unescaped delimiters and a math signal.
    // Keep currency, ambiguous prose and unsupported/unsafe notation verbatim.
    const parts=[];let end=0;
    const pattern=/(?<!\\)\\\([^\n]*?(?<!\\)\\\)|(?<![\\$])\$(?![$\s])([^$\r\n]{1,400}?)(?<![\\\s])\$(?![$\dA-Za-z_])/g;
    for(const match of text.matchAll(pattern)){
      if(match.index>end)parts.push(text.slice(end,match.index));
      const raw=match[1],key='m'+i+'-'+parts.length;
      if(raw===undefined)parts.push(studyMath(h,match[0].slice(2,-2),false,key));
      else {
        // Complete simple inequalities are a separate, finite mathematical form:
        // one comparison between number/single-letter operands, never a tag.
        const relation=/^(?:[A-Za-zα-ωΑ-Ω]|\d+(?:\.\d+)?)\s*[<>]\s*(?:[A-Za-zα-ωΑ-Ω]|\d+(?:\.\d+)?)$/u.test(raw);
        const mathLike=/^[A-Za-zα-ωΑ-Ω]$/u.test(raw)||/\\[A-Za-z]+|[_^=+*/]/.test(raw);
        const math=relation||(mathLike&&VIEHostProsePolicy.safe(raw))?studyMath(h,raw,false,key):null;
        parts.push(math?.type==='math'?math:match[0]);
      }
      end=match.index+match[0].length;
    }
    if(end<text.length)parts.push(text.slice(end));
    return kind==='strong'?h('strong',{key:i},...parts):parts;
  });
}
function renderStudyArticle(h,input){
  const lines=String(input).split(/\r?\n/),out=[],plain=[];
  const flush=()=>{if(!plain.length)return;for(const b of articleBodyBlocks(plain.splice(0).join('\n'))){const key='b'+out.length;out.push(b.kind==='paragraph'?h('p',{key},...studyInline(h,b.text)):h(b.kind,{key,...b.kind==='ol'?{start:b.start}:{}},...b.items.map((v,j)=>h('li',{key:j},...studyInline(h,v)))));}};
  const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim());
  for(let i=0;i<lines.length;i++){const line=lines[i],s=line.trim();
    const title=/^(#{2,3})\s+(.+)$/.exec(s);if(title){flush();out.push(h(title[1].length===2?'h2':'h3',{key:'h'+i},...studyInline(h,title[2])));continue;}
    const length=s.startsWith('$$')?2:s.startsWith('\\[')?2:0,close=s.startsWith('$$')?'$$':'\\]';
    if(length){let j=i,value=s.slice(length),found=value.endsWith(close);while(!found&&j+1<lines.length&&j-i<8){value+='\n'+lines[++j].trim();found=value.endsWith(close);}if(found){flush();out.push(h('div',{key:'eq'+i,className:'vie-study-equation'},studyMath(h,value.slice(0,-close.length),true,'math')));i=j;continue;}}
    if(s.startsWith('|')&&s.endsWith('|')&&i+1<lines.length){const head=cells(s),div=cells(lines[i+1]);if(head.length>=2&&head.length<=8&&head.length===div.length&&div.every(c=>/^:?-{3,}:?$/.test(c))){
      const rows=[];let j=i+2;for(;j<lines.length&&rows.length<32;j++){const ln=lines[j].trim();if(!ln.startsWith('|')||!ln.endsWith('|'))break;const data=cells(ln);if(data.length!==head.length)break;rows.push(data);}
      if(rows.length){flush();out.push(h('div',{key:'table'+i,className:'vie-study-table'},h('table',null,h('thead',null,h('tr',null,...head.map((c,k)=>h('th',{key:k,scope:'col'},...studyInline(h,c))))),h('tbody',null,...rows.map((r,k)=>h('tr',{key:k},...r.map((c,n)=>h('td',{key:n},...studyInline(h,c)))))))));i=j-1;continue;}
    }}
    plain.push(line);
  }flush();return out;
}
