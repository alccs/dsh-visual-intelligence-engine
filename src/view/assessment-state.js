const EMPTY_ASSESSMENT_RECORD = { draft: null, attempts: [] };

/** Store answer sheets separately from transient figure checkpoints. */
function createAssessmentRepository(storage) {
  const prefix = 'vie:assessment:v1:';
  const cache = new Map();
  const listeners = new Set();

  function decode(raw) {
    if (typeof raw !== 'string' || raw.length > 400000) return EMPTY_ASSESSMENT_RECORD;
    try {
      const record = JSON.parse(raw);
      const draft = record.draft;
      const attempts = [];
      for (const item of (Array.isArray(record.attempts) ? record.attempts.slice(-8) : [])) {
        if (typeof item?.id !== 'string' || item.id.length > 100 || item.answers === undefined) continue;
        try {
          const sheet = validateAssessment({ title: item.title, questions: item.questions, answers: item.answers });
          attempts.push({ ...sheet, id: item.id, version: assessmentVersion(sheet.questions) });
        } catch { /* An invalid sheet cannot become a score. */ }
      }
      return {
        draft: typeof draft?.id === 'string' && draft.id.length <= 100 && typeof draft.version === 'string' &&
          Number.isInteger(draft.index) && Array.isArray(draft.answers) && draft.answers.length <= 32 ? draft : null,
        attempts
      };
    } catch {
      return EMPTY_ASSESSMENT_RECORD;
    }
  }

  function refresh(key) {
    const cached = cache.get(key);
    let raw;
    try { raw = storage?.getItem(key); } catch { return cached?.record ?? EMPTY_ASSESSMENT_RECORD; }
    if (cached && cached.raw === raw) return cached.record;
    const record = decode(raw);
    cache.set(key, { raw, record });
    return record;
  }

  function notify() {
    for (const listener of listeners) listener();
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get(key) {
      const storageKey = prefix + key;
      return cache.get(storageKey)?.record ?? refresh(storageKey);
    },
    update(key, change) {
      const storageKey = prefix + key;
      const previous = refresh(storageKey);
      const next = change(previous);
      if (next === previous) return false;
      let raw = cache.get(storageKey)?.raw;
      let saved = false;
      try {
        if (storage) {
          const encoded = JSON.stringify(next);
          storage.setItem(storageKey, encoded);
          raw = encoded;
          saved = true;
        }
      } catch { /* Keep the in-memory answer sheet available when storage is full. */ }
      cache.set(storageKey, { raw, record: next });
      notify();
      return saved ? true : 'memory';
    },
    // Explicit user-initiated deletion of one structured assessment key only.
    // If a persistent record cannot be removed, leave the visible record intact.
    clear(key) {
      const storageKey = prefix + key;
      if (storage) {
        try { storage.removeItem(storageKey); }
        catch { return false; }
      }
      cache.set(storageKey, { raw: storage ? null : undefined, record: EMPTY_ASSESSMENT_RECORD });
      notify();
      return storage ? true : 'memory';
    },
    onStorage(event) {
      if (event.storageArea !== storage) return;
      if (event.key === null) cache.clear();
      else if (cache.has(event.key)) refresh(event.key);
      else return;
      notify();
    }
  };
}

function activeAssessmentDraft(record, questions, version) {
  const draft = record.draft;
  return draft?.version === version && draft.index >= 0 && draft.index < questions.length &&
    validAssessmentAnswers(questions, draft.answers, true) ? draft : null;
}

function newAssessmentDraft(questions, version) {
  const id = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  return { id, version, index: 0, answers: questions.map(() => null) };
}

function submitAssessment(record, config, version, id) {
  const draft = activeAssessmentDraft(record, config.questions, version);
  if (!draft || draft.id !== id || !validAssessmentAnswers(config.questions, draft.answers) ||
      record.attempts.some(attempt => attempt.id === id)) return record;
  const attempt = { title: config.title, questions: config.questions, answers: [...draft.answers], id, version };
  return { draft: null, attempts: [...record.attempts.slice(-7), attempt] };
}

function assessmentFollowup(sheet, grade, action) {
  const request = {
    incorrect: '请只复练本次答错的考点，出一组同类型的新题，交卷后统一批改。',
    unknown: '请只复练本次选了不知道的考点，出一组同类型的新题，交卷后统一批改。',
    next: '请根据这次已交卷的答卷先复盘上一课，再讲解下一课，最后出一组无提示测验。'
  }[action];
  const selected = grade.results.filter(row => action === 'next' ? row.outcome !== 'correct' : row.outcome === action);
  const topics = [...new Set(selected.map(row => (row.question.concept ?? row.question.question).slice(0, 100)))].slice(0, 12);
  const answers = action === 'next' ? '\n本次已交选项 ' + sheet.answers.map((answer, index) =>
    (index + 1) + '.' + String.fromCharCode(65 + answer)).join(' ') : '';
  return request + '\n' + sheet.title + '，答对 ' + grade.correct + '，答错 ' + grade.incorrect +
    '，不知道 ' + grade.unknown + '。' + answers + (topics.length ? '\n考点或原题 ' + JSON.stringify(topics) : '');
}
