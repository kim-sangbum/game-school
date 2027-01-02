'use strict';
/*
 * 아침 시계 (plan.md v1.22): 일어날 때(7시 50분)부터 학교 문 닫는 8시 50분까지, 실제 6분.
 * MORNING·PREP은 tick으로, COMMUTE는 자기 this.clock을 keep으로 흘려보낸다. 값은 save.clockT(초)에 남아 도중에 나갔다 와도 이어진다.
 * 집에서는 HOME_TIME까지만 간다: 걸어갈 시간은 꼭 남는다.
 */
const SCHOOL_TIME = 360;
const HOME_TIME = SCHOOL_TIME - 90; // 8시 35분
const SKIP_TIME = 10; // 아침 일 하나를 넘길 때 가는 시간

const SchoolClock = {
  glow: 0, // 넘겨서 시간이 훌쩍 간 것을 보여 주는 시간
  sync() {
    const sv = G.save;
    if (sv.clockDay !== sv.day) Object.assign(sv, { clockDay: sv.day, clockT: 0 });
  },
  get t() {
    this.sync();
    return G.save.clockT;
  },
  label(t) {
    const m = 7 * 60 + 50 + Math.floor((U.clamp(t, 0, SCHOOL_TIME) / SCHOOL_TIME) * 60);
    return `${Math.floor(m / 60)}시${m % 60 ? ` ${m % 60}분` : ""}`;
  },
  /** 집에 있는 동안: 안내가 떠 있으면 멈춘다 */
  tick(dt) {
    this.glow = Math.max(0, this.glow - dt);
    if (!G.guide && dt > 0) this.pass(dt);
  },
  pass(dt) {
    const was = this.t;
    const now = Math.min(HOME_TIME, was + dt);
    if (now <= was) return;
    this.keep(now);
    if (now >= HOME_TIME) showToast(LINES.clock.go);
    else if (was < SCHOOL_TIME / 2 && now >= SCHOOL_TIME / 2) showToast(LINES.clock.half);
  },
  /** 아침 일 n개를 넘겼다 */
  skip(n) {
    this.glow = 1.2;
    this.pass(n * SKIP_TIME);
  },
  /** 시각을 적어 둔다. 저장은 10초에 한 번 */
  keep(t) {
    const was = this.t;
    G.save.clockT = Math.min(t, SCHOOL_TIME);
    if (Math.floor(was / 10) !== Math.floor(t / 10)) Store.persist();
  },
  /** 집을 나선다: 등굣길이 시작하는 시각. 아침을 거치지 않고 왔으면(관리자·시험) 8시 20분 */
  leave() {
    const fresh = G.save.clockDay !== G.save.day;
    this.sync();
    G.save.clockT = fresh ? SCHOOL_TIME / 2 : Math.min(G.save.clockT, HOME_TIME);
    return G.save.clockT;
  },
  /** 아침 준비 화면의 날짜 칸: 날짜와 시계를 함께 */
  drawHud() {
    const { day } = G.save;
    const t = this.t;
    const late = t >= HOME_TIME;
    const color = late ? '#e63946' : t >= SCHOOL_TIME / 2 ? '#e8590c' : '#2b9348';
    const on = this.glow > 0;
    D.rr(330, 12, 196, 80, 22, on ? '#fff3bf' : 'rgba(255,255,255,0.92)', on ? '#f59f00' : late ? '#ff6b6b' : '#2b2d42', on || late ? 5 : 3);
    D.text(`${day}일째 ${Day.weekdayName(day)} ${Day.weatherInfo(day).icon}`, 428, 31, { size: day > 99 ? 18 : 21, color: '#495057' });
    D.text('⏰ ' + this.label(t), 428, 58, { size: 28, color });
    D.rr(346, 76, 164, 9, 4, '#e9ecef');
    D.rr(346, 76, Math.max(9, 164 * (1 - t / SCHOOL_TIME)), 9, 4, color);
  },
};
