'use strict';
/*
 * SNACK (편의점 자리, 2D): 산 간식을 끌어서(또는 눌러서) 한 입씩 먹는다. 다섯 입이면 다 먹고, 입마다 기분이 오른다.
 * 얼굴 사진과 표정은 급식(lesson-lunch.js)의 것을 같이 쓴다. 끝나면 편의점으로 돌아간다.
 */
const SNACK_AT = { x: 640, y: 500, size: 290 };

Scenes.SNACK = {
  pausable: true,
  takeKid: LessonLunch.takeKid,
  nearMouth: LessonLunch.nearMouth,
  drawEatFace: LessonLunch.drawEatFace,

  enter({ id }) {
    this.snack = snackOf(id);
    this.t = 0;
    this.left = SNACK_BITES;
    this.hold = null; // { id, x, y, moved } 들고 있는 간식
    this.auto = 0; // 눌러서 저절로 입으로 가는 중 (0~1)
    this.wait = false; // 한 입 먹은 뒤에는 입에서 뗐다가 다시
    this.kidPic = null;
    Object.assign(this, { chew: 0, spicy: 0, drink: 0, puff: 0, bite: null, react: null });
    Mood.startSnack();
    this.msg = this.snack.drink ? LINES.snack.sip : LINES.snack.eat;
    Guide.first('snack', () => Voice.speak(this.msg));
  },
  guideId: () => 'snack',
  update(dt) {
    this.t += dt;
    if (!this.kidPic) this.takeKid();
    this.chew = Math.max(0, this.chew - dt);
    if (this.react && (this.react.t += dt) > 1.5) this.react = null;
    if (this.auto > 0) {
      this.auto += dt * 2.4;
      if (this.auto >= 1) {
        this.auto = 0;
        this.eatOne();
      }
    }
  },
  /** 간식이 지금 있는 자리 */
  spot() {
    if (this.hold) return { x: this.hold.x, y: this.hold.y };
    const k = this.auto;
    return { x: U.lerp(SNACK_AT.x, this.mouth ? this.mouth.x : 640, k), y: U.lerp(SNACK_AT.y, this.mouth ? this.mouth.y + 60 : 300, k) };
  },
  onDown(p) {
    if (!this.left || this.hold || this.auto || this.chew > 0.5 || Math.hypot(p.x - SNACK_AT.x, p.y - SNACK_AT.y) > 170) return;
    Sfx.tap();
    this.hold = { id: p.id, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
    this.wait = false;
  },
  onMove(p) {
    const h = this.hold;
    if (!h || h.id !== p.id) return;
    h.x = p.x;
    h.y = p.y;
    if (Math.hypot(p.x - h.sx, p.y - h.sy) > 20) h.moved = true;
    const near = this.nearMouth(p, 105);
    if (near && !this.wait && this.chew < 0.3) {
      this.wait = true;
      this.eatOne();
    } else if (!this.nearMouth(p, 150)) this.wait = false;
  },
  onUp(p) {
    const h = this.hold;
    if (!h || h.id !== p.id) return;
    this.hold = null;
    if (!h.moved && this.mouth) this.auto = 0.01; // 누르기만 해도 먹는다
  },
  onPause() {
    this.hold = null;
  },
  eatOne() {
    if (!this.left) return;
    this.left--;
    this.chew = 0.9;
    const s = this.snack;
    for (let i = 0; i < 3; i++) Sfx.tone(s.drink ? 420 - i * 50 : 300 + (i % 2) * 70, 0.08, s.drink ? 'sine' : 'triangle', 0.07, i * 0.2);
    Mood.add(snackMood(s, SNACK_BITES - this.left));
    const word = LINES.meal.re[s.re];
    this.react = { word, t: 0 };
    if (!this.left) {
      this.hold = null;
      this.msg = LINES.snack.done;
      Voice.speakAll([word, this.msg]);
      Sfx.good();
    } else if (this.left === SNACK_BITES - 1) Voice.speak(word);
  },
  leave() {
    goto('STORE', { dept: STORE_DEPTS.findIndex((d) => d.id === 'snack'), seen: true });
  },

  render() {
    fillScreen('#fff4e6');
    const left = -view.ox / view.scale;
    for (const x of [70, 980]) D.rr(x, 120, 230, 150, 16, '#d0ebff', '#ffffff', 8); // 가게 창문
    const held = this.spot();
    this.bite = this.left && (this.hold || this.auto) ? held : null;
    const bob = this.chew > 0 ? Math.sin(this.t * 22) * 3 : 0;
    if (this.kidPic) ctx.drawImage(this.kidPic, EAT_KID.x, EAT_KID.y + bob, EAT_KID.w, EAT_KID.h);
    if (this.mouth) this.drawEatFace(bob);
    ctx.fillStyle = '#e9b872';
    ctx.fillRect(left, 326, W - left * 2, 800);
    ctx.fillStyle = '#d49a4e';
    ctx.fillRect(left, 326, W - left * 2, 12);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ced4da';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(SNACK_AT.x, SNACK_AT.y + 84, 210, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (this.left || this.snack.drink) SnackArt.draw(this.snack.id, held.x, held.y, SNACK_AT.size * (this.bite ? 0.8 : 1), this.left);
    for (let i = 0; i < SNACK_BITES; i++) D.circle(960 + i * 44, 400, 15, i < SNACK_BITES - this.left ? '#ff922b' : '#ffffff', '#2b2d42', 3);
    D.text(this.snack.name, 1048, 450, { size: 36 });
    if (this.react) D.bubble(this.mouth.x + 235, this.mouth.y + 6, this.react.word, { size: 38 });
    D.msgBar(this.msg, 20, 740);
    D.button({ id: 'snack-done', x: 950, y: 612, w: 314, h: 96, label: this.left ? '그만 먹을래요' : '잘 먹었습니다!', fill: this.left ? '#ffffff' : '#06d6a0', color: this.left ? '#2b2d42' : '#ffffff', size: 36, onTap: () => this.leave() });
  },
};
