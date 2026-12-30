/* Data-only coordinate-map contract and pure geometry; no renderer, host, code, or network.
 * Proposed independent scienceMap document block. Input is untrusted JSON. */
const SCIENCE_MAP_LIMITS=Object.freeze({regions:32,vertices:128,points:2048,lines:24,landmarks:32,boundaries:16,presets:12,labels:48,lookupRows:32,segments:8,sliderSteps:1000000});
const SCIENCE_MAP_EPS=1e-10;
function validateScienceMapSpec(input){
 const L=SCIENCE_MAP_LIMITS,E=SCIENCE_MAP_EPS;
 const fail=m=>{throw Error('ScienceMap: '+m);};
 const object=(o,keys,where)=>{if(!o||typeof o!=='object'||Array.isArray(o)||![Object.prototype,null].includes(Object.getPrototypeOf(o)))fail('invalid '+where);for(const k of Object.keys(o))if(!keys.includes(k))fail('unknown '+where+'.'+k);return o;};
 const bounded=(n,where)=>{if(typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e9)fail('nonfinite or excessive '+where);return n;};
 const integer=(n,min,max,where)=>{if(!Number.isSafeInteger(n)||n<min||n>max)fail('invalid integer '+where);return n;};
 const text=(s,max,where)=>{if(typeof s!=='string'||s.length>max||/[\u0000-\u001f\u007f]/.test(s))fail('invalid text '+where);return s;};
 const label=(s,where)=>{if(!text(s,100,where).trim())fail('empty '+where);return s;};
 const color=(s,where)=>{if(typeof s!=='string'||!/^#[0-9a-fA-F]{6}$/.test(s))fail('invalid color '+where);return s.toLowerCase();};
 const list=(a,min,max,where)=>{if(!Array.isArray(a)||a.length<min||a.length>max)fail('invalid count '+where);return a;};
 const axis=(a,k)=>{object(a,['label','unit','min','max','step','decimals','ticks'],'axis '+k);const min=bounded(a.min,'axis min'),max=bounded(a.max,'axis max'),step=bounded(a.step,'axis step'),span=max-min;
   if(!(span>1e-9&&step>0&&step<=span&&span/step<=L.sliderSteps&&min+step!==min&&max-step!==max))fail('invalid or excessive axis lattice');
   const out={label:label(a.label,'axis label'),unit:text(a.unit??'',16,'axis unit'),min,max,step,decimals:integer(a.decimals??2,0,8,'axis decimals')};
   if(a.ticks!==undefined){out.ticks=list(a.ticks,2,12,'axis ticks').map(n=>bounded(n,'tick'));if(out.ticks.some((n,i)=>n<min||n>max||(i>0&&n<=out.ticks[i-1])))fail('unordered/out-of-bounds ticks');}
   return out;
 };
 object(input,['title','subtitle','axes','regions','lines','landmarks','boundaries','invariants','presets','initial','colors','lookup','legend'],'root');
 object(input.axes,['x','y'],'axes');
 const axes={x:axis(input.axes.x,'x'),y:axis(input.axes.y,'y')};
 function coordinate(n,a,where){bounded(n,where);if(n<a.min||n>a.max)fail('out-of-bounds '+where);return n;}
 const coordX=(n)=>coordinate(n,axes.x,'x'),coordY=n=>coordinate(n,axes.y,'y');
 const point=p=>{list(p,2,2,'point');return [coordX(p[0]),coordY(p[1])];};
 let allocated=0;const points=(p,min,where)=>{list(p,min,L.vertices,where);allocated+=p.length;if(allocated>L.points)fail('global geometry point budget exceeded');return p.map(point);};
 const ids=new Set();
 const regions=list(input.regions,1,L.regions,'regions').map((r,i)=>{
   object(r,['id','name','description','fill','phase','mix','polygon','label'],'region');
   if(typeof r.id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,47}$/.test(r.id)||ids.has(r.id)||['constructor','prototype'].includes(r.id))fail('invalid/duplicate region id');
   ids.add(r.id);const polygon=points(r.polygon,3,'polygon');scienceMapAssertPolygon(scienceMapNormalizePolygon(polygon,axes),fail);
   const v={id:r.id,name:label(r.name,'region name'),fill:color(r.fill,'region fill'),polygon};
   if(r.description!==undefined)v.description=text(r.description,300,'region description');
   if(r.phase!==undefined&&r.mix!==undefined)fail('phase and mix are exclusive');
   if(r.phase!==undefined)v.phase=label(r.phase,'phase');
   if(r.mix!==undefined){v.mix=list(r.mix,2,2,'mix').map(x=>label(x,'mix component'));if(v.mix[0]===v.mix[1])fail('duplicate mix component');}
   if(r.label!==undefined){list(r.label,3,3,'region label');v.label=[coordX(r.label[0]),coordY(r.label[1]),label(r.label[2],'region label')];}
   return v;
 });
 const lines=list(input.lines??[],0,L.lines,'lines').map(l=>{object(l,['name','points'],'line');return {name:label(l.name,'line name'),points:points(l.points,2,'line points')};});
 const landmarks=list(input.landmarks??[],0,L.landmarks,'landmarks').map(p=>{list(p,3,5,'landmark');const out=[label(p[0],'landmark'),coordX(p[1]),coordY(p[2])];if(p.length>=4)out.push(integer(p[3],-32,32,'landmark x offset'));if(p.length===5)out.push(integer(p[4],-32,32,'landmark y offset'));return out;});
 if(input.boundaries!==undefined&&input.invariants!==undefined)fail('use boundaries or legacy invariants, not both');
 const boundaries=list(input.boundaries??input.invariants??[],0,L.boundaries,'boundaries').map(r=>{object(r,['name','x0','x1','y','note'],'boundary');const v={name:label(r.name,'boundary name'),x0:coordX(r.x0),x1:coordX(r.x1),y:coordY(r.y),note:text(r.note??'',300,'boundary note')};if(!(v.x1>v.x0))fail('empty boundary');return v;});
 const presetNames=new Set(),presets=list(input.presets??[],0,L.presets,'presets').map(p=>{list(p,3,3,'preset');const n=label(p[0],'preset');if(presetNames.has(n))fail('duplicate preset');presetNames.add(n);return [n,coordX(p[1]),coordY(p[2])];});
 const initial=point(input.initial??[axes.x.min,axes.y.min]);
 const colors={};if(input.colors!==undefined){if(!input.colors||typeof input.colors!=='object'||Array.isArray(input.colors)||![Object.prototype,null].includes(Object.getPrototypeOf(input.colors)))fail('invalid colors');
 const entries=Object.entries(input.colors);list(entries,0,L.labels,'colors');for(const [k,v]of entries){label(k,'palette label');if(['constructor','prototype','__proto__'].includes(k))fail('unsafe palette key');colors[k]=color(v,'palette color');}}
 const legend=list(input.legend??[],0,L.labels,'legend').map(p=>{list(p,2,2,'legend item');return [label(p[0],'legend label'),color(p[1],'legend color')];});
 let lookup;
 if(input.lookup!==undefined){
   const l=object(input.lookup,['title','note','points','ranges'],'lookup');
   const fraction=n=>{if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1)fail('invalid fraction');return n;};
   function components(s,range){const names=new Set(),segments=list(s,1,L.segments,'segments').map(x=>{list(x,2,range?3:2,'segment');const n=label(x[0],'segment');if(names.has(n))fail('duplicate component');names.add(n);return [n,fraction(x[1]),...(x.length===3?[fraction(x[2])]:[])];});
    for(const endpoint of [1,2])if(Math.abs(segments.reduce((sum,x)=>sum+(x[endpoint]??x[1]),0)-1)>1e-8)fail('component fractions must sum to one');
    return segments;
   }
   const exact=list(l.points??[],0,L.lookupRows,'lookup points').map(r=>{object(r,['at','name','segments','note'],'lookup point');return {at:coordX(r.at),name:label(r.name,'lookup name'),segments:components(r.segments,false),note:text(r.note??'',300,'lookup note')};}).sort((a,b)=>a.at-b.at);
   const ranges=list(l.ranges??[],0,L.lookupRows,'lookup ranges').map(r=>{object(r,['min','max','name','segments','note'],'lookup range');const min=coordX(r.min),max=coordX(r.max);if(!(max>min&&(max-min)/(axes.x.max-axes.x.min)>E))fail('degenerate lookup range');return {min,max,name:label(r.name,'lookup name'),segments:components(r.segments,true),note:text(r.note??'',300,'lookup note')};}).sort((a,b)=>a.min-b.min);
   if(!exact.length&&!ranges.length)fail('empty lookup');
   const near=(a,b)=>Math.abs(a-b)/(axes.x.max-axes.x.min)<=E;
   if(exact.some((r,i)=>i>0&&near(r.at,exact[i-1].at)))fail('duplicate lookup point');
   if(ranges.some((r,i)=>i>0&&r.min<ranges[i-1].max))fail('overlapping lookup ranges');
   lookup={title:label(l.title,'lookup title'),note:text(l.note??'',300,'lookup note'),points:exact,ranges};
 }
 const clean={title:label(input.title,'title'),subtitle:text(input.subtitle??'',300,'subtitle'),axes,regions,lines,landmarks,boundaries,presets,initial,colors,legend,...(lookup?{lookup}:{})};
 // Reserve headroom for JSONL envelope, other node fields and UTF-8 expansion.
 if(new TextEncoder().encode(JSON.stringify(clean)).length>49152)fail('map exceeds 48 KiB payload budget');
 return clean;
}
function scienceMapNormalize(x,y,axes){return [(x-axes.x.min)/(axes.x.max-axes.x.min),(y-axes.y.min)/(axes.y.max-axes.y.min)];}
function scienceMapNormalizePolygon(poly,axes){return poly.map(([x,y])=>scienceMapNormalize(x,y,axes));}
function scienceMapCross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function scienceMapOnSegment(a,b,p){const e=SCIENCE_MAP_EPS,len=Math.hypot(b[0]-a[0],b[1]-a[1]);return len>e&&Math.abs(scienceMapCross(a,b,p))<=e*len&&p[0]>=Math.min(a[0],b[0])-e&&p[0]<=Math.max(a[0],b[0])+e&&p[1]>=Math.min(a[1],b[1])-e&&p[1]<=Math.max(a[1],b[1])+e;}
function scienceMapIntersect(a,b,c,d){
 const s=(x,y,z)=>{const v=scienceMapCross(x,y,z),t=SCIENCE_MAP_EPS*Math.hypot(y[0]-x[0],y[1]-x[1]);return v>t?1:v< -t?-1:0;};
 const oa=s(a,b,c),ob=s(a,b,d),oc=s(c,d,a),od=s(c,d,b);
 return oa*ob<0&&oc*od<0||oa===0&&scienceMapOnSegment(a,b,c)||ob===0&&scienceMapOnSegment(a,b,d)||oc===0&&scienceMapOnSegment(c,d,a)||od===0&&scienceMapOnSegment(c,d,b);
}
function scienceMapAssertPolygon(poly,fail){
 const e=SCIENCE_MAP_EPS,n=poly.length;let area=0;
 for(let i=0;i<n;i++){const a=poly[i],b=poly[(i+1)%n],c=poly[(i+2)%n];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])<=e)fail('repeated or unresolved polygon vertex');
  if(scienceMapOnSegment(a,b,c)||scienceMapOnSegment(b,c,a))fail('backtracking polygon edge');
  area+=a[0]*b[1]-a[1]*b[0];
  for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(scienceMapIntersect(a,b,poly[j],poly[(j+1)%n]))fail('self-intersecting polygon');}
 }
 if(Math.abs(area)<=e*2)fail('degenerate polygon area');
}
function scienceMapContains(poly,p){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const a=poly[j],b=poly[i];if(scienceMapOnSegment(a,b,p))return 'boundary';
 if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }return inside?'inside':'outside';}
function scienceMapOuterEdge(poly,p){
 const e=SCIENCE_MAP_EPS;return poly.some((a,i)=>{const b=poly[(i+1)%poly.length];return scienceMapOnSegment(a,b,p)&&[0,1].some(k=>[0,1].some(v=>Math.abs(a[k]-v)<=e&&Math.abs(b[k]-v)<=e&&Math.abs(p[k]-v)<=e));});
}
function scienceMapHorizontalSection(poly,y){
 const e=SCIENCE_MAP_EPS,hits=[],horizontal=[];
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i];
  if(Math.abs(a[1]-b[1])<=e&&Math.abs(y-a[1])<=e){horizontal.push([Math.min(a[0],b[0]),Math.max(a[0],b[0])]);continue;}
  if((a[1]<=y&&y<b[1])||(b[1]<=y&&y<a[1]))hits.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
 }
 if(horizontal.length){
  // At a declared chart-domain y edge, use its literal intervals; internal
  // horizontal edges are not automatically turned into tie-lines.
  if(Math.abs(y)>e&&Math.abs(y-1)>e)return null;
  horizontal.sort((a,b)=>a[0]-b[0]);const merged=[];
  for(const q of horizontal){const last=merged.at(-1);if(last&&q[0]<=last[1]+e)last[1]=Math.max(last[1],q[1]);else merged.push(q);}
  return merged;
 }
 hits.sort((a,b)=>a-b);if(hits.length%2)return null;
 const out=[];for(let i=0;i<hits.length;i+=2)if(hits[i+1]-hits[i]>e)out.push([hits[i],hits[i+1]]);return out;
}
function scienceMapProbe(spec,x,y){
 const E=SCIENCE_MAP_EPS,{axes}=spec,insideBounds=Number.isFinite(x)&&Number.isFinite(y)&&x>=axes.x.min&&x<=axes.x.max&&y>=axes.y.min&&y<=axes.y.max;
 if(!insideBounds)return {kind:'unknown',reason:'outside-domain'};
 const p=scienceMapNormalize(x,y,axes),near=(a,b,k)=>Math.abs(a-b)/(axes[k].max-axes[k].min)<=E;
 const declared=spec.boundaries.filter(b=>near(y,b.y,'y')&&(x>=b.x0||near(x,b.x0,'x'))&&(x<=b.x1||near(x,b.x1,'x')));
 if(declared.length)return {kind:'boundary',names:declared.map(b=>b.name),notes:declared.map(b=>b.note),reason:'declared-boundary'};
 const hits=spec.regions.map(r=>{const poly=scienceMapNormalizePolygon(r.polygon,axes);return {r,poly,kind:scienceMapContains(poly,p)};}).filter(h=>h.kind!=='outside');
 if(!hits.length)return {kind:'unknown',reason:'no-declared-region'};
 if(hits.length!==1){const reason=hits.filter(h=>h.kind==='inside').length>1?'overlapping-interiors':'multiple-region-membership';return {kind:'boundary',names:hits.map(h=>h.r.name),reason};}
 const {r,poly,kind}=hits[0],outer=kind==='boundary'&&scienceMapOuterEdge(poly,p);if(kind==='boundary'&&!outer)return {kind:'boundary',names:[r.name],reason:'polygon-edge'};
 const res={kind:'region',id:r.id,name:r.name,note:r.description??''};
 if(r.phase){res.mix=[{name:r.phase,frac:1}];return res;}
 const intervals=scienceMapHorizontalSection(poly,p[1]),possible=intervals?.filter(([l,h])=>outer?p[0]>=l-E&&p[0]<=h+E:p[0]>l+E&&p[0]<h-E)??[];
 if(possible.length!==1)return {...res,reason:'no-unique-section'};
 const [lo,hi]=possible[0],span=axes.x.max-axes.x.min;
 res.section=[axes.x.min+lo*span,axes.x.min+hi*span];
 if(!r.mix)return res;
 if(!(hi-lo>E))return {...res,reason:'degenerate-section'};
 const f=(hi-p[0])/(hi-lo);if(f< -E||f>1+E||!Number.isFinite(f))return {...res,reason:'outside-section'};
 const clamped=Math.max(0,Math.min(1,f));res.mix=[{name:r.mix[0],frac:clamped},{name:r.mix[1],frac:1-clamped}];return res;
}
function validateScienceMapState(spec,state){
 if(state==null)return {x:spec.initial[0],y:spec.initial[1]};
 if(!state||typeof state!=='object'||Array.isArray(state)||Object.keys(state).length!==2||!Object.hasOwn(state,'x')||!Object.hasOwn(state,'y'))throw Error('ScienceMap: invalid probe state');
 const {x,y}=state,{axes}=spec;if(!Number.isFinite(x)||!Number.isFinite(y)||x<axes.x.min||x>axes.x.max||y<axes.y.min||y>axes.y.max)throw Error('ScienceMap: probe state outside axes');return {x,y};
}
function scienceMapLookup(spec,x){
 const l=spec.lookup,a=spec.axes.x;if(!l||!Number.isFinite(x)||x<a.min||x>a.max)return null;
 const points=l.points.filter(p=>Math.abs(p.at-x)/(a.max-a.min)<=SCIENCE_MAP_EPS);if(points.length>1)return null;
 const exact=points[0],ranges=exact?[]:l.ranges.filter(r=>x>=r.min&&x<r.max);if(!exact&&ranges.length!==1)return null;
 const row=exact??ranges[0],t=exact?0:(x-row.min)/(row.max-row.min);
 return {name:row.name,note:row.note||l.note,mix:row.segments.map(s=>({name:s[0],frac:s.length===2?s[1]:s[1]+(s[2]-s[1])*t}))};
}
