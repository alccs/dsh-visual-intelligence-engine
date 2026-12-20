/** Synthetic answer sheets for the demo, browser checks and Harness fixture. */
function question(question, options, correct, concept, explanation) {
  return {
    question,
    options: [...options, '不知道'].map(label => ({ label })),
    correct, unknown: options.length, concept, explanation
  };
}

const review = {
  type: 'learning', mode: 'assessment', title: '上一课 · 代入求值',
  questions: [
    question('当 x = 2 时，x + 3 的值是多少？', ['5', '6', '4', '1'], 0, '加法代入', '用 2 替换 x，再加 3。'),
    question('当 x = 4 时，2x 的值是多少？', ['2', '6', '8', '16'], 2, '系数', '2x 表示 2 乘以 x。'),
    question('当 x = 5 时，x − 2 的值是多少？', ['7', '3', '10', '2'], 1, '减法代入', '从 5 中减去 2。')
  ],
  answers: [0, 1, 4]
};

const quiz = {
  type: 'learning', mode: 'assessment', title: '本课测验 · 解一元一次方程',
  questions: [
    question('x + 4 = 9，x 等于多少？', ['5', '4', '13', '36'], 0, '两边同减', '两边同时减 4，得到 x = 5。'),
    question('x − 3 = 4，x 等于多少？', ['1', '7', '12', '−1'], 1, '两边同加', '两边同时加 3，得到 x = 7。'),
    question('3x = 12，x 等于多少？', ['9', '36', '4', '3'], 2, '两边同除', '两边同时除以 3，得到 x = 4。'),
    question('2x + 1 = 9，x 等于多少？', ['4', '5', '8', '2'], 0, '两步方程', '先减 1 再除以 2，得到 x = 4。'),
    question('x / 2 = 6，x 等于多少？', ['3', '4', '8', '12'], 3, '两边同乘', '两边同时乘 2，得到 x = 12。'),
    question('检验 x = 3 是否满足 2x = 6，应该怎么做？', ['把 3 代入原式', '只比较 2 和 3', '把 3 加到右边', '把等号去掉'], 0, '代回检验', '将 3 代入原式，比较两边是否相等。')
  ]
};

export const assessmentAnswers = [0, 1, 2, 1, 4, 4];
export const assessmentLesson = [
  { document: { title: review.title, blocks: [review] },
    heading: '新课 · 方程两边做相同运算',
    text: '等式两边同时加上或减去同一个数，等式仍成立。乘或除时使用同一个非零数。解出未知数后，把它代回原式检验。' },
  { document: { title: quiz.title, blocks: [quiz] },
    text: '你可以回到前一题修改选择，答齐后再确认交卷。' }
];
