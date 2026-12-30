const VIEHostProseCandidate=(()=>{
function create(React,host){
 if(!host?.MarkdownText||typeof host.MarkdownDelegateProvider!=='function')return null;
 const h=React.createElement;const labels=Object.freeze({code:Object.freeze({copyLabel:'复制',copiedLabel:'已复制'}),footnotes:'脚注'});
 class Boundary extends React.Component{
  constructor(p){super(p);this.state={failed:false}}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?this.props.fallback:this.props.children;}
 }
 return function NativeArticleText({text,title='',fallback,nodeId}){
   if(VIEHostProsePolicy.sourceFor(title,text)===null)return fallback;
   // No inherited Chat file/menu/fence capabilities. No link callback or source identity.
   // Every link/image syntax is denied before parsing; the nested owner is empty.
   const source=VIEHostProsePolicy.sourceFor(title,text);
   return h(Boundary,{fallback},h('section',{className:'vie-host-prose','data-vie-article-prose':nodeId,style:{background:'transparent',border:0,padding:0,minWidth:0,maxWidth:'100%'}},h(host.MarkdownDelegateProvider,null,h(host.MarkdownText,{text:source,labels,variant:'body',streaming:false,omitHtml:true,textInteractionSource:false}))));
 };
}
return Object.freeze({create});
})();
