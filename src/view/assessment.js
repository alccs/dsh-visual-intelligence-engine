function createAssessmentView(React, repository) {
  const h = React.createElement;
  const outcomes = { correct: '答对', incorrect: '答错', unknown: '不知道' };
  const choice = index => String.fromCharCode(65 + index);
  const button = (label, onClick, { primary = false, disabled = false, key = label } = {}) =>
    h('button', { type: 'button', className: 'vie-scene-button' + (primary ? ' is-primary' : ''), disabled, onClick, key }, label);

  function Review({ sheet, inputActions, headingRef, restart }) {
    const [status, setStatus] = React.useState('');
    const [draftText, setDraftText] = React.useState('');
    const grade = gradeAssessment(sheet.questions, sheet.answers);
    function followup(action) {
      const text = assessmentFollowup(sheet, grade, action);
      try {
        if (inputActions?.insertText?.(text, inputActions.captureInsertion())) {
          setStatus('已放入提问框，可编辑后发送。');
          return;
        }
      } catch { /* The editable draft below also works in the mobile gallery. */ }
      setDraftText(text);
    }
    const metrics = Object.entries(outcomes).map(([key, label]) =>
      h('div', { key, 'data-vie-outcome': key }, h('dt', null, label), h('dd', null, grade[key])));
    const rows = grade.results.map(({ question, answer, outcome, index }) =>
      h('li', { key: index },
        h('details', sheet.questions.length === 1 ? { open: true } : null,
          h('summary', null, h('span', null, '第 ' + (index + 1) + ' 题'), h('strong', null, outcomes[outcome])),
          h('p', null, question.question),
          h('p', null, '你的答案 ' + choice(answer) + '. ' + question.options[answer].label),
          h('p', null, '正确答案 ' + choice(question.correct) + '. ' + question.options[question.correct].label),
          (question.explanation ?? question.options[answer].feedback ?? question.options[question.correct].feedback)
            ? h('p', null, question.explanation ?? question.options[answer].feedback ?? question.options[question.correct].feedback) : null)));
    return h('div', { 'data-vie-assessment-result': true },
      h('h3', { tabIndex: -1, ref: headingRef }, sheet.title),
      h('dl', { className: 'vie-assessment-metrics' }, metrics),
      h('p', { className: 'vie-assessment-score' }, '正确率 ', h('strong', null, grade.percentage + '%')),
      h('ol', { className: 'vie-assessment-review', 'aria-label': '逐题结果' }, rows),
      h('div', { className: 'vie-assessment-actions' },
        grade.incorrect ? button('复练错题', () => followup('incorrect')) : null,
        grade.unknown ? button('复练不知道', () => followup('unknown')) : null,
        button('继续下一课', () => followup('next'), { primary: true }),
        restart ? button('再做一遍', restart) : null),
      status ? h('p', { role: 'status' }, status) : null,
      draftText ? h('label', { className: 'vie-assessment-draft' }, '提问草稿', h('textarea', { key: draftText, rows: 4, defaultValue: draftText })) : null);
  }

  return function AssessmentView({ config, version, sceneKey, nodeId, inputActions, pending, store }) {
    const key = JSON.stringify([sceneKey, nodeId]);
    const read = React.useCallback(() => repository.get(key), [key]);
    const record = React.useSyncExternalStore(repository.subscribe, read, read);
    const [confirming, setConfirming] = React.useState(false);
    const [history, setHistory] = React.useState(false);
    const [memoryOnly, setMemoryOnly] = React.useState(false);
    const [clearing, setClearing] = React.useState(false);
    const [clearStatus, setClearStatus] = React.useState('');
    const heading = React.useRef(null);
    const card = React.useRef(null);
    const moveFocus = React.useRef(false);
    const group = React.useId();
    const draft = activeAssessmentDraft(record, config.questions, version);
    const latest = record.attempts.findLast(attempt => attempt.version === version);
    const result = config.answers !== undefined ? config : draft ? null : latest;
    const index = draft?.index ?? 0;
    const answers = draft?.answers ?? config.questions.map(() => null);
    const answered = answers.filter(answer => answer !== null).length;
    const question = config.questions[index];
    const past = record.attempts.filter(attempt => attempt.id !== result?.id && (result || attempt.version !== version));

    React.useLayoutEffect(() => {
      if (moveFocus.current) heading.current?.focus();
      moveFocus.current = false;
    }, [index, confirming, history, result?.id]);
    const source = store.source;
    React.useEffect(() => {
      if (pending) return;
      store.setFigureProgress(nodeId, 'ready');
      if (typeof IntersectionObserver !== 'function' || !card.current) return;
      const mounted = performance.now();
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting) || store.source !== source) return;
        store.setFigureProgress(nodeId, 'ready', { visibleMs: performance.now() - mounted });
        observer.disconnect();
      });
      observer.observe(card.current);
      return () => observer.disconnect();
    }, [pending, store, nodeId, source]);

    function update(change) {
      const status = repository.update(key, change);
      if (status) {
        setMemoryOnly(status === 'memory');
        setClearStatus('');
      }
    }
    function edit(change) {
      update(current => {
        const saved = activeAssessmentDraft(current, config.questions, version);
        if (!saved && current.attempts.some(attempt => attempt.version === version)) return current;
        return { ...current, draft: change(saved ?? newAssessmentDraft(config.questions, version)) };
      });
    }
    function go(index) {
      moveFocus.current = true;
      edit(draft => ({ ...draft, index }));
    }
    function confirm(open) {
      moveFocus.current = true;
      setConfirming(open);
    }
    function submit() {
      if (!draft) return;
      update(current => submitAssessment(current, config, version, draft.id));
      confirm(false);
    }
    function restart() {
      moveFocus.current = true;
      update(current => ({ ...current, draft: newAssessmentDraft(config.questions, version) }));
    }
    function clearLocalRecord() {
      const status = repository.clear(key);
      setClearing(false);
      if (!status) {
        setClearStatus('无法清除本地记录，请稍后重试。');
        return;
      }
      setConfirming(false);
      setHistory(false);
      setMemoryOnly(false);
      setClearStatus('本题组的本地草稿与答卷记录已清除。');
    }
    function showHistory(open) {
      moveFocus.current = true;
      setHistory(open);
    }

    if (pending) return h('p', { role: 'status', className: 'vie-generation-status' }, '题组正在校验…');
    let body;
    if (history && past.length) {
      body = h(React.Fragment, null,
        h('h3', { tabIndex: -1, ref: heading }, '历史答卷'),
        past.slice().reverse().map(attempt => h('details', { key: attempt.id },
          h('summary', null, attempt.title + ' · ' + gradeAssessment(attempt.questions, attempt.answers).percentage + '%'),
          h(Review, { sheet: attempt, inputActions }))),
        h('div', { className: 'vie-assessment-actions' }, button('返回当前题组', () => showHistory(false))));
    } else if (result) {
      body = h(Review, { key: result.id ?? version, sheet: result, inputActions, headingRef: heading,
        restart: config.answers === undefined ? restart : undefined });
    } else if (confirming) {
      const unknown = answers.filter((answer, i) => answer === config.questions[i].unknown).length;
      body = h(React.Fragment, null,
        h('h3', { tabIndex: -1, ref: heading }, '交卷前确认'),
        h('p', { role: 'status' }, '已答 ' + answered + ' / ' + answers.length + ' 题 · 不知道 ' + unknown + ' 题'),
        answered < answers.length ? h('p', null, '答完所有题后可交卷。') : null,
        h('div', { className: 'vie-assessment-actions' },
          button('返回修改', () => confirm(false)), button('交卷并批改', submit, { primary: true, disabled: answered < answers.length })));
    } else {
      body = h(React.Fragment, null,
        h('header', null, h('h3', null, config.title), h('span', { role: 'status' }, '已答 ' + answered + ' / ' + answers.length + ' 题')),
        h('progress', { max: answers.length, value: answered, 'aria-label': '答题进度' }),
        h('fieldset', null,
          h('legend', { tabIndex: -1, ref: heading }, (index + 1) + '. ' + question.question),
          question.options.map((option, optionIndex) => h('label', { key: optionIndex, className: 'vie-assessment-choice' },
            h('input', { type: 'radio', name: group, checked: answers[index] === optionIndex, onChange: () => edit(current => {
              const next = [...current.answers];
              next[index] = optionIndex;
              return { ...current, answers: next };
            }) }),
            h('span', null, choice(optionIndex) + '. ' + option.label)))),
        h('div', { className: 'vie-assessment-actions' },
          answers.length === 1
            ? button('提交答案', submit, { primary: true, disabled: answered !== 1 })
            : button('上一题', () => go(index - 1), { disabled: index === 0 }),
          answers.length === 1 ? null
            : index + 1 < answers.length ? button('下一题', () => go(index + 1), { primary: true })
              : button('查看答题情况', () => confirm(true), { primary: true })));
    }
    return h('section', { ref: card, className: 'vie-assessment', 'data-vie-assessment': true },
      body,
      !history && !confirming && past.length && config.answers === undefined
        ? button('查看历史答卷', () => showHistory(true)) : null,
      config.answers === undefined && (record.draft || record.attempts.length > 0) && !confirming
        ? h('details', null, h('summary', null, '管理本地答题记录'),
          clearing ? h(React.Fragment, null,
            h('p', null, '将清除本题组的本地草稿和答卷，无法撤销；不会删除聊天内容或其他练习。'),
            h('div', { className: 'vie-assessment-actions' },
              button('取消', () => setClearing(false)),
              button('确认清除', clearLocalRecord)))
          : button('清除本题组记录', () => { setClearStatus(''); setClearing(true); }))
        : null,
      clearStatus ? h('p', { role: 'status' }, clearStatus) : null,
      memoryOnly ? h('p', { role: 'status' }, '浏览器无法保存，本次答卷保留在当前页面。') : null);
  };
}
