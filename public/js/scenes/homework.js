'use strict';
/*
 * HOMEWORK_NOTE (하교 알림장 쓰기): 선생님이 🔊로 내일 준비물 문장을 불러 주면,
 * 섞인 낱말 카드를 순서대로 눌러 알림장 문장을 완성한다. 학교 종례 칸(SCHOOL)에서 들어온다.
 * 완성하면 1점 → 「방과후 영어」(LESSON, 하루 한 번) / 「걸어서 집에 가기」(COMMUTE home) / 「바로 집에 가기」 → GAME_OVER.
 * 종례까지 마치고 나갔다 오면({ done: true }) 고르는 화면부터 보여 준다.
 * GAME_OVER (하교): 오늘 별·누적 별·칭찬 한마디·휴식 안내, 「내일 또 가기」·「처음으로」.
 * 학기가 끝나면(100일째부터) 「자유롭게 다니기」 / 「1일째부터 다시」(두 번 눌러야 시작)를 고른다.
 */
const HW_CARD = { w: 230, h: 110 };

Scenes.HOMEWORK_NOTE = {
  pausable: true,
  guideLive: true, // 카메라를 update에서 맞춘다
  enter(arg = {}) {
    this.t = 0;
    this.index = arg.index;
    this.hw = Day.homework(G.save.day);
    const d = G.save.day;
    // 내일 날씨에 맞춰 챙길 것 (비·눈이 아니면 null)
    this.tip = Day.rainTomorrow(d) ? { text: '내일은 비! ☂️ 우산도 챙겨요', say: LINES.hwRain } : Day.snowTomorrow(d) ? { text: '내일은 눈! ❄️ 따뜻하게 입어요', say: LINES.hwSnow } : null;
    this.filled = 0;
    this.wrongStreak = 0;
    this.doneT = 0;
    const n = this.hw.words.length;
    const totalW = n * HW_CARD.w + (n - 1) * 24;
    const order = U.shuffle(this.hw.words.map((w, i) => i));
    this.cards = order.map((wi, k) => ({ word: this.hw.words[wi], index: wi, x: 640 - totalW / 2 + k * (HW_CARD.w + 24), y: 486, used: false, shake: 0 }));
    // 3D: 학교 앞 무대에 선생님
    this.three = buildStage('school', G.save.avatar.look);
    this.teacher = buildAvatar({ ...TEACHER_LOOK, top: 'cardigan', headwear: 'none', face: 'round', hair: 'long' }, { noBag: true, scale: 1.2 });
    // 알림장 판 양옆에 선생님(왼쪽)과 아이(오른쪽)
    this.teacher.root.position.set(-6.6, 0, 0);
    this.teacher.root.rotation.y = 0.6;
    this.three.scene.add(this.teacher.root);
    this.three.avatar.root.position.set(6.6, 0, 0);
    this.three.avatar.root.rotation.y = -0.6;
    this.three.puppy.root.position.set(5.2, 0, 1.6);
    this.msg = LINES.homeworkStart;
    this.academy = false; // 어느 학원에 갈지 고르는 중
    this.choose = !!arg.done;
    if (this.choose) {
      this.filled = n;
      for (const c of this.cards) c.used = true;
      this.msg = LINES.afterNote;
    } else Guide.first('homework', () => this.speakTeacher());
  },
  guideId() {
    return this.choose || this.doneT ? null : 'homework';
  },
  speakTeacher(asked = false) {
    Voice.speakAll([LINES.hwStart, this.hw.sentence], { asked });
  },
  update(dt) {
    this.t += dt;
    for (const c of this.cards) c.shake = Math.max(0, c.shake - dt);
    this.three.avatar.update(dt, false);
    this.teacher.update(dt, false);
    this.three.puppy.update(dt, false);
    // 화면 너비에 맞춰 양옆 인물이 레터박스 안 x≈110 / 1170에 오도록 거리를 정한다
    const cam = this.three.camera;
    const aspect = window.innerWidth / window.innerHeight;
    const frac = (530 * view.scale) / (window.innerWidth / 2); // 가운데에서 530 논리 px
    const dist = 6.6 / (Math.tan((cam.fov * Math.PI) / 360) * aspect * frac);
    cam.position.set(0, 2.2, dist);
    cam.lookAt(0, 1.3, 0);
    if (this.doneT) {
      this.doneT -= dt;
      // 음성 파일이 늦게 열려도 우산·옷 안내는 끝까지 듣게 기다린다 (길어도 5초 더)
      if (this.tip && this.doneT <= 0 && this.doneT > -5 && Speech.waiting(this.tip.say)) {
        this.doneT = this.doneT || -0.001; // 딱 0이면 위의 if (this.doneT)에 걸려 영영 멈춘다
        return;
      }
      if (this.doneT <= 0) {
        this.doneT = 0;
        // 종례 끝: 방과후 영어 / 집에 가기
        if (this.index != null) School.complete(this.index);
        const open = () => {
          this.choose = true;
          this.msg = LINES.afterNote;
        };
        if (!Greet.start('bye', open)) open();
      }
    }
    Greet.update(dt);
    Greet.pose(this.three.avatar);
  },
  render() {
    // 알림장
    D.rr(220, 110, 840, 330, 28, '#fffbe6', '#e09f3e', 5);
    D.text(`📒 알림장 — ${this.hw.title}`, 640, 160, { size: 36, color: '#7f5539' });
    ctx.strokeStyle = '#f1dca7';
    ctx.lineWidth = 2;
    for (const y of [210, 300, 390]) {
      ctx.beginPath();
      ctx.moveTo(250, y);
      ctx.lineTo(1030, y);
      ctx.stroke();
    }
    const n = this.hw.words.length;
    const slotW = (780 - (n - 1) * 14) / n;
    this.hw.words.forEach((w, i) => {
      const x = 250 + i * (slotW + 14);
      const done = i < this.filled;
      D.rr(x, 250, slotW, 90, 16, done ? '#d3f9d8' : 'rgba(0,0,0,0.04)', done ? '#2b9348' : '#ced4da', 3);
      if (done) D.text(w, x + slotW / 2, 297, { size: slotW > 220 ? 38 : 32, color: '#2b2d42' });
      else D.text(i === this.filled ? '?' : '', x + slotW / 2, 297, { size: 36, color: '#adb5bd' });
    });
    drawItemIcon(this.hw.item, this.tip ? 330 : 640, 400, 44);
    if (this.tip) {
      D.rr(390, 374, 640, 52, 26, '#d0ebff');
      D.text(this.tip.text, 710, 401, { size: 32, color: '#1864ab' });
    }
    // 낱말 카드
    const nextIdx = this.filled;
    for (const c of this.cards) {
      if (c.used) continue;
      const hint = this.wrongStreak >= 2 && c.index === nextIdx && Math.sin(this.t * 10) > -0.3;
      const sx = c.shake > 0 ? Math.sin(c.shake * 50) * 8 : 0;
      if (hint) D.rr(c.x - 8, c.y - 8, HW_CARD.w + 16, HW_CARD.h + 16, 26, 'rgba(255, 214, 10, 0.8)');
      D.button({
        id: 'word-' + c.index, x: c.x + sx, y: c.y, w: HW_CARD.w, h: HW_CARD.h, label: c.word, size: 36,
        stroke: c.shake > 0 ? '#e63946' : null, disabled: !!this.doneT,
        onTap: () => this.pick(c),
      });
    }
    if (Voice.ok && !Greet.cur) D.button({ id: 'teacher-speak', x: 1080, y: 130, w: 180, h: 110, label: '🔊 다시', size: 34, onTap: () => this.speakTeacher(true) });
    if (Greet.cur) {
      const at = (av) => {
        const sp = World3D.toHud(av.root.position.clone().setY(av === this.teacher ? 3.9 : 3.3), this.three.camera);
        return sp && { x: sp.x, y: Math.max(sp.y, 192) }; // 위쪽 점수판을 가리지 않게
      };
      Greet.draw({ kid: at(this.three.avatar), who: at(this.teacher) });
    }
    if (this.choose) this.renderChoose();
    D.msgBar(this.msg, 20, 740);
  },
  /** 종례 뒤: 방과후 영어(하루 한 번) / 학원 가기 / 걸어서 집에 가기 / 바로 집에 가기 */
  renderChoose() {
    const did = G.save.englishDay === G.save.day;
    fillScreen('rgba(20, 24, 40, 0.45)');
    D.blocker();
    D.rr(90, 120, 1100, 430, 36, '#fffdf7', '#2b2d42', 4);
    D.text(this.academy ? '어느 학원에 갈까요?' : '오늘 수업 끝! 🎉', 640, 195, { size: 48 });
    const opts = this.academy ? [
      ...Object.entries(ACADEMIES).map(([id, A]) => ({ id: 'academy-' + id, icon: A.icon, name: A.short, sub: Academy.left(id) < 1 ? '내일 또 가요' : Academy.visits(id) ? '한 번 더 갈 수 있어요' : '학원 가기', off: Academy.left(id) < 1, fill: A.color, go: () => goto(A.scene, { from: 'note' }) })),
      { id: 'academy-back', icon: '↩️', name: '돌아가기', sub: '', fill: '#868e96', go: () => { Sfx.tap(); this.academy = false; } },
    ] : [
      { id: 'after-english', icon: '🔤', name: '방과후 영어', sub: did ? '✔ 오늘 했어요' : '하고 싶으면 해요', fill: '#4dabf7', off: did, go: () => goto('LESSON', { slot: Day.AFTER_ENGLISH }) },
      { id: 'academy', icon: '🎹', name: '학원 가기', sub: '피아노·미술·태권도', fill: '#845ef7', go: () => { Sfx.tap(); this.academy = true; this.msg = LINES.academy.which; } },
      { id: 'walk-home', icon: '🚶', name: '걸어서', sub: '집에 가기', fill: '#2b9348', go: () => goto('COMMUTE', { home: true }) },
      { id: 'go-home', icon: '🏠', name: '바로', sub: '집에 가기', fill: '#ff9f1c', go: () => goto('GAME_OVER') },
    ];
    opts.forEach((o, i) => {
      const color = o.off ? '#495057' : '#ffffff';
      D.button({
        id: o.id, x: 116 + i * 264, y: 260, w: 240, h: 240, fill: o.off ? '#e9ecef' : o.fill, disabled: o.off,
        draw: (x, y) => {
          D.emoji(o.icon, x + 120, y + 78, 84);
          D.text(o.name, x + 120, y + 155, { size: 38, color });
          D.text(o.sub, x + 120, y + 202, { size: o.sub.length > 11 ? 21 : o.sub.length > 6 ? 24 : 32, color });
        },
        onTap: o.go,
      });
    });
  },
  pick(c) {
    if (c.index === this.filled || c.word === this.hw.words[this.filled]) {
      // 같은 낱말이 두 번 나와도 순서만 맞으면 정답
      c.used = true;
      this.filled++;
      this.wrongStreak = 0;
      Sfx.tap();
      if (this.filled >= this.hw.words.length) {
        addPoint(640, 300);
        this.msg = '알림장을 다 썼어요! 최고!';
        if (this.tip) Voice.speak(this.tip.say);
        this.doneT = this.tip ? 4.4 : 2.2; // 우산 안내를 끝까지 듣게
      }
    } else {
      c.shake = 0.35;
      this.wrongStreak++;
      Sfx.bad();
      this.msg = this.wrongStreak >= 2 ? '반짝이는 낱말을 눌러 봐요' : '선생님 말씀 순서대로 눌러요';
    }
  },
};

Scenes.GAME_OVER = {
  pausable: false,
  enter(arg = {}) {
    this.t = 0;
    this.already = !!arg.already;
    this.sure = false; // 「1일째부터 다시」를 한 번 눌렀는지
    const sv = G.save;
    if (!this.already) {
      sv.doneDay = sv.day;
      Store.persist();
    }
    // 아주 좋은 기분으로 집에 왔다 (하루 한 번)
    this.happy = !this.already && !arg.seen && Mood.value >= MOOD.great && sv.happyDay !== sv.day;
    if (this.happy) {
      sv.happyDay = sv.day;
      addPoints(MOOD.happy, 330, 250);
    }
    this.praise = this.pickPraise();
    this.three = buildStage('sky', sv.avatar.look);
    if (!this.already && !arg.seen) Greet.start('home'); // 바로 집에 왔을 때 (걸어왔으면 벌써 인사했다)
  },
  pickPraise() {
    const log = G.dayLog || {};
    if (G.save.day === Day.TERM) return '100일 동안 정말 멋졌어요!';
    if (this.already) return '오늘은 벌써 하교했어요. 내일 또 만나요!';
    if (Day.special(G.save.day)) return `${Day.special(G.save.day).name}, 즐거웠지요?`;
    if (this.happy) return LINES.mood.happyHome;
    if (log.bonus) return '추천 코디를 멋지게 입었어요!';
    if (log.crossings >= 2) return '신호를 잘 지켜 건넜어요!';
    if (log.route === 'side') return '좌우를 잘 살폈어요!';
    if (log.onTime) return '학교에 늦지 않게 갔어요!';
    return '준비물을 잘 챙겼어요!';
  },
  update(dt) {
    this.t += dt;
    const st = this.three;
    st.avatar.root.rotation.y = Math.sin(this.t) * 0.3;
    st.avatar.update(dt, false);
    Greet.update(dt);
    Greet.pose(st.avatar);
    st.puppy.update(dt, false);
    aimStage(st, 330, 9);
  },
  render() {
    const sv = G.save;
    D.text(sv.day === Day.TERM ? '여름방학이에요! 정말 수고했어요' : '하교! 오늘도 수고했어요', 640, 70 + Math.sin(this.t * 2) * 4, { size: 54, color: '#ffffff', outline: '#1d6fa5' });
    D.rr(680, 130, 570, 300, 30, 'rgba(255,255,255,0.94)', '#2b2d42', 3);
    drawCoin(738, 190, 26);
    D.text(`오늘 ${(G.dayLog || {}).points || 0}점 · 모두 ${sv.points}점`, 990, 192, { size: 38, color: '#d9480f' });
    D.text('👏 ' + this.praise, 965, 270, { size: this.praise.length > 16 ? 26 : 30, color: '#e76f51' });
    const next = Day.special(sv.day + 1);
    if (next) {
      D.text('🥤 물 마시고 👀 눈도 쉬어요', 965, 328, { size: 30, color: '#2b9348' });
      D.text(`내일은 ${next.icon} ${next.name}!`, 965, 384, { size: 34, color: '#e8590c' });
    } else {
      D.text('🥤 물 마시고 쉬어요', 965, 328, { size: 30, color: '#2b9348' });
      D.text('👀 눈도 쉬게 해 줘요', 965, 384, { size: 30, color: '#2b9348' });
    }
    if (sv.day <= Day.TERM) {
      // 한 학기 가운데 어디쯤인지
      D.rr(60, 610, 560, 86, 26, 'rgba(255,255,255,0.94)', '#2b2d42', 3);
      D.text(`${Day.weekLabel(sv.day)} · ${sv.day}일 / ${Day.TERM}일`, 340, 638, { size: 28 });
      D.rr(90, 662, 500, 18, 9, '#dee2e6');
      D.rr(90, 662, Math.max(18, (500 * sv.day) / Day.TERM), 18, 9, '#ff9f1c');
    }
    if (sv.day < Day.TERM) D.button({ id: 'next-day', x: 720, y: 460, w: 490, h: 110, label: '☀️ 내일 또 가기', fill: '#ff9f1c', color: '#ffffff', size: 40, onTap: nextDay });
    else {
      const two = (a, b, color) => (x, y) => {
        D.text(a, x + 118, y + 38, { size: 30, color });
        D.text(b, x + 118, y + 78, { size: 30, color });
      };
      D.button({ id: 'next-day', x: 720, y: 460, w: 237, h: 110, fill: '#ff9f1c', draw: two('🌈 자유롭게', '다니기', '#ffffff'), onTap: nextDay });
      D.button({
        id: 'restart-term', x: 973, y: 460, w: 237, h: 110, fill: this.sure ? '#e63946' : '#4dabf7', draw: this.sure ? two('한 번 더', '누르면 시작', '#ffffff') : two('🔁 1일째부터', '다시', '#ffffff'),
        onTap: () => {
          if (this.sure) restartTerm();
          else {
            this.sure = true;
          }
        },
      });
    }
    Greet.draw({ kid: { x: 330, y: 200 }, who: { x: 590, y: 330 }, icon: '👩🏻', x: 90, y: 486, maxX: 672 });
    D.button({ id: 'over-title', x: 720, y: 590, w: 158, h: 96, label: '처음으로', size: 30, onTap: () => goto('TITLE') });
    D.button({ id: 'my-art', x: 886, y: 590, w: 158, h: 96, label: '🖼️ 내 작품', size: 27, onTap: () => goto('GALLERY', { back: 'GAME_OVER', arg: { already: this.already, seen: true } }) });
    D.button({ id: 'sticker-book', x: 1052, y: 590, w: 158, h: 96, label: '📖 스티커북', size: 25, onTap: () => goto('STICKER_BOOK', { back: 'GAME_OVER', arg: { already: this.already, seen: true } }) });
  },
};

/** 새 학기: 포인트·스티커·옷은 그대로, 날짜·나온 문제·화분만 처음으로 */
function restartTerm() {
  Object.assign(G.save, { used: {}, plantStage: 0 });
  startFrom(1);
}
/** 「그날 했음」 기록을 모두 지운다 */
function resetDay(sv) {
  Object.assign(sv, { arrivedDay: 0, doneDay: 0, todayDay: 0, todayPeriod: 0, bonusDay: 0, englishDay: 0, plantDay: 0, onTimeDay: 0, moodDay: 0, morningDay: 0, clockDay: 0, clockT: 0, happyDay: 0, snackDay: 0, greetDay: 0, pianoDay: 0, artDay: 0, tkdDay: 0, academyDay: 0 });
}
/** 고른 날부터 다시: 날짜와 「그날 했음」 기록만 바꾼다. 나온 문제는 기억하므로 안 나온 것, 오래된 것부터 나온다 */
function startFrom(day) {
  resetDay(G.save);
  G.save.day = day - 1;
  nextDay();
}

function nextDay() {
  G.save.day++;
  G.save.maxDay = Math.max(G.save.maxDay, G.save.day);
  Store.persist();
  G.hits = 0;
  G.dayLog = { bonus: false, crossings: 0, route: null };
  Sfx.init();
  Morning.go();
}
