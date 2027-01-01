'use strict';
/*
 * 오늘의 기분 (plan.md v1.16): save.mood 0~100. 날마다 40~80에서 시작하고 걷거나 시간이 가면 천천히 내려간다(20 아래로는 안 내려간다).
 * 먹고, 놀고, 인사하면 오른다. 벌칙은 없다: 걸음걸이와 표정, 짝꿍이 하는 말만 달라진다.
 * 지난 날 다시 하기(G.replay)에서는 바뀌지 않는다.
 */
const Mood = {
  worn: 0, // 아직 1이 안 된 내려간 만큼
  glow: 0, // 방금 올라 반짝이는 시간
  /** 그날 아침 기분 40~80 (날마다 정해져 있다) */
  morning: (day) => 40 + ((day * 17 + Math.floor(day / 7) * 5) % 41),
  reason(day) {
    const m = this.morning(day);
    return LINES.mood[m >= 68 ? 'slept' : m >= 54 ? 'fine' : 'sleepy'];
  },
  /** 날이 바뀌었으면 아침 기분으로 */
  sync() {
    const sv = G.save;
    if (G.replay || sv.moodDay === sv.day) return;
    sv.moodDay = sv.day;
    sv.mood = this.morning(sv.day);
    this.worn = 0;
  },
  get value() {
    this.sync();
    return G.save.mood;
  },
  face(v = this.value) {
    return v >= MOOD.great ? '😄' : v >= MOOD.good ? '🙂' : v > MOOD.low ? '😐' : '😟';
  },
  /** 걸음걸이: 1 통통, 0 보통, -1 터벅터벅 */
  gait() {
    const v = this.value;
    return v >= MOOD.great ? 1 : v <= MOOD.low ? -1 : 0;
  },
  add(n) {
    if (G.replay || n <= 0) return;
    const was = this.value;
    G.save.mood = Math.min(MOOD.max, was + n);
    this.glow = 1;
    if (G.save.mood > was) G.fx.push({ x: 247, y: 122, t: 0, mood: G.save.mood - was, life: 1.1 });
    Store.persist();
  },
  /** n만큼 지침 (소수) */
  tire(n) {
    if (G.replay || this.value <= MOOD.floor) return;
    this.worn += n;
    if (this.worn < 1) return;
    this.worn--;
    G.save.mood--;
  },
  /** 게임 루프: 화면이 멈추지 않은 동안 시간이 흐른다 */
  tick(dt) {
    this.glow = Math.max(0, this.glow - dt);
    this.tire(dt / MOOD.second);
  },
  drawHud() {
    const v = this.value;
    const on = this.glow > 0;
    D.rr(172, 12, 150, 80, 22, on ? '#fff3bf' : 'rgba(255,255,255,0.92)', on ? '#f59f00' : '#2b2d42', on ? 5 : 3);
    D.emoji(this.face(v), 208, 53, 46 + this.glow * 10);
    D.rr(238, 41, 70, 22, 11, '#e9ecef', '#adb5bd', 2);
    D.rr(238, 41, Math.max(20, (70 * v) / MOOD.max), 22, 11, v >= MOOD.great ? '#ff922b' : v >= MOOD.good ? '#51cf66' : v > MOOD.low ? '#4dabf7' : '#adb5bd');
  },

  // ───────── 간식 ─────────
  eaten: () => (G.save.snackDay === G.save.day ? G.save.snackN : 0),
  full() {
    return this.eaten() >= SNACK_DAY;
  },
  /** 간식 하나를 먹기 시작했다 */
  startSnack() {
    G.save.snackN = this.eaten() + 1;
    G.save.snackDay = G.save.day;
    Store.persist();
  },
};

/** 걸으면서 먹기 (COMMUTE에 섞는다): 가방의 간식 버튼을 누르면 걸음을 멈추지 않고 먹는다 */
const SnackWalk = {
  munchStart(i) {
    if (this.munch) return;
    if (Mood.full()) {
      this.speakBuddy(LINES.snack.full, true);
      return;
    }
    const [id] = G.save.snacks.splice(i, 1);
    Mood.startSnack();
    this.munch = { s: snackOf(id), t: 0, n: 0 };
    Sfx.tap();
    Voice.speak(LINES.meal.re[this.munch.s.re]);
  },
  munchUpdate(dt) {
    const m = this.munch;
    if (!m) return;
    m.t += dt;
    while (m.n < SNACK_BITES && m.t >= (m.n + 1) * 0.9) {
      m.n++;
      Mood.add(snackMood(m.s, m.n));
      Sfx.tone(300 + (m.n % 2) * 70, 0.08, 'triangle', 0.06);
    }
    if (m.t > SNACK_BITES * 0.9 + 0.3) this.munch = null;
  },
  /** 짝꿍: 기분이 처졌을 때 할 만한 일 권하기 */
  cheerUp(dt) {
    this.cheerCd = Math.max(0, this.cheerCd - dt);
    if (this.cheerCd || this.buddySay || this.munch || this.tipT > 0 || this.hurried || Mood.gait() >= 0) return;
    this.cheerCd = 50;
    const snack = G.save.snacks.length && !Mood.full();
    this.speakBuddy(LINES.mood[snack ? 'bag' : this.home && !Mood.full() ? 'shop' : 'play'], true);
  },
  munchDraw() {
    const m = this.munch;
    if (m) {
      const sp = this.hudOf(this.player.x, this.player.y, 3.3);
      if (sp) SnackArt.draw(m.s.id, sp.x + 66, sp.y + 30 + Math.sin(m.t * 7) * 5, 92, SNACK_BITES - m.n);
      return;
    }
    if (this.mode !== 'walk') return;
    G.save.snacks.forEach((id, i) => {
      D.button({ id: 'munch-' + i, x: 1160 - i * 116, y: 590, w: 106, h: 106, fill: Mood.full() ? '#ced4da' : '#fff9db', stroke: '#f59f00', draw: (x, y) => SnackArt.draw(id, x + 53, y + 53, 88), onTap: () => this.munchStart(i) });
    });
  },
};
