'use strict';
/*
 * LESSON의 놀이 활동 (LESSON에 섞어 쓴다: Scenes.LESSON = { ...LessonPlay, ... })
 *  - recess(어린이날 풍선·물놀이): 30초 동안 움직이는 것을 터치해 잡는다. 3개마다 1점(최대 5). 놓쳐도 벌칙 없음.
 *    보통 날의 중간놀이 6가지는 lesson-recess.js에 있다. 속도 240 / 300 / 360 px/s, 판정 반지름 40 + 여유 20.
 *  - 끌어 놓기(grabFood·dragFood·dropFood): 급식 담기(lesson-lunch.js)와 교실 정리·책꽂이가 같이 쓴다.
 *    맞으면 1점, 틀리면 흔들린 뒤 제자리로. 같은 음식 2연속 틀리면 맞는 칸이 반짝인다.
 */
const RECESS_TIME = 30;
const BALL_R = 40;

const FOOD_SIZE = 120;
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
      addPoint(best.x, best.y);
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

  // ───────── 끌어 놓기 (급식 담기·교실 정리·책꽂이) ─────────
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
      addPoint(center.x, center.y);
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
  cancelDrag() {
    const f = this.drag.f;
    f.x = f.hx;
    f.y = f.hy;
    this.drag = null;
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
