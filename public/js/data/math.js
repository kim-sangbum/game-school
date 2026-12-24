'use strict';
/*
 * 수학 문제 (plan.md v1.0 「수학 한 시간」): 요일 단원 5문제, 선택형(보기 3개, 정답 1개).
 *  계산: 20까지 덧셈·뺄셈(받아올림 없음) / 받아올림·받아내림 + 이야기 문제 / 구구단 2~5단 + 이야기 문제
 *  시계: 정각·30분 / 15분 단위 / 5분 단위
 *  모양: 물건 보고 모양 / 정한 모양 개수 세기 / 규칙 다음 모양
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
  add: [['🍬', '사탕 {a}개가 있어요. {b}개를 더 받으면 모두 몇 개일까요?'], ['🐟', '어항에 물고기 {a}마리가 있어요. {b}마리를 더 넣으면 모두 몇 마리일까요?'], ['🎈', '풍선 {a}개에 {b}개를 더 불면 모두 몇 개일까요?']],
  sub: [['🍬', '사탕 {a}개 중에서 {b}개를 먹으면 몇 개가 남을까요?'], ['🐦', '새 {a}마리 중에서 {b}마리가 날아가면 몇 마리가 남을까요?'], ['🍪', '쿠키 {a}개 중에서 {b}개를 친구에게 주면 몇 개가 남을까요?']],
  mul: [['🍬', '한 봉지에 사탕이 {a}개씩 있어요. {b}봉지면 모두 몇 개일까요?'], ['🍩', '한 상자에 도넛이 {a}개씩 있어요. {b}상자면 모두 몇 개일까요?']],
};
const OBJECTS = [
  ['🍪', '쿠키', 'circle'], ['🪙', '동전', 'circle'], ['🍩', '도넛', 'circle'], ['🕒', '시계', 'circle'],
  ['🍕', '피자 조각', 'triangle'], ['📐', '삼각자', 'triangle'], ['⛺', '텐트', 'triangle'], ['🔺', '세모 표지판', 'triangle'],
  ['🖼️', '액자', 'square'], ['🪟', '창문', 'square'], ['🎁', '선물 상자', 'square'], ['🧇', '와플', 'square'],
];

const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
/** 받침 있는 말 뒤 조사: 숫자를 한자어로 읽은 끝소리 기준 (2·4·5·9 → 받침 없음) */
const numJosa = (n, withB, withoutB) => ([2, 4, 5, 9].includes(n % 10) ? withoutB : withB);
/** 낱말 끝 받침에 따라 조사 고르기 */
const josa = (w, withB, withoutB) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? withB : withoutB);

/** 정답 + 서로 다른 오답 2개 → 섞은 보기 */
function numberChoice(ans, near) {
  const cand = U.shuffle([...new Set(near.filter((v) => v >= 0 && v !== ans))]);
  const opts = U.shuffle([ans, cand[0], cand[1]]);
  return { options: opts.map(String), answer: opts.indexOf(ans) };
}

// ───────── 계산 ─────────
function calcAdd(diff) {
  let a;
  let b;
  if (diff === 1) {
    a = rint(1, 18);
    const max = Math.min(9 - (a % 10), 19 - a); // 받아올림 없이 20 아래
    if (max < 1) return calcAdd(diff);
    b = rint(1, max);
  } else {
    a = rint(3, 9);
    b = rint(11 - a, 9); // 합이 10을 넘는다 (받아올림)
  }
  const c = a + b;
  const tip = diff === 1 ? `${a} 더하기 ${b}${numJosa(b, '은', '는')} ${c}${numJosa(c, '이에요', '예요')}` : `${a}에 ${10 - a}${numJosa(10 - a, '을', '를')} 더해 10, 남은 ${b - (10 - a)}${numJosa(b - (10 - a), '을', '를')} 더하면 ${c}`;
  return { a, b, c, op: '+', tip };
}
function calcSub(diff) {
  let a;
  let b;
  if (diff === 1) {
    a = rint(3, 19);
    b = a >= 10 ? rint(1, a % 10 || 1) : rint(1, a - 1);
    if (a >= 10 && a % 10 === 0) return calcSub(diff);
  } else {
    a = rint(11, 17);
    b = rint(a - 9, 9);
    if (b <= a % 10) b = a % 10 + 1; // 받아내림
    if (b > 9) return calcSub(diff);
  }
  const c = a - b;
  const tip = diff === 1 ? `${a} 빼기 ${b}${numJosa(b, '은', '는')} ${c}${numJosa(c, '이에요', '예요')}` : `${a}에서 ${a - 10}${numJosa(a - 10, '을', '를')} 빼면 10, 10에서 남은 ${b - (a - 10)}${numJosa(b - (a - 10), '을', '를')} 빼면 ${c}`;
  return { a, b, c, op: '−', tip };
}
function calcMul() {
  const a = rint(2, 5);
  const b = rint(2, 9);
  return { a, b, c: a * b, op: '×', tip: `${a}단, ${a} 곱하기 ${b}${numJosa(b, '은', '는')} ${a * b}` };
}

function makeCalc(diff) {
  const qs = [];
  const kinds = diff === 3 ? ['mul', 'mul', 'mul', 'mul', 'mul'] : ['add', 'add', 'sub', 'add', 'sub'];
  const storyAt = diff === 1 ? [] : [3, 4];
  const seen = new Set();
  for (let i = 0; i < 5; i++) {
    let e;
    let key;
    do {
      e = kinds[i] === 'mul' ? calcMul() : kinds[i] === 'add' ? calcAdd(diff) : calcSub(diff);
      key = `${e.a}${e.op}${e.b}`;
    } while (seen.has(key));
    seen.add(key);
    const near = e.op === '×' ? [e.c - e.a, e.c + e.a, e.c - 1, e.c + 1] : [e.c - 1, e.c + 1, e.c - 2, e.c + 2, e.op === '+' ? e.c - 10 : e.c + 10];
    const choice = numberChoice(e.c, near);
    if (storyAt.includes(i)) {
      const [pic, text] = pickOne(STORY[e.op === '+' ? 'add' : e.op === '−' ? 'sub' : 'mul']);
      const sentence = text.replace('{a}', e.a).replace('{b}', e.b);
      qs.push({ type: 'choice', board: { kind: 'story', pic, text: sentence }, ask: MATH_ASK.story, read: sentence, ...choice, tip: e.tip });
    } else {
      const expr = `${e.a} ${e.op} ${e.b}`;
      const read = `${e.a} ${{ '+': '더하기', '−': '빼기', '×': '곱하기' }[e.op]} ${e.b}${numJosa(e.b, '은', '는')}?`;
      qs.push({ type: 'choice', board: { kind: 'expr', text: `${expr} = ?` }, ask: MATH_ASK.calc, read, ...choice, tip: e.tip });
    }
  }
  return qs;
}

// ───────── 시계 ─────────
const clockLabel = (h, m) => (m === 0 ? `${h}시` : `${h}시 ${m}분`);
const wrapH = (h) => ((h + 11) % 12) + 1;

function makeClock(diff) {
  const steps = { 1: [0, 30], 2: [0, 15, 30, 45], 3: [5, 10, 20, 25, 35, 40, 50, 55, 15, 45] }[diff];
  const qs = [];
  const seen = new Set();
  while (qs.length < 5) {
    const h = rint(1, 12);
    const m = pickOne(steps);
    const label = clockLabel(h, m);
    if (seen.has(label)) continue;
    seen.add(label);
    const wrong = [clockLabel(wrapH(h + 1), m), clockLabel(wrapH(h - 1), m)];
    if (diff === 1) wrong.push(clockLabel(h, m === 0 ? 30 : 0));
    else wrong.push(clockLabel(h, pickOne(steps.filter((x) => x !== m))));
    if (diff === 3 && m / 5 !== m) wrong.unshift(clockLabel(h, m / 5)); // 긴 바늘 숫자를 그대로 읽는 실수
    const w = U.shuffle([...new Set(wrong.filter((x) => x !== label))]).slice(0, 2);
    const options = U.shuffle([label, ...w]);
    const n = m / 5 || 12;
    const h2 = wrapH(h + 1);
    const tip = m === 0
      ? `긴 바늘이 12, 짧은 바늘이 ${h}${numJosa(h, '이면', '면')} ${label}`
      : `짧은 바늘은 ${h}${numJosa(h, '과', '와')} ${h2} 사이, 긴 바늘이 ${n}${numJosa(n, '이면', '면')} ${label}`;
    qs.push({ type: 'choice', board: { kind: 'clock', h, m }, ask: MATH_ASK.clock, read: MATH_ASK.clock, options, answer: options.indexOf(label), tip });
  }
  return qs;
}

// ───────── 모양 ─────────
function shapeOptions(ans) {
  const options = U.shuffle(SHAPE_IDS).map(shapeLabel);
  return { options, answer: options.indexOf(shapeLabel(ans)) };
}
function makeShape(diff) {
  const qs = [];
  if (diff === 1) {
    for (const [pic, name, id] of U.shuffle(OBJECTS).slice(0, 5)) {
      const eun = josa(name, '은', '는');
      qs.push({ type: 'choice', board: { kind: 'object', pic, name }, ask: MATH_ASK.object, read: `${name}${eun} 어떤 모양일까요?`, ...shapeOptions(id), tip: `${name}${eun} ${SHAPES[id].name} 모양이에요` });
    }
    return qs;
  }
  if (diff === 2) {
    const used = new Set();
    while (qs.length < 5) {
      const target = pickOne(SHAPE_IDS);
      const n = rint(2, 6);
      const others = rint(4, 7);
      const items = U.shuffle([...Array(n).fill(target), ...Array.from({ length: others }, () => pickOne(SHAPE_IDS.filter((s) => s !== target)))]);
      const key = `${target}${n}${items.join()}`;
      if (used.has(key)) continue;
      used.add(key);
      // 칸에 흩어 놓기 (6×2 칸 + 흔들림)
      const cells = U.shuffle([...Array(14).keys()]).slice(0, items.length);
      const placed = items.map((s, i) => ({ s, x: 290 + (cells[i] % 7) * 112 + rint(-14, 14), y: 165 + Math.floor(cells[i] / 7) * 120 + rint(-10, 10) }));
      qs.push({ type: 'choice', board: { kind: 'shapes', items: placed }, ask: MATH_ASK.count(target), read: MATH_ASK.count(target), ...numberChoice(n, [n - 1, n + 1, n + 2, n - 2]), tip: `${SHAPES[target].name}는 모두 ${n}개예요` });
    }
    return qs;
  }
  const RULES = ['AB', 'AAB', 'ABB', 'ABC'];
  const seen = new Set();
  while (qs.length < 5) {
    const rule = pickOne(RULES);
    const ids = U.shuffle(SHAPE_IDS);
    const unit = [...rule].map((ch) => ids[ch.charCodeAt(0) - 65]);
    const len = 5;
    const seq = Array.from({ length: len + 1 }, (_, i) => unit[i % unit.length]);
    const key = seq.join();
    if (seen.has(key)) continue;
    seen.add(key);
    const ans = seq[len];
    qs.push({ type: 'choice', board: { kind: 'pattern', seq: seq.slice(0, len) }, ask: MATH_ASK.pattern, read: MATH_ASK.pattern, ...shapeOptions(ans), tip: `${unit.map((s) => SHAPES[s].name).join(', ')} 순서가 되풀이돼요` });
  }
  return qs;
}

function makeMathQuiz(unit, diff) {
  return { calc: makeCalc, clock: makeClock, shape: makeShape }[unit](diff);
}
