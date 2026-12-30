import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assessmentAnswers, assessmentLesson } from './assessment-examples.mjs';
import { browserDriver } from './browser-driver.mjs';
import { VERSION } from './version-info.mjs';

const browser = browserDriver('assessment');
const checks = [];
const quiz = '#stage [data-vie-answer-item="assessment-1"] [data-vie-assessment]';
const standalone = '#stage [data-vie-assessment]';
function pass(name, value) {
  assert.ok(value, name);
  checks.push(name);
  console.log('PASS ' + name);
}
function click(name) {
  const { refs } = browser.run('snapshot', '-i');
  const button = Object.entries(refs).find(([, entry]) => entry.role === 'button' && entry.name === name);
  assert.ok(button, name);
  browser.run('click', '@' + button[0]);
  browser.frames();
}
function select(root, option) {
  browser.run('click', root + ' label:nth-of-type(' + (option + 1) + ')');
  browser.frames();
}
function read(root, expression) {
  return browser.ev('((card) => ' + expression + ')(document.querySelector(' + JSON.stringify(root) + '))');
}

try {
  browser.open('assessment-lesson');
  browser.run('set', 'viewport', '960', '900');
  browser.run('wait', quiz + ' input');
  pass('the old grade, lesson prose and new test appear in chronological order', browser.ev(`(() => {
    const rows = [...document.querySelector('[data-vie-chapters]').children];
    return rows[0].querySelector('[data-vie-assessment-result]') &&
      rows[1].textContent.includes('新课 · 方程两边') &&
      rows[2].querySelector('input[type=radio]') &&
      !document.querySelector('#stage iframe');
  })()`));
  pass('the test initially shows progress and leaves answer explanations out of the DOM', read(quiz,
    'card.textContent.includes("已答 0 / 6") && !card.textContent.includes("正确答案") && !card.querySelector("[data-vie-assessment-result]")'));
  select(quiz, 1);
  click('下一题');
  click('上一题');
  pass('the previous answer is selected and can be changed', read(quiz, 'card.querySelectorAll("input")[1].checked'));
  select(quiz, assessmentAnswers[0]);
  for (let i = 1; i < assessmentAnswers.length; i++) click('下一题');
  click('查看答题情况');
  pass('a partial answer sheet cannot be submitted', read(quiz,
    'card.textContent.includes("已答 1 / 6") && [...card.querySelectorAll("button")].find(b => b.textContent === "交卷并批改").disabled'));
  click('返回修改');
  for (let i = 1; i < assessmentAnswers.length; i++) click('上一题');
  pass('the edited selection survived returning from confirmation', read(quiz, 'card.querySelectorAll("input")[0].checked'));
  for (const answer of assessmentAnswers.slice(1)) {
    click('下一题');
    select(quiz, answer);
  }
  browser.run('reload');
  browser.run('wait', quiz + ' input:checked');
  pass('reloading restores the sixth question and all selections', read(quiz,
    'card.querySelector("legend").textContent.startsWith("6.") && card.textContent.includes("已答 6 / 6") && card.querySelectorAll("input")[4].checked'));

  const renamed = structuredClone(assessmentLesson[1].document);
  renamed.blocks[0].title = '本课测验 · 修订标题';
  browser.ev('VIEDemo.setSource(VIE.documentSceneSource(' + JSON.stringify(renamed) + '),"assessment-1"); true');
  browser.run('wait', standalone + ' input:checked');
  pass('a title-only revision retains the draft', read(standalone,
    'card.querySelector("h3").textContent.includes("修订标题") && card.textContent.includes("已答 6 / 6")'));
  click('查看答题情况');
  pass('full confirmation counts the two unknown selections separately', read(standalone,
    'card.textContent.includes("不知道 2 题") && ![...card.querySelectorAll("button")].find(b => b.textContent === "交卷并批改").disabled'));
  click('交卷并批改');
  pass('submission shows three correct, one wrong, two unknown and a 50% score', read(standalone,
    '[...card.querySelectorAll(".vie-assessment-metrics dd")].map(n => n.textContent).join(",") === "3,1,2" && card.textContent.includes("50%")'));
  browser.run('click', standalone + ' .vie-assessment-review li:nth-child(4) summary');
  pass('the submitted review exposes the actual answer and explanation', read(standalone,
    'card.querySelector(".vie-assessment-review li:nth-child(4) details").open && card.textContent.includes("先减 1 再除以 2")'));
  click('复练错题');
  pass('wrong-answer practice inserts only its concept into an editable draft', browser.ev(`(() => {
    const text = document.querySelector('#draft').value;
    return text.includes('两步方程') && !text.includes('两边同乘');
  })()`));
  browser.ev('document.querySelector("#draft").value=""; true');
  click('复练不知道');
  pass('unknown-answer practice uses the two uncertainty concepts', browser.ev(`(() => {
    const text = document.querySelector('#draft').value;
    return text.includes('两边同乘') && text.includes('代回检验') && !text.includes('两步方程');
  })()`));
  browser.ev('document.querySelector("#draft").value=""; true');
  click('继续下一课');
  pass('the next lesson draft carries the submitted selections', browser.ev(
    'document.querySelector("#draft").value.includes("1.A 2.B 3.C 4.B 5.E 6.E")'));
  browser.ev('VIEDemo.remount(); true');
  browser.run('wait', standalone + ' [data-vie-assessment-result]');
  pass('a submitted result survives remount and cannot be submitted twice', read(standalone,
    'card.textContent.includes("50%") && !card.textContent.includes("交卷并批改")'));
  browser.run('screenshot', '--full', path.join(browser.root, 'screenshots', 'assessment-result-' + VERSION + '.png'));

  const changed = structuredClone(renamed);
  changed.blocks[0].questions[0].correct = 1;
  browser.ev('VIEDemo.setSource(VIE.documentSceneSource(' + JSON.stringify(changed) + '),"assessment-1"); true');
  browser.run('wait', standalone + ' input');
  pass('a changed answer key starts a fresh draft', read(standalone, 'card.textContent.includes("已答 0 / 6")'));
  click('查看历史答卷');
  pass('an earlier result can still be reviewed against its original key', read(standalone, 'card.textContent.includes("历史答卷") && card.textContent.includes("50%")'));
  const single = structuredClone(renamed);
  single.blocks[0].title = '课后小练习';
  single.blocks[0].questions = [single.blocks[0].questions[0]];
  browser.ev('VIEDemo.setSource(VIE.documentSceneSource(' + JSON.stringify(single) + '),"single-assessment"); true');
  browser.run('wait', standalone + ' input');
  pass('single question requires a selection and has no confirmation navigation', read(standalone,
    '[...card.querySelectorAll("button")].find(b => b.textContent === "提交答案").disabled && !card.textContent.includes("查看答题情况") && !card.textContent.includes("正确答案")'));
  select(standalone, 1);
  select(standalone, 4);
  pass('single answer may be changed and explanation stays out of DOM until submit', read(standalone,
    'card.querySelectorAll("input")[4].checked && !card.textContent.includes("两边同时减 4") && !card.querySelector("[data-vie-assessment-result]")'));
  click('提交答案');
  pass('one click grades the unknown choice and automatically opens its explanation', read(standalone,
    'card.querySelector("[data-vie-assessment-result]") && card.querySelector(".vie-assessment-review details").open && card.textContent.includes("两边同时减 4") && [...card.querySelectorAll(".vie-assessment-metrics dd")].map(n => n.textContent).join(",") === "0,0,1"'));
  click('再做一遍');
  pass('retake hides previous answer and disables an incomplete submission', read(standalone,
    '!card.textContent.includes("两边同时减 4") && [...card.querySelectorAll("button")].find(b => b.textContent === "提交答案").disabled'));
  select(standalone, 0);
  click('提交答案');
  pass('single question retry receives the correct score with no second confirmation', read(standalone,
    'card.textContent.includes("100%") && card.querySelector(".vie-assessment-review details").open && !card.textContent.includes("交卷并批改")'));
  browser.ev('VIEDemo.remount(); true');
  browser.run('wait', standalone + ' [data-vie-assessment-result]');
  pass('single submitted result stays visible after remount', read(standalone,
    'card.textContent.includes("100%") && card.querySelector(".vie-assessment-review details").open'));
  
  browser.ev('VIEDemo.select("mobile-gallery"); VIEDemo.galleryUpdate({visualId:"assessment-gallery",anchorCallId:"assessment-1",title:"测验",source:VIE.documentSceneSource(' + JSON.stringify(renamed) + ')}); true');
  browser.run('select', '[aria-label="选择 VIE 图解"]', 'assessment-gallery');
  browser.run('wait', standalone + ' [data-vie-assessment-result]');
  pass('the mobile gallery opens the same session answer sheet', read(standalone, 'card.textContent.includes("50%")'));
  browser.ev('VIEDemo.gallerySession("other-session"); true');
  browser.run('wait', standalone + ' input');
  pass('a different session has a fresh answer sheet', read(standalone, 'card.textContent.includes("已答 0 / 6")'));
  select(standalone, 1);
  browser.run('click', standalone + ' > details > summary');
  browser.frames();
  click('清除本题组记录');
  click('取消');
  pass('cancelling record deletion preserves the selected option', read(standalone, 'card.querySelectorAll("input")[1].checked'));
  click('清除本题组记录');
  click('确认清除');
  pass('confirmed deletion clears the local draft of only this card', read(standalone,
    'card.textContent.includes("已答 0 / 6") && !card.querySelector("input:checked")'));
  browser.ev('VIEDemo.remount(); true');
  browser.run('wait', standalone + ' input');
  pass('deleted local record does not reappear after remount', read(standalone, '!card.querySelector("input:checked") && card.textContent.includes("已答 0 / 6")'));
  browser.ev('VIEDemo.gallerySession("offline-demo"); true');
  browser.run('wait', standalone + ' [data-vie-assessment-result]');
  pass('record deletion leaves the other session submitted sheet intact', read(standalone, 'card.textContent.includes("50%")'));
  browser.ev('VIEDemo.gallerySession("other-session"); true');
  browser.run('wait', standalone + ' input');
  for (const width of [390, 320]) {
    browser.run('set', 'viewport', String(width), '900');
    browser.frames();
    pass('the question card fits ' + width + 'px', browser.ev('document.documentElement.scrollWidth <= innerWidth'));
  }
  browser.run('click', '#theme');
  pass('dark mode retains the controls and browser reports no error', read(standalone, 'card.querySelectorAll("input").length === 5') &&
    (browser.run('errors').errors ?? []).length === 0);
  fs.writeFileSync(path.join(browser.root, 'docs/validation/assessment-browser.json'),
    JSON.stringify({ version: VERSION, passed: true, checks, realDevice: false, externalModelRequests: 0 }, null, 2) + '\n');
} finally {
  browser.close();
}
