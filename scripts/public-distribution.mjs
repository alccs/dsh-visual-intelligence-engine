import fs from 'node:fs';
import path from 'node:path';

export const PUBLIC_TESTS=['control-presentation','command-feedback','workflow-operations','client-chunks','prompt-budget','sdk-preview','diagnostics','learning-repair','study','evaluation','graphics-lifecycle','stability-patch','workflow-followup','sdk-compatibility','render-feedback','versioning','content-evidence','shared-stages','field-repair','performance','parameter-layout','mobile','assessment','science-map','native-article-markdown','final-text-recovery','lesson-start','assembled-article-contract','canvas-authoring-contract','text-math-slots','inline-tex','study-exit-check','release-gate-contract','pedagogy-guide','function-release-intent','proactive-guide','proactive-heldout','proactive-intent-routing','proactive-template-contract','proactive-donut-evidence','proactive-workflow-codex','proactive-graphic-alias'].map(name=>'tests/'+name+'.test.mjs');
// Reviewed existing private/local fixtures and tests. New test files require classification.
export const LOCAL_ONLY_TESTS=["tests/article-flow.test.mjs", "tests/audit-regression.test.mjs", "tests/authoring-choice.test.mjs", "tests/auto-policy.test.mjs", "tests/axis-alias-regression.test.mjs", "tests/canvas-wrapper-sizing.test.mjs", "tests/chart-binding-pi.test.mjs", "tests/chart-local-panel.test.mjs", "tests/chart-log-axis.test.mjs", "tests/chart-marks.test.mjs", "tests/chart-visual-profile.test.mjs", "tests/contract.test.mjs", "tests/control-theme-neutral.test.mjs", "tests/document.test.mjs", "tests/elastic-repair.test.mjs", "tests/expand-icon.test.mjs", "tests/experiments.test.mjs", "tests/flow.test.mjs", "tests/flow-ui.test.mjs", "tests/format-guard.test.mjs", "tests/group-budget-native-points.test.mjs", "tests/identity.test.mjs", "tests/interaction-opportunity.test.mjs", "tests/interactive-article.test.mjs", "tests/mode-labels.test.mjs", "tests/native-header-unified.test.mjs", "tests/numeric-stability.test.mjs", "tests/optimization.test.mjs", "tests/output-budget.test.mjs", "tests/progressive.test.mjs", "tests/published-ownership.test.mjs", "tests/questions.test.mjs", "tests/reactive.test.mjs", "tests/regression.test.mjs", "tests/repair-slot-cost.test.mjs", "tests/research-opportunity.test.mjs", "tests/research-schema-repair.test.mjs", "tests/semantic-group.test.mjs", "tests/speed-placement.test.mjs", "tests/stage-local.test.mjs", "tests/study-final-fallback.test.mjs", "tests/study-reading.test.mjs", "tests/transmission.test.mjs", "tests/visual-only.test.mjs", "tests/visual-planning.test.mjs", "tests/visual-quality-audit.test.mjs", "tests/workflow.test.mjs", "tests/workflow-output-intent.test.mjs", "tests/workflow-reader034.test.mjs"];
export function assertTestClassification(root){
 const actual=fs.readdirSync(path.join(root,'tests')).filter(n=>n.endsWith('.test.mjs')).map(n=>'tests/'+n);
 const classified=new Set([...PUBLIC_TESTS,...LOCAL_ONLY_TESTS]);
 const unknown=actual.filter(n=>!classified.has(n));
 const missingPublic=PUBLIC_TESTS.filter(n=>!actual.includes(n));
 if(unknown.length||missingPublic.length)throw Error('Test classification incomplete: '+JSON.stringify({unknown,missingPublic}));
 return actual;
}
export const PUBLIC_SCRIPTS=['build.mjs','build-metrics.mjs','version-info.mjs','version.mjs','verification-hash.mjs','verified-installer.mjs','public-distribution.mjs','release.mjs','release-assets.mjs','archive-release.mjs','export-demo.mjs','demo-app.js','synthetic-history.mjs','learning-reference-scenes.json','browser-driver.mjs','browser-responsive.mjs','browser-controls.mjs','browser-render-repair.mjs','browser-sdk.mjs','browser-quality.mjs','browser-command-feedback.mjs','browser-preview.mjs','browser-preview-audit.mjs','browser-session-fixes.mjs','verify-public.mjs','evaluate.mjs','eval-tasks.mjs','browser-031.mjs','browser-0311.mjs','browser-0312.mjs','measure-stages.mjs','source-checks.mjs','check.mjs','browser-0313.mjs','browser-0315.mjs','browser-assessment.mjs'];
export const PUBLIC_DOCS=['DELIVERY-035.md','ARCHITECTURE.md','BUILD-METRICS.json','VERSIONING.md','FIXES-0.31.1.md','FIXES-0.31.2.md','FIXES-0.31.3.md','MOBILE-0.31.5.md','FIXES-0.31.6.md','OPTIMIZATIONS-0.31.0.md','EVALUATION-0.31.0.md','OPTIMIZATIONS-0.30.5.md','EVALUATION-0.30.5.md','EVALUATION-0.30.1.md','ROADMAP-0.30.5.md','UI-COMPONENTS-A.md'];
PUBLIC_SCRIPTS.push('browser-article-compact.mjs','browser-gallery-wheel.mjs','browser-phase-heldout.mjs','browser-science-map.mjs','science-map-fixtures.mjs','browser-visual-release.mjs','numeric-exercise-regression.mjs');
export function distributionFiles(root,version,tarball){
  const walk=folder=>fs.readdirSync(path.join(root,folder),{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(folder+'/'+entry.name):[folder+'/'+entry.name]);
  return [...new Set([
    ...['README.md','INSTALL.md','LICENSE','THIRD-PARTY-NOTICES.txt','package.json','package-lock.json','.gitignore','.gitattributes','.node-version'],
    ...(fs.existsSync(path.join(root,'CHANGELOG.md'))?['CHANGELOG.md']:[]),
    ...['src','package'].flatMap(walk).filter(p=>!/^package\/assets\/mobile\/.*\.png$/.test(p)),
    ...fs.readdirSync(path.join(root,'scripts')).filter(name=>name.includes('example')&&name.endsWith('.mjs')||PUBLIC_SCRIPTS.includes(name)).map(name=>'scripts/'+name),
    ...[...PUBLIC_TESTS,...PUBLIC_DOCS.map(name=>'docs/'+name)].filter(name=>fs.existsSync(path.join(root,name))),
    ...(fs.existsSync(path.join(root,'docs/readme'))?walk('docs/readme').filter(name=>/\.(?:png|jpg|svg)$/.test(name)):[]),
    ...(fs.existsSync(path.join(root,'screenshots'))?walk('screenshots').filter(name=>/sdk-|progressive-final/.test(name)&&name.endsWith('-'+version+'.png')):[]),
    'dist/VIE-Interactive-'+version+'.html','dist/'+tarball
  ])].sort();
}
