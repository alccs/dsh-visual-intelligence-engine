/** Data used by the native question card and by the read-only review. */
function validateAssessment(input) {
  const fail = message => { throw Error('VIE_LEARNING_INVALID: assessment.' + message); };
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('expected an object');
  for (const key of Object.keys(input)) {
    if (!['title', 'questions', 'answers'].includes(key)) fail(key + ' is unknown');
  }
  const questions = input.questions;
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 32) {
    fail('questions needs 1–32 entries');
  }
  const base = validateLearningDefinition({
    title: input.title,
    questions: questions.map(question => {
      if (!question || typeof question !== 'object' || Array.isArray(question)) fail('expected a question');
      const { concept, unknown, ...item } = question;
      return item;
    })
  });
  const validated = base.questions.map((question, index) => {
    const { concept } = questions[index];
    const reserved = question.options.findIndex((option, optionIndex) =>
      optionIndex !== question.correct &&
      /^(?:[a-f][.、)]\s*)?(?:不知道|不确定|I (?:do not|don't) know|Not sure)$/i.test(option.label.trim()));
    const declared = questions[index].unknown;
    const unknown = declared !== undefined ? declared : reserved < 0 ? undefined : reserved;
    if (concept !== undefined && (typeof concept !== 'string' || !concept.trim() || concept.length > 100)) {
      fail('questions[' + index + '].concept must be a short label');
    }
    if (unknown !== undefined && (!Number.isInteger(unknown) || unknown < 0 ||
        unknown >= question.options.length || unknown === question.correct)) {
      fail('questions[' + index + '].unknown must point to a distinct option');
    }
    return {
      ...question,
      ...(concept === undefined ? {} : { concept: concept.trim() }),
      ...(unknown === undefined ? {} : { unknown })
    };
  });
  const result = { title: base.title, questions: validated };
  if (input.answers !== undefined) {
    if (!validAssessmentAnswers(validated, input.answers)) fail('answers must contain one valid option index per question');
    result.answers = [...input.answers];
  }
  if (new TextEncoder().encode(JSON.stringify(result)).length > 40000) fail('data exceeds 40KB');
  return result;
}

function validAssessmentAnswers(questions, answers, allowBlank = false) {
  return Array.isArray(answers) && answers.length === questions.length && questions.every((question, index) => {
    const answer = answers[index];
    return (allowBlank && answer === null) || (Number.isInteger(answer) && answer >= 0 && answer < question.options.length);
  });
}

function assessmentVersion(questions) {
  return vieSourceIdentity(JSON.stringify(questions.map(question => [
    question.question, question.options.map(option => option.label), question.correct, question.unknown
  ])));
}

function gradeAssessment(questions, answers) {
  const counts = { correct: 0, incorrect: 0, unknown: 0 };
  const results = questions.map((question, index) => {
    const answer = answers[index];
    const outcome = answer === question.correct ? 'correct' : answer === question.unknown ? 'unknown' : 'incorrect';
    counts[outcome]++;
    return { question, answer, outcome, index };
  });
  return { ...counts, results, percentage: Math.round(1000 * counts.correct / questions.length) / 10 };
}

/** Turn older authoring forms into one deferred assessment for an explicit request. */
function withAssessmentMode(document) {
  if (!Array.isArray(document?.blocks)) return document;
  let blocks = document.blocks;
  if (isLearningQuestionGroup(blocks)) {
    blocks = [{ type: 'learning', title: document.title, questions: blocks.map(block => block.quiz) }];
  }
  return {
    ...document,
    blocks: blocks.map(block => {
      if (block?.type !== 'learning' || block.mode !== undefined || (!block.questions && !block.quiz)) return block;
      if (block.stages?.length) {
        throw Error('VIE_LEARNING_INVALID: submit the no-hints assessment as a separate learning.questions block');
      }
      const questions = block.questions ?? [block.quiz];
      if (!Array.isArray(questions)) return block;
      return { type: 'learning', mode: 'assessment', title: block.title ?? document.title, questions };
    })
  };
}
