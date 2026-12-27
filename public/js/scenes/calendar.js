'use strict';
/*
 * CALENDAR (지나간 날 다시 하기, 2D, plan.md v1.8): 첫 화면의 「📅 달력」에서 연다.
 *  - 한 달 20칸(4주 × 월~금). 가 본 날(save.maxDay까지)만 열리고 앞으로 올 날은 🔒.
 *  - 날짜를 누르면 그날 활동 5가지가 나온다. 하나를 고르면 그것만 해 보고 달력으로 돌아온다(Replay).
 *  - 「이 날부터 다시」는 두 번 눌러야 하고, 그날로 돌아가 거기서부터 이어 간다.
 */
/**
 * 이 날만 다시 하기: 활동 하나를 하는 동안만 save.day를 그날로 바꾼다.
 * 저장할 때는 원래 날짜를 쓰고(Store.persist), LESSON 밖으로 나가면 goto가 되돌린다.
 */
const Replay = {
  start(day, index) {
    G.replay = { day, home: G.save.day };
    G.save.day = day;
    goto('LESSON', { index });
  },
  end() {
    G.save.day = G.replay.home;
    G.replay = null;
  },
};

const CAL = { x: 214, y: 142, w: 200, h: 104, gap: 10 };

Scenes.CALENDAR = {
  pausable: false,
  enter(arg = {}) {
    this.t = 0;
    this.picked = arg.day || null; // 골라서 펼친 날
    this.sure = false; // 「이 날부터 다시」를 한 번 눌렀는지
    const show = this.picked || Math.min(G.save.day, Day.TERM);
    this.month = Math.floor((show - 1) / 20);
    this.say(this.picked ? LINES.calendar.pick : LINES.calendar.start);
  },
  update(dt) {
    this.t += dt;
  },
  say(text) {
    this.msg = text;
    Voice.speak(text);
  },
  pick(day) {
    if (day === G.save.day) this.say(LINES.calendar.today);
    else if (day > G.save.maxDay) this.say(LINES.calendar.locked);
    else {
      this.picked = day;
      this.sure = false;
      this.say(LINES.calendar.pick);
    }
  },
  fromHere() {
    if (this.sure) {
      startFrom(this.picked);
      return;
    }
    this.sure = true;
    this.say(LINES.calendar.sure);
  },

  render() {
    fillScreen('#e7f5ff');
    D.text('📅 달력 — 지나간 날 다시 하기', 640, 48, { size: 42, color: '#1d3557' });
    Day.MONTHS.forEach((name, i) => {
      const on = i === this.month;
      D.button({ id: 'month-' + i, x: 24, y: 88 + i * 104, w: 166, h: 96, label: name, size: 38, fill: on ? '#ff9f1c' : '#ffffff', color: on ? '#ffffff' : null, onTap: () => { this.month = i; } });
    });
    for (let c = 0; c < 5; c++) D.text(Day.WEEK[(c + 1) % 5], CAL.x + c * (CAL.w + CAL.gap) + CAL.w / 2, 112, { size: 30, color: '#495057' });
    for (let i = 0; i < 20; i++) this.renderDay(this.month * 20 + i + 1, i);
    D.msgBar(this.msg, 20, 740);
    D.button({ id: 'cal-close', x: 1000, y: 610, w: 260, h: 96, label: '닫기', size: 38, onTap: () => goto('TITLE') });
    if (this.picked) this.renderPicked();
  },
  renderDay(day, i) {
    const today = day === G.save.day;
    const locked = !today && day > G.save.maxDay;
    const sp = Day.special(day);
    const color = locked ? '#868e96' : '#2b2d42';
    D.button({
      id: 'day-' + day, x: CAL.x + (i % 5) * (CAL.w + CAL.gap), y: CAL.y + Math.floor(i / 5) * (CAL.h + CAL.gap), w: CAL.w, h: CAL.h,
      fill: today ? '#ffe066' : locked ? '#e9ecef' : sp ? '#fff3bf' : '#ffffff', stroke: today ? '#f59f00' : null,
      draw: (x, y) => {
        D.text(`${day}일`, x + (sp ? 62 : 100), y + 36, { size: 32, color });
        if (sp) {
          D.emoji(sp.icon, x + 146, y + 36, 46);
          D.text(sp.name, x + 100, y + 80, { size: 23, color });
        } else if (locked) D.emoji('🔒', x + 100, y + 78, 30);
        if (sp && locked) D.emoji('🔒', x + 184, y + 16, 24);
        if (today && !sp) D.text('오늘', x + 100, y + 78, { size: 26, color: '#e8590c' });
      },
      onTap: () => this.pick(day),
    });
  },
  /** 고른 날: 활동 5가지 + 「이 날부터 다시」 */
  renderPicked() {
    const day = this.picked;
    const sp = Day.special(day);
    fillScreen('rgba(20, 24, 40, 0.5)');
    D.blocker();
    D.rr(70, 60, 1140, 530, 36, '#fffdf7', '#2b2d42', 4);
    D.text(`${Day.weekLabel(day)} ${Day.weekdayName(day)} · ${day}일째${sp ? ` · ${sp.icon} ${sp.name}` : ''}`, 640, 116, { size: 40 });
    D.text('이 날만 다시 하기', 640, 176, { size: 30, color: '#e76f51' });
    Day.schedule(day).slice(0, 5).forEach((s, i) => {
      D.button({
        id: 'replay-' + i, x: 100 + i * 218, y: 208, w: 208, h: 200, fill: s.special ? '#fff3bf' : '#ffffff', stroke: s.special ? '#f59f00' : '#adb5bd',
        draw: (x, y) => {
          D.emoji(s.icon || LESSON_ICONS[s.game] || (s.id === 'math' ? '🔢' : '📖'), x + 104, y + 78, 88);
          D.text(s.short, x + 104, y + 158, { size: s.short.length > 5 ? 28 : 34 });
        },
        onTap: () => Replay.start(day, i),
      });
    });
    D.button({
      id: 'from-here', x: 100, y: 450, w: 620, h: 104, fill: this.sure ? '#e63946' : '#4dabf7', color: '#ffffff', size: 36,
      label: this.sure ? '한 번 더 누르면 시작해요' : '🔁 이 날부터 다시 하기', onTap: () => this.fromHere(),
    });
    D.button({
      id: 'picked-close', x: 750, y: 450, w: 430, h: 104, label: '다른 날 고르기', size: 36,
      onTap: () => {
        this.picked = null;
        this.say(LINES.calendar.start);
      },
    });
    D.msgBar(this.msg, 20, 740);
  },
};
