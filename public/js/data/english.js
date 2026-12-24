'use strict';
/*
 * 방과후 영어 데이터와 문제 만들기 (plan.md v1.2).
 * 하루 5문제: 1단계 듣고 대문자 5 / 2단계 듣기 1 + 소문자 4 / 3단계 소문자 1 + 그림 첫 글자 4.
 * 영어 소리는 미리 만든 mp3(public/audio/english/). 글자·낱말을 바꾸면 tools/english-lines.mjs로 다시 만든다.
 */
/** 글자 → [낱말, 그림, 그림 문제에서 같이 내지 않을 글자(그림을 다르게 부를 수 있는 말의 첫 글자)] */
const ABC = {
  A: ['apple', '🍎', ''], B: ['bear', '🐻', ''], C: ['cat', '🐱', ''], D: ['dog', '🐶', 'P'], E: ['egg', '🥚', ''],
  F: ['fish', '🐟', ''], G: ['grapes', '🍇', 'P'], H: ['hat', '🎩', 'M'], I: ['ice cream', '🍦', 'C'], J: ['juice', '🧃', 'DB'],
  K: ['key', '🔑', ''], L: ['lion', '🦁', ''], M: ['moon', '🌙', 'CN'], N: ['nose', '👃', ''], O: ['orange', '🍊', 'TMF'],
  P: ['pig', '🐷', ''], Q: ['queen', '👸', 'PG'], R: ['rabbit', '🐰', 'B'], S: ['sun', '☀️', ''], T: ['tree', '🌳', ''],
  U: ['umbrella', '☂️', ''], V: ['violin', '🎻', 'MI'], W: ['whale', '🐳', 'FB'], X: ['fox', '🦊', ''], Y: ['yo-yo', '🪀', 'T'], Z: ['zebra', '🦓', 'H'],
};
/** 요일마다 배우는 글자 (day % 5): 월~금에 A~Z 한 바퀴 */
const ABC_DAYS = { 1: 'ABCDE', 2: 'FGHIJ', 3: 'KLMNO', 4: 'PQRST', 0: 'UVWXYZ' };
/** 한 문제에 같이 나오면 헷갈리는 글자 묶음 */
const ABC_CLASH = {
  listen: ['BCDEGPTVZ', 'AHJK', 'GJZ', 'MN', 'FSX', 'QU', 'IY', 'LR'], // 이름 소리가 비슷함
  lower: ['bdpq', 'ilj', 'mn', 'uvw', 'nu', 'nh'].map((s) => s.toUpperCase()), // 소문자 생김새가 비슷함
  pic: ['AEIOU', 'CKQSXZ', 'GJZ', 'CT', 'BVFP', 'IY', 'LR', 'UVW'], // 첫소리가 비슷함
};

/** 정답 글자와 헷갈리지 않고, 서로도 헷갈리지 않는 보기 3개 */
function englishOptions(type, ans) {
  const clash = (a, b) => ABC_CLASH[type].some((g) => g.includes(a) && g.includes(b));
  const picked = [ans];
  for (const c of U.shuffle(Object.keys(ABC))) {
    if (picked.length === 3) break;
    if (picked.includes(c) || picked.some((p) => clash(p, c))) continue;
    if (type === 'pic' && ABC[ans][2].includes(c)) continue;
    picked.push(c);
  }
  return U.shuffle(picked);
}

function englishQuestion(type, L) {
  const [word, pic] = ABC[L];
  const letters = englishOptions(type, L);
  const label = { listen: (c) => c, lower: (c) => c.toLowerCase(), pic: (c) => c + c.toLowerCase() }[type];
  const ask = LINES.ask.english[type];
  const sound = type === 'pic' ? word : L;
  return {
    type: 'english', mode: type, letter: L, word, pic, ask,
    options: letters.map(label), answer: letters.indexOf(L),
    voice: [ask, sound], replay: [sound], tipVoice: [L, word],
    tip: L === 'X' ? 'X — fox (끝 글자가 x)' : `${L} — ${word}`,
  };
}

function makeEnglishQuiz(diff) {
  // X는 첫 글자로 쓰는 쉬운 낱말이 없어 그림 문제에서 뺀다
  const all = U.shuffle([...ABC_DAYS[G.save.day % 5]]);
  const letters = diff === 3 && all.indexOf('X') > 0 ? ['X', ...all.filter((c) => c !== 'X')].slice(0, 5) : all.slice(0, 5);
  const listen = Voice.ok || Speech.has('A') ? 'listen' : 'lower'; // 소리를 못 내는 기기는 듣기 문제를 빼 준다
  const types = { 1: [listen, listen, listen, listen, listen], 2: [listen, 'lower', 'lower', 'lower', 'lower'], 3: ['lower', 'pic', 'pic', 'pic', 'pic'] }[diff];
  return letters.map((L, i) => englishQuestion(types[i], L));
}
