'use strict';
/*
 * LESSON의 놀이 활동 (LESSON에 섞어 쓴다: Scenes.LESSON = { ...LessonPlay, ... })
 *  - recess(중간놀이): 30초 동안 떨어지는 공을 터치해 잡는다. 공 3개마다 별 +1(최대 5). 놓쳐도 벌칙 없음.
 *    속도 240 / 300 / 360 px/s, 판정 반지름 40 + 여유 20.
 *  - lunch(급식): 음식 카드를 식판의 알맞은 칸(밥·국·반찬, 3단계는 후식)에 끌어 놓는다.
 *    맞으면 별 +1, 틀리면 흔들린 뒤 제자리로. 같은 음식 2연속 틀리면 맞는 칸이 반짝인다.
 */
const RECESS_TIME = 30;
const BALL_R = 40;
const BALLS = ['⚽', '🏀', '🏐', '🎾'];

const FOODS = {
  rice: [['🍚', '밥'], ['🍛', '카레밥'], ['🍙', '주먹밥']],
  soup: [['🍲', '된장국'], ['🥣', '미역국'], ['🥘', '김칫국']],
  side: [
    ['🥬', '김치'], ['🍳', '달걀말이'], ['🥦', '브로콜리'], ['🍗', '닭다리'], ['🐟', '생선구이'], ['🥕', '당근볶음'], ['🥒', '오이무침'],
    ['🍄', '버섯볶음'], ['🥔', '감자조림'], ['🌽', '옥수수'], ['🍖', '갈비'], ['🍤', '새우튀김'], ['🍆', '가지나물'], ['🥩', '불고기'],
  ],
  dessert: [['🍎', '사과'], ['🍊', '귤'], ['🍌', '바나나'], ['🍇', '포도'], ['🍓', '딸기'], ['🍉', '수박'], ['🍑', '복숭아'], ['🍐', '배']],
};
const TRAY = { x: 330, y: 110, w: 620, h: 430 };
const CELLS = {
  side: { x: 350, y: 128, w: 580, h: 180, label: '반찬' },
  rice: { x: 350, y: 326, w: 180, h: 196, label: '밥' },
  soup: { x: 550, y: 326, w: 180, h: 196, label: '국' },
  dessert: { x: 750, y: 326, w: 180, h: 196, label: '후식' },
};
const FOOD_SIZE = 120;

const LessonPlay = {
  // ───────── 중간놀이: 공 잡기 ─────────
  startRecess() {
    this.timeLeft = RECESS_TIME;
    this.balls = [];
    this.spawnT = 0;
    this.caught = 0;
    this.recessStars = 0;
    this.pops = [];
    this.msg = this.game.ask || LINES.ask.recess;
    Voice.speak(this.msg);
  },
  updateRecess(dt) {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.balls = [];
      this.finish(this.game.end || LINES.recessEnd);
      return;
    }
    const speed = { 1: 240, 2: 300, 3: 360 }[this.diff];
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.75 + Math.random() * 0.35;
      const v = speed * (0.85 + Math.random() * 0.3);
      const toys = this.game.toys || BALLS;
      const e = toys[Math.floor(Math.random() * toys.length)];
      // 떨어지는 공 / 올라가는 풍선(up) / 옆으로 떠가는 장난감(side)
      if (this.game.move === 'up') this.balls.push({ x: 120 + Math.random() * 1040, y: 600 + BALL_R, vx: 0, vy: -v, e, spin: 0 });
      else if (this.game.move === 'side') this.balls.push({ x: W + BALL_R, y: 270 + Math.random() * 260, vx: -v, vy: 0, e, spin: 0 }); // 그림이 왼쪽을 보므로 왼쪽으로 간다
      else this.balls.push({ x: 120 + Math.random() * 1040, y: -BALL_R, vx: 0, vy: v, e, spin: 0 });
    }
    for (const b of this.balls) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.spin += dt * 4;
    }
    this.balls = this.balls.filter((b) => b.y <= 600 + BALL_R && b.y >= -BALL_R && b.x >= -BALL_R);
    for (const p of this.pops) p.t -= dt;
    this.pops = this.pops.filter((p) => p.t > 0);
  },
  tapBall(p) {
    let best = null;
    let bestD = BALL_R + 20;
    for (const b of this.balls) {
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d <= bestD) {
        best = b;
        bestD = d;
      }
    }
    if (!best) return;
    this.balls.splice(this.balls.indexOf(best), 1);
    this.caught++;
    this.pops.push({ x: best.x, y: best.y, t: 0.5 });
    Sfx.tap();
    if (this.caught % 3 === 0 && this.recessStars < 5) {
      this.recessStars++;
      addStar(best.x, best.y);
    }
  },
  renderRecess() {
    const { move } = this.game;
    if (move === 'side') {
      // 물놀이장
      ctx.fillStyle = '#74c0fc';
      ctx.fillRect(-2000, 200, 5000, 390);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2000, 190, 5000, 14);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 5;
      for (let r = 0; r < 4; r++) for (let x = -80; x < 1360; x += 160) {
        ctx.beginPath();
        ctx.arc(x + (r % 2) * 80 + Math.sin(this.t + r) * 14, 262 + r * 90, 36, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();
      }
    }
    for (const b of this.balls) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(move ? Math.sin(b.spin) * 0.15 : b.spin);
      D.emoji(b.e, 0, 0, BALL_R * 2);
      ctx.restore();
    }
    for (const p of this.pops) D.text('잡았다!', p.x, p.y - 50 - (0.5 - p.t) * 60, { size: 30, color: '#e8590c', outline: '#ffffff' });
    // 남은 시간·잡은 공
    D.rr(340, 100, 600, 34, 17, 'rgba(255,255,255,0.8)', '#2b2d42', 3);
    D.rr(344, 104, 592 * Math.max(0, this.timeLeft / RECESS_TIME), 26, 13, this.timeLeft < 8 ? '#ff6b6b' : '#51cf66');
    D.text(`⏱ ${Math.ceil(this.timeLeft)}초`, 640, 160, { size: 30, color: '#2b2d42', outline: '#ffffff' });
    D.rr(960, 96, 200, 70, 35, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    D.text(`${move ? this.game.toys[0] : '⚽'} ${this.caught}개`, 1060, 132, { size: 32 });
  },

  // ───────── 급식: 식판 담기 ─────────
  startLunch() {
    const pickF = (cat, n) => U.shuffle(FOODS[cat]).slice(0, n).map(([e, name]) => ({ e, name, cat }));
    const [sides, desserts] = { 1: [1, 0], 2: [4, 0], 3: [3, 1] }[this.diff];
    // 같은 식단은 다시 나오지 않는다
    const foods = Fresh.make('menu', () => [...pickF('rice', 1), ...pickF('soup', 1), ...pickF('side', sides), ...pickF('dessert', desserts)], (list) => list.map((f) => f.name).sort().join());
    this.cells = Object.entries(CELLS).filter(([k]) => k !== 'dessert' || this.diff === 3).map(([k, c]) => ({ ...c, cat: k, count: 0 }));
    if (this.diff < 3) {
      // 후식 칸이 없으면 밥·국 칸을 넓힌다
      Object.assign(this.cells.find((c) => c.cat === 'rice'), { w: 280 });
      Object.assign(this.cells.find((c) => c.cat === 'soup'), { x: 650, w: 280 });
    }
    // 음식 카드: 식판 왼쪽·오른쪽 두 줄
    this.foods = U.shuffle(foods).map((f, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const hx = col === 0 ? 60 + (row % 2) * 120 : 980 + (row % 2) * 120;
      const hy = 110 + row * 140;
      return { ...f, x: hx, y: hy, hx, hy, placed: false, wrong: 0, shake: 0 };
    });
    this.drag = null;
    this.msg = LINES.ask.lunch;
    Voice.speak(this.msg);
  },
  updateLunch(dt) {
    for (const f of this.foods) f.shake = Math.max(0, f.shake - dt);
  },
  grabFood(p) {
    if (this.drag) return;
    for (let i = this.foods.length - 1; i >= 0; i--) {
      const f = this.foods[i];
      if (f.placed || f.shake > 0) continue;
      if (U.inRect(p, { x: f.x, y: f.y, w: FOOD_SIZE, h: FOOD_SIZE })) {
        this.drag = { f, id: p.id, dx: p.x - f.x, dy: p.y - f.y };
        Sfx.tap();
        return;
      }
    }
  },
  dragFood(p) {
    if (!this.drag || p.id !== this.drag.id) return;
    this.drag.f.x = p.x - this.drag.dx;
    this.drag.f.y = p.y - this.drag.dy;
  },
  dropFood(p) {
    if (!this.drag || p.id !== this.drag.id) return;
    const f = this.drag.f;
    this.drag = null;
    const center = { x: f.x + FOOD_SIZE / 2, y: f.y + FOOD_SIZE / 2 };
    const cell = this.cells.find((c) => U.inRect(center, c));
    if (!cell) {
      f.x = f.hx;
      f.y = f.hy;
      return;
    }
    if (cell.cat === f.cat) {
      // 칸 안 자리: 반찬 칸은 4자리 (교실 정리는 renderTidy가 바구니 안에 그린다)
      const slot = cell.count++;
      const n = cell.cat === 'side' ? 4 : 1;
      const sw = cell.w / n;
      f.x = cell.x + sw * slot + (sw - FOOD_SIZE) / 2;
      f.y = cell.y + (cell.h - FOOD_SIZE) / 2 + 8;
      f.placed = true;
      this.wrongStreak = 0;
      const tidy = this.game.kind === 'tidy';
      this.msg = `${f.name}${josa(f.name, '은', '는')} ${cell.label} ${this.game.unit || (tidy ? '바구니' : '칸')}!`;
      addStar(center.x, center.y);
      if (this.foods.every((x) => x.placed)) this.finish(tidy ? this.game.end || LINES.tidyDone : LINES.lunchDone);
      return;
    }
    f.wrong++;
    f.shake = 0.35;
    this.wrongStreak = f.wrong;
    this.mistakes++;
    Sfx.bad();
    this.msg = f.wrong >= 2 ? LINES.hintDrop : LINES.wrongDrop;
    Voice.speak(this.msg);
    f.x = f.hx;
    f.y = f.hy;
  },
  cancelDrag() {
    const f = this.drag.f;
    f.x = f.hx;
    f.y = f.hy;
    this.drag = null;
  },
  renderLunch() {
    // 식판
    D.rr(TRAY.x, TRAY.y + 10, TRAY.w, TRAY.h, 40, 'rgba(0,0,0,0.15)');
    D.rr(TRAY.x, TRAY.y, TRAY.w, TRAY.h, 40, '#dee2e6', '#adb5bd', 5);
    const hintFood = this.foods.find((f) => !f.placed && f.wrong >= 2);
    for (const c of this.cells) {
      const hint = hintFood && hintFood.cat === c.cat;
      const flash = hint && Math.sin(this.t * 10) > -0.3;
      D.rr(c.x, c.y, c.w, c.h, 26, flash ? '#ffe066' : hint ? '#fff3bf' : '#f8f9fa', hint ? '#f59f00' : '#ced4da', hint ? 6 : 3);
      D.text(c.label, c.x + c.w / 2, c.y + 22, { size: 24, color: '#868e96' });
    }
    // 음식 (끄는 것은 맨 위)
    const order = [...this.foods.filter((f) => !this.drag || f !== this.drag.f), ...(this.drag ? [this.drag.f] : [])];
    for (const f of order) this.drawDragCard(f);
  },
  /** 끌 수 있는 카드 한 장 (급식 음식·정리할 물건) */
  drawDragCard(f) {
    const sx = f.shake > 0 ? Math.sin(f.shake * 50) * 10 : 0;
    if (!f.placed) D.rr(f.x + sx, f.y + 6, FOOD_SIZE, FOOD_SIZE, 22, 'rgba(0,0,0,0.15)');
    D.rr(f.x + sx, f.y, FOOD_SIZE, FOOD_SIZE, 22, f.placed ? 'rgba(255,255,255,0)' : '#ffffff', f.shake > 0 ? '#e63946' : f.placed ? null : '#2b2d42', 3);
    D.emoji(f.e, f.x + sx + FOOD_SIZE / 2, f.y + 50, 62);
    D.text(f.name, f.x + sx + FOOD_SIZE / 2, f.y + 100, { size: f.name.length > 3 ? 18 : 22 });
  },
};
