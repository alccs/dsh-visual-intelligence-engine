# VIE component reference (generated)

学习模式：一两句白话直接给结论，不预告绘图或计划；追问只补卡住的一步，不重讲整课。依用户先、再、最后等理解顺序逐点讲，沿用题目数值、符号、单位、标记，不另编条件。图文同源：公式、控件、读数和练习答案一致；复核典型值、极值、退化条件（相等、零值、边界切换）与范围，未定义不画作正常结果。推导时解释新量和每步为何成立；只要标准答案就直接作答。公式和表格留在原生正文，不套固定栏目。必要图解释关系，flow就地出现，图后解释关键标记和变化；读图与例题互补，不重复讲同一算例。短标签，小屏拥挤纵排、分组或说明移回正文，不把整图缩成小字。输入变化能帮助理解时才做一个真实微实验，不捏造精确相界、阈值或读数。整课末尾练一题，追问不强加。练习按需要用独立 learning.numeric 或 learning.questions（correct 从0开始），提交前不泄露答案或解析；用户不要练习就省略。

VIE面向任意主题：先选最有效的表达，不是每个问题或每段正文都要出图。短事实、公式推导、代码及精确表格用Harness原生正文；图用于揭示关系、结构、过程、趋势或参数变化。一张图够就停止；同一个知识点的互补子图可组成一个局部group，用一段文字解读，真实对比才并排。数据图优先graphic/chart，流程优先原生Flow。可通过改变参数、条件或步骤揭示因果关系的机制，优先一个最小而真正可操作的交互；静态事实无此需求不加控件。自由图用SVG/Canvas或内置VIE.scene3d；三维的Three.js、相机和几何已本地提供。复用VIE.svg、VIE.animate、VIE.ui.toolbar/readouts以及document.controls/bindings，不重复生成控件、坐标轴和箭头。document.controls在图下紧凑排列，slider自带数值输入，可选unit。控件沿用A式中性UI，图形自由配色。同一主图的多个阶段优先learning数据块的baseHtml+stages.patches，仅给各步变化与values读数；旧stage.html仍可用。回答用原生正文组织；确需同一局部交互反馈或明确要求连续图文专题时可用 article。多张独立图配原生正文，不要并行堆砌独立图，不把章节塞进同一个SVG。并列用于真实比较或共享交互。文章里的解读写在text段；文章外的详细推导、原生公式与表格可由Harness正文渲染。曲线、端点、标注、箭头与读数使用同一组数据和g.coordinates映射；保留实际连接与方向，明确单位、来源、假设，未知数值标为示意。窄屏保持完整图形与可读标注，需要时分步或展开。选择题使用learning.questions，correct必填且从0开始；数值填空使用独立learning.numeric，输入答案后反馈；两类均不在提交前泄露答案。调用真实工具，visualId不是图片URL；修图使用visualId/baseRevision/changes保留其他图。优先局部替换；结构化块可用updates修改已有字段。仅已提交或waiting不等于已经显示成功。

Document fields: caption, type, title, controls, derive, layout, blocks

## learning

Fields: type, title, key, legend, note, stages, quiz, questions, numeric, baseHtml, baseMobileHtml, readouts, mode, answers

Shared SVG: baseHtml once, stages[{label,patches?:[{target:id,attrs?,text?,visible?}],values?}], readouts?:[{id,label,unit?}]. Every stage is applied from base; no repeated SVG or JS. Validated generic learning UI, no JavaScript needed. Use questions:[{title?,question,options:[{label,feedback?}],correct,explanation?}] for 1–32 question exercises. Optional quiz:{question,options:[{label,feedback}],correct:1}. For an independent numeric fill-in exercise use numeric:{question,fields:[{label,answer,unit?,tolerance?}],explanation?}; 1-6 fields, finite numeric answers, absolute tolerance defaults to 0. Do not mix numeric with quiz/questions/stages or with mode:"assessment". One final numeric block may follow the completed article visual/text pairs. Show feedback only after submission. Stages, quiz, questions or numeric required. For no-hints or final grading use learning {mode:"assessment",title,questions:[{question,options:[{label}],correct,unknown?,concept?,explanation?}]}. correct and unknown are zero-based; unknown is a distinct optional choice. Omit answers on new tests. Set answers:[optionIndex,...] only for a completed previous answer sheet; the engine computes the grade.

## group

Fields: type, layout, title, blocks

Article-only local group representing one teaching point: {type:"group",layout:"grid"|"stack",title?,blocks:[2-4 visual blocks]}. Children may be figure/chart/graphic/experiment/visual; no nested groups, text or learning. A group is followed by one article text block explaining the shared relationship, not one paragraph per child. Grid only for aligned comparisons or synchronized views, wraps on narrow screens; stack if vertical fits better. Each child consumes one visual unit; total article max four visual units.

## graphic

Fields: type, kind, title, items, unit, subtitle, note, metrics, controls, commit

Use type:"graphic", not "visual", for bars/donut/vectors/comparison/status/panel. For a local interactive panel use kind:panel, controls:[1–4 local controls], items:[{key,label,unit?,offset?,format?}] linked to controls. Formats hex:4/bin:8 pad integers. Optional commit:{label,by:selectorKey,value:otherKey,initial?} applies only to the selected target and keeps other values. Engine-rendered bars/donut/vectors: items:[{label,value}] or vectors [{label,x,y}], optional tone. Generic comparison: items:[{group,label,value,tone?}], 2–12 entries; same unit, common zero axis; status: items:[{label,status,tone?}], 1–24 entries. For comparison/status optional subtitle, note (source or limitation), metrics:[{label,value,unit?,tone?}] only with known finite values. Tones: primary, secondary, accent, warning, muted, success, danger (success/danger for comparison/status only). No HTML/CSS/JS required.

## chart

Fields: type, title, x, y, series, regions, controls, inputs, bindings, note

Formula/data line curves, region fills. Per chart: 1–6 series, at most 4 controls, 4 shared bindings and 8 derived inputs. Combine same-style scatter points; for larger linked geometry use a bounded figure or separate focused charts. Series mark can be line (default), step, stem or scatter. Step/stem/scatter require discrete points, not expr. keyPoints/breaks are only allowed with expr; never add keyPoints or breaks to points series, including samples with a known peak. For line, stem or scatter either coordinate can be a declared local bound key, e.g. points:[["position","height"]]. Step x must be fixed and nondecreasing, y can be bound. Stem baseline defaults to 0, lies inside y range; single point is valid for stem/scatter. Use stem for discrete spectral lines or isolated impulses, scatter for samples, step for piecewise constant data; do not falsely connect distinct observations. Chart-level bindings map variable names to shared control/derived keys; do not repeat them inside series. Use PI or pi for the constant 3.14159 (explicitly bound lowercase pi keeps its variable value). For a moving point on a formula curve, set series[{label,expr,cursor}] with cursor equal to a local control or binding key for its x coordinate. To vary the curve, reference the bound parameter in expr. X axis supports optional scale:"log" with positive increasing min/max, positive raw coordinates, and real x values (not exponents); y stays linear. KeyPoints, breaks and cursor use actual x units. Formula variable: x regardless of axis label; powers: ** (not ^). Use stable sigmoid(z)=1/(1+exp(-z)) or tanh(z) for saturation; both take one argument. Legacy bounded decreasing logistic 1/(1+exp(clamp(z,-27,27))) approximates sigmoid(-z); use sigmoid(-z) instead.

## scienceMap

Fields: type, spec

Data-only two-coordinate map with axes:{x,y:{label,unit?,min,max,step,decimals?,ticks?}}, regions:[{id,name,fill:"#RRGGBB",polygon:[[x,y],...],description?,label?:[x,y,text],phase?,mix?:[leftName,rightName]}], lines?:[{name,points:[[x,y],...]}], landmarks?:[[label,x,y,dx?,dy?]], boundaries?:[{name,x0,x1,y,note?}], presets?:[[label,x,y]], initial:[x,y], colors?,legend?,lookup?. Region phase indicates a declared single phase; mix explicitly means linear interpolation on a unique horizontal section, with left/right order. Without that physical meaning, omit mix. Boundary, overlap, unknown and missing data cannot yield inferred proportions. Use only for actual polygon/coordinate data with clear units/model/schematic limits, not arbitrary geometry or external data. lookup:{title,note?,points?:[{at,name,segments:[[name,fraction]],note?}],ranges?:[{min,max,name,segments:[[name,startFraction,endFraction?]],note?}]}; x ranges never overlap, fractions total one, exact point overrides and missing data remains unknown. No code.

## visual

Fields: type, kind, spec

Use type:"visual" with spec for Flow/RelationGraph/Timeline/Diagram/Animation only. Flow {title,nodes:[{id,label,detail?}],edges:[{from,to,label?}],presentation?:overview|guided} uses topology-based overview or guided navigation, defaults by session mode; controls are reusable across subjects. RelationGraph, Timeline, Diagram and Animation also supported. Diagram coordinates may bind /shared/key or /derived/key.

## figure

Fields: type, title, html, css, js, state, height, bindings

Reactive SVG: VIE.svg({root:"#plot",width:520,height:260,draw:({g,state})=>{g.circle({at:[state.x,80],radius:8});}}). The engine clears/rebuilds on state/theme changes. bindings only update VIE.state; they do not rerun JS. Manual VIE.onState(s=>handle.set(...)) remains supported. Prefer a meaningful control for variable relationships/processes; static explanations may stay static. Built-in SDK: VIE.scene3d({root,height}) provides offline Three.js, camera/light/orbit/zoom and box/sphere/cylinder/torus/helix/mesh/group; use VIE.animate for motion, no CDN/npm/project setup. VIE.svg({root,width,height}) -> line/arrow/circle/rect/path/curve/angle/dimension/axes/label/group; geometry uses [x,y] points (x/y and cx/cy/r aliases accepted); strokeWidth is stroke thickness, rect.width is geometry. g.coordinates({x:[min,max],y:[min,max],bounds:[left,top,width,height]}) maps data with point/line/series/marker. Returned handles have set(next). VIE.canvas({root,height?,draw}), VIE.animate({root,duration,stateKey,render}) reuse state, resize and transport controls. For complex Canvas layouts, figure.height sizes the frame, not the Canvas; when needed, set Canvas height (e.g. 300) or CSS height/min-height. At narrow widths reduce padding, wrap labels using measureText, and keep a usable plot area. Prefer DOM readouts and native controls. SDK details are in the skill. Learning UI: VIE.mountLearning({root:"#lesson",key:"lesson",title,legend?,note?,stages:[{label,title,caption,html,mobileHtml?}],quiz?:{question,options:[{label,feedback}],correct:0}}) supplies generic stages, local quiz feedback and state. One focused diagram in an isolated HTML/CSS/JS sandbox; do not pack independent chapters into numbered SVG mini-panels. Use one block per concept in article layout, or separate native flow calls with prose in between. bindings map state keys to shared controls/derived keys.

## experiment

Fields: type, template, parameters, title

Optional existing experiment shortcut, never a topic restriction.

## text

Fields: type, title, body

An opening definition is optional. Follow each visual with one or more text blocks. New subheadings and lists can use separate text. Use a string body with blank lines between paragraphs and an optional string title (max 100 UTF-16 units). Long bodies split automatically. Supports bold, inline code, headings, simple lists, safe short TeX and simple GFM tables; no HTML, links, images, fences, or arbitrary macros. Unsupported text remains inert; use ordinary native prose for detailed derivations. For mutable values, use {{/shared/duty|integer}}% and {{/derived/average|fixed:2}} V from the same controls/derive keys. Avoid repeating the article in the final reply.

## Controls

- slider → Slider
- number → NumberInput
- select → SegmentedControl
- toggle → Toggle

Controls are numeric. Sliders include a numeric entry; optional unit is bounded to 16 characters. Parameters sit below graphics in a compact responsive panel. toggle uses 0/1; select uses options [{label,value}]. derive maps unique keys to bounded numeric expressions. layout is stack (default) or grid.
