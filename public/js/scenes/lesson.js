'use strict';
/*
 * LESSON (수업, 2D 화면): 학교(SCHOOL)에서 장소 문에 들어오면 열린다. 3D는 쓰지 않는다.
 * 흐름: 시작 카드 → 활동 → 결과(별·스티커) → 같은 교실에서 이어지면 쉬는 시간 카드 → 다음 수업,
 *       장소가 바뀌면 SCHOOL로 돌아가 다음 장소를 안내한다.
 * 활동 종류(kind): quiz(국어·수학, 문제 5개) | paint(미술) | 중간놀이 6가지(lesson-recess.js) | recess(풍선·장난감 잡기) | lunch(급식 담기·먹기, lesson-lunch.js)
 *   방과후 영어도 quiz이고, 종례 화면에서 { slot }으로 바로 들어와 마치면 GAME_OVER(하교)로 간다.
 *   | music·drama(시범 보고 따라 하기) | tidy(교실 정리) | care(돌봄). 연결표는 LESSON_KINDS.
 */

// ───────── 하루 진행 (같은 날 다시 들어오면 이어 하기) ─────────
const School = {
  period() {
    const sv = G.save;
    return sv.todayDay === sv.day ? sv.todayPeriod || 0 : 0;
  },
  complete(index) {
    const done = School.period(); // 날짜를 바꾸기 전에 읽는다 (어제 값이 섞이지 않게)
    G.save.todayDay = G.save.day;
    G.save.todayPeriod = Math.max(done, index + 1);
    Store.persist();
  },
  slot(index) {
    return Day.schedule(G.save.day)[index];
  },
  /** 스티커 1장: 아직 없는 것부터, 다 모았으면 가장 적게 가진 것 가운데 하나. special을 주면 그 기념 스티커 */
  giveSticker(special) {
    const own = {};
    for (const s of G.save.stickers) own[s.id] = (own[s.id] || 0) + 1;
    const least = Math.min(...STICKERS.map((e) => own[e] || 0));
    const id = special || U.shuffle(STICKERS.filter((e) => (own[e] || 0) === least))[0];
    G.save.stickers.push({ id, x: null, y: null });
    Store.persist();
    return id;
  },
};

// 문제 데이터: 국어 js/data/korean.js, 수학 js/data/math.js, 놀이는 lesson-play.js
const LESSON_GAMES = {
  korean: { kind: 'quiz', title: '국어 — 받침·띄어쓰기·받아쓰기', sub: '잘 보고, 잘 듣고, 바르게 써요', make: () => makeKoreanQuiz(Day.level(G.save.day)) },
  'math-calc': { kind: 'quiz', title: '수학 — 계산', sub: '덧셈·뺄셈을 해요', make: () => makeMathQuiz('calc', Day.level(G.save.day)) },
  'math-clock': { kind: 'quiz', title: '수학 — 시계 보기', sub: '바늘 시계를 읽어요', make: () => makeMathQuiz('clock', Day.level(G.save.day)) },
  'math-shape': { kind: 'quiz', title: '수학 — 모양', sub: '○ △ □ 모양을 찾아요', make: () => makeMathQuiz('shape', Day.level(G.save.day)) },
  lunch: { kind: 'lunch', title: '점심 — 급식', sub: LINES.ask.lunch }, // 시작 카드에는 오늘의 메뉴(enter),
  music: { kind: 'music', title: '음악 — 실로폰', sub: '듣고 똑같이 쳐 봐요', make: makeMelodies },
  tidy: { kind: 'tidy', title: '바른 생활 — 교실 정리', sub: LINES.ask.tidy },
  care: { kind: 'care', title: '슬기로운 생활 — 돌봄', sub: LINES.ask.care },
  art: { kind: 'paint', title: '미술 — 그리고 칠하기', sub: '정답은 없어요. 마음껏 칠해요' }, // 오늘의 그림은 enter의 makeArt
  english: { kind: 'quiz', title: '방과후 영어 — 알파벳', sub: '듣고, 보고, 글자를 찾아요', make: () => makeEnglishQuiz(Day.level(G.save.day)) },
  drama: { kind: 'drama', title: '연극 — 따라 하기', sub: '보고 똑같이 해 봐요', make: makeDrama },
  ...RECESS_GAMES, // 중간놀이 6가지 (lesson-recess.js)
  ...SPECIAL_GAMES, // 특별한 날 10개 (data/special.js)
};
/** 활동 종류별 함수 이름 (lesson.js, lesson-play.js, lesson-group.js에 있다) */
const LESSON_KINDS = {
  quiz: { start: 'askQuestion', update: 'padUpdate', render: 'renderQuiz', down: 'padDown', move: 'padMove', up: 'padUp' },
  recess: { start: 'startRecess', update: 'updateRecess', render: 'renderRecess', down: 'tapBall' },
  lunch: { start: 'startLunch', update: 'updateLunch', render: 'renderLunch', down: 'lunchDown', move: 'lunchMove', up: 'lunchUp' },
  tidy: { start: 'startTidy', update: 'updateLunch', render: 'renderTidy', down: 'grabFood', move: 'dragFood', up: 'dropFood' },
  music: { start: 'startSeq', update: 'updateSeq', render: 'renderMusic' },
  drama: { start: 'startSeq', update: 'updateSeq', render: 'renderDrama' },
  paint: { start: 'startPaint', render: 'renderPaint', down: 'paintDown', move: 'paintMove', up: 'paintUp' },
  care: { start: 'startCare', update: 'updateCare', render: 'renderCare' },
  spots: { start: 'startSpots', update: 'updateSpots', render: 'renderSpots', down: 'tapSpot' },
  ceremony: { start: 'startCeremony', render: 'renderCeremony' },
  ...RECESS_KINDS,
};
const LESSON_ICONS = { 'rc-ball': '🎈', 'rc-rope': '➰', 'rc-statue': '🌺', 'rc-hop': '🔢', 'rc-bubble': '🔵', 'rc-bag': '🧺', lunch: '🍱', music: '🎵', tidy: '🧹', care: '🌱', art: '🎨', drama: '🎭', english: '🔤' };

// ───────── 장소별 2D 배경 ─────────
function drawPlaceBg(place) {
  if (place === 'class' || place === 'after') {
    fillScreen(place === 'after' ? '#e7f5ff' : '#fdf0d5');
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(-2000, 600, 5000, 400);
    D.rr(200, 70, 880, 330, 18, '#2d6a4f', '#8d5524', 12);
    // 학교에 걸어 둔 작품 4점: 칠판 왼쪽 셋, 오른쪽 하나(위쪽은 🔊·다시 단추 자리). 오른쪽이 비었으면 창문
    const wall = place === 'class' ? Show.list('school') : [];
    if (!wall[3]) D.rr(1100, 120, 150, 200, 12, '#a5d8ff', '#ffffff', 8);
    wall.forEach((a, i) => a && Gallery.frame(a, i < 3 ? 24 : 1104, i < 3 ? 122 + i * 98 : 224, 142, SHOW_COLORS[i]));
    D.text(place === 'after' ? '방과후 교실' : `1학년 ${window.NEIGHBORHOOD.myClass}반`, 1175, 350, { size: 24, color: '#7f5539' });
  } else if (place === 'playground' || place === 'gym') {
    const gym = place === 'gym';
    fillScreen(gym ? '#ffe8cc' : '#a5d8ff');
    ctx.fillStyle = gym ? '#e0a96d' : '#f3d9b1';
    ctx.fillRect(-2000, 560, 5000, 600);
    if (gym) for (let x = 120; x < 1280; x += 260) D.rr(x, 130, 150, 90, 10, '#fff3bf', '#ced4da', 4);
    else {
      D.emoji('☁️', 220, 140, 90);
      D.emoji('☁️', 1110, 230, 70);
      D.rr(40, 470, 20, 100, 4, '#ffffff');
      D.rr(1220, 470, 20, 100, 4, '#ffffff');
    }
  } else if (place === 'av') {
    fillScreen('#5c3d2e');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) D.rr(60 + c * 84 + (r % 2) * 30, 60 + r * 52, 60, 40, 8, '#c92a2a');
    ctx.fillStyle = '#e9c891';
    ctx.fillRect(-2000, 300, 5000, 800);
  } else {
    // 식당
    fillScreen('#fff4e6');
    ctx.fillStyle = '#ffd8a8';
    ctx.fillRect(-2000, 560, 5000, 600);
    for (let x = 60; x < 1280; x += 200) D.rr(x, 20, 120, 14, 7, '#ffc078');
  }
}

/** 칠판 위 모양 하나 */
function drawShape(id, x, y, r) {
  const s = SHAPES[id];
  ctx.fillStyle = s.color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (id === 'circle') ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (id === 'triangle') {
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 1.05, y + r * 0.8);
    ctx.lineTo(x - r * 1.05, y + r * 0.8);
    ctx.closePath();
  } else ctx.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  ctx.fill();
  ctx.stroke();
}

/** 바늘 시계 */
function drawClock(cx, cy, r, h, m) {
  D.circle(cx, cy, r, '#ffffff', '#2b2d42', 6);
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    D.text(String(i), cx + Math.sin(a) * r * 0.78, cy - Math.cos(a) * r * 0.78 + 2, { size: Math.round(r * 0.2) });
  }
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) continue;
    const a = (i / 60) * Math.PI * 2;
    D.circle(cx + Math.sin(a) * r * 0.93, cy - Math.cos(a) * r * 0.93, 2, '#adb5bd');
  }
  const hand = (angle, len, w, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(angle) * len, cy - Math.cos(angle) * len);
    ctx.stroke();
  };
  hand((((h % 12) + m / 60) / 12) * Math.PI * 2, r * 0.48, 12, '#e63946'); // 짧은 바늘
  hand((m / 60) * Math.PI * 2, r * 0.74, 7, '#1d3557'); // 긴 바늘
  D.circle(cx, cy, 9, '#2b2d42');
}

Scenes.LESSON = {
  ...LessonPlay,
  ...LessonLunch,
  ...LessonGroup,
  ...LessonSpecial,
  ...LessonRecess,
  ...LessonWrite,
  pausable: true,

  enter(arg = {}) {
    this.index = arg.index;
    this.slot = arg.slot || School.slot(this.index);
    this.game = LESSON_GAMES[this.slot.game];
    this.diff = Day.difficulty(G.save.day);
    Fresh.begin();
    this.artwork = null; // 방금 그린 그림 (결과 카드)
    if (this.game.kind === 'paint') this.game = { ...this.game, ...makeArt(G.save.day) };
    if (this.game.kind === 'lunch') {
      const menu = Menu.of(G.save.day);
      this.game = { ...this.game, title: menu[0].feast ? '오늘은 특식!' : '오늘의 메뉴', menu: menu.map((f) => f.name).join(', ') };
    }
    this.t = 0;
    this.points0 = G.dayLog.points || 0;
    this.sticker = null;
    this.mistakes = 0;
    this.wrongStreak = 0;
    this.said = new Set(); // 이번 수업에서 이미 읽어 준 말 (sayOnce)
    this.missN = 0; // 지금 문제를 틀린 횟수 (2번부터 선생님 힌트)
    this.shake = -1;
    this.pad = null; // 손으로 쓰는 문제의 칸 (js/write.js)
    this.hiPics = null;
    if (this.index != null && this.slot.place === 'class') Greet.start('teacher'); // 그날 처음 교실에 들어왔다
    this.phase = 'intro'; // intro → play → result → (break)
    this.msg = LINES.intro(this.slot);
    if (this.game.kind === 'quiz') {
      this.quiz = this.game.make(this.diff);
      this.qi = 0;
      this.solved = false;
      this.filled = 0;
    }
  },

  update(dt) {
    this.t += dt;
    Greet.update(dt);
    if (this.shake >= 0) this.shake = Math.max(-1, this.shake - dt);
    this.act('update', dt);
  },

  /** 한 수업에서 같은 우리말 안내는 한 번만 읽는다. 영어 글자·낱말은 문제 내용이라 늘 읽는다 (🔊를 누르면 언제나 다시 읽는다) */
  sayOnce(...parts) {
    const list = parts.filter((p) => !/[가-힣]/.test(p) || !this.said.has(p));
    parts.forEach((p) => this.said.add(p));
    if (list.length) Voice.speakAll(list);
  },

  // ───────── 진행 ─────────
  start() {
    const go = () => {
      this.phase = 'play';
      this.act('start');
    };
    if (GUIDES[this.slot.game]) Guide.first(this.slot.game, go);
    else go(); // 방학식은 안내가 없다
  },
  guideId() {
    if (this.game.kind === 'lunch' && this.phase === 'play' && this.meal !== 'pack') return 'lunch-eat';
    if (this.pad && this.phase === 'play') return 'write';
    return GUIDES[this.slot.game] && (this.phase === 'intro' || this.phase === 'play') ? this.slot.game : null;
  },
  /** 활동 중이면 지금 활동의 함수(start/update/render/down/move/up)를 부른다 */
  act(step, arg) {
    const fn = this.phase === 'play' && LESSON_KINDS[this.game.kind][step];
    if (fn) this[fn](arg);
  },
  /** 문제 시작: 안내 문장, 받아쓰기는 불러 주기 */
  askQuestion() {
    const q = this.quiz[this.qi];
    this.solved = false;
    this.missed = false; // 이 문제를 한 번이라도 틀렸는지 (부모님 화면 기록)
    this.filled = 0;
    this.wrongStreak = 0;
    this.missN = 0;
    this.msg = q.ask;
    this.pad = q.write ? this.makePad(q) : null;
    const read = () => {
      if (q.type === 'dictation' && !q.write) this.dictate();
      else this.sayOnce(...(q.voice || [q.ask]));
    };
    if (q.write) Guide.first('write', read);
    else read();
  },
  /** 받아쓰기 불러 주기: 미리 만든 음성 파일, 없으면 기기 음성 */
  dictate(slow = false) {
    const text = this.quiz[this.qi].say;
    if (!Speech.say(text, { slow })) Voice.synth(text, slow ? 0.6 : 0.75);
  },
  correct(x, y) {
    const q = this.quiz[this.qi];
    // 흐린 답을 따라 쓴 것은 (글씨를 못 알아본 탓일 수 있어) 정답률에 넣지 않는다
    if (this.missed || !this.pad || this.pad.tries < 2) LearnLog.right(this.slot.game, q, !this.missed);
    addPoint(x, y);
    this.solved = true;
    this.wrongStreak = 0;
    this.msg = U.shuffle(['딩동댕! 맞았어요', '정답이에요!', '잘했어요!'])[0];
    if (q.tipVoice) this.sayOnce(...q.tipVoice); // 국어·영어 정답 읽기
  },
  wrong(i, hintMsg = LINES.hint, wrongMsg = LINES.wrong, wrote) {
    this.shake = 0.35;
    this.shakeI = i;
    this.wrongStreak++;
    this.missN++;
    this.mistakes++;
    if (!this.missed) {
      const q = this.quiz[this.qi];
      LearnLog.wrong(this.slot.game, q, wrote ? wrote : q.options ? q.options[i] : q.cards[i].w);
    }
    this.missed = true;
    Sfx.bad();
    this.msg = this.wrongStreak >= 2 ? hintMsg : wrongMsg;
  },
  /** 선택형: 보기 고르기 */
  pick(i, x, y) {
    if (this.solved) return;
    if (i === this.quiz[this.qi].answer) this.correct(x, y);
    else this.wrong(i);
  },
  /** 받아쓰기: 카드를 순서대로 */
  tapCard(k, x, y) {
    const q = this.quiz[this.qi];
    const c = q.cards[k];
    if (this.solved || c.used) return;
    if (c.order !== this.filled) {
      this.wrong(k, LINES.hint, LINES.wrongDict);
      return;
    }
    c.used = true;
    this.filled++;
    this.wrongStreak = 0;
    Sfx.tap();
    if (this.filled === q.parts.length) this.correct(x, y);
  },
  nextQuestion() {
    this.qi++;
    if (this.qi < this.quiz.length) this.askQuestion();
    else this.finish();
  },
  /** 활동 끝: 스티커 1장, 진행 기록 */
  finish(msg) {
    this.phase = 'result';
    if (this.slot.id === 'recess') Mood.add(6 + Math.min(14, (this.recessStars || 0) * 2)); // 신나게 놀았다
    LearnLog.finish(this.slot.game);
    if (G.replay) {
      // 지나간 날 다시 하기: 진행은 그대로, 스티커는 아직 없는 기념 스티커만
      const { special, icon } = this.slot;
      this.sticker = special && !G.save.stickers.some((s) => s.id === icon) ? School.giveSticker(icon) : null;
      Fresh.commit();
      Store.persist();
      this.msg = LINES.calendar.done;
      return;
    }
    this.sticker = School.giveSticker(this.slot.special && this.slot.icon);
    Fresh.commit(); // 끝까지 한 수업의 문제만 나온 것으로 친다 (아래에서 저장)
    G.dayLog.mistakes = G.dayLog.mistakes || {};
    G.dayLog.mistakes[this.slot.id] = this.mistakes;
    if (this.index != null) School.complete(this.index);
    else {
      G.save.englishDay = G.save.day; // 방과후 영어는 시간표 칸이 아니라 날짜로 기억한다
      Store.persist();
    }
    addPoints(POINTS.lesson, 845, 400);
    this.msg = msg || LINES.done(this.slot);
  },
  /** 다음 칸이 같은 장소면 쉬는 시간 카드, 아니면 학교로 나간다 */
  leave() {
    if (G.admin && G.admin.single) {
      goto('ADMIN');
      return;
    }
    if (G.replay) {
      goto('CALENDAR', { day: G.replay.day });
      return;
    }
    if (this.index == null) {
      goto('HOMEWORK_NOTE', { done: true }); // 방과후 영어 끝 → 집에 가는 방법 고르기
      return;
    }
    const next = School.slot(this.index + 1);
    if (next && next.place === this.slot.place && next.game !== 'homework') {
      this.phase = 'break';
      this.msg = LINES.breakNext(next);
    } else {
      goto('SCHOOL', { from: this.slot.place });
    }
  },

  /** 해금 알림 자리: 활동 중에는 칠판·식판을 가리지 않게 아래쪽 */
  toastY() {
    return this.phase === 'play' ? 536 : 0;
  },

  // ───────── 입력 (놀이 활동만) ─────────
  onDown(p) {
    this.act('down', p);
  },
  onMove(p) {
    this.act('move', p);
  },
  onUp(p) {
    this.act('up', p);
    if (this.hold === p.id) this.hold = null; // 누르고 있던 손가락 (lesson-recess.js)
  },
  onPause() {
    if (this.drag) this.cancelDrag();
    if (this.game.kind === 'paint' && this.phase === 'play') PaintDesk.stop();
    if (this.game.kind === 'lunch' && this.phase === 'play') this.lunchRelease();
    this.hold = this.aim = null;
    if (this.pad) this.pad.pen = null;
  },

  // ───────── 그리기 ─────────
  render() {
    if (this.game.kind === 'paint' && this.phase === 'play') fillScreen('#e9d5b5'); // 책상
    else drawPlaceBg(this.slot.place);
    D.rr(560, 16, 600, 70, 35, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    const head = this.slot.label === this.slot.name ? this.slot.name : `${this.slot.label} · ${this.slot.name}`;
    D.text(`${head}${this.slot.sub ? ' (' + this.slot.sub + ')' : ''}`, 860, 52, { size: this.slot.sub.length > 8 ? 26 : 30 });
    if (this.phase === 'intro') this.renderIntro();
    else if (this.phase === 'play') {
      this.act('render');
      this.drawHint();
    }
    else if (this.phase === 'result') this.renderResult();
    else this.renderBreak();
    D.msgBar(this.msg, 20, 740);
  },

  /** 같은 문제를 두 번 이상 틀렸을 때 선생님이 해 줄 말 (없으면 null) */
  hintText() {
    const kind = this.game.kind;
    if (kind === 'quiz') {
      if (this.solved || this.missN < 2) return null;
      return TeacherHint.quiz(this.quiz[this.qi], this.filled)[this.missN === 2 ? 0 : 1];
    }
    if (kind === 'tidy' || kind === 'lunch') {
      const f = this.foods.find((x) => !x.placed && x.wrong >= 2);
      return f ? TeacherHint.sort(f.feast ? { ...f, cat: 'feast' } : f, this.cells.find((c) => c.cat === f.cat).label, this.game.unit || '칸') : null;
    }
    if (kind === 'music' || kind === 'drama') {
      if (this.missN < 2 || this.seqMode === 'clear') return null;
      if (this.seqMode === 'demo') return '하나씩 천천히 보고, 순서를 말해 봐요';
      return TeacherHint.seq((kind === 'music' ? BARS : MOVES)[this.rounds[this.ri][this.filled]].name, this.filled + 1);
    }
    return null;
  },
  /** 선생님 말풍선: 문제는 칠판과 보기 사이, 끌어 놓기·따라 하기는 오른쪽 아래 */
  drawHint() {
    const text = this.hintText();
    if (!text) return;
    const quiz = this.game.kind === 'quiz';
    const type = quiz && this.quiz[this.qi].type;
    const pad = quiz && !!this.pad; // 쓰는 칸이 오른쪽에 있으면 왼쪽 아래에
    const maxW = pad ? 430 : quiz ? 760 : 268;
    let size = quiz ? 28 : 24;
    ctx.font = D.font(size);
    while (quiz && !pad && size > 22 && ctx.measureText(text).width > maxW) ctx.font = D.font(--size);
    const lines = this.splitLines(text, maxW);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 44;
    const h = lines.length * size * 1.3 + 22;
    const cy = pad ? 510 : !quiz ? 656 : { spacing: 506, dictation: 353, english: 391 }[type] || 386;
    const x = pad ? 362 - w / 2 + 30 : quiz ? 640 - w / 2 + 36 : 946;
    D.emoji('👩‍🏫', x - 48, cy, 70);
    D.rr(x, cy - h / 2, w, h, 22, '#fff9db', '#f59f00', 4);
    ctx.fillStyle = '#fff9db';
    ctx.strokeStyle = '#f59f00';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 3, cy - 10);
    ctx.lineTo(x - 14, cy);
    ctx.lineTo(x + 3, cy + 10);
    ctx.fill();
    ctx.stroke();
    lines.forEach((l, i) => D.text(l, x + w / 2, cy + 2 + (i - (lines.length - 1) / 2) * size * 1.3, { size }));
  },

  card(x, y, w, h) {
    D.rr(x, y + 8, w, h, 30, 'rgba(0,0,0,0.18)');
    D.rr(x, y, w, h, 30, '#fffdf7', '#2b2d42', 4);
  },

  /** 수업 전에 선생님께 인사 */
  renderHello() {
    if (!this.hiPics) this.hiPics = Greet.shoot(660, 420, '#fffdf7');
    this.card(290, 110, 700, 480);
    ctx.drawImage(this.hiPics[Math.round(Greet.bow * 4)], 310, 140, 660, 420);
    Greet.draw({ kid: { x: 800, y: 205 }, who: { x: 480, y: 205 } });
  },
  renderIntro() {
    if (Greet.cur) {
      this.renderHello();
      return;
    }
    this.card(290, 130, 700, 440);
    D.emoji(this.slot.icon || LESSON_ICONS[this.slot.game] || '👩‍🏫', 640, 240, 120);
    D.text(this.game.title, 640, 360, { size: 44 });
    if (this.game.menu) this.wrapText(this.game.menu, 640, 416, 640, 27, '#495057');
    else D.text(this.game.sub, 640, 420, { size: 30, color: '#495057' });
    D.button({ id: 'lesson-start', x: 470, y: 460, w: 340, h: 96, label: '시작! ▶', fill: '#ff9f1c', color: '#ffffff', size: 40, onTap: () => this.start() });
  },

  renderQuiz() {
    const q = this.quiz[this.qi];
    // 진행 점 (칠판 왼쪽 위)
    for (let i = 0; i < this.quiz.length; i++) D.circle(236 + i * 34, 100, 11, i < this.qi || (i === this.qi && this.solved) ? '#06d6a0' : i === this.qi ? '#ff9f1c' : '#ffffff', '#2b2d42', 2);
    if (q.write) this.renderWrite(q);
    else if (q.type === 'batchim') this.renderBatchim(q);
    else if (q.type === 'spacing') this.renderSpacing(q);
    else if (q.type === 'dictation') this.renderDictation(q);
    else if (q.type === 'english') this.renderEnglish(q);
    else if (q.type === 'special') this.renderSpecialQuiz(q);
    else this.renderChoice(q);
    if (this.solved && q.write) {
      D.rr(60, 430, 560, 150, 29, '#fff9db', '#f59f00', 3);
      this.wrapText('💡 ' + q.tip, 340, 506, 510, 32, '#2b2d42');
    } else if (this.solved) {
      const ty = q.type === 'spacing' ? 474 : 336;
      ctx.font = D.font(26);
      const w = Math.min(880, ctx.measureText(q.tip).width + 70);
      D.rr(640 - w / 2, ty, w, 58, 29, '#fff9db', '#f59f00', 3);
      D.text('💡 ' + q.tip, 640, ty + 30, { size: 26 });
    }
    if (this.solved) {
      D.button({ id: 'quiz-next', x: 1000, y: 610, w: 260, h: 96, label: '다음 ▶', fill: '#06d6a0', color: '#ffffff', size: 38, onTap: () => this.nextQuestion() });
    }
    if (Voice.ok || Speech.has(q.ask)) {
      D.button({ id: 'lesson-speak', x: 1110, y: 110, w: 150, h: 96, label: '🔊', size: 44, onTap: () => (q.type === 'dictation' ? this.dictate() : Voice.ask(q.replay || [q.read || q.ask])) });
    }
  },

  /** 보기 카드 한 장 (힌트 반짝임·흔들림·정답 초록) */
  optButton(id, i, x, y, w, h, label, size, onTap, isAnswer, draw) {
    const hint = !this.solved && this.wrongStreak >= 2 && isAnswer && Math.sin(this.t * 10) > -0.3;
    const sx = this.shake > 0 && this.shakeI === i ? Math.sin(this.shake * 50) * 10 : 0;
    if (hint) D.rr(x - 10, y - 10, w + 20, h + 20, 30, 'rgba(255, 214, 10, 0.85)');
    D.button({
      id, x: x + sx, y, w, h, label, size,
      fill: this.solved && isAnswer ? '#b7efc5' : '#ffffff', stroke: this.shake > 0 && this.shakeI === i ? '#e63946' : null,
      draw, onTap,
    });
  },
  /** 아래쪽 보기 3장 */
  optionRow(q, size) {
    const w = 300;
    const gap = 40;
    const x0 = 640 - (3 * w + 2 * gap) / 2;
    q.options.forEach((opt, i) => {
      const x = x0 + i * (w + gap);
      this.optButton('opt-' + i, i, x, 438, w, 140, opt, size || (opt.length > 3 ? 40 : 52), () => this.pick(i, x + w / 2, 508), i === q.answer);
    });
  },

  renderBatchim(q) {
    D.rr(520, 92, 240, 180, 26, '#ffffff', '#2b2d42', 4);
    D.emoji(q.pic, 640, 186, 120);
    if (q.prompt) {
      const shown = q.prompt.replace('___', this.solved ? q.options[q.answer] : '＿＿');
      D.text(shown, 640, 304, { size: 40, color: '#ffffff' });
    }
    this.optionRow(q);
  },

  /** 수학 칠판: 식·이야기·시계·물건·모양 세기·모양 규칙 */
  renderChoice(q) {
    const b = q.board;
    if (b.kind === 'expr') {
      D.text(b.text.replace('?', this.solved ? q.options[q.answer] : '?'), 640, 220, { size: b.text.length > 12 ? 92 : 110, color: '#ffffff' });
    } else if (b.kind === 'story') {
      D.rr(240, 120, 170, 170, 24, '#ffffff', '#2b2d42', 4);
      D.emoji(b.pic, 325, 210, 110);
      this.wrapText(b.text, 750, 200, 600, 40, '#ffffff');
    } else if (b.kind === 'clock') {
      drawClock(640, 222, 128, b.h, b.m);
      if (b.shift) {
        D.rr(810, 176, 230, 92, 24, '#ffd166', '#2b2d42', 4);
        D.text(`${b.shift}${b.shift.endsWith('전') ? '은' : '는'}?`, 925, 224, { size: 38 });
      }
    } else if (b.kind === 'object') {
      D.rr(520, 96, 240, 200, 26, '#ffffff', '#2b2d42', 4);
      D.emoji(b.pic, 640, 186, 130);
      D.text(b.name, 640, 318, { size: 34, color: '#ffffff' });
    } else if (b.kind === 'shapes') {
      for (const it of b.items) drawShape(it.s, it.x, it.y, 38);
    } else if (b.kind === 'pattern') {
      // seq의 null이 빈칸
      const gap = b.seq.length > 6 ? 98 : 120;
      const x0 = 640 - ((b.seq.length - 1) * gap) / 2;
      const r = b.seq.length > 6 ? 34 : 42;
      const ans = this.solved ? SHAPE_IDS.find((id) => shapeLabel(id) === q.options[q.answer]) : null;
      b.seq.forEach((s, i) => {
        const x = x0 + i * gap;
        if (!s) D.rr(x - r - 8, 220 - r - 8, r * 2 + 16, r * 2 + 16, 20, 'rgba(255,255,255,0.25)', '#ffffff', 3);
        if (s || ans) drawShape(s || ans, x, 220, r);
        else D.text('?', x, 222, { size: 64, color: '#ffffff' });
      });
    }
    this.optionRow(q, q.options[0].length > 4 ? 38 : null);
  },

  /** 방과후 영어: 칠판(🔊 듣기 / 큰 대문자 / 그림과 빈칸 낱말) + 글자 카드 3장 */
  renderEnglish(q) {
    const white = { color: '#ffffff' };
    if (this.solved) {
      D.text(q.letter + ' ' + q.letter.toLowerCase(), 460, 205, { size: 130, ...white });
      D.rr(690, 106, 200, 200, 26, '#ffffff', '#2b2d42', 4);
      D.emoji(q.pic, 790, 212, 130);
    } else if (q.mode === 'listen' || q.mode === 'word') {
      D.button({
        id: 'eng-listen', x: 510, y: 120, w: 260, h: 220, fill: '#ffd166',
        draw: (x, y) => {
          D.emoji('🔊', x + 130, y + 90, 100);
          D.text('다시 듣기', x + 130, y + 180, { size: 34 });
        },
        onTap: () => Voice.ask(q.replay),
      });
    } else if (q.mode === 'lower') {
      D.text(q.letter, 640, 225, { size: 200, ...white });
    } else if (q.mode === 'upper') {
      D.text(q.letter.toLowerCase(), 640, 215, { size: 200, ...white });
    } else {
      D.rr(540, 92, 200, 190, 26, '#ffffff', '#2b2d42', 4);
      D.emoji(q.pic, 640, 192, 130);
      D.text('＿' + q.word.slice(1), 640, 318, { size: 54, ...white });
    }
    const w = 160;
    const gap = 80;
    q.options.forEach((opt, i) => {
      const x = 640 - (3 * w + 2 * gap) / 2 + i * (w + gap);
      this.optButton('opt-' + i, i, x, 424, w, 160, opt, q.mode === 'word' ? 110 : opt.length > 1 ? 76 : 100, () => this.pick(i, x + w / 2, 504), i === q.answer);
    });
  },

  /** 여러 줄로 나눠 쓰기 (어절 단위) */
  wrapText(text, cx, cy, maxW, size, color) {
    ctx.font = D.font(size);
    const lines = this.splitLines(text, maxW);
    const lh = size * 1.35;
    lines.forEach((l, i) => D.text(l, cx, cy - ((lines.length - 1) * lh) / 2 + i * lh, { size, color }));
  },
  /** 지금 글꼴(ctx.font)로 maxW를 넘지 않게 어절 단위로 나눈 줄 */
  splitLines(text, maxW) {
    const lines = [];
    let line = '';
    for (const w of text.split(' ')) {
      const tryLine = line ? `${line} ${w}` : w;
      if (ctx.measureText(tryLine).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = tryLine;
    }
    lines.push(line);
    return lines;
  },

  renderSpacing(q) {
    D.rr(222, 130, 180, 150, 22, '#ffffff', '#2b2d42', 4);
    D.emoji(q.pic || '✍️', 312, 207, q.pic && q.pic.includes(' ') ? 56 : 80);
    D.text('바르게 띄어 쓴 문장은?', 312, 316, { size: 22, color: '#ffffff' });
    q.options.forEach((opt, i) => {
      const y = 112 + i * 118;
      this.optButton('opt-' + i, i, 430, y, 620, 100, opt, 36, () => this.pick(i, 740, y + 50), i === q.answer);
    });
  },

  renderDictation(q) {
    D.button({ id: 'dict-listen', x: 400, y: 84, w: 236, h: 84, label: '🔊 다시 듣기', size: 32, fill: '#ffd166', onTap: () => this.dictate() });
    D.button({ id: 'dict-slow', x: 652, y: 84, w: 236, h: 84, label: '🐢 천천히', size: 32, fill: '#b2f2bb', onTap: () => this.dictate(true) });
    // 쓰는 칸
    const n = q.parts.length;
    const syl = q.join === '';
    const sw = syl ? 110 : 190;
    const gap = syl ? 8 : 24;
    const x0 = 640 - (n * sw + (n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (sw + gap);
      const done = i < this.filled;
      D.rr(x, 196, sw, 100, 16, done ? '#ffffff' : 'rgba(255,255,255,0.25)', '#ffffff', 3);
      if (done) D.text(q.parts[i], x + sw / 2, 248, { size: 40 });
    }
    // 카드 (한 줄에 4장까지)
    const cw = 200;
    const cg = 20;
    const rows = [q.cards.slice(0, 4), q.cards.slice(4)];
    let k = 0;
    rows.forEach((row, r) => {
      const rx = 640 - (row.length * cw + (row.length - 1) * cg) / 2;
      row.forEach((c, j) => {
        const idx = k++;
        const x = rx + j * (cw + cg);
        const y = 420 + r * 98;
        if (c.used) {
          D.rr(x, y, cw, 84, 22, 'rgba(255,255,255,0.35)');
          return;
        }
        this.optButton('card-' + idx, idx, x, y, cw, 84, c.w, 36, () => this.tapCard(idx, x + cw / 2, y + 42), c.order === this.filled);
      });
    });
  },

  renderResult() {
    this.card(290, 110, 700, 480);
    D.text(`${this.slot.name} 끝!`, 640, 232, { size: 52 }); // 위쪽 118~188은 해금 알림 자리
    const got = `이번 시간 ${(G.dayLog.points || 0) - this.points0}점`;
    D.text(got, 660, 296, { size: 34 });
    drawCoin(660 - ctx.measureText(got).width / 2 - 34, 294, 21);
    D.rr(570, 330, 140, 140, 70, '#fff3bf', '#f59f00', 5);
    D.emoji(this.sticker || '👏', 640, 402, 90);
    if (this.artwork) Gallery.frame(this.artwork, 322, 340, 212);
    D.text(!this.sticker ? '다시 해 보기 성공!' : this.slot.special ? '기념 스티커를 받았어요!' : '스티커를 받았어요!', 640, 520, { size: 30, color: '#e76f51' });
    D.button({ id: 'lesson-next', x: 1000, y: 610, w: 260, h: 96, label: G.admin && G.admin.single ? '☰ 목록' : G.replay ? '📅 달력' : '다음 →', fill: '#06d6a0', color: '#ffffff', size: 38, onTap: () => this.leave() });
  },

  renderBreak() {
    const next = School.slot(this.index + 1);
    this.card(290, 110, 700, 460);
    D.text('쉬는 시간 🚻 🥤', 640, 236, { size: 50 }); // 위쪽 118~188은 해금 알림 자리
    D.text('화장실 다녀오고 물 마셔요', 640, 306, { size: 32, color: '#495057' });
    D.text(`다음: ${next.label} ${next.name}${next.sub ? ' (' + next.sub + ')' : ''}`, 640, 376, { size: 34, color: '#e76f51' });
    D.button({
      id: 'break-next', x: 470, y: 440, w: 340, h: 100, label: '다음 수업 ▶', fill: '#ff9f1c', color: '#ffffff', size: 38,
      onTap: () => goto('LESSON', { index: this.index + 1 }),
    });
  },
};
