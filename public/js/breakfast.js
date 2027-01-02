'use strict';
/*
 * 아침밥 (plan.md v1.22): MORNING의 세 번째 일. 단계(this.ph)는
 *  table(고르기) → jam → spread / pour → pouring / dip / peel / blow / (사과는 바로) → eat(세 입) → done
 * 끌기(this.pull)와 문지르기(this.spots)는 morning.js의 것을 쓰고, 얼굴과 입은 급식(lesson-lunch.js)의 것을 쓴다.
 */
const MEAL_AT = { x: 600, y: 478, size: 230 }; // 먹을 때 음식 자리
const MEAL_BIG = { x: 600, y: 350, size: 470 }; // 바르기·껍질 벗기기
const MEAL_MILK = { x: 930, y: 470 };
const MEAL_TRACK = {
  pour: [{ x: 960, y: 250 }, { x: 740, y: 250 }],
  dip: [{ x: 600, y: 470 }, { x: 930, y: 390 }],
  peel: [{ x: 600, y: 170 }, { x: 430, y: 470 }],
};
const SPREAD_SPOTS = [[500, 260], [600, 245], [700, 260], [500, 430], [600, 445], [700, 430]];
const MEAL_PX = 480; // 음식 그림 한 변 (안의 좌표는 가운데 0, 한 변 200)

/** 아침밥 그림. c: 좌표를 맞춰 둔 캔버스 */
const MealArt = {
  cache: {},
  sheet() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = MEAL_PX;
    const c = cv.getContext('2d');
    c.scale(MEAL_PX / 200, MEAL_PX / 200);
    c.translate(100, 100);
    c.lineCap = c.lineJoin = 'round';
    return [cv, c];
  },
  /** 카드에 쓰는 처음 모습 (한 번만 그린다) */
  card(id) {
    if (!this.cache[id]) {
      const [cv, c] = this.sheet();
      if (SPREADS.some((s) => s.id === id)) this.jar(c, SPREADS.find((s) => s.id === id));
      else this[id](c, { milk: 1, peel: 0.55, left: MEAL_BITES });
      this.cache[id] = cv;
    }
    return this.cache[id];
  },
  /** 먹는 중의 모습: jam은 바른 잼 그림, left는 남은 입 */
  make(id, { jam = null, left = MEAL_BITES, milk = 1, wet = false } = {}) {
    const [cv, c] = this.sheet();
    this[id](c, { left, milk, peel: 1, wet });
    if (jam) c.drawImage(jam, -100, -100, 200, 200);
    const spoon = BREAKFASTS.find((b) => b.id === id).spoon;
    if (!spoon && left < MEAL_BITES) {
      // 위에서부터 베어 문 자리
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000000';
      const y = (id === 'banana' ? [95, -6, -46] : [95, 22, -28])[left];
      c.fillRect(-100, -100, 200, y + 92);
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.arc(i * 30 + (left % 2) * 12, y - 6, 21, 0, Math.PI * 2);
        c.fill();
      }
      if (id === 'banana') {
        // 껍질은 그대로 남는다
        c.globalCompositeOperation = 'source-over';
        this.peels(c, 1);
      }
    }
    return cv;
  },
  shape: SnackArt.shape,
  breadPath(c, id) {
    if (id === 'roll') {
      c.ellipse(0, 4, 84, 74, 0, 0, Math.PI * 2);
      return;
    }
    c.moveTo(-70, 84);
    c.lineTo(-70, -18);
    c.bezierCurveTo(-104, -50, -74, -88, -40, -84);
    c.bezierCurveTo(-20, -92, 20, -92, 40, -84);
    c.bezierCurveTo(74, -88, 104, -50, 70, -18);
    c.lineTo(70, 84);
    c.quadraticCurveTo(0, 92, -70, 84);
  },
  bread(c, id) {
    this.shape(c, () => this.breadPath(c, id), '#fbe3b0', '#b8722c', 9);
    c.fillStyle = 'rgba(214,160,84,0.45)';
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 11 * Math.sqrt(i);
      c.beginPath();
      c.ellipse(Math.cos(a) * r, Math.sin(a) * r + 4, 3 + (i % 3), 2, a, 0, Math.PI * 2);
      c.fill();
    }
  },
  toast(c) {
    this.bread(c, 'toast');
  },
  roll(c) {
    this.bread(c, 'roll');
  },
  /** 그릇에 담긴 것. 먹을수록 줄어든다 */
  bowl(c, color, rim, fill, left) {
    this.shape(c, () => {
      c.moveTo(-92, -14);
      c.bezierCurveTo(-88, 60, -46, 84, 0, 84);
      c.bezierCurveTo(46, 84, 88, 60, 92, -14);
    }, color, rim, 5);
    this.shape(c, () => c.ellipse(0, -14, 92, 36, 0, 0, Math.PI * 2), '#ffffff', rim, 5);
    const k = 0.45 + (left / MEAL_BITES) * 0.45;
    if (left) this.shape(c, () => c.ellipse(0, -10, 92 * k, 34 * k, 0, 0, Math.PI * 2), fill);
    return k;
  },
  cereal(c, { left, milk }) {
    const k = this.bowl(c, '#4dabf7', '#1864ab', milk ? '#fffdf5' : '#e9ecef', left);
    for (let i = 0; i < left * 11; i++) {
      const a = i * 2.4;
      const r = Math.sqrt(i / 33) * 76 * Math.min(1, k + 0.1);
      this.shape(c, () => c.ellipse(Math.cos(a) * r, -12 + Math.sin(a) * r * 0.34, 12, 7, a, 0, Math.PI * 2), i % 3 ? '#f5a623' : '#ffc34d', '#b86e10', 2);
    }
  },
  soup(c, { left }) {
    const k = this.bowl(c, '#ff922b', '#a84300', '#ffe27a', left);
    for (let i = 0; i < left * 5; i++) {
      const a = i * 2.4;
      const r = Math.sqrt(i / 15) * 66 * k;
      this.shape(c, () => c.ellipse(Math.cos(a) * r, -10 + Math.sin(a) * r * 0.34, 6, 4.5, a, 0, Math.PI * 2), '#ffc414', '#d98e04', 1.5);
    }
  },
  /** 샌드 쿠키: 까만 과자 사이에 하얀 크림 */
  cookie(c, { wet }) {
    const disc = (y, color) => this.shape(c, () => c.ellipse(0, y, 80, 66, 0, 0, Math.PI * 2), color, '#1d120c', 4);
    disc(18, '#3a251a');
    this.shape(c, () => c.ellipse(0, 9, 76, 63, 0, 0, Math.PI * 2), '#fffdf5', '#d8cfc0', 3);
    disc(-4, '#3a251a');
    c.strokeStyle = '#5b3c2b';
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(0, -4, 64, 52, 0, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      this.shape(c, () => c.ellipse(Math.cos(a) * 30, -4 + Math.sin(a) * 25, 11, 8, a, 0, Math.PI * 2), '#5b3c2b');
    }
    this.shape(c, () => c.arc(0, -4, 9, 0, Math.PI * 2), '#5b3c2b');
    if (wet) for (const [x, y] of [[-46, 62], [4, 74], [48, 60]]) this.shape(c, () => c.ellipse(x, y, 6, 9, 0, 0, Math.PI * 2), '#ffffff', '#ced4da', 2);
  },
  apple(c) {
    c.font = '165px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('🍎', 0, 10);
  },
  /** 바나나: peel 0이면 껍질 그대로, 1이면 다 벗겨 늘어졌다 */
  banana(c, { peel }) {
    const body = () => {
      c.moveTo(-8, -88);
      c.bezierCurveTo(-52, -40, -50, 40, -18, 84);
      c.lineTo(22, 84);
      c.bezierCurveTo(30, 40, 34, -40, 12, -88);
      c.quadraticCurveTo(2, -96, -8, -88);
    };
    this.shape(c, body, '#fff6cf', '#d9bd6a', 4);
    const top = U.lerp(-100, 6, peel); // 이 아래는 아직 껍질
    c.save();
    c.beginPath();
    c.rect(-100, top, 200, 200);
    c.clip();
    this.shape(c, body, '#ffd43b', '#b08a00', 5);
    c.strokeStyle = '#e0ac00';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-8, -84);
    c.bezierCurveTo(-30, -36, -26, 40, 0, 82);
    c.stroke();
    c.restore();
    this.shape(c, () => c.roundRect(-16, 80, 36, 14, 5), '#7a5c00');
    if (peel > 0.04) this.peels(c, peel);
    else this.shape(c, () => c.roundRect(-9, -98, 18, 14, 5), '#7a5c00');
  },
  peels(c, peel) {
    const top = U.lerp(-100, 6, peel);
    const n = 78 * peel;
    for (const s of [-1, 1]) {
      this.shape(c, () => {
        c.moveTo(s * 34 - 4, top + 6);
        c.quadraticCurveTo(s * (52 + n * 0.5), top - 8, s * (44 + n * 0.55), top + n);
        c.quadraticCurveTo(s * (36 + n * 0.1), top + n * 0.6, s * 4 - 4, top + 22);
      }, '#ffd43b', '#b08a00', 4);
    }
  },
  jar(c, s) {
    if (s.id === 'butter') {
      this.shape(c, () => c.ellipse(0, 50, 88, 24, 0, 0, Math.PI * 2), '#ffffff', '#adb5bd', 4);
      this.shape(c, () => c.roundRect(-62, -14, 124, 62, 8), '#ffe066', '#d9a900', 4);
      this.shape(c, () => {
        c.moveTo(-62, -12);
        c.lineTo(-40, -38);
        c.lineTo(80, -38);
        c.lineTo(62, -12);
      }, '#fff3a6', '#d9a900', 4);
      return;
    }
    if (s.id === 'ketchup') {
      this.shape(c, () => {
        c.moveTo(-10, -92);
        c.lineTo(10, -92);
        c.lineTo(20, -56);
        c.lineTo(-20, -56);
      }, '#ffffff', '#adb5bd', 4);
      this.shape(c, () => c.roundRect(-46, -56, 92, 146, 26), s.color, '#8f1a00', 5);
      this.shape(c, () => c.roundRect(-46, -6, 92, 52, 4), '#fff5f0');
      c.font = '44px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('🍅', 0, 23);
      return;
    }
    this.shape(c, () => c.roundRect(-62, -56, 124, 144, 24), s.color, '#495057', 5);
    for (let i = 0; s.dot && i < 22; i++) this.shape(c, () => c.arc(-46 + ((i * 37) % 93), -40 + ((i * 53) % 116), 3.4, 0, Math.PI * 2), s.dot);
    this.shape(c, () => c.roundRect(-68, -84, 136, 32, 9), '#ffffff', '#adb5bd', 4);
    this.shape(c, () => c.roundRect(-44, -18, 88, 66, 10), '#fffdf5');
    const pic = { strawberry: '🍓', peanut: '🥜', choco: '🍫' }[s.id];
    if (pic) {
      c.font = '48px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(pic, 0, 18);
    } else {
      // 블루베리 그림 글자는 오래된 기기에 없다
      for (const [x, y] of [[-15, 24], [15, 24], [0, 4]]) {
        this.shape(c, () => c.arc(x, y, 14, 0, Math.PI * 2), '#4263eb', '#1f2f8a', 3);
        this.shape(c, () => c.arc(x, y - 4, 4, 0, Math.PI * 2), '#1f2f8a');
      }
    }
  },
  /** 우유 한 잔 (k: 남은 만큼) */
  milk(x, y, k) {
    const cup = () => {
      ctx.beginPath();
      ctx.moveTo(x - 50, y - 80);
      ctx.lineTo(x + 50, y - 80);
      ctx.lineTo(x + 40, y + 80);
      ctx.lineTo(x - 40, y + 80);
      ctx.closePath();
    };
    cup();
    ctx.fillStyle = 'rgba(208,235,255,0.75)';
    ctx.fill();
    ctx.save();
    cup();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 60, y + 76 - 138 * k, 120, 150);
    ctx.restore();
    cup();
    ctx.strokeStyle = '#74a9cf';
    ctx.lineWidth = 5;
    ctx.stroke();
  },
  /** 우유갑: 기울이면(a) 왼쪽 아래로 붓는다 */
  carton(x, y, a) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-52, -52);
    ctx.lineTo(0, -96);
    ctx.lineTo(52, -52);
    ctx.closePath();
    ctx.fillStyle = '#d0ebff';
    ctx.fill();
    ctx.strokeStyle = '#1864ab';
    ctx.lineWidth = 4;
    ctx.stroke();
    D.rr(-52, -52, 104, 142, 6, '#ffffff', '#1864ab', 4);
    D.rr(-50, 30, 100, 58, 4, '#74c0fc');
    D.text('우유', 0, -6, { size: 38, color: '#1864ab' });
    ctx.restore();
  },
};

const BreakfastTime = {
  kidWear: { pajama: true, noBag: true },
  takeKid: LessonLunch.takeKid,
  nearMouth: LessonLunch.nearMouth,
  drawEatFace: LessonLunch.drawEatFace,
  drawSteam: LessonLunch.drawSteam,

  // ───────── 고르기 ─────────
  pickMeal(b) {
    Object.assign(this, { food: b, jam: null, jamPic: null, left: MEAL_BITES, sips: 3, auto: 0, wait: false, chew: 0, spicy: 0, drink: 0, puff: 0, bite: null, react: null, blows: 3 });
    Sfx.tap();
    this.phase(b.first);
    if (b.first !== 'eat') this.repaint();
  },
  pickJam(s) {
    Sfx.tap();
    this.jam = s;
    if (!s) {
      this.phase('eat');
      return;
    }
    [this.jamPic, this.jamC] = MealArt.sheet();
    const c = this.jamC;
    c.beginPath();
    c.save();
    c.scale(0.86, 0.86); // 가장자리 껍질에는 바르지 않는다
    MealArt.breadPath(c, this.food.id);
    c.restore();
    c.clip();
    this.phase('spread');
  },
  /** 손가락이 지나간 자리에 잼을 바른다 */
  smear(a, b) {
    const c = this.jamC;
    const at = (p) => [((p.x - MEAL_BIG.x) / MEAL_BIG.size) * 200, ((p.y - MEAL_BIG.y) / MEAL_BIG.size) * 200];
    const [x0, y0] = at(a);
    const [x1, y1] = at(b);
    const line = (color, w, dy) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x0, y0 + dy);
      c.lineTo(x1 + 0.01, y1 + dy);
      c.stroke();
    };
    line(this.jam.color, 56, 0);
    line('rgba(255,255,255,0.16)', 6, -11);
    if (this.jam.dot) {
      c.fillStyle = this.jam.dot;
      for (let i = 0; i < 2; i++) {
        c.beginPath();
        c.arc(x1 + (Math.random() - 0.5) * 36, y1 + (Math.random() - 0.5) * 36, 2.2, 0, Math.PI * 2);
        c.fill();
      }
    }
  },
  repaint() {
    this.foodPic = MealArt.make(this.food.id, { jam: this.jamPic, left: this.left, wet: this.food.id === 'cookie' });
  },

  // ───────── 먹기 ─────────
  updateMeal(dt) {
    if (this.ph === 'table' || this.ph === 'jam' || !this.food) return;
    if (!this.kidPic) this.takeKid();
    this.chew = Math.max(0, this.chew - dt);
    this.drink = Math.max(0, this.drink - dt);
    this.puff = Math.max(0, this.puff - dt);
    if (this.react && (this.react.t += dt) > 1.5) this.react = null;
    if (this.ph === 'pouring' && this.pt > 1.4) this.next();
    if (this.ph !== 'eat') return;
    if (this.auto > 0) {
      this.auto += dt * 2.4;
      if (this.auto >= 1) {
        this.auto = 0;
        this.eatOne();
      }
    }
  },
  mealSpot() {
    if (this.hold) return { x: this.hold.x, y: this.hold.y };
    const from = this.food.spoon ? { x: MEAL_AT.x + 60, y: MEAL_AT.y - 40 } : MEAL_AT;
    return { x: U.lerp(from.x, this.mouth.x, this.auto), y: U.lerp(from.y, this.mouth.y + 50, this.auto) };
  },
  mealDown(p) {
    if (!this.mouth || this.auto || this.chew > 0.5) return;
    if (Math.hypot(p.x - MEAL_MILK.x, p.y - MEAL_MILK.y) < 110) {
      if (!this.sips || this.drink) return;
      this.sips--;
      this.drink = 0.8;
      for (let i = 0; i < 3; i++) Sfx.tone(420 - i * 50, 0.08, 'sine', 0.07, i * 0.2);
      this.react = { word: LINES.meal.re.fresh, t: 0 };
      return;
    }
    if (Math.hypot(p.x - MEAL_AT.x, p.y - MEAL_AT.y) > 150) return;
    Sfx.tap();
    this.hold = { id: p.id, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
    this.wait = false;
  },
  mealMove(p) {
    const h = this.hold;
    h.x = p.x;
    h.y = p.y;
    this.idle = 0;
    if (Math.hypot(p.x - h.sx, p.y - h.sy) > 20) h.moved = true;
    if (this.nearMouth(p, 105) && !this.wait && this.chew < 0.3) {
      this.wait = true;
      this.eatOne();
    } else if (!this.nearMouth(p, 150)) this.wait = false;
  },
  mealUp() {
    if (!this.hold.moved) this.auto = 0.01; // 누르기만 해도 먹는다
  },
  eatOne() {
    if (!this.left || this.rest > 0) return;
    this.left--;
    this.idle = 0;
    this.chew = 0.9;
    for (let i = 0; i < 3; i++) Sfx.tone(300 + (i % 2) * 70, 0.08, 'triangle', 0.07, i * 0.2);
    if (!Morning.has(256)) Mood.add(MEAL_MOOD[MEAL_BITES - 1 - this.left]);
    this.react = { word: LINES.meal.re[(this.jam || this.food).re], t: 0 };
    this.repaint();
    if (!this.left) this.finish();
  },
  blowMeal() {
    if (this.puff > 0.2) return;
    this.puff = 0.5;
    this.idle = 0;
    Sfx.tone(900, 0.25, 'sine', 0.03);
    if (!--this.blows) this.next();
  },

  // ───────── 그리기 ─────────
  drawMeal() {
    fillScreen('#fff4e6');
    const left = -view.ox / view.scale;
    if (this.ph === 'table' || this.ph === 'jam') {
      this.drawMenu();
      return;
    }
    if (this.ph === 'spread' || this.ph === 'peel') {
      ctx.fillStyle = '#e9b872';
      ctx.fillRect(left, 104, W - left * 2, 900);
      this.ph === 'peel' ? this.drawPeel() : this.drawSpread();
      return;
    }
    // 부엌 창문 자리 둘: 걸어 둔 작품이 있으면 그림이 보인다
    Show.list('kitchen').forEach((a, i) => {
      const x = [70, 980][i];
      if (a) Gallery.frame(a, x + 4, 130, 222);
      else D.rr(x, 126, 230, 150, 16, '#d0ebff', '#ffffff', 8);
    });
    const eating = this.ph === 'eat' && this.mouth;
    const held = eating ? this.mealSpot() : null;
    const up = eating && this.left && (this.hold || this.auto);
    this.bite = up ? held : this.ph === 'blow' && this.mouth ? { blow: this.blows, x: this.mouth.x, y: this.mouth.y + 48 } : null;
    const bob = this.chew > 0 ? Math.sin(this.t * 22) * 3 : Greet.bow * 34;
    if (this.kidPic) ctx.drawImage(this.kidPic, EAT_KID.x, EAT_KID.y + bob, EAT_KID.w, EAT_KID.h);
    if (this.mouth) this.drawEatFace(bob);
    ctx.fillStyle = '#e9b872';
    ctx.fillRect(left, 326, W - left * 2, 800);
    ctx.fillStyle = '#d49a4e';
    ctx.fillRect(left, 326, W - left * 2, 12);
    const { x, y, size } = MEAL_AT;
    const pic = (cv, px, py, s) => cv && ctx.drawImage(cv, px - s / 2, py - s / 2, s, s);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ced4da';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y + 66, 190, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (this.ph !== 'pour' && this.ph !== 'pouring') MealArt.milk(MEAL_MILK.x, MEAL_MILK.y, 0.2 + this.sips * 0.26);
    if (this.ph === 'pour' || this.ph === 'pouring') this.drawPour(pic);
    else if (this.ph === 'dip') {
      const h = this.handle();
      pic(this.dry || (this.dry = MealArt.card('cookie')), h.x, h.y, size * 0.8);
      this.mealHint();
    } else if (this.food.spoon) {
      pic(this.foodPic, x, y, size);
      if (this.ph === 'blow') {
        this.drawSteam(x - 40, y - 90);
        for (let i = 0; i < 3; i++) D.circle(x - 40 + i * 40, 590, 13, i < 3 - this.blows ? '#4dabf7' : '#ffffff', '#2b2d42', 3);
        G.buttons.push({ x: 400, y: 100, w: 400, h: 500, key: 'blow', onTap: () => this.blowMeal() });
        if (this.puff > 0) D.text('후~', x + 150, 330, { size: 52, color: '#1c7ed6', outline: '#ffffff' });
        this.drawHand(x, y - 20);
      } else if (this.left && held) this.drawSpoon(held.x, held.y);
    } else if (this.left) pic(this.foodPic, held ? held.x : x, held ? held.y : y, size * (up ? 0.85 : 1));
    if (eating && this.left) {
      if (!this.chew && this.mouth && !Greet.cur) this.drawHand(x, y - 30, 0, this.mouth.y - y + 60);
      for (let i = 0; i < MEAL_BITES; i++) D.circle(1060 + i * 46, 400, 16, i < MEAL_BITES - this.left ? '#ff922b' : '#ffffff', '#2b2d42', 3);
      D.text(this.food.name, 1106, 450, { size: 32 });
    }
    if (this.react && this.mouth) D.bubble(this.mouth.x + 235, this.mouth.y + 6, this.react.word, { size: 38 });
  },
  /** 일곱 장의 카드: 아침밥, 또는 빵에 바를 것 여섯 가지와 「그냥 먹기」 */
  drawMenu() {
    const jam = this.ph === 'jam';
    const list = jam ? [...SPREADS, { id: this.food.id, name: '그냥 먹기', plain: true }] : BREAKFASTS;
    const left = -view.ox / view.scale;
    ctx.fillStyle = '#ffd8a8';
    ctx.fillRect(left, 104, W - left * 2, 900);
    list.forEach((b, i) => {
      const row = i < 4 ? 0 : 1;
      const x = (row ? 275 : 152) + (i - row * 4) * 246;
      D.button({
        id: (jam ? 'jam-' : 'meal-') + (b.plain ? 'none' : b.id), x, y: 112 + row * 246, w: 236, h: 236, fill: '#fffdf7', r: 26,
        draw: (bx, by) => {
          ctx.drawImage(MealArt.card(b.id), bx + 32, by + 8, 172, 172);
          D.text(b.name, bx + 118, by + 205, { size: 30 });
        },
        onTap: () => (jam ? this.pickJam(b.plain ? null : b) : this.pickMeal(b)),
      });
    });
  },
  drawSpread() {
    const { x, y, size } = MEAL_BIG;
    ctx.drawImage(MealArt.card(this.food.id), x - size / 2, y - size / 2, size, size);
    ctx.drawImage(this.jamPic, x - size / 2, y - size / 2, size, size);
    ctx.drawImage(MealArt.card(this.jam.id), 1000, 190, 200, 200);
    D.text(this.jam.name, 1100, 416, { size: 34 });
    for (const s of this.spots) if (s.v < 1) D.circle(s.x, s.y, 15 + Math.sin(this.t * 5 + s.x) * 3, 'rgba(255,255,255,0.6)', '#ff9f1c', 3);
    const h = this.hold || { x: 830, y: 440 };
    // 버터 칼: 끝이 손가락 자리
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(0.6);
    D.rr(-26, -24, 130, 48, 24, '#dee2e6', '#868e96', 4);
    D.rr(-22, -20, 56, 40, 20, this.jam.color);
    D.rr(100, -17, 120, 34, 15, '#e76f51', '#9c3f25', 4);
    ctx.restore();
    this.rubHint(80);
  },
  drawPeel() {
    const { x, y, size } = MEAL_BIG;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 200, size / 200);
    ctx.lineJoin = ctx.lineCap = 'round';
    MealArt.banana(ctx, { peel: this.pull.k });
    ctx.restore();
    this.drawPull();
  },
  drawPour(pic) {
    const { x, y, size } = MEAL_AT;
    const pouring = this.ph === 'pouring';
    const k = pouring ? U.clamp((this.pt - 0.2) / 1.1, 0, 1) : 0;
    if (!this.dryBowl) this.dryBowl = MealArt.make('cereal', { milk: 0 });
    if (pouring && k > 0 && k < 1) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(662, 222);
      ctx.quadraticCurveTo(x + 14, 250, x + 12, y - 20);
      ctx.stroke();
    }
    pic(this.dryBowl, x, y, size);
    ctx.globalAlpha = k;
    pic(this.foodPic, x, y, size);
    ctx.globalAlpha = 1;
    const h = pouring ? MEAL_TRACK.pour[1] : this.handle();
    MealArt.carton(h.x, h.y, pouring ? -1.25 * Math.min(1, this.pt * 5) : 0);
    if (!pouring) this.mealHint();
  },
  /** 끌기 손가락 그림 (손잡이 동그라미 없이 물건을 바로 끈다) */
  mealHint() {
    const [a, b] = this.track();
    this.drawHand(a.x, a.y, b.x - a.x, b.y - a.y);
  },
  drawSpoon(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5);
    D.rr(26, -8, 150, 16, 8, '#ced4da', '#868e96', 3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 28, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#dee2e6';
    ctx.fill();
    ctx.strokeStyle = '#868e96';
    ctx.lineWidth = 3;
    ctx.stroke();
    const soup = this.food.id === 'soup';
    ctx.beginPath();
    ctx.ellipse(0, -3, 33, 20, 0, 0, Math.PI * 2);
    ctx.fillStyle = soup ? '#ffe27a' : '#fffdf5';
    ctx.fill();
    for (const [a, b] of [[-14, -6], [6, 2], [14, -9]]) D.circle(a, b, soup ? 5 : 9, soup ? '#ffc414' : '#f5a623', soup ? '#d98e04' : '#b86e10', 2);
    ctx.restore();
  },
};
