'use strict';
/*
 * LESSON의 3·4교시 활동 (LESSON에 섞어 쓴다). 데이터는 js/data/group.js.
 *  - music(음악)·drama(연극) = 순서형: 시범(demo) → 따라 하기(input) → 맞음(clear), 3문제, 맞힐 때마다 1점.
 *    틀리면 시범을 다시 보여 주고 처음부터. 같은 문제를 2번 이어 틀리면 다음에 누를 것이 반짝인다.
 *  - tidy(교실 정리) = 드래그형: 끌기·판정은 급식(lesson-play.js의 grabFood/dropFood)과 같이 쓴다.
 *  - care(돌봄) = 행동형: 화분 물 3번 + 햄스터 먹이 3번 → 3점, 화분(save.plantStage)이 한 단계 자란다.
 *  - paint(미술) = 밑그림 색칠·반쪽 그림·자유 그리기. 종이와 도구는 js/paint.js, 오늘의 그림은 data/art-pages.js의 makeArt.
 */
const SEQ_STEP = { music: 0.65, drama: 1.8 }; // 시범 한 음·한 동작 간격(초)
const SEQ_LEAD = 2.2; // 안내 말이 끝날 때까지 시범을 기다리는 시간
const CARE_NEED = 3;
const CARE_ANIM = 0.8;
// 교실 정리: 왼쪽 정리함, 오른쪽 책장 (도서관의 날에는 둘 다 책장). 가운데 매트에 물건이 널려 있다
/** 이모지가 없는 학용품: 가로세로 100 칸 안에, 가운데가 (0, 0) */
const TOOL_ART = {
  colors() {
    ['#fa5252', '#fab005', '#40c057', '#228be6'].forEach((c, i) => {
      const x = -42 + i * 22;
      D.rr(x, -14, 18, 56, 3, c, '#2b2d42', 2.5);
      toolTip(x, x + 18, -14, -42, '#ffe8cc', c);
    });
  },
  pen() {
    ctx.rotate(0.7);
    D.rr(-10, -46, 20, 10, 4, '#1c7ed6', '#2b2d42', 2.5); // 누르는 꼭지
    D.rr(-13, -38, 26, 62, 7, '#e7f5ff', '#2b2d42', 2.5);
    D.rr(-13, 2, 26, 22, 5, '#1c7ed6', '#2b2d42', 2.5);
    D.rr(9, -34, 7, 32, 3, '#adb5bd', '#2b2d42', 2);
    toolTip(-11, 11, 24, 46, '#ced4da', '#1c7ed6');
  },
  marker() {
    ctx.rotate(0.7);
    D.rr(-15, -46, 30, 58, 8, '#f06595', '#2b2d42', 2.5);
    D.rr(-15, -12, 30, 12, 0, '#ffffff');
    D.rr(-11, 12, 22, 16, 4, '#f8f9fa', '#2b2d42', 2.5);
    D.rr(-5, 28, 10, 16, 5, '#f06595', '#2b2d42', 2.5);
  },
  eraser() {
    ctx.rotate(-0.25);
    D.rr(-42, -22, 84, 46, 9, '#ffffff', '#2b2d42', 3);
    D.rr(-42, -22, 54, 46, 9, '#4dabf7', '#2b2d42', 3);
    D.rr(-34, -5, 38, 11, 5, '#ffffff');
  },
  glue() {
    D.rr(-14, -46, 28, 28, 8, '#fffdf0', '#2b2d42', 2.5); // 올라온 풀
    D.rr(-20, -24, 40, 62, 6, '#ffd43b', '#2b2d42', 3);
    D.rr(-20, -6, 40, 22, 0, '#e03131');
    D.text('풀', 0, 6, { size: 20, color: '#ffffff' });
    D.rr(-23, 32, 46, 14, 5, '#e03131', '#2b2d42', 3);
  },
  wglue() {
    D.rr(-11, -46, 22, 20, 8, '#ff922b', '#2b2d42', 2.5);
    D.rr(-24, -28, 48, 74, 14, '#d3f9d8', '#2b2d42', 3);
    D.rr(-24, -2, 48, 26, 0, '#37b24d');
    D.text('물풀', 0, 12, { size: 19, color: '#ffffff' });
  },
  tape() {
    D.rr(10, 24, 36, 15, 2, '#ffe8a3', '#2b2d42', 2.5); // 풀려 나온 끝
    D.circle(-4, 0, 39, '#ffe8a3', '#2b2d42', 3);
    D.circle(-4, 0, 23, '#4dabf7', '#2b2d42', 3);
    D.circle(-4, 0, 14, '#ffffff', '#2b2d42', 2.5);
  },
};
/** 뾰족한 심: 밑변 (x0~x1, y0)에서 꼭짓점 y1까지, 끝은 심 색 */
function toolTip(x0, x1, y0, y1, wood, lead) {
  const m = (x0 + x1) / 2;
  const cone = (k, color, line) => {
    ctx.beginPath();
    ctx.moveTo(U.lerp(m, x0, k), U.lerp(y1, y0, k));
    ctx.lineTo(U.lerp(m, x1, k), U.lerp(y1, y0, k));
    ctx.lineTo(m, y1);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (!line) return;
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };
  cone(1, wood, true);
  cone(0.4, lead);
}
function drawTidyItem(e, x, y, size) {
  if (e[0] !== '#') {
    D.emoji(e, x, y, size);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  TOOL_ART[e.slice(1)]();
  ctx.restore();
}
const TIDY_BOX = { left: 24, right: 956, y: 116, w: 300, h: 484 };

const LessonGroup = {
  // ───────── 미술 ─────────
  startPaint() {
    const { mode, page } = this.game;
    PaintDesk.open(mode === 'free' ? null : page, mode === 'mirror', mode === 'free' ? 'crayon' : 'fill');
    PaintDesk.onBlocked = () => {
      this.msg = LINES.art.left;
    };
    this.msg = page.ask || LINES.art[mode];
    this.sayOnce(this.msg);
  },
  paintDown(p) {
    const n = Paint.touched;
    PaintDesk.down(p);
    if (Paint.touched > n) this.msg = this.game.page.ask || LINES.art[this.game.mode]; // 칠하기 시작하면 오늘의 주제를 다시 보여 준다
  },
  paintMove(p) {
    PaintDesk.move(p);
  },
  paintUp(p) {
    PaintDesk.up(p);
  },
  renderPaint() {
    PaintDesk.render();
    D.button({ id: 'paint-done', x: 1000, y: 612, w: 264, h: 96, label: '다 했어요!', fill: '#06d6a0', color: '#ffffff', size: 38, onTap: () => this.donePaint() });
  },
  /** 정답은 없다: 조금이라도 칠했으면 5점, 그림은 「우리 작품」에 걸린다 */
  donePaint() {
    if (!Paint.touched) {
      this.msg = LINES.art.empty;
      return;
    }
    PaintDesk.stop();
    this.artwork = Gallery.add(this.game.page.name, Paint.toImage());
    Paint.close();
    for (let i = 0; i < 5; i++) addPoint(440 + i * 100, 330);
    this.finish(LINES.art.done);
  },

  // ───────── 순서형: 음악·연극 ─────────
  startSeq() {
    this.rounds = this.game.make(this.diff);
    this.ri = 0;
    this.beginRound();
  },
  beginRound() {
    this.wrongStreak = 0;
    this.missN = 0;
    this.lit = null;
    this.startDemo(LINES.ask[this.slot.game]);
  },
  startDemo(line) {
    this.seqMode = 'demo';
    this.filled = 0;
    this.demoI = -1;
    this.demoT = -SEQ_LEAD;
    this.msg = line;
    this.sayOnce(line);
  },
  /** 음 하나 소리 내기 / 동작 하나 보여 주기 */
  cue(i, dur) {
    this.lit = { i, t: 0, dur };
    if (this.slot.game === 'music') {
      Sfx.tone(BARS[i].freq, 0.9, 'sine', 0.2);
      Sfx.tone(BARS[i].freq * 4, 0.25, 'sine', 0.04);
    } else Voice.speak(LINES.moves[MOVES[i].id]);
  },
  updateSeq(dt) {
    if (this.lit) {
      this.lit.t += dt;
      if (this.lit.t >= this.lit.dur) this.lit = null;
    }
    const seq = this.rounds[this.ri];
    if (this.seqMode === 'demo') {
      const step = SEQ_STEP[this.slot.game];
      this.demoT += dt;
      if (this.demoT < 0) return;
      const i = Math.floor(this.demoT / step);
      if (i >= seq.length) {
        this.seqMode = 'input';
        this.msg = this.wrongStreak >= 2 ? LINES.hintSeq : LINES.yourTurn;
      } else if (i > this.demoI) {
        this.demoI = i;
        this.cue(seq[i], step * 0.75);
      }
    } else if (this.seqMode === 'clear') {
      this.clearT -= dt;
      if (this.clearT > 0) return;
      this.ri++;
      if (this.ri < this.rounds.length) this.beginRound();
      else {
        this.ri = this.rounds.length - 1; // 결과 화면으로 넘어간 뒤에도 값이 범위 안에 있게
        this.finish();
      }
    }
  },
  tapSeq(i, x, y) {
    if (this.seqMode !== 'input') return;
    const seq = this.rounds[this.ri];
    if (i !== seq[this.filled]) {
      this.shake = 0.35;
      this.shakeI = i;
      this.wrongStreak++;
      this.missN++;
      this.mistakes++;
      Sfx.bad();
      this.startDemo(LINES.wrongSeq);
      return;
    }
    this.filled++;
    this.cue(i, this.slot.game === 'music' ? 0.35 : 1.2);
    if (this.filled === seq.length) {
      this.seqMode = 'clear';
      this.clearT = 2;
      this.msg = LINES.seqGood;
      addPoint(x, y);
    }
  },
  /** 위쪽 진행 표시: 문제 3개 점, 따라 한 칸, 다시 보기 */
  renderSeqHead(y) {
    const seq = this.rounds[this.ri];
    for (let i = 0; i < this.rounds.length; i++) {
      const done = i < this.ri || (i === this.ri && this.seqMode === 'clear');
      D.circle(236 + i * 34, 112, 11, done ? '#06d6a0' : i === this.ri ? '#ff9f1c' : '#ffffff', '#2b2d42', 2);
    }
    const demo = this.seqMode === 'demo';
    D.rr(540, y, 200, 48, 24, demo ? '#ffd166' : '#b2f2bb', '#2b2d42', 3);
    D.text(demo ? (this.slot.game === 'music' ? '👂 잘 들어요' : '👀 잘 봐요') : this.seqMode === 'clear' ? '👏 참 잘했어요' : '👉 따라 해요', 640, y + 25, { size: 24 });
    const gap = 58;
    seq.forEach((v, i) => {
      const x = 640 + (i - (seq.length - 1) / 2) * gap;
      const on = demo ? i === this.demoI : i < this.filled;
      D.circle(x, y + 82, 22, on ? (demo ? '#ffd166' : '#06d6a0') : 'rgba(255,255,255,0.85)', '#2b2d42', 3);
      D.text(!demo && on ? '✓' : String(i + 1), x, y + 84, { size: 24, color: !demo && on ? '#ffffff' : '#2b2d42' });
    });
    D.button({
      id: 'seq-replay', x: 1110, y: 116, w: 150, h: 96, label: '🔁 다시', size: 32, fill: '#ffd166', disabled: this.seqMode !== 'input',
      onTap: () => { if (this.seqMode === 'input') this.startDemo(LINES.ask[this.slot.game]); },
    });
  },
  /** 다음에 누를 것인지 (힌트 반짝임) */
  seqHint(i) {
    return this.seqMode === 'input' && this.wrongStreak >= 2 && this.rounds[this.ri][this.filled] === i && Math.sin(this.t * 10) > -0.3;
  },
  renderMusic() {
    this.renderSeqHead(130);
    // 실로폰: 받침대 2줄 + 건반 5개(110×260)
    D.rr(290, 390, 700, 26, 13, '#8d5524');
    D.rr(290, 516, 700, 26, 13, '#8d5524');
    BARS.forEach((b, i) => {
      const x = 317 + i * 134;
      const y = 330;
      const lit = this.lit && this.lit.i === i;
      const sx = this.shake > 0 && this.shakeI === i ? Math.sin(this.shake * 50) * 10 : 0;
      if (this.seqHint(i)) D.rr(x - 11, y - 11, 132, 282, 30, 'rgba(255, 214, 10, 0.95)', '#f59f00', 4);
      D.button({
        id: 'bar-' + i, x: x + sx, y, w: 110, h: 260, fill: lit ? '#ffffff' : b.color, stroke: lit ? b.color : '#2b2d42',
        draw: (bx, by) => {
          D.circle(bx + 55, by + 72, 9, 'rgba(0,0,0,0.25)');
          D.circle(bx + 55, by + 199, 9, 'rgba(0,0,0,0.25)');
          D.text(b.name, bx + 55, by + 136, { size: lit ? 60 : 48 });
        },
        onTap: () => this.tapSeq(i, x + 55, y + 60),
      });
      if (lit) D.text('♪', x + 55, y - 22 - this.lit.t * 40, { size: 48, color: b.color, outline: '#ffffff' });
    });
  },
  renderDrama() {
    // 무대: 막 + 바닥
    D.rr(220, 100, 840, 296, 20, '#ffe8cc', '#5c3d2e', 8);
    D.rr(224, 336, 832, 56, 12, '#c68642');
    for (const x of [224, 996]) for (let i = 0; i < 3; i++) D.rr(x + i * 20, 104, 20, 252, 8, i % 2 ? '#c92a2a' : '#e03131');
    const m = this.lit ? MOVES[this.lit.i] : null;
    drawTeacher2D(420, 372, m && m.id, this.lit ? this.lit.t : this.t);
    this.renderSeqHead(116);
    if (m) {
      D.rr(560, 246, 300, 84, 24, '#ffffff', '#2b2d42', 3);
      D.text(`${m.icon} ${m.name}`, 710, 290, { size: 36 });
    }
    MOVES.forEach((mv, i) => {
      const x = 140 + i * 170;
      const y = 416;
      const lit = this.lit && this.lit.i === i;
      const sx = this.shake > 0 && this.shakeI === i ? Math.sin(this.shake * 50) * 10 : 0;
      if (this.seqHint(i)) D.rr(x - 9, y - 9, 168, 188, 28, 'rgba(255, 214, 10, 0.95)', '#f59f00', 4);
      D.button({
        id: 'move-' + i, x: x + sx, y, w: 150, h: 170, fill: lit ? '#fff3bf' : '#ffffff', stroke: lit ? '#f59f00' : null,
        draw: (bx, by) => {
          D.emoji(mv.icon, bx + 75, by + 68, 78);
          D.text(mv.name, bx + 75, by + 140, { size: 26 });
        },
        onTap: () => this.tapSeq(i, x + 75, y + 60),
      });
    });
  },

  // ───────── 교실 정리 ─────────
  startTidy() {
    const { cats, items: chosen } = this.game.make ? this.game.make() : makeTidy(this.diff);
    const last = cats.length - 1;
    this.cells = cats.map((cat, i) => {
      const right = i === last; // 마지막 칸은 오른쪽, 나머지는 왼쪽에 위아래로
      return { cat, right, x: (right ? TIDY_BOX.right : TIDY_BOX.left) + 16, y: TIDY_BOX.y + 16 + (right ? 0 : i) * 232, w: TIDY_BOX.w - 32, h: 220, label: (this.game.baskets || BASKETS)[cat].label, count: 0 };
    });
    const items = U.shuffle(chosen);
    const rows = items.length > 8 ? 3 : 2;
    const perRow = Math.ceil(items.length / rows);
    this.foods = items.map((f, i) => {
      const hx = 640 + ((i % perRow) - (perRow - 1) / 2) * (perRow > 3 ? 142 : 176) - FOOD_SIZE / 2;
      const hy = rows > 2 ? 150 + Math.floor(i / perRow) * 142 + (i % 2) * 10 : 196 + Math.floor(i / perRow) * 176 + (i % 2) * 22;
      return { ...f, x: hx, y: hy, hx, hy, placed: false, wrong: 0, shake: 0 };
    });
    this.drag = null;
    this.msg = this.game.ask || LINES.ask.tidy;
    this.sayOnce(this.msg);
  },
  renderTidy() {
    D.rr(340, 128, 600, 462, 40, '#d8f3dc', '#74c69d', 5); // 바닥 놀이 매트
    D.rr(360, 148, 560, 422, 30, null, 'rgba(255,255,255,0.8)', 4);
    const books = !!this.game.baskets; // 도서관의 날
    this.drawTidyBox(TIDY_BOX.left, books, this.cells.filter((c) => !c.right));
    this.drawTidyBox(TIDY_BOX.right, true, this.cells.filter((c) => c.right));
    const order = this.foods.filter((f) => !f.placed && (!this.drag || f !== this.drag.f));
    if (this.drag) order.push(this.drag.f);
    for (const f of order) this.drawDragCard(f);
  },

  /** 가구 하나: 정리함(앞판이 있는 열린 서랍) 또는 책장(선반). 남는 아래쪽은 닫힌 서랍이나 꽂힌 책으로 채운다 */
  drawTidyBox(x, shelf, cells) {
    const { y, w, h } = TIDY_BOX;
    const wood = shelf ? '#c98b56' : '#e9c46a';
    const dark = shelf ? '#8a5a34' : '#b8892b';
    D.rr(x + 8, y + h - 6, w - 4, 20, 10, 'rgba(0,0,0,0.15)');
    for (const k of [0, 1]) D.rr(x + 18 + k * (w - 62), y + h - 12, 26, 22, 5, dark, '#2b2d42', 3); // 다리
    D.rr(x, y, w, h - 6, 14, wood, '#2b2d42', 4);
    D.rr(x - 8, y - 12, w + 16, 20, 8, dark, '#2b2d42', 3); // 윗판
    const hintItem = this.foods.find((f) => !f.placed && f.wrong >= 2);
    const over = this.drag && this.cells.find((c) => U.inRect({ x: this.drag.f.x + FOOD_SIZE / 2, y: this.drag.f.y + FOOD_SIZE / 2 }, c));
    for (const c of cells) {
      const b = (this.game.baskets || BASKETS)[c.cat];
      const flash = hintItem && hintItem.cat === c.cat && Math.sin(this.t * 10) > -0.3;
      D.rr(c.x, c.y, c.w, c.h, 10, flash ? '#ffe066' : over === c ? '#fff3bf' : shelf ? '#6b4226' : '#8d6b1f', flash ? '#f59f00' : '#2b2d42', flash ? 7 : 3);
      // 넣은 물건은 칸 안에 그대로 보인다
      this.foods.filter((f) => f.placed && f.cat === c.cat).forEach((f, i, all) => {
        const fx = c.x + 50 + i * (all.length > 3 ? 56 : 84);
        const fy = c.y + c.h - 104;
        if (this.game.baskets) D.rr(fx - 36, fy - 46, 72, 100, 8, b.color, '#2b2d42', 3); // 책 표지
        drawTidyItem(f.e, fx, fy, this.game.baskets ? 48 : all.length > 3 ? 56 : 74);
      });
      if (shelf) {
        D.rr(c.x - 4, c.y + c.h - 52, c.w + 8, 14, 4, wood, '#2b2d42', 3); // 선반 널
        D.rr(c.x + 24, c.y + c.h - 42, c.w - 48, 46, 12, '#fffdf7', '#2b2d42', 3);
      } else {
        D.rr(c.x - 4, c.y + c.h - 66, c.w + 8, 70, 12, b.color, '#2b2d42', 4); // 서랍 앞판
        D.rr(c.x + c.w / 2 - 96, c.y + c.h - 54, 192, 46, 12, '#fffdf7', '#2b2d42', 2);
      }
      D.text(`${b.icon} ${b.label}`, c.x + c.w / 2, c.y + c.h - (shelf ? 18 : 30), { size: b.label.length > 5 ? 24 : 29 });
    }
    if (cells.length > 1) return;
    const by = y + 262;
    if (shelf) {
      D.rr(x + 16, by, w - 32, 198, 10, '#6b4226', '#2b2d42', 3);
      ['#ff8787', '#ffd43b', '#69db7c', '#74c0fc', '#b197fc', '#ffa94d', '#63e6be'].forEach((c, i) => {
        const bh = 128 + ((i * 37) % 48);
        D.rr(x + 30 + i * 34, by + 190 - bh, 30, bh, 4, c, '#2b2d42', 2.5);
        D.rr(x + 35 + i * 34, by + 210 - bh, 20, 8, 3, 'rgba(255,255,255,0.8)');
      });
    } else for (const k of [0, 1]) {
      D.rr(x + 16, by + k * 102, w - 32, 94, 12, ['#f4a261', '#90be6d'][k], '#2b2d42', 3);
      D.rr(x + w / 2 - 34, by + 38 + k * 102, 68, 16, 8, '#fffdf7', '#2b2d42', 3); // 손잡이
    }
  },

  // ───────── 돌봄 ─────────
  startCare() {
    this.care = { pot: { n: 0, t: 0 }, ham: { n: 0, t: 0 } };
    this.growT = 0; // 0보다 크면 화분이 자라는 중
    this.stage = G.save.plantStage;
    this.msg = LINES.ask.care;
    this.sayOnce(this.msg);
  },
  tapCare(key) {
    const c = this.care[key];
    if (this.growT > 0 || c.t > 0 || c.n >= CARE_NEED) return;
    c.n++;
    c.t = CARE_ANIM;
    Sfx.tone(key === 'pot' ? 880 : 620, 0.12, 'sine', 0.08);
    Sfx.tone(key === 'pot' ? 740 : 780, 0.14, 'sine', 0.08, 0.12);
    if (c.n === CARE_NEED) {
      this.msg = key === 'pot' ? LINES.potFull : LINES.hamFull;
    }
  },
  updateCare(dt) {
    for (const c of Object.values(this.care)) c.t = Math.max(0, c.t - dt);
    if (this.growT > 0) {
      this.growT -= dt;
      if (this.growT <= 0) this.finish();
      return;
    }
    if (!Object.values(this.care).every((c) => c.n >= CARE_NEED && c.t === 0)) return;
    // 다 돌봤다: 화분 한 단계 (같은 날 다시 해도 한 번만)
    const before = G.save.plantStage;
    if (!G.replay && G.save.plantDay !== G.save.day) {
      G.save.plantDay = G.save.day;
      G.save.plantStage = Math.min(4, before + 1);
    }
    this.stage = G.save.plantStage;
    this.growT = 3.4;
    this.msg = before === 4 ? LINES.bloomed : LINES.grow[this.stage - 1];
    for (const x of [430, 640, 850]) addPoint(x, 330); // addStar가 저장도 한다
  },
  renderCare() {
    D.rr(180, 540, 920, 40, 14, '#b08968', '#7f5539', 4); // 탁자
    const panel = (key, x, label, tool, need) => {
      const c = this.care[key];
      const full = c.n >= CARE_NEED;
      D.button({ id: 'care-' + key, x, y: 280, w: 240, h: 260, fill: full ? '#d3f9d8' : '#fffdf7', stroke: '#2b2d42', draw: () => {}, onTap: () => this.tapCare(key) });
      D.rr(x, 206, 240, 62, 31, 'rgba(255,255,255,0.95)', '#2b2d42', 3);
      for (let i = 0; i < CARE_NEED; i++) {
        ctx.globalAlpha = i < c.n ? 1 : 0.22;
        D.emoji(need, x + 60 + i * 60, 240, 38);
      }
      ctx.globalAlpha = 1;
      D.text(label, x + 120, 172, { size: 32, color: '#ffffff' });
      return { c, full, k: 1 - c.t / CARE_ANIM, busy: c.t > 0, tool };
    };
    // 화분
    const pot = panel('pot', 340, '화분에 물 주기', '🚿', '💧');
    const grow = this.growT > 0 ? Math.min(1, (3.4 - this.growT) / 0.8) : 1;
    drawPlant(460, 520, this.stage, this.t, grow);
    if (pot.busy) {
      drawWateringCan(545, 330);
      for (let i = 0; i < 4; i++) D.circle(478 - i * 9 + (i % 2) * 6, 350 + ((pot.k * 3 + i * 0.25) % 1) * 80, 5, '#4dabf7');
    }
    // 햄스터
    const ham = panel('ham', 700, '햄스터 먹이 주기', '🌻', '🌰');
    const jump = ham.busy || this.growT > 0 ? Math.abs(Math.sin(this.t * 12)) * 16 : 0;
    D.rr(724, 494, 192, 32, 16, '#ffe8a3');
    D.emoji('🐹', 820, 436 - jump, 130);
    if (ham.busy) D.emoji('🌰', U.lerp(910, 832, Math.min(1, ham.k * 1.6)), U.lerp(320, 462, Math.min(1, ham.k * 1.6)), 40 * (1 - ham.k * 0.6));
    if (ham.full) D.emoji('💕', 905, 330 + Math.sin(this.t * 4) * 6, 44);
  },
};

// ───────── 그림 ─────────
function poly(pts, fill, stroke = '#2b2d42', lw = 3) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.lineJoin = 'round';
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** 연극 강사 선생님. (x, y)는 발밑, move는 MOVES의 id (없으면 가만히 서 있기) */
function drawTeacher2D(x, y, move, t) {
  const beat = Math.sin(t * 9);
  let dy = 0;
  let tilt = 0;
  let arm = 0.5; // 팔 각도: 0 = 아래, π/2 = 옆, π = 위
  if (move === 'hop') {
    dy = -Math.abs(beat) * 34;
    arm = 2.9;
  } else if (move === 'stomp') {
    tilt = beat * 0.14;
    dy = -Math.max(0, Math.sin(t * 18)) * 8;
    arm = 1.1;
  } else if (move === 'fly') {
    arm = 1.6 + beat * 0.75;
    dy = -10 + beat * 6;
  } else if (move === 'smile') arm = 2.2 + beat * 0.2;
  else if (move === 'cry') arm = 0.25;
  else if (move === 'angry') {
    arm = 0.9;
    tilt = Math.sin(t * 24) * 0.02;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 46, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + dy);
  ctx.rotate(tilt);
  ctx.lineCap = 'round';
  const limb = (x1, y1, x2, y2, w, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const lift = move === 'stomp' ? beat * 16 : 0;
  limb(-15, -62, -17, -8 - Math.max(0, lift), 16, '#364fc7');
  limb(15, -62, 17, -8 - Math.max(0, -lift), 16, '#364fc7');
  for (const s of [-1, 1]) {
    const hx = s * (28 + Math.sin(arm) * 54);
    const hy = -118 + Math.cos(arm) * 54;
    limb(s * 28, -118, hx, hy, 15, '#845ef7');
    D.circle(hx, hy, 10, '#ffd8b5');
  }
  D.rr(-32, -136, 64, 80, 20, '#845ef7');
  // 머리
  D.circle(0, -176, 44, '#5c3d2e');
  D.circle(0, -170, 38, '#ffd8b5');
  ctx.fillStyle = '#5c3d2e';
  ctx.beginPath();
  ctx.arc(0, -178, 40, Math.PI, 0);
  ctx.quadraticCurveTo(0, -196, -40, -178);
  ctx.fill();
  const line = (pts, w = 4, color = '#2b2d42') => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
    ctx.stroke();
  };
  const arc = (cx, cy, r, a, b, w = 4) => {
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a, b);
    ctx.stroke();
  };
  if (move === 'smile') {
    arc(-14, -166, 6, Math.PI, 0);
    arc(14, -166, 6, Math.PI, 0);
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.arc(0, -156, 13, 0, Math.PI);
    ctx.fill();
  } else if (move === 'cry') {
    line([[-20, -166], [-9, -166]]);
    line([[9, -166], [20, -166]]);
    arc(0, -142, 9, Math.PI, 0);
    for (const s of [-1, 1]) D.circle(s * 15, -158 + ((t * 1.6 + (s > 0 ? 0.5 : 0)) % 1) * 26, 5, '#4dabf7');
  } else {
    D.circle(-14, -168, 4.5, '#2b2d42');
    D.circle(14, -168, 4.5, '#2b2d42');
    if (move === 'angry') {
      line([[-23, -184], [-8, -177]], 5);
      line([[23, -184], [8, -177]], 5);
      line([[-9, -147], [9, -147]], 5);
    } else arc(0, -158, 10, 0.2, Math.PI - 0.2);
  }
  if (move === 'smile' || !move) for (const s of [-1, 1]) D.circle(s * 25, -156, 6, 'rgba(255,107,107,0.45)');
  ctx.restore();
}

/** 화분. stage 0 씨앗 / 1 새싹 / 2 잎 / 3 꽃봉오리 / 4 꽃. grow 0→1은 자라는 연출 */
function drawPlant(x, y, stage, t, grow = 1) {
  const h = [0, 34, 66, 92, 88][stage] * (0.7 + 0.3 * grow);
  const top = y - 84;
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(Math.sin(t * 1.6) * 0.03);
  const leaf = (lx, ly, s, side) => {
    ctx.fillStyle = '#51cf66';
    ctx.beginPath();
    ctx.ellipse(lx + side * s * 0.8, ly - s * 0.3, s, s * 0.45, side * -0.5, 0, Math.PI * 2);
    ctx.fill();
  };
  if (stage > 0) {
    ctx.strokeStyle = '#2f9e44';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -h);
    ctx.stroke();
    if (stage === 1) {
      leaf(0, -h, 17, -1);
      leaf(0, -h, 17, 1);
    } else {
      leaf(0, -h * 0.3, 24, -1);
      leaf(0, -h * 0.5, 24, 1);
      if (stage === 2) {
        leaf(0, -h, 18, -1);
        leaf(0, -h, 18, 1);
      }
    }
    if (stage === 3) {
      ctx.fillStyle = '#f783ac';
      ctx.beginPath();
      ctx.ellipse(0, -h - 14, 14, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      poly([[-14, -h - 6], [0, -h + 10], [14, -h - 6], [0, -h - 1]], '#2f9e44', null);
    }
    if (stage === 4) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        D.circle(Math.cos(a) * 24, -h - 14 + Math.sin(a) * 24, 17, '#f783ac');
      }
      D.circle(0, -h - 14, 16, '#ffd43b');
    }
  } else D.emoji('🌰', 0, -4, 22);
  ctx.restore();
  poly([[x - 50, top + 6], [x + 50, top + 6], [x + 36, y], [x - 36, y]], '#e8794a');
  D.rr(x - 58, top - 8, 116, 26, 8, '#f4976c', '#2b2d42', 3);
}
function drawWateringCan(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.45);
  D.circle(34, 0, 24, null, '#1c7ed6', 8);
  poly([[-26, 6], [-66, -20], [-58, -30], [-20, -14]], '#4dabf7');
  D.rr(-28, -26, 60, 54, 10, '#4dabf7', '#2b2d42', 3);
  ctx.restore();
}
