'use strict';
/*
 * 선생님 힌트 (plan.md v1.12): 수업에서 같은 문제를 두 번째 틀리면 푸는 방법을, 세 번째부터는 더 자세한 설명을
 * 말풍선으로 보여 준다. 음성은 없다. 그리는 곳은 lesson.js의 drawHint.
 *  - TeacherHint.quiz(q, filled): 고르기·카드 문제 → [방법, 자세한 설명]
 *  - TeacherHint.sort(f, label): 끌어 놓기(교실 정리·책꽂이·급식)
 *  - TeacherHint.seq(name, n): 따라 하기(음악·연극)의 n번째
 */
const ABC_KO = {
  A: '에이', B: '비', C: '시', D: '디', E: '이', F: '에프', G: '지', H: '에이치', I: '아이', J: '제이', K: '케이', L: '엘', M: '엠',
  N: '엔', O: '오', P: '피', Q: '큐', R: '아르', S: '에스', T: '티', U: '유', V: '브이', W: '더블유', X: '엑스', Y: '와이', Z: '제트',
};
const WORD_KO = {
  A: '사과', B: '곰', C: '고양이', D: '개', E: '달걀', F: '물고기', G: '포도', H: '모자', I: '아이스크림', J: '주스', K: '열쇠', L: '사자', M: '달',
  N: '코', O: '오렌지', P: '돼지', Q: '여왕', R: '토끼', S: '해', T: '나무', U: '우산', V: '바이올린', W: '고래', X: '여우', Y: '요요', Z: '얼룩말',
};
const SHAPE_HINT = { circle: '뾰족한 곳이 없고 둥글둥글해요', triangle: '뾰족한 곳이 세 군데 있어요', square: '뾰족한 곳이 네 군데 있어요' };
const MIX_HINT = { '주황': '귤', '초록': '나뭇잎', '보라': '포도', '분홍': '벚꽃', '회색': '비구름' };
const SORT_HINT = {
  book: '읽거나 쓰는 책', toy: '가지고 노는 것', trash: '다 써서 버리는 것', clothes: '몸에 입거나 쓰는 것', draw: '그림을 그릴 때 쓰는 것', tool: '필통에 넣는 학용품', write: '글씨나 그림을 쓰는 것', cut: '오리거나 붙이는 것', ball: '운동할 때 쓰는 것',
  animal: '동물이 나오는 책', space: '우주가 나오는 책', tale: '옛이야기 책', rice: '밥으로 만든 것', feast: '수요일에 나오는 특별한 음식', soup: '국물이 있는 국', side: '밥과 함께 먹는 반찬', dessert: '밥을 다 먹고 먹는 후식',
};

/** 1 → 첫 번째 */
const nth = (n) => `${['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n - 1]} 번째`;
/** 글자 이름 + 이에요/예요 (「엠」이에요) */
const abcIs = (L) => josa(ABC_KO[L], '이에요', '예요');

const TeacherHint = {
  quiz(q, filled = 0) {
    if (q.type === 'choice') return this[q.board.kind](q);
    return this[q.type](q, filled);
  },
  sort: (f, label, unit) => `${f.name}${josa(f.name, '은', '는')} ${SORT_HINT[f.cat]}! 「${label}」 ${unit}에 놓아요`,
  seq: (name, n) => `${nth(n)}는 「${name}」! 하나씩 천천히 해 봐요`,

  // ───────── 국어 ─────────
  batchim: (q) => q.write ? [
    q.prompt && q.prompt.includes('↔') ? '반대되는 말을 떠올려 봐요. 받침을 잘 생각해요' : '🔊를 다시 듣고 낱말을 떠올려 봐요. 소리가 비슷한 받침이 있어요',
    `「${q.jong}」 받침으로 써요`,
  ] : [
    q.prompt && q.prompt.includes('↔') ? '반대되는 말을 찾아요. 소리가 비슷해도 받침이 달라요' : '소리가 비슷해도 받침이 달라요. 글자 아래쪽을 잘 봐요',
    `「${q.jong}」 받침이 있는 글자를 찾아봐요`,
  ],
  spacing: (q) => [q.pic ? '그림을 잘 보고, 뜻이 맞는 문장을 찾아요' : `낱말 사이는 띄고, ${q.tip}`, `천천히 읽어 봐요: ${q.say.split(' ').join(' ∨ ')}`],
  dictation: (q, n) => q.write ? ['🐢 천천히를 누르고 빈칸의 소리를 잘 들어 봐요', `빈칸은 「${q.write.rows[0].cells[0].text}」! 받침까지 잘 봐요`] : [`🐢 천천히를 누르고 ${nth(n + 1)} ${q.join ? '말' : '글자'}를 잘 들어 봐요`.replace('말를', '말을'), `${nth(n + 1)} 칸은 「${q.parts[n]}」! 받침까지 잘 봐요`],

  // ───────── 수학 ─────────
  expr: (q) => TeacherHint.calc(q.calc),
  story(q) {
    const { nums: [a, b], ops } = q.calc;
    const ask = ops[0] === '+' ? `「모두」는 더하기예요. ${a} + ${b}` : `「남은 것」은 빼기예요. ${a} − ${b}`;
    return [ask, this.calc(q.calc)[1]];
  },
  calc({ nums, ops, hole, tip }) {
    const [a, b, c] = nums;
    const plus = ops[0] === '+';
    if (hole) return [`손가락을 ${a}개 펴요. 10개가 되려면 몇 개 더 펼까요?`, tip];
    if (nums.length === 3) {
      const mid = plus ? a + b : a - b;
      return ['앞에서부터 두 수씩 차례로 계산해요', `${a} ${ops[0]} ${b} = ${mid}, 그다음 ${mid} ${ops[1]} ${c}`];
    }
    const [ta, tb, ua, ub] = [a - (a % 10), b - (b % 10), a % 10, b % 10];
    if (!plus && a === 10) return [`손가락 10개를 펴고 ${b}개를 접어 봐요`, `${b}에 ${eul(10 - b)} 더하면 10이에요`];
    if (b >= 10) return ['10개 묶음끼리, 낱개끼리 따로 계산해요', `묶음 ${ta} ${ops[0]} ${tb} = ${plus ? ta + tb : ta - tb}, 낱개 ${ua} ${ops[0]} ${ub} = ${plus ? ua + ub : ua - ub}`];
    if (plus ? ua + ub > 9 : ub > ua) return [plus ? `${a}에 ${eul(10 - a)} 먼저 더해 10을 만들어요` : `${a}에서 ${eul(ua)} 먼저 빼서 10을 만들어요`, tip];
    if (plus && ua === 0) return ['10개 묶음과 낱개를 모아요', `${ta}하고 낱개 ${ub}개를 모으면 ${a + b}`];
    if (a >= 10) return [`낱개끼리 먼저 ${plus ? '더해요' : '빼요'}. ${ta}은 그대로 둬요`, `낱개 ${ua} ${ops[0]} ${ub} = ${plus ? ua + ub : ua - ub}, 여기에 ${ta}을 더해요`];
    // 한 자리 수: 큰 수에서 이어 세기·거꾸로 세기
    const [from, n] = plus ? [Math.max(a, b), Math.min(a, b)] : [a, b];
    const walk = span(1, n).map((i) => (plus ? from + i : from - i));
    return [`${from}에서 ${plus ? '앞으로' : '거꾸로'} ${n}번 세어 봐요`, `${from}에서 ${plus ? '앞으로' : '거꾸로'} 세면 ${walk.join(', ')}`];
  },
  clock(q) {
    const { h, m, by } = q.board;
    if (by) return [`지금은 ${clockLabel(h, m)}. ${Math.abs(by) === 60 ? '짧은 바늘을 숫자 한 칸' : '긴 바늘을 반 바퀴'} ${by > 0 ? '앞으로 보내요' : '뒤로 돌려요'}`, q.tip];
    if (m === 0) return ['긴 바늘이 12면 「몇 시」예요. 짧은 빨간 바늘을 봐요', q.tip];
    return [`짧은 바늘이 ${eul(h)} 지났어요. ${h}시 몇 분일까요?`, m === 30 ? `긴 바늘이 6이면 30분! 그래서 ${clockLabel(h, m)}` : `긴 바늘은 숫자 하나에 5분! ${m / 5}${numJosa(m / 5, '이면', '면')} ${m}분`];
  },
  object(q) {
    const id = SHAPE_IDS.find((s) => shapeLabel(s) === q.options[q.answer]);
    return [`테두리를 눈으로 따라가 봐요. ${SHAPE_HINT[id]}`, q.tip];
  },
  shapes(q) {
    if (!q.count) return ['동그라미, 세모, 네모가 몇 개씩인지 따로 세어 봐요', q.tip];
    const mine = q.board.items.filter((it) => it.s === q.count);
    const top = mine.filter((it) => it.y < 225).length;
    return ['손가락으로 하나씩 짚으며 세어 봐요', top && top < mine.length ? `윗줄에 ${top}개, 아랫줄에 ${mine.length - top}개! 모두 더해요` : `${top ? '윗' : '아랫'}줄에만 ${mine.length}개 있어요`];
  },
  pattern: (q) => ['앞에서부터 소리 내어 읽어 봐요. 같은 순서가 또 나와요', q.tip],

  // ───────── 특별한 날 ─────────
  special: (q) => [q.mix ? `섞으면 ${MIX_HINT[q.mix[2]]} 같은 색이 돼요` : '나도 친구도 안전하고 기분 좋은 것을 골라요', q.tip],

  // ───────── 영어 ─────────
  english(q) {
    const L = q.letter;
    const where = L === 'X' ? '끝 글자' : '첫 글자';
    const ko = `${q.word} = ${WORD_KO[L]}`;
    return {
      listen: [`🔊를 다시 듣고 「${ABC_KO[L]}」 하고 따라 말해 봐요`, `${q.word}(${WORD_KO[L]})의 ${where}, 큰 ${L}${abcIs(L)}`],
      lower: [`이 글자는 「${ABC_KO[L]}」${abcIs(L)}. 작은 글자 짝을 찾아요`, `${q.word}의 ${where}를 봐요`],
      upper: [`이 글자는 「${ABC_KO[L]}」${abcIs(L)}. 큰 글자 짝을 찾아요`, `큰 글자는 ${L}${abcIs(L)}. ${ko}`],
      word: ['🔊를 다시 듣고 천천히 따라 말해 봐요', `${ko}. ${WORD_KO[L]} 그림을 찾아요`],
      pic: [`이 그림은 ${WORD_KO[L]}! 빈칸에 들어갈 글자를 찾아요`, `${q.word}, 「${ABC_KO[L]}」 글자로 시작해요`],
    }[q.mode];
  },
};
