/* Prototype only. Optional public DSH MarkdownText, never raw host session identity. */
const VIE_NATIVE_ARTICLE_MARKDOWN=true; // ISOLATED enabled QA candidate; review before release.
const VIEHostProsePolicy=(()=>{
const macros=new Set('frac dfrac tfrac sqrt boxed begin end pm mp cdot times div le leq ge geq ne neq approx equiv sim propto infty sum int lim sin cos tan arcsin arccos arctan log ln exp max min theta Theta sigma Sigma tau alpha beta gamma delta Delta epsilon varepsilon phi varphi pi lambda mu rho omega Omega nu eta kappa partial left right quad qquad mathrm mathit mathbf mathbb text operatorname to Rightarrow rightarrow leftarrow leftrightarrow ldots cdots ddots vdots overline hat bar vec underline underbrace overbrace circ'.split(' '));
const envs=new Set(['matrix','pmatrix','bmatrix','vmatrix','Vmatrix','cases','aligned','gathered','split','smallmatrix']);
/* Conservative lexical admission; rejection preserves original text in existing inert renderer.
 * Removing only single-backslash math delimiters before bracket checks prevents links, references,
 * images and GFM checkbox syntax; deny autolink literals and HTML/entity spelling. */
function safe(text){
 if(typeof text!=='string'||text.length>8192||new TextEncoder().encode(text).length>16384)return false;
 if(/[<>@]|(?:https?|ftp|file|data|javascript|mailto|blob):|www|&(?:#x?[0-9a-f]+|[a-z][a-z0-9]*);/iu.test(text))return false;
 if(/(?:`{3,}|~{3,})/.test(text)||/[\p{Cf}\p{Cs}]/u.test(text))return false;
 if(/^[ ]{4}|^[ ]{0,3}(?:[-+*]|\d{1,9}[.)])[ ]{4}|^[ ]{0,3}(?:(?:[-+*]|\d{1,9}[.)])[ ]{1,3}){2}/m.test(text)||/[\t\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u2028\u2029]/.test(text)||/\r(?!\n)/.test(text))return false;
 const lines=text.split(/\r?\n/);if(lines.length>128||lines.some(l=>l.length>2048))return false;let pipeRows=0,maxPipes=0,pipeTotal=0;for(const l of lines){const k=(l.match(/\|/g)||[]).length;if(k){pipeRows++;maxPipes=Math.max(maxPipes,k);pipeTotal+=k;}}if(pipeRows>40||maxPipes>13||pipeTotal>192||pipeRows*maxPipes>480)return false;
 if((text.match(/\$/g)||[]).length>80||(text.match(/\\[()[\]]/g)||[]).length>80)return false;
 if((text.match(/&/g)||[]).length+(text.match(/\\\\/g)||[]).length>128)return false;
 if(/[\[\]]/.test(text.replace(/(?<!\\)\\[\[\]]/g,'')))return false;
 let depth=0,pendingEnvs=[],controls=0,environmentCount=0;
 // Bound resource use, allow only recognized non-executable math control words.
 for(let i=0;i<text.length;i++){
  const c=text[i];if(c==='{'){if(++depth>16)return false;continue;}if(c==='}'){if(--depth<0)return false;continue;}
  if(c!=='\\')continue;
  const m=/^[A-Za-z]+/.exec(text.slice(i+1));
  if(m){const name=m[0];if(++controls>128||!macros.has(name))return false;i+=name.length;
    if(name==='begin'||name==='end'){
      const e=/^\{([A-Za-z]+)\}/.exec(text.slice(i+1));if(!e||!envs.has(e[1]))return false;
      if(name==='begin'){if(++environmentCount>12||pendingEnvs.length>=4)return false;pendingEnvs.push(e[1]);}else if(pendingEnvs.pop()!==e[1])return false;
    }
  }else{if(!/^[\\{}()[\]%_#&,;!| ]$/.test(text[i+1]??''))return false;i++;}
 }
 return depth===0&&pendingEnvs.length===0;
}
function sourceFor(title,text){if(!safe(text)||!safe(title))return null;const firstHeading=/^\s*#{1,6}\s+([^\n]+)\s*\n/.exec(text);const sameHeading=firstHeading?.[1].trim()===title.trim();const source=(title&&!sameHeading?'### '+title.replace(/\s+/g,' ')+'\n\n':'')+text;return safe(source)?source:null;}
function classify(document){const native=[],legacy=[];for(const [i,b]of (document.blocks??[]).entries())if(b.type==='text')(sourceFor(b.title??'',b.body)!==null?native:legacy).push(i);return {format:'safe-markdown-v1',native,legacy};}
return Object.freeze({safe,sourceFor,classify});})();
