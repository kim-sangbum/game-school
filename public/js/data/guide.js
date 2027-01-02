'use strict';
/*
 * 짝꿍 안내 말풍선 문장 (plan.md v1.4 「짝꿍 안내」). 놀이마다 1~2장, 한 장은 15자 안팎.
 * text는 tools/guide-lines.mjs가 모아 mp3로 만든다(DOM 코드를 넣지 않는다). 그림은 js/guide.js의 GUIDE_DEMOS.
 * 답을 알려 주지 않고 「어떻게 하는지」만 보여 준다.
 */
const GUIDES = {
  // 등교준비·이동
  morning: [
    { text: '아침에 할 일을 하나씩 해요', demo: 'order', icons: ['⏰', '🛏️', '🚽'] },
    { text: '넘기기를 누르면 건너뛰어요', demo: 'tap', icons: ['⏭️'] },
  ],
  clock: [{ text: '빨리 준비하면 더 놀 수 있어요', demo: 'look', icons: ['⏰', '🎠'] }],
  breakfast: [{ text: '먹고 싶은 것을 눌러요', demo: 'tap', icons: ['🥣', '🍞', '🍌'], at: 1 }],
  show: [
    { text: '작품을 끌어서 액자에 걸어요', demo: 'drag', icons: ['🖼️', '🏠'] },
    { text: '휴지통에 버리면 사라져요', demo: 'drag', icons: ['🖼️', '🗑️'] },
  ],
  note: [
    { text: '알림장을 눌러 펼쳐요', demo: 'tap', icons: ['📒'] },
    { text: '오늘 준비물을 잘 봐요', demo: 'look', icons: ['📒', '✏️'] },
  ],
  dress: [
    { text: '마음에 드는 옷을 눌러요', demo: 'tap', icons: ['👕', '👖', '👟'], at: 1 },
    { text: '추천 옷을 입으면 점수를 받아요', demo: 'look', icons: ['👕', '🪙'] },
  ],
  bag: [{ text: '준비물을 끌어서 가방에 넣어요', demo: 'drag', icons: ['📒', '🎒'] }],
  commute: [
    { text: '동그라미를 밀면 걸어가요', demo: 'joystick' },
    { text: '초록불일 때만 건너요', demo: 'signal' },
  ],
  school: [
    { text: '발자국을 따라 걸어가요', demo: 'steps' },
    { text: '별이 있는 문으로 들어가요', demo: 'door' },
  ],
  // 수업
  korean: [
    { text: '알맞은 글을 골라 눌러요', demo: 'tap', icons: ['가', '나', '다'], at: 1 },
    { text: '잘 듣고 카드를 차례로 눌러요', demo: 'order', icons: ['1', '2', '3'] },
  ],
  write: [
    { text: '빈칸에 손가락으로 써요', demo: 'write' },
    { text: '다 쓰면 「다 썼어요」를 눌러요', demo: 'writeDone' },
  ],
  'math-calc': [{ text: '문제를 보고 답을 눌러요', demo: 'tap', icons: ['1', '2', '3'], at: 1 }],
  'math-clock': [
    { text: '짧은 바늘은 몇 시를 알려 줘요', demo: 'clock', hand: 'short' },
    { text: '긴 바늘은 몇 분을 알려 줘요', demo: 'clock', hand: 'long' },
  ],
  'math-shape': [{ text: '모양을 잘 보고 답을 눌러요', demo: 'tap', icons: ['○', '△', '□'], at: 1 }],
  // 중간놀이 6가지
  'rc-ball': [
    { text: '공이 점선 안에 내려오면 톡 쳐요', demo: 'keepup', icons: ['🎈'] },
    { text: '세 번 올리면 1점!', demo: 'look', icons: ['🎈', '⚽', '🏀', '🪙'] },
  ],
  'rc-rope': [{ text: '줄이 내려오면 눌러서 뛰어요', demo: 'rope' }, { text: '빙글 돌거나 땅 짚으면 점수 더!', demo: 'tap', icons: ['🌀', '✋'] }],
  'rc-statue': [
    { text: '꾹 누르고 있으면 걸어가요', demo: 'statue', go: true },
    { text: '돌아보면 손을 떼고 멈춰요', demo: 'statue' },
  ],
  'rc-hop': [
    { text: '숫자를 차례로 눌러요', demo: 'order', icons: ['1', '2', '3'] },
    { text: '돌이 있는 칸은 건너뛰어요', demo: 'order', icons: ['1', '3', '4'] },
  ],
  'rc-bubble': [{ text: '비눗방울을 톡톡 눌러요', demo: 'tap', icons: ['🔵'] }],
  'rc-bag': [{ text: '바구니까지 끌어서 놓아요', demo: 'drag', icons: ['👝', '🧺'] }],
  lunch: [
    { text: '음식을 끌어서 칸에 담아요', demo: 'drag', icons: ['🍚', '🍽️'] },
    { text: '반찬은 놓고 싶은 자리에 놓아요', demo: 'drag', icons: ['🍗', '🍽️'] },
  ],
  mood: [{ text: '놀고 먹으면 기분이 좋아져요', demo: 'mood' }],
  snack: [{ text: '간식을 끌어서 입에 넣어요', demo: 'drag', icons: ['🍙', '😋'] }],
  'lunch-eat': [
    { text: '음식을 떠서 입에 쏙 넣어요', demo: 'drag', icons: ['🥄', '😋'] },
    { text: '다 먹으면 식판을 갖다 놓아요', demo: 'drag', icons: ['🍽️', '🧺'] },
  ],
  music: [
    { text: '실로폰 소리를 잘 들어요', demo: 'listen', icons: ['🎵'] },
    { text: '들은 차례대로 눌러요', demo: 'order', icons: ['도', '레', '미'] },
  ],
  tidy: [{ text: '물건을 끌어서 제자리에 넣어요', demo: 'drag', icons: ['🧸', '🗄️'] }],
  care: [
    { text: '화분을 누르면 물을 줘요', demo: 'tap', icons: ['🪴'] },
    { text: '햄스터를 누르면 먹이를 줘요', demo: 'tap', icons: ['🐹'] },
  ],
  art: [
    { text: '도구와 색을 골라요', demo: 'tap', icons: ['🖍️', '🖌️', '🌈'], at: 1 },
    { text: '종이에 마음껏 칠해요', demo: 'drag', icons: ['🖍️', '🖼️'] },
  ],
  drama: [
    { text: '선생님 동작을 잘 봐요', demo: 'look', icons: ['👀', '👩‍🏫'] },
    { text: '본 차례대로 눌러요', demo: 'order', icons: ['🐰', '🐻', '🐦'] },
  ],
  // 특별한 날 (방학식은 안내 없음)
  'sp-enter': [{ text: '알맞은 행동을 골라 눌러요', demo: 'tap', icons: ['🏃', '✋', '😴'], at: 1 }],
  'sp-birthday': [{ text: '촛불을 하나씩 눌러 꺼요', demo: 'order', icons: ['🔥', '🔥', '🔥'] }],
  'sp-picnic': [{ text: '나무를 눌러 보물을 찾아요', demo: 'tap', icons: ['🌳', '🎁', '🌳'], at: 1 }],
  'sp-science': [{ text: '섞으면 나올 색을 골라 눌러요', demo: 'tap', icons: ['🟠', '🟢', '🟣'], at: 1 }],
  'sp-children': [{ text: '올라가는 풍선을 톡톡 눌러요', demo: 'tap', icons: ['🎈'] }],
  'sp-sports': [{ text: '같은 박을 여러 번 눌러요', demo: 'tap', icons: ['🎊'] }],
  'sp-safety': [{ text: '안전한 행동을 골라 눌러요', demo: 'tap', icons: ['🏃', '🚪', '👀'], at: 1 }],
  'sp-library': [{ text: '책을 끌어서 칸에 꽂아요', demo: 'drag', icons: ['📕', '🗄️'] }],
  'sp-water': [{ text: '떠가는 장난감을 톡톡 눌러요', demo: 'tap', icons: ['🦆'] }],
  // 하교·스티커북
  homework: [
    { text: '선생님 말씀을 잘 들어요', demo: 'listen', icons: ['👩‍🏫'] },
    { text: '들은 차례대로 낱말을 눌러요', demo: 'order', icons: ['1', '2', '3'] },
  ],
  english: [
    { text: '영어 소리를 잘 들어요', demo: 'listen', icons: ['🔤'] },
    { text: '알맞은 글자를 눌러요', demo: 'tap', icons: ['A', 'B', 'C'], at: 1 },
  ],
  store: [
    { text: '마음에 드는 것을 눌러요', demo: 'tap', icons: ['🌟', '🎀', '🦋'], at: 1 },
    { text: '모은 포인트로 살 수 있어요', demo: 'look', icons: ['🏫', '🎁'] },
  ],
  piano: [
    { text: '치고 싶은 노래를 골라요', demo: 'tap', icons: ['⭐', '🦋', '🔔'], at: 1 },
    { text: '반짝이는 건반을 눌러요', demo: 'order', icons: ['도', '레', '미'] },
  ],
  artroom: [
    { text: '그리고 싶은 종이를 골라요', demo: 'tap', icons: ['🖍️', '🐟', '🤖'], at: 1 },
    { text: '다 그리면 전시실에 걸려요', demo: 'look', icons: ['🎨', '🖼️'] },
  ],
  tkd: [
    { text: '사범님 동작을 잘 봐요', demo: 'look', icons: ['👀', '🥋'] },
    { text: '본 차례대로 동작을 눌러요', demo: 'order', icons: ['✊', '✋', '🦶'] },
  ],
  book: [
    { text: '스티커를 끌어서 붙여요', demo: 'drag', icons: ['🦄', '🖼️'] },
    { text: '붙인 스티커를 눌러 꾸며요', demo: 'tap', icons: ['🦄'] },
  ],
};
