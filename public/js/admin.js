'use strict';
/*
 * 관리자 모드(plan.md v1.20): 부모님 화면에서 번호를 눌러 들어간다.
 *  - 연습장: 들어올 때 진도(G.save)를 복사해 쓰고, 그동안 Store.persist와 Gallery는 아무것도 저장하지 않는다. 나가면 원래 진도로 돌아온다.
 *  - ADMIN 장면: 날짜와 할 것을 고른다. 하나만 고른 것(single)은 끝나면 목록으로 돌아온다.
 *  - 하는 중에는 왼쪽 가장자리의 「목록」「넘기기」 단추가 늘 보인다 (Admin.drawBar).
 */
const ADMIN_KEY = 'hakgyo-ganeun-gil.admin.v1';
const ADMIN_POINTS = 5000;
/** 하나만 골라 들어간 장면에서 잠깐 다녀올 수 있는 장면 (나머지로 나가면 목록으로) */
const ADMIN_SIDE = { STORE: ['SNACK', 'STICKER_BOOK'], ART_ACADEMY: ['GALLERY'] };

const Admin = {
  pin() {
    try {
      const v = localStorage.getItem(ADMIN_KEY);
      return /^\d{4}$/.test(v) ? v : null;
    } catch (e) {
      return null;
    }
  },
  setPin(v) {
    try { localStorage.setItem(ADMIN_KEY, v); } catch (e) { /* 이번에는 그냥 들어간다 */ }
  },
  enter() {
    G.admin = { save: G.save, dayLog: G.dayLog, hits: G.hits, art: Gallery.lists, hung: Gallery.hung, single: null };
    G.save = JSON.parse(JSON.stringify(G.save));
    Gallery.lists = Object.fromEntries(Object.keys(ART_KEYS).map((k) => [k, Gallery.all(k).slice()]));
    for (const id in GUIDES) G.save.guides[id] = true;
    this.setDay(G.save.day);
    goto('ADMIN');
  },
  exit() {
    const a = G.admin;
    G.admin = null;
    G.save = a.save;
    G.dayLog = a.dayLog;
    G.hits = a.hits;
    Gallery.lists = a.art;
    Gallery.hung = a.hung;
    goto('TITLE');
  },
  /** 그날 아침의 모습으로 맞춘다 */
  setDay(day) {
    const sv = G.save;
    resetDay(sv);
    Object.assign(sv, { day, maxDay: Math.max(sv.maxDay, day), points: Math.max(sv.points, ADMIN_POINTS) });
    G.dayLog = { bonus: false, crossings: 0, route: null };
    G.hits = 0;
  },
  /** 하나를 골라 연다. single이면 그 장면에서 나갈 때 목록으로 돌아온다 */
  open(name, arg, { single = true, period = 0 } = {}) {
    Sfx.init();
    const day = G.save.day;
    this.setDay(day);
    if (!['MORNING', 'PREP'].includes(name) && !(name === 'COMMUTE' && !arg)) Object.assign(G.save, { arrivedDay: day, todayDay: day, todayPeriod: period });
    G.admin.single = null;
    goto(name, arg);
    G.admin.single = single ? name : null;
  },
  /** goto가 부른다: 연습장에서는 첫 화면 대신 목록으로 */
  route(name) {
    const a = G.admin;
    if (name === 'TITLE' || name === 'CALENDAR') return 'ADMIN';
    if (a.single && name !== 'ADMIN' && name !== a.single && !(ADMIN_SIDE[a.single] || []).includes(name)) return 'ADMIN';
    return name;
  },
  /** 지금 하던 것을 끝낸 것으로 하고 다음으로 */
  skip() {
    const s = G.scene;
    if (G.paused) resume();
    Voice.stop();
    if (G.guide) {
      const { done } = G.guide;
      G.guide = null;
      if (done) done();
      return;
    }
    if (s.adminSkip) {
      s.adminSkip();
      return;
    }
    switch (G.state) {
      case 'MORNING': goto('PREP'); break;
      case 'PREP': goto('COMMUTE'); break;
      case 'COMMUTE': goto(s.home ? 'GAME_OVER' : 'SCHOOL', {}); break;
      case 'SCHOOL': {
        const i = School.period();
        if (i >= Day.schedule(G.save.day).length) goto('HOMEWORK_NOTE', { done: true });
        else if (School.slot(i).game === 'homework') goto('HOMEWORK_NOTE', { index: i });
        else goto('LESSON', { index: i });
        break;
      }
      case 'LESSON':
        if (s.phase === 'intro' || s.phase === 'play') {
          s.onPause(); // 잡고 있던 것·붓을 놓는다
          s.finish();
        } else if (s.phase === 'result') s.leave();
        else goto('LESSON', { index: s.index + 1 });
        break;
      case 'HOMEWORK_NOTE':
        if (s.choose) goto('COMMUTE', { home: true });
        else {
          School.complete(Day.schedule(G.save.day).length - 1);
          goto('HOMEWORK_NOTE', { done: true });
        }
        break;
      case 'GAME_OVER':
        if (G.admin.single) goto('ADMIN');
        else nextDay();
        break;
      default: goto('ADMIN');
    }
  },
  /** 왼쪽 가장자리 단추 (멈춤·안내 화면 위에도 그린다) */
  drawBar() {
    if (G.state === 'ADMIN') return;
    const tab = (id, y, icon, label, onTap) => D.button({
      id, x: 0, y, w: 62, h: 70, fill: 'rgba(33, 37, 41, 0.78)', stroke: '#ffd43b',
      draw: (x, yy) => {
        D.text(icon, x + 31, yy + 26, { size: 25, color: '#ffffff' });
        D.text(label, x + 31, yy + 53, { size: 18, color: '#ffffff' });
      },
      onTap,
    });
    tab('admin-list', 196, '☰', '목록', () => goto('ADMIN'));
    tab('admin-skip', 270, '⏭', '넘기기', () => this.skip());
  },
};

/** 과목 이름 → 그 과목이 있는 가까운 날의 시간표 칸 (학습 단계는 지금 날짜를 따른다) */
function adminSubject(game) {
  const d0 = G.save.day;
  for (let k = 0; k < 20; k++) for (const d of [d0 + k, d0 - k]) {
    const s = d > 0 && Day.schedule(d).find((x) => x.game === game);
    if (s) return s;
  }
  return null;
}

Scenes.ADMIN = {
  pausable: false,
  enter() {
    this.t = 0;
    G.admin.single = null;
    this.month = Math.min(4, Math.floor((G.save.day - 1) / 20));
  },
  update(dt) {
    this.t += dt;
  },
  rows() {
    const open = (name, arg, o) => () => Admin.open(name, arg, o);
    const day = G.save.day;
    const slots = Day.schedule(day);
    const recess = slots.findIndex((s) => s.id === 'recess');
    const lesson = (slot) => open('LESSON', { index: 0, slot });
    return [
      ['하루 흐름', [
        ['morning', '🛏️ 일어나기', open('MORNING', undefined, { single: false })], ['prep', '👕 옷·가방', open('PREP', undefined, { single: false })],
        ['way', '🚶 등굣길', open('COMMUTE', undefined, { single: false })], ['school', '🏫 학교 안', open('SCHOOL', {}, { single: false })],
        ['note', '📒 종례', open('HOMEWORK_NOTE', { index: 5 }, { single: false, period: 5 })], ['after', '🎉 끝난 뒤', open('HOMEWORK_NOTE', { done: true }, { single: false, period: 6 })],
        ['home', '🏠 하굣길', open('COMMUTE', { home: true }, { single: false, period: 6 })], ['over', '🌙 집', open('GAME_OVER', undefined, { single: false, period: 6 })],
      ]],
      [`${day}일 수업`, slots.slice(0, 5).map((s, i) => ['slot-' + i, `${i === 2 ? '놀이' : i === 4 ? '급식' : s.label.replace('·4', '')} ${i === 2 || i === 4 ? '' : s.short}`.trim() + (s.special ? ' ' + s.icon : ''), open('LESSON', { index: i }, { period: i })])
        .concat([['english', '🔤 영어', open('LESSON', { slot: Day.AFTER_ENGLISH }, { period: 6 })], ['book', '📖 스티커북', open('STICKER_BOOK', { back: 'ADMIN' })]])],
      ['과목', [['korean', '국어'], ['math-calc', '계산'], ['math-clock', '시계'], ['math-shape', '모양'], ['music', '음악'], ['tidy', '정리'], ['care', '돌봄'], ['art', '미술'], ['drama', '연극']]
        .map(([g, label]) => ['sub-' + g, label, () => lesson(adminSubject(g))()])],
      ['중간놀이', Day.RECESS.map((r) => [r.game, r.sub, open('LESSON', { index: recess, slot: { ...slots[recess], name: '중간놀이', short: '중간놀이', special: false, icon: undefined, ...r } }, { period: recess })])],
      ['가게·놀이터', [
        ['store', '🏪 편의점', open('STORE', {})], ['park-home', '🛝 집 앞', open('COMMUTE', { home: true, at: 'parkHome' })], ['park-big', '🎡 큰 놀이터', open('COMMUTE', { home: true, at: 'parkBig' })],
        ['plaza', '🎹 학원 앞', open('COMMUTE', { home: true, at: 'piano' })], ['piano', '피아노', open('PIANO', {})], ['art-a', '미술 학원', open('ART_ACADEMY', {})], ['tkd', '태권도', open('TAEKWONDO', {})],
      ]],
      ['승급 심사', BELTS.slice(1).map((b, i) => ['belt-' + (i + 1), `${b.name} (태극 ${i + 1}장)`, () => {
        Admin.open('TAEKWONDO', {});
        Object.assign(G.save, { tkdBelt: i, tkdCount: b.need });
        Scenes.TAEKWONDO.startForm(true);
      }])],
    ];
  },
  render() {
    const day = G.save.day;
    fillScreen('#e7f5ff');
    D.text('🛠️ 관리자 모드', 158, 48, { size: 34 });
    D.text('연습장이에요. 아이의 진도와 점수는 바뀌지 않아요', 620, 48, { size: 25, color: '#495057' });
    D.button({ id: 'admin-exit', x: 1020, y: 12, w: 246, h: 72, label: '나가기', fill: '#ff9f1c', color: '#ffffff', size: 34, onTap: () => Admin.exit() });
    Day.MONTHS.forEach((m, i) => D.button({ id: 'month-' + i, x: 14 + i * 128, y: 98, w: 120, h: 60, label: m, size: 28, fill: i === this.month ? '#1c7ed6' : '#ffffff', color: i === this.month ? '#ffffff' : '#2b2d42', onTap: () => { Sfx.tap(); this.month = i; } }));
    const sp = Day.special(day);
    D.text(`${day}일째 · ${Day.weekLabel(day)} ${Day.weekdayName(day)} ${Day.weatherInfo(day).icon}${sp ? ` · ${sp.icon} ${sp.name}` : ''}`, 965, 130, { size: 28, color: '#1864ab' });
    for (let i = 0; i < 20; i++) {
      const d = this.month * 20 + i + 1;
      const s = Day.special(d);
      const on = d === day;
      D.button({
        id: 'day-' + d, x: 14 + (i % 10) * 125.4, y: 168 + Math.floor(i / 10) * 64, w: 119, h: 58, fill: on ? '#ffd43b' : s ? '#fff3bf' : '#ffffff', stroke: on ? '#f08c00' : null,
        draw: (x, y) => D.text(`${d} ${s ? s.icon : Day.weatherInfo(d).icon}`, x + 59, y + 31, { size: 26 }),
        onTap: () => { Sfx.tap(); Admin.setDay(d); },
      });
    }
    this.rows().forEach(([name, list], r) => {
      const y = 304 + r * 69;
      D.text(name, 74, y + 31, { size: 23, color: '#495057' });
      const w = Math.min(190, (1120 - (list.length - 1) * 8) / list.length);
      const wide = r === 5 ? 274 : w;
      list.forEach(([id, label, go], i) => {
        let size = 25;
        ctx.font = D.font(size);
        while (size > 17 && ctx.measureText(label).width > wide - 12) ctx.font = D.font(--size);
        D.button({ id: 'go-' + id, x: 146 + i * (wide + 8), y, w: wide, h: 61, label, size, onTap: go });
      });
    });
  },
};
