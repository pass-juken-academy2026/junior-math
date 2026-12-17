const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8');
const match = html.match(/const DB=(\{[\s\S]*?\}),key=/);
if (!match) throw new Error('中学数学の問題データを取得できません');
const db = JSON.parse(match[1]);
const allowedLevels = new Set(['基礎', '標準']);
const allowedTypes = new Set(['choice', 'tf', 'fill']);
const errors = [];

if (db.topics.length !== 6) errors.push('学習分野数が想定と異なります');
if (db.questions.length !== 25) errors.push('問題数が想定と異なります');

for (const [index, q] of db.questions.entries()) {
  const label = '問題' + (index + 1);
  if (!db.topics.some(topic => topic.name === q.topic)) errors.push(label + ': 存在しない分野です');
  if (!q.q || !q.ex) errors.push(label + ': 問題文または解説がありません');
  if (!allowedLevels.has(q.difficulty)) errors.push(label + ': 難易度が不正です');
  if (!allowedTypes.has(q.type)) errors.push(label + ': 出題形式が不正です');
  if (['choice', 'tf'].includes(q.type)) {
    if (!Array.isArray(q.options) || q.options.length < 2) errors.push(label + ': 選択肢が不足しています');
    if (!Number.isInteger(q.a) || q.a < 0 || q.a >= (q.options || []).length) errors.push(label + ': 正答番号が不正です');
  }
  if (q.type === 'fill' && !(q.answer || (Array.isArray(q.answers) && q.answers.length))) {
    errors.push(label + ': 記述式の正答がありません');
  }
}

for (const topic of db.topics) {
  if (!db.questions.some(q => q.topic === topic.name && q.difficulty === '基礎')) {
    errors.push(topic.name + ': 基礎問題がありません');
  }
}

const quick = html.match(/function quick\(\)\{[^}]+\}/)?.[0] || '';
const app = html.match(/function app\(\)\{[^}]+\}/)?.[0] || '';
const data = html.match(/function data\(\)\{[^}]+\}/)?.[0] || '';
if (!quick.includes("qs().filter(q=>q.difficulty===level)") || quick.includes('if(!a.length)a=qs()')) {
  errors.push('基礎問題が他分野の問題にフォールバックする可能性があります');
}
if (!app.includes("qs().filter(q=>q.difficulty==='応用')") || app.includes('DB.questions.filter')) {
  errors.push('応用問題が他分野の問題にフォールバックする可能性があります');
}
if (!data.includes('qs().filter') || data.includes('DB.questions.filter')) {
  errors.push('資料読解問題が他分野の問題にフォールバックする可能性があります');
}


const levelCounts = db.questions.reduce((out, q) => { out[q.difficulty] = (out[q.difficulty] || 0) + 1; return out; }, {});
if (levelCounts['基礎'] !== 11 || levelCounts['標準'] !== 14 || (levelCounts['応用'] || 0) !== 0) {
  errors.push('学習レベルの収録数が基礎11・標準14・応用0と一致しません');
}
if (!html.includes('id="unit-step"') || !html.includes('id="level-step"') || !html.includes('id="method-step"')) {
  errors.push('分野→レベル→学習方法の選択フローが不足しています');
}
if (/data-tab="4"/.test(html)) errors.push('応用問題0問のため、応用・記述メニューを表示してはいけません');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('PASS: 6分野・25問のデータ構造、正答形式、難易度タグ、分野別出題範囲を確認しました。');
