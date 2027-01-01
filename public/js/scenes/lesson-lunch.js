'use strict';
/*
 * LESSON의 급식 (LESSON에 섞어 쓴다, plan.md v1.15 「급식」). this.meal로 나눈다.
 *  - pack: 음식을 식판의 알맞은 칸(밥·국·반찬, 3단계는 후식)에 끌어 담기. 끌기·판정은 lesson-play.js의 grabFood/dropFood(교실 정리와 같이 씀).
 *  - eat: 담은 자리 그대로인 식판에서 음식을 입까지 끌어 한 입씩(3입) 먹기. 첫 국은 「후~」 세 번, 매운 음식은 물.
 *    모두 맛보면 1점. 벌칙 없이 언제든 「다 먹었어요」.
 *  - clear: 식판을 퇴식구로 끌어다 놓으면 끝.
 * 식단은 data/menu.js, 음식 그림은 food-art.js.
 */
const LUNCH_TRAY = { x: 330, y: 110, w: 620, h: 430 };
const LUNCH_CELLS = {
  side: { x: 350, y: 128, w: 580, h: 180, label: '반찬' },
  rice: { x: 350, y: 326, w: 180, h: 196, label: '밥' },
  soup: { x: 550, y: 326, w: 180, h: 196, label: '국' },
  dessert: { x: 750, y: 326, w: 180, h: 196, label: '후식' },
};
const LUNCH_SIZE = 150; // 급식 음식 (테두리 없이 음식만 크게)
const EAT_TRAY = { x: 240, y: 346, w: 800, h: 250 }; // 먹을 때의 식판 (담을 때의 식판을 눕힌 것)
const EAT_SIZE = 138;
const EAT_MOUTH = { near: 125, auto: 62 }; // 입에서 이만큼 가까이 놓으면 먹고, 더 가까이 가면 놓지 않아도 먹는다
const EAT_KID = { x: 440, y: 88, w: 400, h: 272 }; // 내 캐릭터 그림 자리
const WATER_CUP = { x: 1140, y: 470, r: 70 };
const LUNCH_RETURN = { x: 770, y: 150, w: 420, h: 400 }; // 퇴식구
const BLOW_TIMES = 3;
const EAT_FRIENDS = [
  { x: 96, look: { hair: 'short', hairColor: '#3b2a20', top: 'stripe', bottom: 'jeans' } },
  { x: 1172, look: { hair: 'pigtails', hairColor: '#7a4a2a', top: 'heart', bottom: 'skirt' } },
];

const LessonLunch = {
  startLunch() {
    FoodArt.clear();
    this.meal = 'pack';
    const foods = Menu.of(G.save.day);
    const feast = foods[0].feast;
    this.cells = Object.entries(LUNCH_CELLS).filter(([k]) => k !== 'dessert' || this.diff === 3).map(([k, c]) => ({ ...c, cat: k, count: 0, label: k === 'rice' && feast ? '특식' : c.label }));
    if (this.diff < 3) {
      // 후식 칸이 없으면 밥·국 칸을 넓힌다
      Object.assign(this.cells.find((c) => c.cat === 'rice'), { w: 280 });
      Object.assign(this.cells.find((c) => c.cat === 'soup'), { x: 650, w: 280 });
    }
    this.lunchReady = false; // 다 담고 「잘 먹겠습니다!」를 기다리는 중
    // 음식: 식판 왼쪽·오른쪽 두 줄
    this.foods = U.shuffle(foods).map((f, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const hx = col === 0 ? 20 + (row % 2) * 140 : 970 + (row % 2) * 140;
      const hy = 108 + row * 164;
      return { ...f, size: LUNCH_SIZE, x: hx, y: hy, hx, hy, placed: false, wrong: 0, shake: 0 };
    });
    this.drag = null;
    this.bite = this.tray = null;
    this.msg = LINES.ask.lunch;
    this.sayOnce(this.msg);
  },
  updateLunch(dt) {
    for (const f of this.foods) f.shake = Math.max(0, f.shake - dt);
    if (this.game.kind !== 'lunch') return; // 교실 정리·책꽂이도 이 함수를 쓴다
    if (this.meal === 'eat') this.updateEat(dt);
    else if (this.meal === 'clear' && this.tray.gone) {
      this.tray.gone += dt;
      if (this.tray.gone > 0.9) this.finish(LINES.meal.thanks);
    }
  },
  lunchDown(p) {
    if (this.meal === 'pack') this.grabFood(p);
    else if (this.meal === 'eat') this.biteDown(p);
    else this.trayDown(p);
  },
  lunchMove(p) {
    if (this.meal === 'pack') this.dragFood(p);
    else if (this.meal === 'eat') this.biteMove(p);
    else if (this.tray.id === p.id) Object.assign(this.tray, { x: p.x - this.tray.dx, y: p.y - this.tray.dy });
  },
  lunchUp(p) {
    if (this.meal === 'pack') this.dropFood(p);
    else if (this.meal === 'eat') this.biteUp(p);
    else this.trayUp(p);
  },
  /** 일시정지: 들고 있던 것을 내려놓는다 */
  lunchRelease() {
    if (this.bite && !this.bite.blow) this.bite = null;
    if (this.tray && this.tray.id != null) this.trayHome();
  },
  /** 밥·국·후식은 칸 가운데, 반찬은 놓은 자리 그대로 (칸 밖으로 나가지 않게만) */
  putFood(f, cell) {
    const s = LUNCH_SIZE;
    const pad = 14; // 그림 둘레의 빈 곳은 칸을 조금 넘어도 된다
    if (f.cat === 'side') {
      f.x = U.clamp(f.x, cell.x - pad, cell.x + cell.w - s + pad);
      f.y = U.clamp(f.y, cell.y - pad, cell.y + cell.h - s + pad);
    } else {
      f.x = cell.x + (cell.w - s) / 2;
      f.y = cell.y + (cell.h - s) / 2 + 8;
    }
    f.hx = f.x;
    f.hy = f.y;
  },

  // ───────── 먹기 ─────────
  startEat() {
    this.meal = 'eat';
    this.bite = null; // 떠 올린 한 입 { f, id, x, y, blow: 분 횟수(뜨거운 국) }
    this.chew = 0; // 씹는 시간
    this.react = null; // { word, t }
    this.spicy = 0; // 매운 얼굴이 남은 시간
    this.drink = 0; // 물 마시는 시간
    this.puff = 0;
    this.yum = false; // 골고루 상을 받았는지
    for (const f of this.foods) {
      f.left = FoodArt.BITES;
      f.hot = f.cat === 'soup';
      // 담을 때의 식판 자리를 눕힌 식판으로 옮긴다
      f.ex = EAT_TRAY.x + ((f.x + LUNCH_SIZE / 2 - LUNCH_TRAY.x) * EAT_TRAY.w) / LUNCH_TRAY.w;
      f.ey = EAT_TRAY.y + ((f.y + LUNCH_SIZE / 2 - LUNCH_TRAY.y) * EAT_TRAY.h) / LUNCH_TRAY.h;
    }
    this.msg = LINES.meal.thanksBefore;
    const begin = () => {
      this.msg = LINES.meal.eat;
      this.sayOnce(LINES.meal.eat);
    };
    if (Guide.seen('lunch-eat')) this.sayOnce(LINES.meal.thanksBefore, LINES.meal.eat);
    else Guide.first('lunch-eat', begin);
    this.kidPic = null;
  },
  /** 내 캐릭터 얼굴을 한 번 찍어 둔다. 입은 그 위에 그리므로 빼고 찍는다 */
  takeKid() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#fff4e6'); // 식당 벽과 같은 색
    World3D.addLights(scene, { sun: [1, 2.6, 10], intensity: 1.9 }).castShadow = false;
    const av = buildAvatar(G.save.avatar.look);
    av.root.traverse((o) => {
      if (o.name === 'mouth') o.visible = false;
    });
    scene.add(av.root);
    const { w, h } = EAT_KID;
    const cam = new THREE.PerspectiveCamera(20, w / h, 0.1, 50);
    const tall = 1.86;
    const y = 2.16;
    cam.position.set(0, y, tall / 2 / Math.tan((10 * Math.PI) / 180));
    cam.lookAt(0, y, 0);
    const el = World3D.ok ? World3D.renderer.domElement : { width: w, height: h };
    const k = Math.min(1.6, el.width / w, el.height / h);
    this.kidPic = World3D.snapshot(scene, cam, Math.round(w * k), Math.round(h * k));
    cam.updateMatrixWorld();
    const at = (px, py, pz) => {
      const v = new THREE.Vector3(px, py, pz).project(cam);
      return { x: EAT_KID.x + ((v.x + 1) / 2) * w, y: EAT_KID.y + ((1 - v.y) / 2) * h };
    };
    this.mouth = at(0, 1.87, 0.49);
    this.cheek = at(0.3, 1.92, 0.42).x - this.mouth.x;
    World3D.dispose({ scene });
  },
  updateEat(dt) {
    if (!this.kidPic) this.takeKid();
    this.chew = Math.max(0, this.chew - dt);
    this.spicy = Math.max(0, this.spicy - dt);
    this.puff = Math.max(0, this.puff - dt);
    if (this.react) {
      this.react.t += dt;
      if (this.react.t > 1.5) this.react = null;
    }
    if (this.drink > 0) {
      this.drink = Math.max(0, this.drink - dt);
      if (!this.drink) this.spicy = 0;
    }
  },
  nearMouth(p, d) {
    return Math.hypot(p.x - this.mouth.x, p.y - this.mouth.y) < d;
  },
  biteDown(p) {
    if (!this.mouth || (this.bite && !this.bite.blow)) return;
    if (this.bite) {
      // 뜨거운 국: 얼굴이나 숟가락을 눌러도 분다
      if (this.nearMouth(p, 170)) this.blow();
      return;
    }
    if (Math.hypot(p.x - WATER_CUP.x, p.y - WATER_CUP.y) < WATER_CUP.r + 20) {
      this.drinkWater();
      return;
    }
    let best = null;
    let bestD = 84;
    for (const f of this.foods) {
      const d = Math.hypot(p.x - f.ex, p.y - f.ey);
      if (f.left && d < bestD) {
        best = f;
        bestD = d;
      }
    }
    if (!best) return;
    Sfx.tap();
    this.bite = { f: best, id: p.id, x: p.x, y: p.y - 26, far: 0 };
  },
  biteMove(p) {
    const b = this.bite;
    if (!b || b.blow || b.id !== p.id) return;
    b.x = p.x;
    b.y = p.y - 26; // 손가락에 가리지 않게 조금 위
    if (this.nearMouth(b, EAT_MOUTH.auto)) this.toMouth();
  },
  biteUp(p) {
    const b = this.bite;
    if (!b || b.blow || b.id !== p.id) return;
    if (this.nearMouth(b, EAT_MOUTH.near) || this.nearMouth(p, EAT_MOUTH.near)) {
      this.toMouth();
      return;
    }
    this.bite = null; // 식판에 도로 내려놓는다
    this.msg = LINES.meal.eat;
  },
  toMouth() {
    const { f } = this.bite;
    if (!f.hot) {
      this.eat(f);
      return;
    }
    // 첫 국은 뜨겁다: 입 앞에 들고 후~ 분다
    this.bite = { f, blow: BLOW_TIMES, x: this.mouth.x, y: this.mouth.y + 48 };
    this.msg = LINES.meal.hot;
    this.sayOnce(this.msg);
  },
  blow() {
    const b = this.bite;
    if (!b || !b.blow || this.puff > 0.2) return;
    this.puff = 0.5;
    Sfx.tone(900, 0.25, 'sine', 0.03);
    b.blow--;
    if (b.blow) return;
    b.f.hot = false;
    this.eat(b.f);
  },
  eat(f) {
    this.bite = null;
    f.left--;
    f.tasted = true;
    Mood.add(1);
    this.chew = 1;
    for (let i = 0; i < 3; i++) Sfx.tone(300 + (i % 2) * 70, 0.07, 'triangle', 0.07, i * 0.2);
    const word = LINES.meal.re[f.re];
    this.react = { word, t: 0 };
    const say = [word];
    this.msg = `${f.name}, ${word}`;
    if (f.re === 'spicy') {
      this.spicy = 7;
      this.msg = LINES.meal.water;
      say.push(this.msg);
    }
    if (!this.yum && this.foods.every((x) => x.tasted)) {
      this.yum = true;
      addPoint(this.mouth.x, this.mouth.y);
      Mood.add(MOOD.yum);
      this.msg = LINES.meal.all;
      say.push(this.msg);
    } else if (this.foods.every((x) => !x.left)) {
      this.msg = LINES.meal.empty;
      say.push(this.msg);
    }
    this.sayOnce(...say);
  },
  drinkWater() {
    if (this.drink || this.chew > 0.6) return;
    this.drink = 1.3;
    this.react = { word: LINES.meal.re.fresh, t: 0 };
    for (let i = 0; i < 3; i++) Sfx.tone(420 - i * 50, 0.1, 'sine', 0.07, i * 0.28);
    this.msg = LINES.meal.re.fresh;
    this.sayOnce(this.msg);
  },

  // ───────── 식판 돌려주기 ─────────
  startClear() {
    this.meal = 'clear';
    this.bite = null;
    this.tray = { x: 340, y: 370, dx: 0, dy: 0, id: null, gone: 0, miss: 0 };
    this.msg = LINES.meal.tray;
    this.sayOnce(this.msg);
  },
  trayDown(p) {
    const t = this.tray;
    if (t.gone || t.id != null || Math.abs(p.x - t.x) > 290 || Math.abs(p.y - t.y) > 130) return;
    Object.assign(t, { id: p.id, dx: p.x - t.x, dy: p.y - t.y });
    Sfx.tap();
  },
  trayUp(p) {
    const t = this.tray;
    if (t.id !== p.id) return;
    // 식판이나 손가락이 퇴식구에 닿으면 된다
    if (U.inRect(t, LUNCH_RETURN) || U.inRect(p, LUNCH_RETURN)) {
      Object.assign(t, { id: null, gone: 0.001, fx: t.x, fy: t.y });
      Sfx.good();
      return;
    }
    t.miss++;
    this.trayHome();
  },
  trayHome() {
    Object.assign(this.tray, { id: null, x: 340, y: 370 });
  },

  // ───────── 그리기 ─────────
  renderLunch() {
    if (this.meal === 'pack') this.renderPack();
    else if (this.meal === 'eat') this.renderEat();
    else this.renderClear();
  },
  renderPack() {
    const T = LUNCH_TRAY;
    D.rr(T.x, T.y + 10, T.w, T.h, 40, 'rgba(0,0,0,0.15)');
    D.rr(T.x, T.y, T.w, T.h, 40, '#dee2e6', '#adb5bd', 5);
    const hintFood = this.foods.find((f) => !f.placed && f.wrong >= 2);
    for (const c of this.cells) {
      const hint = hintFood && hintFood.cat === c.cat;
      const flash = hint && Math.sin(this.t * 10) > -0.3;
      D.rr(c.x, c.y, c.w, c.h, 26, flash ? '#ffe066' : hint ? '#fff3bf' : '#f8f9fa', hint ? '#f59f00' : '#ced4da', hint ? 6 : 3);
      D.text(c.label, c.x + c.w / 2, c.y + 22, { size: 24, color: '#868e96' });
    }
    // 음식 (끄는 것은 맨 위)
    const order = [...this.foods.filter((f) => !this.drag || f !== this.drag.f), ...(this.drag ? [this.drag.f] : [])];
    for (const f of order) this.drawFood(f);
    if (this.lunchReady) D.button({ id: 'lunch-done', x: 950, y: 612, w: 314, h: 96, label: '잘 먹겠습니다!', fill: '#06d6a0', color: '#ffffff', size: 38, onTap: () => this.startEat() });
  },
  /** 담는 음식: 테두리 없이 크게. 밥과 국은 담으면 칸을 가득 채운다 */
  drawFood(f) {
    const cx = f.x + LUNCH_SIZE / 2 + (f.shake > 0 ? Math.sin(f.shake * 50) * 10 : 0);
    const cy = f.y + LUNCH_SIZE / 2;
    const held = this.drag && this.drag.f === f;
    const size = (held ? 172 : f.placed ? (f.cat === 'side' ? 166 : 186) : 158) * (f.art[0] === 'pile' ? 1.28 : 1);
    FoodArt.draw(f, cx, cy + (f.placed ? 2 : -12), size);
    if (!f.placed) {
      ctx.font = D.font(26);
      const fit = Math.min(26, (26 * 146) / ctx.measureText(f.name).width);
      D.text(f.name, cx, cy + 64, { size: Math.floor(fit), outline: '#fff4e6', color: f.shake > 0 ? '#e63946' : '#2b2d42' });
    }
  },

  /** 눕힌 식판과 남은 음식 (식판 왼쪽 위가 EAT_TRAY 자리) */
  drawEatTray() {
    const T = EAT_TRAY;
    D.rr(T.x, T.y + 12, T.w, T.h, 40, 'rgba(0,0,0,0.16)');
    D.rr(T.x, T.y, T.w, T.h, 40, '#dee2e6', '#adb5bd', 5);
    const kx = T.w / LUNCH_TRAY.w;
    const ky = T.h / LUNCH_TRAY.h;
    for (const c of this.cells) D.rr(T.x + (c.x - LUNCH_TRAY.x) * kx, T.y + (c.y - LUNCH_TRAY.y) * ky, c.w * kx, c.h * ky, 24, '#f8f9fa', '#ced4da', 3);
    for (const f of this.foods) FoodArt.draw(f, f.ex, f.ey - 2, EAT_SIZE * (f.art[0] === 'pile' ? 1.32 : 1), this.bite && this.bite.f === f ? f.left - 1 : f.left);
  },
  renderEat() {
    // 같이 먹는 친구들
    EAT_FRIENDS.forEach((k, i) => drawPlayKid(k.x, 452 + Math.sin(this.t * 2.2 + i * 2) * 3, 1.3, { arms: 0.9 + Math.max(0, Math.sin(this.t * 2.2 + i * 2)) * 1.3, look: k.look }));
    const bob = this.chew > 0 ? Math.sin(this.t * 22) * 3 : 0;
    if (this.kidPic) ctx.drawImage(this.kidPic, EAT_KID.x, EAT_KID.y + bob, EAT_KID.w, EAT_KID.h);
    if (this.mouth) this.drawEatFace(bob);
    // 식탁
    ctx.fillStyle = '#e9b872';
    ctx.fillRect(-2000, 326, 5000, 800);
    ctx.fillStyle = '#d49a4e';
    ctx.fillRect(-2000, 326, 5000, 12);
    this.drawEatTray();
    // 김이 나는 국
    for (const f of this.foods) if (f.hot && f.left) this.drawSteam(f.ex, f.ey - 34);
    this.drawCup();
    // 맛본 음식
    const n = this.foods.filter((f) => f.tasted).length;
    D.rr(930, 118, 330, 58, 29, 'rgba(255,255,255,0.94)', this.yum ? '#f59f00' : '#2b2d42', this.yum ? 5 : 3);
    D.text(this.yum ? '🏅 골고루 상!' : `맛본 음식 ${n} / ${this.foods.length}`, 1095, 149, { size: 30, color: this.yum ? '#e8590c' : '#2b2d42' });
    if (this.react) {
      const k = Math.min(1, this.react.t * 6);
      D.bubble(this.mouth.x + 235, this.mouth.y + 6, this.react.word, { size: Math.round(38 * (0.6 + 0.4 * k)) });
    }
    if (this.bite) {
      const b = this.bite;
      FoodArt.bite(b.f, b.x, b.y);
      if (b.f.hot) this.drawSteam(b.x, b.y - 22);
      if (b.blow) {
        if (this.puff > 0) D.emoji('💨', this.mouth.x + 62 + (0.5 - this.puff) * 130, this.mouth.y + 26, 62);
        D.button({ id: 'lunch-blow', x: 176, y: 190, w: 250, h: 120, label: '후~ 불기', fill: '#4dabf7', color: '#ffffff', size: 42, onTap: () => this.blow() });
        for (let i = 0; i < BLOW_TIMES; i++) D.circle(261 + i * 40, 172, 12, i < BLOW_TIMES - b.blow ? '#4dabf7' : '#ffffff', '#2b2d42', 2);
      }
    }
    const done = this.foods.every((f) => !f.left);
    D.button({ id: 'lunch-full', x: 950, y: 612, w: 314, h: 96, label: '다 먹었어요', fill: done || this.yum ? '#06d6a0' : '#ffffff', color: done || this.yum ? '#ffffff' : '#2b2d42', size: 38, onTap: () => this.startClear() });
  },
  /** 입과 표정: 음식이 가까우면 벌리고, 먹으면 오물오물, 매우면 빨간 얼굴 */
  drawEatFace(bob) {
    const { x } = this.mouth;
    const y = this.mouth.y + bob;
    if (this.spicy > 0) {
      const a = Math.min(1, this.spicy) * 0.5;
      for (const k of [-1, 1]) D.circle(x + k * this.cheek, y - 8, 30, `rgba(255,60,40,${a})`);
      D.emoji('🔥', x + 118, y - 96 + Math.sin(this.t * 9) * 4, 44);
      D.emoji('💦', x - 118, y - 92 + Math.sin(this.t * 7) * 4, 44);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c92a2a';
    ctx.lineWidth = 5;
    const ellipse = (rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#8a1c1c';
      ctx.fill();
      ctx.stroke();
    };
    const near = this.bite && !this.bite.blow ? 1 - U.clamp((Math.hypot(this.bite.x - x, this.bite.y - y) - 60) / 200, 0, 1) : 0;
    if (this.bite && this.bite.blow) ellipse(8, 8 + (this.puff > 0 ? 3 : 0));
    else if (this.chew > 0) {
      // 볼록한 볼
      const side = Math.sin(this.t * 11) > 0 ? 1 : -1;
      D.circle(x + side * this.cheek * 0.85, y - 1, 17, 'rgba(255,150,170,0.75)');
      ellipse(11 + Math.sin(this.t * 22) * 4, 5);
    } else if (this.drink > 0) ellipse(9, 7);
    else if (near > 0.05) {
      ellipse(10 + near * 12, 5 + near * 17);
      D.circle(x, y + 4 + near * 9, 4 + near * 7, '#ff8fa3');
    } else if (this.spicy > 0) ellipse(12, 9);
    else {
      ctx.beginPath();
      ctx.arc(x, y - 7, 13, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
    }
  },
  drawSteam(x, y) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const up = (this.t * 26 + i * 9) % 20;
      ctx.beginPath();
      ctx.moveTo(x + i * 22, y - up);
      ctx.quadraticCurveTo(x + i * 22 + 10, y - 14 - up, x + i * 22, y - 28 - up);
      ctx.stroke();
    }
  },
  drawCup() {
    const k = this.drink > 0 ? Math.min(1, Math.min(1.3 - this.drink, this.drink) * 5) : 0; // 입까지 갔다 온다
    const x = this.mouth ? U.lerp(WATER_CUP.x, this.mouth.x + 10, k) : WATER_CUP.x;
    const y = this.mouth ? U.lerp(WATER_CUP.y, this.mouth.y + 52, k) : WATER_CUP.y;
    if (this.spicy > 0 && !this.drink) D.circle(x, y, 84 + Math.sin(this.t * 8) * 6, 'rgba(77,171,247,0.35)', '#4dabf7', 5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-k * 0.5);
    const cup = (top, h, w, fill, stroke) => {
      ctx.beginPath();
      ctx.moveTo(-w, top);
      ctx.lineTo(w, top);
      ctx.lineTo(w * 0.8, top + h);
      ctx.lineTo(-w * 0.8, top + h);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    };
    cup(-52, 104, 42, 'rgba(255,255,255,0.75)', '#74a9cf');
    cup(-26, 74, 36, '#8fd0f7');
    ctx.restore();
    if (!k) D.text('물', x, y + 76, { size: 26 });
  },

  renderClear() {
    const R = LUNCH_RETURN;
    const t = this.tray;
    const near = t.id != null && U.inRect(t, R);
    const glow = near || (t.miss >= 1 && Math.sin(this.t * 8) > -0.3);
    D.rr(R.x - 20, R.y - 20, R.w + 40, R.h + 40, 30, '#adb5bd', '#868e96', 4);
    D.rr(R.x, R.y, R.w, R.h, 20, glow ? '#fff3bf' : '#495057', glow ? '#f59f00' : '#343a40', 6);
    D.rr(R.x + 90, R.y - 52, R.w - 180, 62, 20, '#1c7ed6', '#ffffff', 4);
    D.text('식판 놓는 곳', R.x + R.w / 2, R.y - 20, { size: 32, color: '#ffffff' });
    // 친구들이 놓은 식판
    for (let i = 0; i < 4; i++) D.rr(R.x + 60, R.y + R.h - 52 - i * 26, R.w - 120, 22, 9, '#e9ecef', '#868e96', 3);
    const k = t.gone ? U.clamp(t.gone / 0.5, 0, 1) : 0;
    const x = k ? U.lerp(t.fx, R.x + R.w / 2, k) : t.x;
    const y = k ? U.lerp(t.fy, R.y + R.h - 190, k) : t.y;
    const s = U.lerp(0.66, 0.44, k);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.translate(-(EAT_TRAY.x + EAT_TRAY.w / 2), -(EAT_TRAY.y + EAT_TRAY.h / 2));
    this.drawEatTray();
    ctx.restore();
    if (!t.gone && t.id == null) {
      const a = (this.t % 1.4) / 1.4;
      D.text('➜', 640 + a * 60, 370, { size: 76, color: '#e8590c', outline: '#ffffff' });
    }
  },
};
