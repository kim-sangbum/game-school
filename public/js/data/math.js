'use strict';
/*
 * 수학 문제 (plan.md v1.7 「수학 한 시간」): 요일 단원 5문제, 선택형(보기 3개, 정답 1개). 한 달에 한 단계씩 5단계.
 *  계산: 20까지 받아올림 없음 / 10 만들기·세 수 / 받아올림·받아내림 / 두 자리+한 자리(50까지) / 두 자리+두 자리(50까지). 2단계부터 이야기 문제
 *  시계: 정각·30분 / 15분 / 10분 / 5분 / 섞어서 + 「1시간 뒤·전」, 「30분 뒤·전」
 *  모양: 물건 보고 모양 / 개수 세기 / 규칙 다음 모양 / 가장 많은·적은 모양 / 규칙 빈칸
 * 단계마다 나올 수 있는 문제를 모두 늘어놓고 Fresh가 아직 안 나온 것을 고른다.
 * 문제 객체: { type: 'choice', board: { kind, ... }, ask, read, options, answer, tip }
 *  - ask: 고정 안내 문장(미리 만든 음성), read: 🔊로 읽어 줄 문제 문장(기기 음성)
 */
const SHAPES = {
  circle: { sym: '○', name: '동그라미', color: '#4dabf7' },
  triangle: { sym: '△', name: '세모', color: '#ff922b' },
  square: { sym: '□', name: '네모', color: '#51cf66' },
};
const SHAPE_IDS = Object.keys(SHAPES);
const shapeLabel = (id) => `${SHAPES[id].sym} ${SHAPES[id].name}`;

// 안내 문장은 lines.js (미리 만든 음성)
const MATH_ASK = { ...LINES.ask, count: (id) => LINES.ask.count[SHAPE_IDS.indexOf(id)] };

const STORY = {
  add: [
    ['🍬', '사탕 {a}개가 있어요. {b}개를 더 받으면 모두 몇 개일까요?'], ['🐟', '어항에 물고기 {a}마리가 있어요. {b}마리를 더 넣으면 모두 몇 마리일까요?'],
    ['🎈', '풍선 {a}개에 {b}개를 더 불면 모두 몇 개일까요?'], ['🌷', '꽃 {a}송이를 심었어요. {b}송이를 더 심으면 모두 몇 송이일까요?'],
    ['📚', '책이 {a}권 있어요. {b}권을 더 꽂으면 모두 몇 권일까요?'], ['🚗', '주차장에 차가 {a}대 있어요. {b}대가 더 오면 모두 몇 대일까요?'],
    ['🐥', '병아리 {a}마리가 있어요. {b}마리가 더 오면 모두 몇 마리일까요?'], ['🌰', '밤을 {a}개 주웠어요. {b}개를 더 주우면 모두 몇 개일까요?'],
  ],
  sub: [
    ['🍬', '사탕 {a}개 중에서 {b}개를 먹으면 몇 개가 남을까요?'], ['🐦', '새 {a}마리 중에서 {b}마리가 날아가면 몇 마리가 남을까요?'],
    ['🍪', '쿠키 {a}개 중에서 {b}개를 친구에게 주면 몇 개가 남을까요?'], ['🎈', '풍선 {a}개 중에서 {b}개가 터지면 몇 개가 남을까요?'],
    ['🖍️', '색연필 {a}자루 중에서 {b}자루를 빌려주면 몇 자루가 남을까요?'], ['🚌', '버스에 {a}명이 있어요. {b}명이 내리면 몇 명이 남을까요?'],
    ['🍓', '딸기 {a}개 중에서 {b}개를 먹으면 몇 개가 남을까요?'], ['🐸', '개구리 {a}마리 중에서 {b}마리가 물에 들어가면 몇 마리가 남을까요?'],
  ],
};
const OBJECTS = [
  ['🍪', '쿠키', 'circle'], ['🪙', '동전', 'circle'], ['🍩', '도넛', 'circle'], ['🕒', '시계', 'circle'],
  ['💿', '시디', 'circle'], ['🌕', '보름달', 'circle'], ['🛞', '바퀴', 'circle'],
  ['🍕', '피자 조각', 'triangle'], ['📐', '삼각자', 'triangle'], ['⛺', '텐트', 'triangle'], ['🔺', '세모 표지판', 'triangle'],
  ['🎄', '트리', 'triangle'], ['🍙', '삼각김밥', 'triangle'], ['⚠️', '조심 표지판', 'triangle'], ['🧀', '치즈 조각', 'triangle'],
  ['🖼️', '액자', 'square'], ['🪟', '창문', 'square'], ['🎁', '선물 상자', 'square'], ['🧇', '와플', 'square'],
  ['📺', '텔레비전', 'square'], ['✉️', '편지 봉투', 'square'], ['📅', '달력', 'square'], ['🚪', '문', 'square'], ['💵', '지폐', 'square'],
];

const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
/** 받침 있는 말 뒤 조사: 숫자를 한자어로 읽은 끝소리 기준 (2·4·5·9 → 받침 없음) */
const numJosa = (n, withB, withoutB) => ([2, 4, 5, 9].includes(n % 10) ? withoutB : withB);
const eul = (n) => n + numJosa(n, '을', '를');
/** 낱말 끝 받침에 따라 조사 고르기 */
const josa = (w, withB, withoutB) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? withB : withoutB);
/** from~to의 정수 */
const span = (from, to) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/** 정답 + 서로 다른 오답 2개 → 섞은 보기 */
function numberChoice(ans, near) {
  const cand = U.shuffle([...new Set(near.filter((v) => v >= 0 && v !== ans))]);
  const opts = U.shuffle([ans, cand[0], cand[1]]);
  return { options: opts.map(String), answer: opts.indexOf(ans) };
}

// ───────── 계산 ─────────
const OP_READ = { '+': '더하기', '−': '빼기' };
const sumTip = (parts, c) => {
  const last = parts[parts.length - 1];
  return `${parts.join(' ')}${numJosa(last, '은', '는')} ${c}${numJosa(c, '이에요', '예요')}`;
};
/** 식 하나: nums를 ops로 차례로 계산. hole이면 두 번째 수를 묻는다 (7 + ? = 10) */
function expr(nums, ops, { hole = false, tip } = {}) {
  const total = nums.slice(1).reduce((v, n, i) => (ops[i] === '+' ? v + n : v - n), nums[0]);
  const shown = nums.map((n, i) => (hole && i === 1 ? '?' : String(n)));
  const text = shown.map((n, i) => (i ? ` ${ops[i - 1]} ${n}` : n)).join('') + ` = ${hole ? total : '?'}`;
  const words = nums.flatMap((n, i) => (i ? [OP_READ[ops[i - 1]], n] : [n]));
  const last = nums[nums.length - 1];
  return {
    key: text, text, a: nums[0], b: nums[1], op: ops[0], c: hole ? nums[1] : total,
    read: hole ? `${nums[0]} 더하기 몇은 ${total}일까요?` : `${words.join(' ')}${numJosa(last, '은', '는')}?`,
    tip: tip || sumTip(words, total), nums, ops, hole,
  };
}
const add2 = (as, bs, ok) => as.flatMap((a) => bs.filter((b) => ok(a, b)).map((b) => expr([a, b], ['+'])));
const sub2 = (as, bs, ok) => as.flatMap((a) => bs.filter((b) => ok(a, b)).map((b) => expr([a, b], ['−'])));
const noCarry = (a, b) => (a % 10) + (b % 10) <= 9;
const noBorrow = (a, b) => b % 10 <= a % 10;
const D9 = span(1, 9);
/** 단계마다 [문제 묶음, 이야기로 낼지] 5개 */
const CALC = {
  easyAdd: () => add2(span(1, 18), D9, (a, b) => noCarry(a, b) && a + b < 20),
  easySub: () => sub2(span(3, 19), D9, (a, b) => a !== 10 && (a < 10 ? b < a : noBorrow(a, b))),
  ten: () => D9.flatMap((a) => [
    expr([a, 10 - a], ['+'], { hole: true, tip: `${a}에 ${eul(10 - a)} 더하면 10이에요` }),
    expr([10, a], ['−']),
  ]),
  three: () => D9.flatMap((a) => D9.flatMap((b) => D9.filter((c) => a + b + c <= 9).map((c) => expr([a, b, c], ['+', '+'])))),
  threeSub: () => span(4, 9).flatMap((a) => D9.flatMap((b) => D9.filter((c) => b + c < a).map((c) => expr([a, b, c], ['−', '−'])))),
  carry: () => span(2, 9).flatMap((a) => D9.filter((b) => a + b > 10).map((b) => {
    const r = 10 - a;
    return expr([a, b], ['+'], { tip: `${a}에 ${eul(r)} 더해 10, 남은 ${eul(b - r)} 더하면 ${a + b}` });
  })),
  borrow: () => span(11, 18).flatMap((a) => D9.filter((b) => b > a % 10).map((b) => {
    const u = a - 10;
    return expr([a, b], ['−'], { tip: `${a}에서 ${eul(u)} 빼면 10, 10에서 남은 ${eul(b - u)} 빼면 ${a - b}` });
  })),
  add21: () => add2(span(20, 49), D9, noCarry),
  sub21: () => sub2(span(21, 49), D9, noBorrow),
  add22: () => add2(span(10, 40), span(10, 40), (a, b) => noCarry(a, b) && a + b <= 50),
  sub22: () => sub2(span(20, 50), span(10, 40), (a, b) => noBorrow(a, b) && a - b >= 1),
};
const CALC_PLAN = {
  1: ['easyAdd', 'easyAdd', 'easySub', 'easyAdd', 'easySub'],
  2: ['ten', 'three', 'threeSub', 'easyAdd*', 'easySub*'], // *는 이야기 문제
  3: ['carry', 'borrow', 'carry', 'carry*', 'borrow*'],
  4: ['add21', 'sub21', 'add21', 'add21*', 'sub21*'],
  5: ['add22', 'sub22', 'add22', 'add22*', 'sub22*'],
};
function makeCalc(level) {
  return CALC_PLAN[level].map((name) => {
    const story = name.endsWith('*');
    const [e] = Fresh.pick('calc', CALC[name.replace('*', '')](), 1, (x) => x.key);
    const calc = { nums: e.nums, ops: e.ops, hole: e.hole, tip: e.tip }; // 선생님 힌트용
    const near = e.c >= 10 ? [e.c - 1, e.c + 1, e.c - 10, e.c + 10] : [e.c - 1, e.c + 1, e.c - 2, e.c + 2];
    const choice = numberChoice(e.c, near);
    if (!story) return { type: 'choice', board: { kind: 'expr', text: e.text }, ask: MATH_ASK.calc, read: e.read, ...choice, tip: e.tip, calc };
    const [pic, text] = pickOne(STORY[e.op === '+' ? 'add' : 'sub']);
    const sentence = text.replace('{a}', e.a).replace('{b}', e.b);
    return { type: 'choice', board: { kind: 'story', pic, text: sentence }, ask: MATH_ASK.story, read: sentence, ...choice, tip: e.tip, calc };
  });
}

// ───────── 시계 ─────────
const clockLabel = (h, m) => (m === 0 ? `${h}시` : `${h}시 ${m}분`);
const wrapH = (h) => ((h + 11) % 12) + 1;
/** shift분 뒤(음수면 전)의 시각 */
function clockAt(h, m, shift) {
  const v = (((h % 12) * 60 + m + shift) % 720 + 720) % 720;
  return [Math.floor(v / 60) || 12, v % 60];
}
const CLOCK_SHIFT = { 60: '1시간 뒤', '-60': '1시간 전', 30: '30분 뒤', '-30': '30분 전' };
/** 단계마다 [읽는 분, 시간을 옮길 분, 옮기는 시간]: 읽기 3문제 + 옮기기 2문제 */
const CLOCK_PLAN = {
  1: [[0, 30], [0, 30], 60],
  2: [[15, 45], [0, 30], -60],
  3: [[10, 20, 40, 50], [0, 15, 30, 45], 30],
  4: [[5, 25, 35, 55], [15, 45], 60],
  5: [[5, 10, 20, 25, 35, 40, 50, 55], [0, 15, 30, 45], -30],
};
function makeClock(level) {
  const [readM, shiftM, by] = CLOCK_PLAN[level];
  const faces = (mins, shift) => span(1, 12).flatMap((h) => mins.map((m) => ({ h, m, shift })));
  const key = (c) => `${c.h}:${c.m}${c.shift ? '/' + c.shift : ''}`;
  const reads = Fresh.pick('clock', faces(readM, 0), 3, key);
  const moves = Fresh.pick('clock', faces(shiftM, by), 2, key);
  return [reads[0], reads[1], moves[0], reads[2], moves[1]].map(({ h, m, shift }) => {
    const [ah, am] = clockAt(h, m, shift);
    const label = clockLabel(ah, am);
    const wrong = [clockLabel(wrapH(ah + 1), am), clockLabel(wrapH(ah - 1), am)];
    if (shift) wrong.push(clockLabel(h, m)); // 지금 시각을 그대로 고르는 실수
    else if (m && m / 5 !== m) wrong.push(clockLabel(h, m / 5)); // 긴 바늘 숫자를 그대로 읽는 실수
    else wrong.push(clockLabel(h, 30));
    const w = U.shuffle([...new Set(wrong.filter((x) => x !== label))]).slice(0, 2);
    const options = U.shuffle([label, ...w]);
    const n = m / 5 || 12;
    const ask = shift ? MATH_ASK.clockShift[shift] : MATH_ASK.clock;
    const tip = shift
      ? `지금은 ${clockLabel(h, m)}, ${CLOCK_SHIFT[shift]}${shift > 0 ? '는' : '은'} ${label}`
      : m === 0
        ? `긴 바늘이 12, 짧은 바늘이 ${h}${numJosa(h, '이면', '면')} ${label}`
        : `짧은 바늘은 ${h}${numJosa(h, '과', '와')} ${wrapH(h + 1)} 사이, 긴 바늘이 ${n}${numJosa(n, '이면', '면')} ${label}`;
    return { type: 'choice', board: { kind: 'clock', h, m, shift: CLOCK_SHIFT[shift], by: shift }, ask, read: ask, options, answer: options.indexOf(label), tip };
  });
}

// ───────── 모양 ─────────
function shapeOptions(ans) {
  const options = U.shuffle(SHAPE_IDS).map(shapeLabel);
  return { options, answer: options.indexOf(shapeLabel(ans)) };
}
/** 칠판에 흩어 놓기 (7×2 칸 + 흔들림) */
function scatter(items) {
  const cells = U.shuffle([...Array(14).keys()]).slice(0, items.length);
  return U.shuffle(items).map((s, i) => ({ s, x: 290 + (cells[i] % 7) * 112 + rint(-14, 14), y: 165 + Math.floor(cells[i] / 7) * 120 + rint(-10, 10) }));
}
const countKey = (q) => `${q.ask}:${SHAPE_IDS.map((s) => q.n[s] || 0).join('-')}`;
const shapeItems = (n) => SHAPE_IDS.flatMap((s) => Array(n[s] || 0).fill(s));
/** 규칙 글자(AB…) × 모양 짝짓기를 모두 늘어놓기 */
function shapeRules(rules) {
  const [a, b, c] = SHAPE_IDS;
  const orders = [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]];
  return rules.flatMap((rule) => orders.map((ids) => [...rule].map((ch) => ids[ch.charCodeAt(0) - 65])));
}
const ruleTip = (unit) => `${unit.map((s) => SHAPES[s].name).join(', ')} 순서가 되풀이돼요`;
const SHAPE_MAKE = {
  1: () => Fresh.pick('shape', OBJECTS, 5, (o) => o[1]).map(([pic, name, id]) => {
    const eun = josa(name, '은', '는');
    return { type: 'choice', board: { kind: 'object', pic, name }, ask: MATH_ASK.object, read: `${name}${eun} 어떤 모양일까요?`, ...shapeOptions(id), tip: `${name}${eun} ${SHAPES[id].name} 모양이에요` };
  }),
  2: () => span(1, 5).map(() => {
    const q = Fresh.make('shape', () => {
      const id = pickOne(SHAPE_IDS);
      const n = { [id]: rint(2, 6) };
      for (const s of SHAPE_IDS) if (s !== id) n[s] = rint(1, 4);
      return { id, n, ask: id };
    }, countKey);
    const c = q.n[q.id];
    return { type: 'choice', board: { kind: 'shapes', items: scatter(shapeItems(q.n)) }, count: q.id, ask: MATH_ASK.count(q.id), read: MATH_ASK.count(q.id), ...numberChoice(c, [c - 1, c + 1, c + 2, c - 2]), tip: `${SHAPES[q.id].name}는 모두 ${c}개예요` };
  }),
  3: () => Fresh.pick('shape', shapeRules(['AB', 'AAB', 'ABB', 'ABC']).filter((u, i, all) => all.findIndex((v) => v.join() === u.join()) === i), 5, (u) => 'next:' + u.join('-')).map((unit) => {
    const seq = Array.from({ length: 6 }, (_, i) => (i < 5 ? unit[i % unit.length] : null));
    return { type: 'choice', board: { kind: 'pattern', seq }, ask: MATH_ASK.pattern, read: MATH_ASK.pattern, ...shapeOptions(unit[5 % unit.length]), tip: ruleTip(unit) };
  }),
  4: () => span(1, 5).map(() => {
    const q = Fresh.make('shape', () => {
      const [x, y, z] = U.shuffle([2, 3, 4, 5]);
      return { n: { circle: x, triangle: y, square: z }, ask: pickOne(['most', 'least']) };
    }, countKey);
    const ids = [...SHAPE_IDS].sort((s1, s2) => q.n[s1] - q.n[s2]);
    const id = q.ask === 'most' ? ids[2] : ids[0];
    return { type: 'choice', board: { kind: 'shapes', items: scatter(shapeItems(q.n)) }, ask: MATH_ASK[q.ask], read: MATH_ASK[q.ask], ...shapeOptions(id), tip: SHAPE_IDS.map((s) => `${SHAPES[s].name} ${q.n[s]}개`).join(', ') };
  }),
  5: () => Fresh.pick('shape', shapeRules(['AABB', 'ABCB', 'ABAC', 'AABC']), 5, (u) => 'hole:' + u.join('-')).map((unit) => {
    const hole = rint(4, 6); // 앞의 4개로 규칙을 알 수 있다
    const seq = Array.from({ length: 8 }, (_, i) => (i === hole ? null : unit[i % 4]));
    return { type: 'choice', board: { kind: 'pattern', seq }, ask: MATH_ASK.hole, read: MATH_ASK.hole, ...shapeOptions(unit[hole % 4]), tip: ruleTip(unit) };
  }),
};

function makeMathQuiz(unit, level) {
  return Writing.math({ calc: makeCalc, clock: makeClock, shape: (l) => SHAPE_MAKE[l]() }[unit](level)); // 2문제는 손으로 쓴다 (write.js)
}
