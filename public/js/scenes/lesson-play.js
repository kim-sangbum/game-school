'use strict';
/*
 * LESSON의 놀이 활동 (LESSON에 섞어 쓴다: Scenes.LESSON = { ...LessonPlay, ... })
 *  - recess(어린이날 풍선·물놀이): 30초 동안 움직이는 것을 터치해 잡는다. 3개마다 별 +1(최대 5). 놓쳐도 벌칙 없음.
 *    보통 날의 중간놀이 6가지는 lesson-recess.js에 있다. 속도 240 / 300 / 360 px/s, 판정 반지름 40 + 여유 20.
 *  - lunch(급식): 음식 카드를 식판의 알맞은 칸(밥·국·반찬, 3단계는 후식)에 끌어 놓는다.
 *    맞으면 별 +1, 틀리면 흔들린 뒤 제자리로. 같은 음식 2연속 틀리면 맞는 칸이 반짝인다.
 */
const RECESS_TIME = 30;
const BALL_R = 40;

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
const LUNCH_SIZE = 150; // 급식 음식 (테두리 없이 음식만 크게)
const sizeOfFood = (f) => f.size || FOOD_SIZE;

const LessonPlay = {
  // ───────── 특별한 날: 풍선·장난감 잡기 ─────────
  startRecess() {
    this.timeLeft = RECESS_TIME;
    this.balls = [];
    this.spawnT = 0;
    this.caught = 0;
    this.recessStars = 0;
    this.pops = [];
    this.msg = this.game.ask;
    this.sayOnce(this.msg);
  },
  updateRecess(dt) {
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.balls = [];
      this.finish(this.game.end);
      return;
    }
    const speed = { 1: 240, 2: 300, 3: 360 }[this.diff];
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.75 + Math.random() * 0.35;
      const v = speed * (0.85 + Math.random() * 0.3);
      const { toys } = this.game;
      const e = toys[Math.floor(Math.random() * toys.length)];
      // 올라가는 풍선(up) / 옆으로 떠가는 장난감(side)
      if (this.game.move === 'up') this.balls.push({ x: 120 + Math.random() * 1040, y: 600 + BALL_R, vx: 0, vy: -v, e, spin: 0 });
      else this.balls.push({ x: W + BALL_R, y: 270 + Math.random() * 260, vx: -v, vy: 0, e, spin: 0 }); // 그림이 왼쪽을 보므로 왼쪽으로 간다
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
      ctx.rotate(Math.sin(b.spin) * 0.15);
      D.emoji(b.e, 0, 0, BALL_R * 2);
      ctx.restore();
    }
    for (const p of this.pops) D.text('잡았다!', p.x, p.y - 50 - (0.5 - p.t) * 60, { size: 30, color: '#e8590c', outline: '#ffffff' });
    // 남은 시간·잡은 공
    D.rr(340, 100, 600, 34, 17, 'rgba(255,255,255,0.8)', '#2b2d42', 3);
    D.rr(344, 104, 592 * Math.max(0, this.timeLeft / RECESS_TIME), 26, 13, this.timeLeft < 8 ? '#ff6b6b' : '#51cf66');
    D.text(`⏱ ${Math.ceil(this.timeLeft)}초`, 640, 160, { size: 30, color: '#2b2d42', outline: '#ffffff' });
    D.rr(960, 96, 200, 70, 35, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    D.text(`${this.game.toys[0]} ${this.caught}개`, 1060, 132, { size: 32 });
  },

  // ───────── 급식: 식판 담기 ─────────
  startLunch() {
    const pickF = (cat, n) => U.shuffle(FOODS[cat]).slice(0, n).map(([e, name]) => ({ e, name, cat }));
    const [sides, desserts] = { 1: [3, 0], 2: [4, 0], 3: [3, 1] }[this.diff];
    // 같은 식단은 다시 나오지 않는다
    const foods = Fresh.make('menu', () => [...pickF('rice', 1), ...pickF('soup', 1), ...pickF('side', sides), ...pickF('dessert', desserts)], (list) => list.map((f) => f.name).sort().join());
    this.cells = Object.entries(CELLS).filter(([k]) => k !== 'dessert' || this.diff === 3).map(([k, c]) => ({ ...c, cat: k, count: 0 }));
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
    this.msg = LINES.ask.lunch;
    this.sayOnce(this.msg);
  },
  updateLunch(dt) {
    for (const f of this.foods) f.shake = Math.max(0, f.shake - dt);
  },
  grabFood(p) {
    if (this.drag) return;
    for (let i = this.foods.length - 1; i >= 0; i--) {
      const f = this.foods[i];
      // 담은 반찬은 반찬칸 안에서 다시 옮길 수 있다
      if ((f.placed && !(f.size && f.cat === 'side')) || f.shake > 0) continue;
      if (U.inRect(p, { x: f.x, y: f.y, w: sizeOfFood(f), h: sizeOfFood(f) })) {
        this.drag = { f, id: p.id, dx: p.x - f.x, dy: p.y - f.y };
        if (f.size) this.foods.push(this.foods.splice(i, 1)[0]); // 집은 음식이 맨 위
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
    const center = { x: f.x + sizeOfFood(f) / 2, y: f.y + sizeOfFood(f) / 2 };
    const cell = this.cells.find((c) => U.inRect(center, c));
    if (!cell || (f.placed && cell.cat !== f.cat)) {
      f.x = f.hx;
      f.y = f.hy;
      return;
    }
    if (cell.cat === f.cat) {
      const again = f.placed;
      cell.count++;
      if (f.size) this.putFood(f, cell); // 교실 정리는 renderTidy가 바구니 안에 그린다
      f.placed = true;
      if (again) {
        Sfx.tap();
        return;
      }
      this.wrongStreak = 0;
      const tidy = this.game.kind === 'tidy';
      this.msg = `${f.name}${josa(f.name, '은', '는')} ${cell.label} ${this.game.unit || (tidy ? '바구니' : '칸')}!`;
      addStar(center.x, center.y);
      if (!this.foods.every((x) => x.placed)) return;
      if (tidy) this.finish(this.game.end || LINES.tidyDone);
      else {
        this.lunchReady = true;
        this.msg = LINES.lunchReady;
        this.sayOnce(this.msg);
      }
      return;
    }
    f.wrong++;
    f.shake = 0.35;
    this.wrongStreak = f.wrong;
    this.mistakes++;
    Sfx.bad();
    this.msg = f.wrong >= 2 ? LINES.hintDrop : LINES.wrongDrop;
    this.sayOnce(this.msg);
    f.x = f.hx;
    f.y = f.hy;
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
    for (const f of order) this.drawFood(f);
    if (this.lunchReady) D.button({ id: 'lunch-done', x: 950, y: 612, w: 314, h: 96, label: '잘 먹겠습니다!', fill: '#06d6a0', color: '#ffffff', size: 38, onTap: () => this.finish(LINES.lunchDone) });
  },
  /** 음식: 테두리 없이 크게. 밥과 국은 담으면 칸을 가득 채운다 */
  drawFood(f) {
    const cx = f.x + LUNCH_SIZE / 2 + (f.shake > 0 ? Math.sin(f.shake * 50) * 10 : 0);
    const cy = f.y + LUNCH_SIZE / 2;
    const held = this.drag && this.drag.f === f;
    const full = f.placed && (f.cat === 'rice' || f.cat === 'soup');
    ctx.fillStyle = 'rgba(43,45,66,0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + (held ? 70 : full ? 62 : 46), full ? 72 : 54, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    D.emoji(f.e, cx, cy + (f.placed ? 0 : -10), held ? 132 : full ? 158 : 122);
    if (!f.placed) D.text(f.name, cx, cy + 66, { size: 26, outline: '#fff4e6', color: f.shake > 0 ? '#e63946' : '#2b2d42' });
  },
  /** 끌 수 있는 카드 한 장 (정리할 물건) */
  drawDragCard(f) {
    const sx = f.shake > 0 ? Math.sin(f.shake * 50) * 10 : 0;
    if (!f.placed) D.rr(f.x + sx, f.y + 6, FOOD_SIZE, FOOD_SIZE, 22, 'rgba(0,0,0,0.15)');
    D.rr(f.x + sx, f.y, FOOD_SIZE, FOOD_SIZE, 22, f.placed ? 'rgba(255,255,255,0)' : '#ffffff', f.shake > 0 ? '#e63946' : f.placed ? null : '#2b2d42', 3);
    D.emoji(f.e, f.x + sx + FOOD_SIZE / 2, f.y + 50, 62);
    D.text(f.name, f.x + sx + FOOD_SIZE / 2, f.y + 100, { size: f.name.length > 3 ? 18 : 22 });
  },
};
