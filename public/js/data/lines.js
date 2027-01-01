'use strict';
/*
 * 게임이 읽어 주는 고정 문장 (plan.md v1.0 「고정 안내 음성」).
 * 여기 있는 문장과 시간표·국어·알림장에서 만들어지는 문장은 tools/guide-lines.mjs가 모아
 * dev-korean-tts-generator 스킬로 미리 mp3를 만든다(public/audio/lines/). 목록에 없는 문장은 기기 음성으로 읽는다.
 * 문장을 바꾸면 음성을 다시 만든다 (CLAUDE.md 「Dictation audio」 참고).
 */
/** 받침에 따라 '로' / '으로' (ㄹ 받침과 받침 없음은 '로') */
const ro = (w) => {
  const b = (w.charCodeAt(w.length - 1) - 0xac00) % 28;
  return b === 0 || b === 8 ? '로' : '으로';
};

/** 시간표 칸 이름: 「1교시 국어」, 교시가 없는 칸(중간놀이·점심)은 이름만 */
const slotName = (s) => (s.label === s.name ? s.name : `${s.label} ${s.name}`);

const LINES = {
  wrong: '앗, 다시 골라 봐요!',
  wrongDict: '앗, 잘 듣고 다시 골라 봐요!',
  wrongDrop: '앗, 그 칸이 아니에요!',
  hint: '반짝이는 카드를 눌러 봐요',
  hintDrop: '반짝이는 칸에 놓아 봐요',
  wrongSeq: '앗, 다시 한번 볼까요?',
  hintSeq: '반짝이는 것을 눌러 봐요',
  yourTurn: '이제 따라 해 봐요!',
  seqGood: '똑같이 했어요! 최고예요',
  tidyDone: '교실이 반짝반짝! 정리 끝',
  potFull: '화분이 물을 다 마셨어요!',
  hamFull: '햄스터가 배불러요!',
  grow: ['새싹이 쏙 나왔어요!', '잎이 쑥쑥 자랐어요!', '꽃봉오리가 생겼어요!', '꽃이 활짝 피었어요!'],
  bloomed: '꽃이 오늘도 활짝 웃어요!',
  moves: { hop: '깡충깡충!', stomp: '쿵쿵!', fly: '훨훨!', smile: '웃는 얼굴!', cry: '우는 얼굴!', angry: '화난 얼굴!' },
  book: { start: '스티커를 끌어서 붙여요', empty: '수업을 마치면 스티커를 받아요', edit: '크게, 작게, 돌려 봐요', back: '스티커가 상자로 돌아갔어요', shop: '산 스티커는 떼면 사라져요', peel: '떼면 사라져요. 정말 뗄까요?', gone: '스티커를 뗐어요' },
  signal: { wait: '빨간불이에요. 여기서 기다려요', go: '초록불! 좌우를 보고 건너요' },
  hello: '안녕하세요!',
  walk: { neighbor: '그래, 안녕! 잘 다녀와', neighborHome: '어서 와! 잘 다녀왔니?', cat: '야옹! 반가워', flower: '꽃이 활짝 피었어요' },
  leave: { parent: '잘 다녀와!', child: '다녀오겠습니다!' },
  ride: { invite: '놀이터다! 타 보고 싶은 데로 가요', slide: '슝! 신난다!', swing: '높이 높이!', seesaw: '쿵덕쿵덕! 재미있다!', inviteBig: '큰 놀이터다! 친구들도 많아', tall: '우와, 높다! 슝!', spiral: '빙글빙글 슝!', spin: '돌아라, 돌아라!', gym: '야호! 꼭대기까지 올라왔다', sand: '모래성을 만들자!' },
  hi: '안녕!',
  kids: ['안녕! 나랑 그네 타자', '시소 같이 탈래?', '뺑뺑이 정말 재미있어!', '나 여기까지 올라왔어!', '모래성 같이 만들자', '나 잡아 봐라!', '하하, 거기 서!', '미끄럼틀 세 개 다 타 봤어?'],
  clock: { hurry: '학교 늦겠어! 이제 학교로 가자', late: '조금 늦었어요. 내일은 더 일찍 가요', onTime: '제시간에 도착! 참 잘했어요' },
  home: { gate: '어느 문으로 나갈까요?', start: '집까지 걸어가 보자!', done: '집에 도착! 다녀왔습니다', parent: '잘 다녀왔니?' },
  store: { later: '편의점은 학교 끝나고 와요', invite: '편의점이다! 구경하고 갈까?', hello: '어서 오세요! 천천히 골라 봐요', ask: '이 스티커를 살까요?', short: '포인트가 모자라요. 조금 더 모아요', bought: '스티커북에 넣었어요! 고마워요' },
  academy: {
    invite: '학원이다! 들렀다 갈까?', later: '학원은 학교 끝나고 와요', which: '어느 학원에 갈까요?',
    pianoHello: '치고 싶은 노래를 골라 봐요', pianoFree: '마음대로 쳐 봐요', pianoFreeDone: '멋진 연주였어요!', pianoDone: '끝까지 쳤어요! 정말 잘했어요', pianoAgain: '한 번 더 해 볼까요?',
    tryAgain: '앗, 다른 건반이에요', glowKey: '반짝이는 건반을 눌러 봐요', higher: '더 높은 자리에 있어요 →', lower: '← 더 낮은 자리에 있어요',
    artHello: '무엇을 그려 볼까요?', artFree: '그리고 싶은 것을 마음껏 그려요', artQuit: '그리던 그림이 사라져요. 그만할까요?', artDone: '멋진 작품이에요! 전시실에 걸었어요', artWall: '내 방 벽에 걸었어요!',
    show: '내가 그린 작품이에요!', showNone: '학원에서 그린 그림이 여기 걸려요',
    tkdHello: '태권! 오늘도 힘차게 해 봐요', tkdWatch: '사범님을 잘 보세요', tkdAgain: '괜찮아요. 다시 보여 줄게요', tkdDone: '잘했어요! 오늘도 한 걸음 더', tkdReady: '이제 승급 심사를 볼 수 있어요!', tkdFail: '괜찮아요! 다시 도전해 봐요',
    belt: { yellow: '축하해요! 노란띠가 되었어요', blue: '축하해요! 파란띠가 되었어요', red: '축하해요! 빨간띠가 되었어요', poom: '축하해요! 품띠가 되었어요' },
  },
  recess: {
    end: '중간놀이 끝! 신나게 놀았어요',
    drop: '괜찮아요! 다시 띄워 줄게요',
    tangle: '괜찮아요! 다시 뛰어 봐요',
    chant: '무궁화 꽃이 피었습니다',
    moved: '앗, 움직였어요! 다시 해 봐요',
    tag: '술래를 톡! 정말 잘했어요',
    stone: '돌이 있는 칸은 건너뛰어요',
    hint: '반짝이는 칸을 눌러 봐요',
  },
  lunchReady: '반찬 자리를 바꿔도 돼요. 다 되면 눌러요',
  art: { color: '마음에 드는 색으로 칠해 봐요', mirror: '왼쪽과 똑같이 오른쪽을 칠해 봐요', left: '오른쪽 반쪽을 칠해요', empty: '색을 골라서 먼저 칠해 봐요', done: '멋진 작품이에요! 교실에 걸어 둘게요', gallery: '우리 작품이에요! 눌러서 크게 봐요', none: '미술 시간에 그린 그림이 여기 걸려요' },
  lunchDone: '골고루 다 담았어요! 잘 먹겠습니다',
  homeworkStart: '선생님 말씀을 듣고 알림장에 써요',
  afterNote: '오늘 수업 끝! 집에 갈까요?',
  calendar: {
    start: '다시 하고 싶은 날을 눌러요', pick: '하고 싶은 활동을 골라요', today: '오늘은 학교 가기로 시작해요',
    locked: '아직 안 가 본 날이에요', sure: '한 번 더 누르면 이 날부터 다시 시작해요', done: '다시 해 보기 끝! 참 잘했어요',
  },
  restart: '한 번 더 누르면 1일째부터 다시 시작해요',
  ask: {
    batchim: '바르게 쓴 낱말을 골라요',
    spacing: '바르게 띄어 쓴 문장을 골라요',
    dictation: '잘 듣고 카드로 써요',
    calc: '알맞은 답을 골라요',
    story: '이야기를 읽고 답을 골라요',
    clock: '시계를 보고 시각을 골라요',
    clockShift: { 60: '1시간 뒤는 몇 시일까요?', '-60': '1시간 전은 몇 시일까요?', 30: '30분 뒤는 몇 시일까요?', '-30': '30분 전은 몇 시일까요?' },
    object: '어떤 모양일까요?',
    pattern: '다음에 올 모양을 골라요',
    hole: '빈칸에 올 모양을 골라요',
    most: '가장 많은 모양은 무엇일까요?',
    least: '가장 적은 모양은 무엇일까요?',
    count: ['동그라미는 몇 개일까요?', '세모는 몇 개일까요?', '네모는 몇 개일까요?'],
    'rc-ball': '공이 바닥에 닿기 전에 톡 올려요!',
    'rc-rope': '줄이 발밑에 올 때 폴짝 뛰어요!',
    'rc-statue': '선생님이 돌아보면 딱 멈춰요!',
    'rc-hop': '돌을 피해서 숫자 차례로 뛰어요!',
    'rc-bubble': '비눗방울을 톡톡 터뜨려요!',
    'rc-bag': '콩주머니를 바구니에 던져 넣어요!',
    lunch: '음식을 알맞은 칸에 담아요',
    music: '실로폰 소리를 잘 들어요',
    drama: '선생님 동작을 잘 봐요',
    tidy: '알맞은 바구니에 넣어요',
    care: '화분과 햄스터를 돌봐요',
    english: { listen: '잘 듣고 글자를 골라요', lower: '짝꿍 소문자를 골라요', upper: '짝꿍 대문자를 골라요', word: '낱말을 듣고 그림을 골라요', pic: '그림의 첫 글자를 골라요' },
  },
  place: { class: '우리 교실', playground: '운동장', gym: '체육관', av: '시청각실', cafeteria: '식당' },
  intro: (slot) => `${slotName(slot)} 시간이에요!`,
  done: (slot) => `${slot.name} 끝! 스티커를 받았어요`,
  breakNext: (next) => `쉬는 시간이에요. 다음은 ${slotName(next)}`,
  next: (slot) => `다음은 ${slot.name}! ${LINES.place[slot.place]}${ro(LINES.place[slot.place])} 가요`,
  notNow: (slot) => `지금은 ${slot.name} 시간이에요`,
  hwStart: '알림장에 쓰세요.',
  hwGood: '잘 썼어요!',
  hwRain: '내일은 비! 우산도 챙겨요',
  hwSnow: '내일은 눈! 따뜻하게 입어요',
  // 국어 정답 설명: 정답을 읽은 뒤 이어서 읽는다. ㅊ 같은 글자는 음성이 틀리게 읽을 수 있어 이름으로 쓴다
  tip: {
    batchim: Object.fromEntries(
      Object.entries({
        'ㄱ': '기역', 'ㄲ': '쌍기역', 'ㄳ': '기역 시옷', 'ㄴ': '니은', 'ㄵ': '니은 지읒', 'ㄶ': '니은 히읗', 'ㄷ': '디귿', 'ㄹ': '리을', 'ㄺ': '리을 기역',
        'ㄻ': '리을 미음', 'ㄼ': '리을 비읍', 'ㄾ': '리을 티읕', 'ㅀ': '리을 히읗', 'ㅁ': '미음', 'ㅂ': '비읍', 'ㅄ': '비읍 시옷', 'ㅅ': '시옷', 'ㅆ': '쌍시옷',
        'ㅇ': '이응', 'ㅈ': '지읒', 'ㅊ': '치읓', 'ㅋ': '키읔', 'ㅌ': '티읕', 'ㅍ': '피읖', 'ㅎ': '히읗',
      }).map(([jong, name]) => [jong, `${name} 받침으로 써요`]),
    ),
    josa: (j) => `'${j}'${(j.charCodeAt(j.length - 1) - 0xac00) % 28 ? '은' : '는'} 앞말에 붙여 써요`,
    meaning: '띄어 쓰는 곳이 바뀌면 뜻이 달라져요',
    dictation: '받아쓰기 성공! 받침을 잘 들었어요',
  },
  correct: (q) => (q.say ? `${q.say}. ${q.tip}` : q.tip),
};
