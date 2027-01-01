'use strict';
/*
 * LESSON의 3·4교시 활동 (LESSON에 섞어 쓴다). 데이터는 js/data/group.js.
 *  - music(음악)·drama(연극) = 순서형: 시범(demo) → 따라 하기(input) → 맞음(clear), 3문제, 맞힐 때마다 별 +1.
 *    틀리면 시범을 다시 보여 주고 처음부터. 같은 문제를 2번 이어 틀리면 다음에 누를 것이 반짝인다.
 *  - tidy(교실 정리) = 드래그형: 끌기·판정은 급식(lesson-play.js의 grabFood/dropFood)과 같이 쓴다.
 *  - care(돌봄) = 행동형: 화분 물 3번 + 햄스터 먹이 3번 → 별 +3, 화분(save.plantStage)이 한 단계 자란다.
 *  - 미술은 quiz(선택형)이고 여기에는 칠판 그림만 있다.
 */
const SEQ_STEP = { music: 0.65, drama: 1.8 }; // 시범 한 음·한 동작 간격(초)
const SEQ_LEAD = 2.2; // 안내 말이 끝날 때까지 시범을 기다리는 시간
const CARE_NEED = 3;
const CARE_ANIM = 0.8;
const BASKET = { y: 400, w: 240, h: 180 };

const LessonGroup = {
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
    Voice.speak(line);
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
        Voice.speak(this.msg);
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
      addStar(x, y);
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
    const gap = 60;
    const x0 = 640 - (cats.length * BASKET.w + (cats.length - 1) * gap) / 2;
    this.cells = cats.map((cat, i) => ({ cat, x: x0 + i * (BASKET.w + gap), ...BASKET, label: (this.game.baskets || BASKETS)[cat].label, count: 0 }));
    const items = U.shuffle(chosen);
    const perRow = Math.ceil(items.length / 2);
    this.foods = items.map((f, i) => {
      const hx = 640 + ((i % perRow) - (perRow - 1) / 2) * 190 - FOOD_SIZE / 2;
      const hy = 112 + Math.floor(i / perRow) * 134;
      return { ...f, x: hx, y: hy, hx, hy, placed: false, wrong: 0, shake: 0 };
    });
    this.drag = null;
    this.msg = this.game.ask || LINES.ask.tidy;
    Voice.speak(this.msg);
  },
  renderTidy() {
    D.rr(170, 98, 920, 282, 30, '#d8f3dc', '#74c69d', 5); // 바닥 놀이 매트
    const hintItem = this.foods.find((f) => !f.placed && f.wrong >= 2);
    for (const c of this.cells) {
      const b = (this.game.baskets || BASKETS)[c.cat];
      const flash = hintItem && hintItem.cat === c.cat && Math.sin(this.t * 10) > -0.3;
      if (flash) D.rr(c.x - 10, c.y - 10, c.w + 20, c.h + 20, 34, '#ffe066', '#f59f00', 4);
      // 담긴 물건은 바구니 위로 조금 보인다
      this.foods.filter((f) => f.placed && f.cat === c.cat).forEach((f, i) => D.emoji(f.e, c.x + 48 + i * 70, c.y + 42, 56));
      D.rr(c.x, c.y + 66, c.w, c.h - 66, 24, b.color, '#2b2d42', 4);
      D.text(`${b.icon} ${b.label}`, c.x + c.w / 2, c.y + 126, { size: 36 });
    }
    const order = this.foods.filter((f) => !f.placed && (!this.drag || f !== this.drag.f));
    if (this.drag) order.push(this.drag.f);
    for (const f of order) this.drawDragCard(f);
  },

  // ───────── 돌봄 ─────────
  startCare() {
    this.care = { pot: { n: 0, t: 0 }, ham: { n: 0, t: 0 } };
    this.growT = 0; // 0보다 크면 화분이 자라는 중
    this.stage = G.save.plantStage;
    this.msg = LINES.ask.care;
    Voice.speak(this.msg);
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
      Voice.speak(this.msg);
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
    Voice.speak(this.msg);
    for (const x of [430, 640, 850]) addStar(x, 330); // addStar가 저장도 한다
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

  // ───────── 미술 칠판 ─────────
  /** 대칭 그림·무늬: 색 보기 3장 */
  renderSym(q) {
    if (q.board.kind === 'figure') drawSymFigure(q.board, 640, 206, this.solved);
    else drawSymGrid(q.board, 640, 206, this.solved);
    const w = 300;
    q.options.forEach((name, i) => {
      const x = 150 + i * 340;
      const sw = q.swatches[i];
      this.optButton('opt-' + i, i, x, 438, w, 140, '', 0, () => this.pick(i, x + w / 2, 508), i === q.answer, (bx, by) => {
        sw.forEach((c, j) => {
          const cx = bx + w / 2 + (j - (sw.length - 1) / 2) * 110;
          D.circle(cx, by + 52, 34, PAINTS[c].color, '#2b2d42', 3);
          if (sw.length > 1) D.text('①②'[j], cx, by + 54, { size: 34 });
        });
        D.text(name, bx + w / 2, by + 114, { size: 30 });
      });
    });
  },
  /** 종이접기: 위쪽 순서 칸 4개 + 아래 그림 카드 4장 */
  renderFold(q) {
    D.text(`${q.fold.name} 접기`, 640, 104, { size: 32, color: '#ffffff' });
    for (let i = 0; i < 4; i++) {
      const x = 640 + (i - 1.5) * 190;
      const done = i < this.filled;
      D.rr(x - 80, 128, 160, 196, 20, done ? '#ffffff' : 'rgba(255,255,255,0.2)', '#ffffff', 3);
      if (done) {
        drawFold(q.fold.id, i, x, 212, 58);
        D.text(q.parts[i], x, 302, { size: 24 });
      } else D.text(String(i + 1), x, 228, { size: 64, color: 'rgba(255,255,255,0.7)' });
    }
    q.cards.forEach((c, k) => {
      const w = 200;
      const x = 640 + (k - 1.5) * 230 - w / 2;
      if (c.used) {
        D.rr(x, 412, w, 180, 22, 'rgba(255,255,255,0.4)');
        return;
      }
      this.optButton('card-' + k, k, x, 412, w, 180, '', 0, () => this.tapCard(k, x + w / 2, 500), c.order === this.filled, (bx, by) => {
        drawFold(q.fold.id, c.order, bx + w / 2, by + 76, 58);
        D.text(c.w, bx + w / 2, by + 156, { size: 28 });
      });
    });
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

/** 가운데 접는 선 */
function foldLine(x, y1, y2) {
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.stroke();
  ctx.restore();
}

/** 대칭 그림: 왼쪽 반 모양(가운데가 x=0)을 뒤집어 오른쪽에도 그린다. at은 물음표 자리 */
const SYM_ART = {
  butterfly: [
    { path: () => ctx.ellipse(-62, -40, 56, 46, 0.5, 0, Math.PI * 2), at: [-64, -40] },
    { path: () => ctx.ellipse(-46, 46, 40, 36, -0.5, 0, Math.PI * 2), at: [-48, 48] },
  ],
  heart: [
    { path: () => { ctx.moveTo(0, -50); ctx.bezierCurveTo(-20, -104, -112, -96, -108, -24); ctx.lineTo(-104, -4); ctx.lineTo(0, -4); }, at: [-54, -42] },
    { path: () => { ctx.moveTo(0, -4); ctx.lineTo(-104, -4); ctx.quadraticCurveTo(-84, 48, 0, 98); }, at: [-38, 32] },
  ],
  tree: [
    { path: () => { ctx.moveTo(0, -102); ctx.lineTo(-56, -36); ctx.lineTo(0, -36); }, at: [-20, -56] },
    { path: () => { ctx.moveTo(0, -36); ctx.lineTo(-30, -36); ctx.lineTo(-84, 26); ctx.lineTo(0, 26); }, at: [-34, -2] },
    { path: () => { ctx.moveTo(0, 26); ctx.lineTo(-44, 26); ctx.lineTo(-108, 96); ctx.lineTo(0, 96); }, at: [-44, 64] },
  ],
  house: [
    { path: () => { ctx.moveTo(0, -100); ctx.lineTo(-120, -10); ctx.lineTo(0, -10); }, at: [-38, -38] },
    { path: () => ctx.rect(-94, -10, 94, 104), at: [-47, 42] },
  ],
  cake: [
    { path: () => ctx.rect(-50, -92, 50, 60), at: [-25, -60] },
    { path: () => ctx.rect(-86, -32, 86, 62), at: [-43, 0] },
    { path: () => ctx.rect(-122, 30, 122, 64), at: [-60, 64] },
  ],
};
function drawSymFigure(b, x, y, solved) {
  SYM_ART[b.id].forEach((part, i) => {
    for (const side of [1, -1]) {
      const ask = side === -1 && i === b.blank && !solved;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(side, 1);
      ctx.beginPath();
      part.path();
      ctx.closePath();
      ctx.fillStyle = ask ? '#f1f3f5' : PAINTS[b.colors[i]].color;
      ctx.fill();
      ctx.strokeStyle = '#2b2d42';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      if (ask) D.text('?', x - part.at[0], y + part.at[1] + 2, { size: 44, color: '#e8590c' });
    }
  });
  if (b.id === 'butterfly') D.rr(x - 8, y - 66, 16, 140, 8, '#5c3d2e');
  foldLine(x, y - 112, y + 112);
}
/** 대칭 무늬: 왼쪽 3줄×2칸을 거울처럼 오른쪽에 */
function drawSymGrid(b, x, y, solved) {
  const s = 68;
  for (let i = 0; i < 6; i++) {
    const r = Math.floor(i / 2);
    const c = i % 2;
    const cy = y + (r - 1.5) * s;
    D.rr(x - (2 - c) * s, cy, s, s, 6, PAINTS[b.cells[i]].color, '#2b2d42', 3);
    const n = b.blanks.indexOf(i);
    const ask = n >= 0 && !solved;
    const rx = x + (1 - c) * s;
    D.rr(rx, cy, s, s, 6, ask ? '#f1f3f5' : PAINTS[b.cells[i]].color, '#2b2d42', 3);
    if (ask) D.text('①②'[n], rx + s / 2, cy + s / 2 + 2, { size: 42, color: '#e8590c' });
  }
  foldLine(x, y - 112, y + 112);
}

/** 종이접기 그림: 작품 id의 step(0~3)번째 모양을 (x, y) 가운데, 반지름 r로 */
function drawFold(id, step, x, y, r) {
  const paper = { plane: '#74c0fc', boat: '#ffd43b', dog: '#e0a96d', tulip: '#ff8787', heart: '#f783ac' }[id];
  const back = '#fff9ec'; // 접혀서 보이는 뒷면
  const P = (pts, fill = paper) => poly(pts.map(([a, b]) => [x + a * r, y + b * r]), fill);
  const diamond = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  if (id === 'plane') {
    if (step === 0) P([[-0.7, -1], [0.7, -1], [0.7, 1], [-0.7, 1]]);
    else if (step === 1) {
      P([[0, -1], [0.7, -0.3], [0.7, 1], [-0.7, 1], [-0.7, -0.3]]);
      P([[0, -1], [0, -0.3], [-0.7, -0.3]], back);
      P([[0, -1], [0, -0.3], [0.7, -0.3]], back);
    } else if (step === 2) {
      P([[0, -1], [0.7, 0.7], [0.7, 1], [-0.7, 1], [-0.7, 0.7]]);
      P([[0, -1], [0, 0.7], [-0.7, 0.7]], back);
      P([[0, -1], [0, 0.7], [0.7, 0.7]], back);
    } else {
      P([[1.05, -0.7], [-1.05, -0.1], [-0.4, 0.15]]);
      P([[1.05, -0.7], [-0.4, 0.15], [-0.25, 0.75]], '#4dabf7');
      P([[1.05, -0.7], [-0.25, 0.75], [0.25, 0.5]]);
    }
  } else if (id === 'boat') {
    if (step === 0) P([[-0.75, -1], [0.75, -1], [0.75, 1], [-0.75, 1]]);
    else if (step === 1) P([[-1, -0.6], [1, -0.6], [1, 0.6], [-1, 0.6]]);
    else if (step === 2) {
      P([[0, -0.85], [0.85, 0.3], [-0.85, 0.3]]);
      P([[-1, 0.3], [1, 0.3], [1, 0.7], [-1, 0.7]], back);
    } else {
      P([[0, -0.8], [0.45, 0.15], [-0.45, 0.15]]);
      P([[-1.1, -0.1], [0, 0.2], [1.1, -0.1], [0.6, 0.75], [-0.6, 0.75]], back);
    }
  } else if (id === 'dog') {
    const face = [[-1, -0.5], [1, -0.5], [0, 0.75]];
    if (step === 0) P(diamond);
    else P(step === 1 ? face : [[-0.6, -0.5], [0.6, -0.5], [0.72, -0.15], [0, 0.75], [-0.72, -0.15]]);
    if (step >= 2) {
      P([[-0.45, -0.5], [-0.95, 0.35], [-0.95, -0.25]], '#b07d4b');
      P([[0.45, -0.5], [0.95, 0.35], [0.95, -0.25]], '#b07d4b');
    }
    if (step === 3) {
      D.circle(x - r * 0.28, y - r * 0.12, r * 0.09, '#2b2d42');
      D.circle(x + r * 0.28, y - r * 0.12, r * 0.09, '#2b2d42');
      P([[-0.14, 0.2], [0.14, 0.2], [0, 0.38]], '#2b2d42');
    }
  } else if (id === 'tulip') {
    const flower = (cy, s) => {
      const Q = (pts, f) => P(pts.map(([a, b]) => [a * s, b * s + cy]), f);
      Q([[0, -0.75], [0.5, 0.6], [-0.5, 0.6]], paper);
      Q([[0, 0.6], [-0.5, 0.6], [-0.9, -0.6]], '#fa5252');
      Q([[0, 0.6], [0.5, 0.6], [0.9, -0.6]], '#fa5252');
    };
    if (step === 0) P(diamond);
    else if (step === 1) P([[0, -0.6], [1, 0.5], [-1, 0.5]]);
    else if (step === 2) flower(0, 1);
    else {
      P([[-0.06, 0], [0.06, 0], [0.06, 1.05], [-0.06, 1.05]], '#2f9e44');
      P([[0, 0.95], [0.55, 0.35], [0.4, 0.8]], '#51cf66');
      flower(-0.4, 0.75);
    }
  } else if (step === 0) P(diamond);
  else if (step === 1) {
    P([[-0.5, -0.5], [0.5, -0.5], [1, 0], [0.75, 0.25], [-0.75, 0.25], [-1, 0]]);
    P([[0, -0.5], [0.75, 0.25], [-0.75, 0.25]], back);
  } else {
    // 두 자락을 가운데 선을 따라 올려 접은 모양 → 모서리를 접어 둥글게
    const side = step === 2 ? [[0, 0.85], [0, -0.2], [0.35, -0.85], [0.95, -0.25], [0.95, 0]] : [[0, 0.85], [0, -0.35], [0.22, -0.68], [0.58, -0.72], [0.88, -0.48], [0.95, -0.12]];
    P(side);
    P(side.map(([a, b]) => [-a, b]));
  }
}
