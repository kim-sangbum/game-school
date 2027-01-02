'use strict';
/*
 * 짝꿍 안내 말풍선: 놀이마다 처음 한 번, 강아지 짝꿍이 방법을 알려 준다 (문장은 js/data/guide.js).
 *  - 장면은 놀이를 시작하는 자리에서 Guide.first(id, done)를 부른다. 이미 봤으면 done이 바로 불린다.
 *  - 보여 주는 동안 G.guide가 있고, 게임 루프는 장면을 dt 0으로 돌려 신호등·자동차·공을 멈춘다
 *    (카메라가 움직여야 하는 장면은 guideLive: true).
 *  - 마지막 장의 「알겠어요!」를 눌러야 본 것으로 저장한다(save.guides). 중간에 나가면 다음에 다시 나온다.
 *  - ⏸ 화면의 「방법 보기」는 장면의 guideId()가 돌려주는 안내를 다시 보여 준다.
 */
const Guide = {
  seen: (id) => !!G.save.guides[id],
  first(id, done) {
    if (this.seen(id)) done();
    else this.open(id, done);
  },
  open(id, done) {
    G.pressed.clear();
    Input.keys.clear();
    G.guide = { id, i: 0, t: 0, done };
    this.speak();
  },
  page: () => GUIDES[G.guide.id][G.guide.i],
  speak() {
    Voice.speak(this.page().text);
  },
  next() {
    const g = G.guide;
    Sfx.tap();
    if (g.i + 1 < GUIDES[g.id].length) {
      g.i++;
      g.t = 0;
      this.speak();
      return;
    }
    G.guide = null;
    Voice.stop();
    if (!this.seen(g.id)) {
      G.save.guides[g.id] = true;
      Store.persist();
    }
    if (g.done) g.done();
  },
  /** ⏸ 화면에서 다시 볼 안내 (지금 장면에 없거나 이미 안내 중이면 null) */
  current() {
    return (!G.guide && G.scene.guideId && G.scene.guideId()) || null;
  },
  replay() {
    const id = this.current();
    resume();
    if (id && !G.paused) this.open(id);
  },

  render() {
    const g = G.guide;
    const pages = GUIDES[g.id];
    const p = pages[g.i];
    fillScreen('rgba(20, 24, 40, 0.62)');
    D.blocker();
    // 짝꿍
    const hop = Math.abs(Math.sin(g.t * 3)) * 14;
    D.emoji('🐶', 190, 380 - hop, 240);
    D.rr(80, 530, 220, 60, 30, '#fff3bf', '#2b2d42', 3);
    D.text(G.save.avatar.buddy, 190, 562, { size: 34 });
    // 말풍선 (꼬리는 짝꿍 쪽)
    D.rr(370, 70, 870, 490, 40, '#fffdf7', '#2b2d42', 4);
    ctx.beginPath();
    ctx.moveTo(374, 320);
    ctx.lineTo(322, 372);
    ctx.lineTo(374, 384);
    ctx.fillStyle = '#fffdf7';
    ctx.fill();
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 4;
    ctx.stroke();
    D.text(p.text, 805, 145, { size: 48 });
    GUIDE_DEMOS[p.demo](p, g.t);
    if (pages.length > 1) pages.forEach((_, i) => D.circle(805 + (i - (pages.length - 1) / 2) * 34, 532, 9, i === g.i ? '#ff9f1c' : '#dee2e6'));
    D.button({ id: 'guide-speak', x: 370, y: 590, w: 240, h: 100, label: '🔊 다시 듣기', size: 32, onTap: () => this.speak() });
    const last = g.i === pages.length - 1;
    D.button({ id: 'guide-next', x: 860, y: 590, w: 380, h: 100, label: last ? '알겠어요!' : '다음 ▶', fill: last ? '#06d6a0' : '#ff9f1c', color: '#ffffff', size: 44, onTap: () => this.next() });
  },
};

// ───────── 방법 그림: 가운데 (805, 340), 폭 780 · 높이 280 안에 그린다 ─────────
const GUIDE_CARD = 150;
/** 카드 n장 중 i번째의 가운데 x */
const guideX = (i, n) => 805 + (i - (n - 1) / 2) * 200;
function guideCard(label, x, y, { on = false, press = 0 } = {}) {
  const s = GUIDE_CARD - press * 14;
  D.rr(x - s / 2, y - s / 2, s, s, 28, on ? '#fff3bf' : '#ffffff', on ? '#ff9f1c' : '#adb5bd', on ? 7 : 4);
  if (/\p{Extended_Pictographic}/u.test(label)) D.emoji(label, x, y + 4, 84 - press * 8);
  else D.text(label, x, y + 4, { size: 72 - press * 6 });
}
/** 손가락: 끝이 (x, y). press 0 → 1 이면 꾹 누른 모습 */
function guideHand(x, y, press) {
  if (press > 0.5) D.circle(x, y, 34, null, 'rgba(255, 159, 28, 0.7)', 7);
  D.emoji('👆', x + 10, y + 62 - press * 14, 96);
}
/** 주기 len초 가운데 a~b초 사이에 0 → 1 */
const guideRamp = (t, len, a, b) => U.clamp(((t % len) - a) / (b - a), 0, 1);

/** 쓰기 칸에 3을 쓰는 모습. k: 쓴 만큼 0~1 */
function guidePad(x, y, k) {
  const s = 250;
  D.rr(x - s / 2, y - s / 2, s, s, 28, '#ffffff', '#2b2d42', 4);
  const pts = INK_DIGITS[3][0][0].map(([u, v]) => [x + (u - 0.48) * 130, y + (v - 0.5) * 190]);
  const n = Math.max(1, Math.round(k * (pts.length - 1)));
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#1864ab';
  ctx.lineWidth = 16;
  ctx.beginPath();
  pts.slice(0, n + 1).forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
  ctx.stroke();
  ctx.restore();
  return pts[n];
}
const GUIDE_DEMOS = {
  /** 기분 막대가 차오르며 얼굴이 바뀐다 */
  mood(p, t) {
    const k = guideRamp(t, 3.6, 0.5, 2.6);
    const v = 20 + k * 75;
    D.emoji(Mood.face(v), 805, 280, 150);
    D.rr(605, 390, 400, 44, 22, '#e9ecef', '#adb5bd', 3);
    D.rr(605, 390, 4 * v, 44, 22, v >= MOOD.great ? '#ff922b' : v >= MOOD.good ? '#51cf66' : '#4dabf7');
    ['🍱', '🛝', '🍙'].forEach((e, i) => { if (k > i * 0.3) D.emoji(e === '🛝' ? '🎈' : e, 640 + i * 165, 475, 56); });
  },
  write(p, t) {
    guideHand(...guidePad(805, 330, guideRamp(t, 3.4, 0.4, 2.4)), 1);
  },
  writeDone(p, t) {
    guidePad(640, 330, 1);
    const press = guideRamp(t, 2, 0.8, 1) - guideRamp(t, 2, 1.3, 1.5);
    D.rr(830, 285 + press * 6, 250, 96, 24, '#ff9f1c');
    D.text('다 썼어요!', 955, 335 + press * 6, { size: 40, color: '#ffffff' });
    guideHand(960, 350, press);
  },
  /** 카드 하나를 누른다 */
  tap(p, t) {
    const at = p.at || 0;
    const c = t % 1.6;
    const press = c > 0.7 && c < 1.1 ? 1 : 0;
    p.icons.forEach((ic, i) => guideCard(ic, guideX(i, p.icons.length), 320, { on: i === at && c > 0.7, press: i === at ? press : 0 }));
    guideHand(guideX(at, p.icons.length) + 20, 350, press);
  },
  /** 카드를 차례로 누른다 */
  order(p, t) {
    const n = p.icons.length;
    const c = t % (n * 0.9 + 0.8);
    const cur = Math.min(n - 1, Math.floor(c / 0.9));
    const press = c < n * 0.9 && c % 0.9 > 0.45 ? 1 : 0;
    p.icons.forEach((ic, i) => guideCard(ic, guideX(i, n), 320, { on: i < cur || (i === cur && (press || c >= n * 0.9)), press: i === cur ? press : 0 }));
    const from = guideX(Math.max(0, cur - 1), n);
    guideHand(U.lerp(from, guideX(cur, n), U.clamp((c - cur * 0.9) / 0.35, 0, 1)) + 20, 350, press);
  },
  /** 왼쪽 물건을 오른쪽 칸으로 끈다 */
  drag(p, t) {
    const k = guideRamp(t, 2.6, 0.5, 1.7);
    const e = k * k * (3 - 2 * k);
    const x = U.lerp(560, 1050, e);
    D.rr(975, 245, 150, 150, 28, k === 1 ? '#fff3bf' : '#f1f3f5', '#ff9f1c', 6);
    D.emoji(p.icons[1], 1050, 324, 100);
    ctx.setLineDash([14, 14]);
    ctx.strokeStyle = '#ffc078';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(660, 320);
    ctx.lineTo(950, 320);
    ctx.stroke();
    ctx.setLineDash([]);
    D.emoji(p.icons[0], x, 318, 96);
    guideHand(x + 20, 345, (t % 2.6) > 0.3 && (t % 2.6) < 1.9 ? 1 : 0);
  },
  /** 떨어지는 공을 눌러 다시 올린다 */
  keepup(p, t) {
    const c = (t % 1.6) / 1.6; // 0에서 톡, 올라갔다가 1에서 다시 손끝으로
    ctx.save();
    ctx.setLineDash([16, 12]);
    D.rr(620, 270, 370, 120, 20, c < 0.12 || c > 0.85 ? '#ffec99' : null, '#f08c00', 5);
    ctx.restore();
    D.emoji(p.icons[0], 805, 330 - 4 * c * (1 - c) * 130, 100);
    if (c < 0.2) D.text('톡!', 930, 300, { size: 56, color: '#e8590c' });
    guideHand(815, 365, c < 0.12 || c > 0.92 ? 1 : 0);
  },
  /** 도는 줄을 뛰어넘는다 */
  rope(p, t) {
    const a = t * 3.2; // 0 = 발밑
    const near = Math.cos(a) > 0.55;
    ctx.strokeStyle = '#e8590c';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(600, 330);
    ctx.quadraticCurveTo(805, 330 + Math.cos(a) * 230, 1010, 330);
    ctx.stroke();
    D.emoji('🧒', 805, near ? 335 : 375, 110);
    guideHand(1070, 365, near ? 1 : 0);
  },
  /** 걷기(누름) / 멈추기(뗌) */
  statue(p, t) {
    const x = p.go ? 520 + ((t * 90) % 260) : 780;
    D.emoji('🧒', x, 345 - (p.go ? Math.abs(Math.sin(t * 9)) * 8 : 0), 110);
    D.emoji(p.go ? '🌺' : '👀', 1040, 330, 130);
    guideHand(x + 10, 385, p.go ? 1 : 0);
    if (!p.go) D.text('멈춰!', 780, 250, { size: 48, color: '#e03131' });
  },
  /** 보기만 하는 장: 그림을 하나씩 콩콩 */
  look(p, t) {
    const n = p.icons.length;
    p.icons.forEach((ic, i) => {
      const x = 805 + (i - (n - 1) / 2) * 165;
      const y = 345 - Math.max(0, Math.sin(t * 3 - i * 0.8)) * 22;
      if (ic === '🪙') drawCoin(x, y, 54); // 오래된 기기에 없는 그림 글자
      else D.emoji(ic, x, y, 130);
    });
  },
  /** 소리가 퍼진다 */
  listen(p, t) {
    D.emoji(p.icons[0], 690, 345, 150);
    ctx.strokeStyle = '#4dabf7';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = (t * 2.5) % 4 > i ? 1 : 0.18;
      ctx.beginPath();
      ctx.arc(770, 345, 34 + i * 32, -0.75, 0.75);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    D.emoji('👂', 945, 345, 120);
  },
  /** 조이스틱을 민다 */
  joystick(p, t) {
    const k = Math.min(1, guideRamp(t, 2.4, 0.4, 0.9));
    D.circle(680, 350, 110, 'rgba(77, 171, 247, 0.25)', '#4dabf7', 6);
    D.circle(680, 350 - k * 62, 46, '#4dabf7', '#ffffff', 5);
    guideHand(690, 362 - k * 62, k > 0 ? 1 : 0);
    D.emoji('🧒', 980, 420 - guideRamp(t, 2.4, 0.6, 2.2) * 150, 110);
  },
  /** 빨간불에는 멈추고 초록불에 건넌다 */
  signal(p, t) {
    const c = t % 4;
    const green = c > 1.6;
    D.rr(480, 225, 130, 230, 28, '#343a40');
    D.circle(545, 285, 42, green ? '#5c3a3a' : '#ff4d4d');
    D.circle(545, 395, 42, green ? '#2ecc71' : '#2f4a3a');
    for (let i = 0; i < 6; i++) D.rr(790 + i * 58, 300, 34, 150, 4, '#ced4da');
    D.emoji('🧒', 715 + U.clamp((c - 1.8) / 2, 0, 1) * 440, 375, 110);
    if (!green) D.text('멈춰요', 715, 270, { size: 34, color: '#e03131' });
  },
  /** 발자국을 따라간다 */
  steps(p, t) {
    const k = guideRamp(t, 3, 0.3, 2.6);
    for (let i = 0; i < 9; i++) D.emoji('👣', 480 + i * 80, 425, 44);
    D.emoji('🧒', 480 + k * 640, 345 - Math.abs(Math.sin(t * 9)) * 8, 110);
  },
  /** 별이 떠 있는 문으로 들어간다 */
  door(p, t) {
    const k = guideRamp(t, 3, 0.3, 2);
    D.rr(960, 255, 130, 200, 14, '#ffd8a8', '#8d5524', 7);
    D.circle(1064, 362, 9, '#8d5524');
    D.emoji('⭐', 1025, 215 + Math.sin(t * 4) * 6, 62);
    D.emoji('🧒', 520 + k * 380, 380 - (k < 1 ? Math.abs(Math.sin(t * 9)) * 8 : 0), 120);
  },
  /** 시계 바늘 하나를 가리킨다 (3시 30분) */
  clock(p, t) {
    drawClock(690, 350, 135, 3, 30);
    const short = p.hand === 'short';
    const on = Math.sin(t * 6) > -0.4;
    ctx.strokeStyle = short ? '#e63946' : '#1d3557';
    ctx.lineWidth = short ? 18 : 12;
    ctx.lineCap = 'round';
    ctx.globalAlpha = on ? 1 : 0.35;
    ctx.beginPath();
    ctx.moveTo(900, 350);
    ctx.lineTo(900 + (short ? 90 : 170), 350);
    ctx.stroke();
    ctx.globalAlpha = 1;
    D.text(short ? '몇 시' : '몇 분', 985, 290, { size: 52, color: short ? '#e63946' : '#1d3557' });
    // 시계 안의 같은 바늘도 두껍게 반짝
    if (on) {
      const a = short ? (3.5 / 12) * Math.PI * 2 : Math.PI;
      const len = 135 * (short ? 0.48 : 0.74);
      D.circle(690 + Math.sin(a) * len, 350 - Math.cos(a) * len, 15, null, '#ff9f1c', 7);
    }
  },
};
