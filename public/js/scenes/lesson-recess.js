'use strict';
/*
 * LESSON의 중간놀이 6가지 (LESSON에 섞어 쓴다, plan.md v1.9). 어느 날 무엇을 하는지는 Day.RECESS.
 *  - ball(공 띄우기): 선생님이 띄운 공을 아이 머리 위 점선 띠까지 내려왔을 때 눌러 다시 올린다.
 *  - rope(줄넘기): 줄이 발밑에 올 때 화면을 눌러 뛴다.
 *  - statue(무궁화 꽃이 피었습니다): 누르고 있으면 걷고, 술래가 돌아보기 전에 뗀다.
 *  - hop(사방치기): 돌이 있는 칸을 건너뛰고 숫자 차례로 누른다.
 *  - bubble(비눗방울): 떠오르는 방울을 터뜨린다. 큰 방울은 작은 방울로 나뉜다.
 *  - bag(콩주머니): 던질 곳까지 끌거나 눌러서 놓으면 그 자리로 날아간다.
 * 모두 30초이고 실패해도 벌칙이 없다. 성공(count)이 per번 될 때마다 1점(최대 5).
 */
const RC_FLOOR = 575; // 발이 닿는 바닥 y
const RC_MAX_STARS = 5;

const RECESS_GAMES = {
  'rc-ball': { kind: 'ball', title: '중간놀이 — 공 띄우기', per: 3, icon: '🎈', unit: '번' },
  'rc-rope': { kind: 'rope', title: '중간놀이 — 줄넘기', per: 3, icon: '➰', unit: '번' },
  'rc-statue': { kind: 'statue', title: '중간놀이 — 무궁화 꽃이 피었습니다', per: 1, icon: '🌺', unit: '번' },
  'rc-hop': { kind: 'hop', title: '중간놀이 — 사방치기', per: 5, icon: '🔢', unit: '칸' },
  'rc-bubble': { kind: 'bubble', title: '중간놀이 — 비눗방울', per: 4, icon: '🔵', unit: '개' },
  'rc-bag': { kind: 'bag', title: '중간놀이 — 콩주머니 던지기', per: 2, icon: '🧺', unit: '개' },
};
for (const [id, g] of Object.entries(RECESS_GAMES)) g.sub = LINES.ask[id];

const RECESS_KINDS = {
  ball: { start: 'startBall', update: 'updateBall', render: 'renderBall', down: 'hitBall' },
  rope: { start: 'startRope', update: 'updateRope', render: 'renderRope', down: 'jumpRope' },
  statue: { start: 'startStatue', update: 'updateStatue', render: 'renderStatue', down: 'holdWalk' },
  hop: { start: 'startHop', update: 'updateHop', render: 'renderHop', down: 'tapHop' },
  bubble: { start: 'startBubble', update: 'updateBubble', render: 'renderBubble', down: 'popBubble' },
  bag: { start: 'startBag', update: 'updateBag', render: 'renderBag', down: 'aimBag', move: 'dragBag', up: 'throwBag' },
};

/** 공 종류: r 반지름, g 떨어지는 빠르기, up 톡 쳤을 때 올라가는 빠르기 */
const RC_BALLS = {
  balloon: { r: 54, g: 150, up: 270 },
  beach: { r: 56, g: 340, up: 440 },
  soccer: { r: 42, g: 640, up: 640 },
  basket: { r: 46, g: 720, up: 660 },
  bouncy: { r: 34, g: 640, up: 750 },
};
const RC_ZONE_TOP = [290, 300, 310, 320, 330]; // 칠 수 있는 띠의 위쪽 끝 (단계가 오를수록 좁다)
const RC_ZONE_BOTTOM = 500;
const RC_SWEET = { y: 410, h: 30 }; // 딱 맞는 높이
const RC_WHIFF = 0.5; // 너무 일찍 눌러 헛손질하면 이만큼 다시 칠 수 없다 (초)
const RC_JUMP = 0.36; // 뛰어올라 치는 시간
const RC_MORPH = 4; // 이만큼 올릴 때마다 다른 공으로 변신

/** 사방치기 칸: 1·2·3 / 4·5 / 6 / 7·8 */
const HOP_CELLS = [[1, 0, 0], [2, 1, 0], [3, 2, 0], [4, 3, -1], [5, 3, 1], [6, 4, 0], [7, 5, -1], [8, 5, 1]].map(([n, c, r]) => ({ n, x: 300 + c * 150, y: 292 + r * 68, w: 120, h: 120 }));

const LessonRecess = {
  // ───────── 여섯 놀이가 같이 쓰는 것 ─────────
  beginRecess() {
    this.timeLeft = RECESS_TIME;
    this.count = 0;
    this.recessStars = 0;
    this.pops = [];
    this.hold = null;
    this.msg = LINES.ask[this.slot.game];
  },
  /** 시간이 다 되면 결과로 넘어가고 true */
  tickRecess(dt) {
    this.timeLeft -= dt;
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 0.7);
    if (this.timeLeft > 0) return false;
    this.finish(LINES.recess.end);
    return true;
  },
  recessPop(text, x, y, color = '#e8590c') {
    this.pops.push({ text, x: U.clamp(x, 110, 1170), y, t: 0, color });
  },
  recessScore(x, y, text) {
    this.count++;
    this.recessPop(text, x, y);
    if (this.count % this.game.per === 0 && this.recessStars < RC_MAX_STARS) {
      this.recessStars++;
      addPoint(x, y);
    } else Sfx.tone(480 + (this.count % 8) * 45, 0.12, 'triangle', 0.1);
  },
  recessMiss(line) {
    this.msg = line;
  },
  renderRecessHud() {
    for (const p of this.pops) D.text(p.text, p.x, p.y - 40 - p.t * 60, { size: 38, color: p.color, outline: '#ffffff' });
    D.rr(340, 100, 600, 34, 17, 'rgba(255,255,255,0.8)', '#2b2d42', 3);
    D.rr(344, 104, 592 * Math.max(0, this.timeLeft / RECESS_TIME), 26, 13, this.timeLeft < 8 ? '#ff6b6b' : '#51cf66');
    D.text(`⏱ ${Math.max(0, Math.ceil(this.timeLeft))}초`, 640, 160, { size: 30, color: '#2b2d42', outline: '#ffffff' });
    D.rr(960, 96, 200, 70, 35, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    D.text(`${this.game.icon} ${this.count}${this.game.unit}`, 1060, 132, { size: 32 });
  },

  // ───────── 공 띄우기 ─────────
  startBall() {
    this.beginRecess();
    this.air = [];
    this.tossT = [0.6]; // 선생님이 다음 공을 띄울 때까지 남은 시간 (공 하나에 하나씩)
    this.lastBall = null;
    this.teachT = 9;
    this.kidX = 640;
    this.kidAct = null; // { t, miss } 뛰어올라 치기 / 헛손질
    this.whiffT = 0;
  },
  /** 공을 칠 수 있는 높이 (공 가운데 y) */
  ballTop() {
    return RC_ZONE_TOP[Day.level(G.save.day) - 1];
  },
  /** 한꺼번에 떠 있는 공 수: 학기가 지날수록 는다 */
  ballCount() {
    const gone = RECESS_TIME - this.timeLeft;
    return [1, gone > 10 ? 2 : 1, 2, 2, gone > 10 ? 3 : 2][Day.level(G.save.day) - 1];
  },
  newBallKind() {
    const busy = this.air.map((b) => b.kind);
    const kinds = Object.keys(RC_BALLS).filter((k) => k !== this.lastBall && !busy.includes(k));
    this.lastBall = kinds[Math.floor(Math.random() * kinds.length)];
    return this.lastBall;
  },
  tossBall() {
    const kind = this.newBallKind();
    const { up, g } = RC_BALLS[kind];
    const fly = (2 * up) / g; // 다시 손 높이로 내려올 때까지 걸리는 시간
    this.air.push({ kind, x: 190, y: 400, vx: U.rand(300, 800) / fly, vy: -up, spin: 0, hits: 0, out: 0, squash: 0, color: Math.floor(Math.random() * 4) });
    this.teachT = 0;
    Sfx.tone(700, 0.15, 'sine', 0.07);
  },
  updateBall(dt) {
    if (this.tickRecess(dt)) return;
    this.teachT += dt;
    this.whiffT = Math.max(0, this.whiffT - dt);
    if (this.kidAct && (this.kidAct.t += dt) > RC_JUMP) this.kidAct = null;
    const low = this.lowBall();
    if (!this.kidAct) this.kidX = U.lerp(this.kidX, low ? U.clamp(low.x, 230, 1200) : 640, Math.min(1, dt * 9));
    this.tossT = this.tossT.map((t) => t - dt);
    if (this.tossT.some((t) => t <= 0)) {
      this.tossT = this.tossT.filter((t) => t > 0);
      this.tossBall();
    }
    while (this.air.filter((b) => !b.out).length + this.tossT.length < this.ballCount()) this.tossT.push(0.7);
    const k = dt * { 1: 0.8, 2: 0.95, 3: 1.1 }[this.diff];
    for (const b of this.air) {
      const { r, g } = RC_BALLS[b.kind];
      b.vy += g * k;
      b.x += b.vx * k;
      b.y += b.vy * k;
      b.spin += (b.vx / r) * k * 0.6;
      b.squash = Math.max(0, b.squash - dt);
      if (!b.out) {
        // 옆 벽과 천장에서는 되돌아온다
        if (b.x < r + 20 && b.vx < 0) b.vx = Math.abs(b.vx);
        if (b.x > W - r - 20 && b.vx > 0) b.vx = -Math.abs(b.vx);
        if (b.y < 180 && b.vy < 0) b.vy *= 0.5;
      }
      if (b.y > RC_FLOOR - r) {
        b.y = RC_FLOOR - r;
        b.vy *= -0.5;
        b.squash = 0.12;
        if (!b.out) {
          // 놓쳤다: 통통 굴러가고 선생님이 새 공을 띄운다
          b.vx = (b.x < W / 2 ? -1 : 1) * 260;
          Sfx.tone(200, 0.12, 'sine', 0.1);
          this.recessMiss(LINES.recess.drop);
        }
        b.out++;
      }
    }
    this.air = this.air.filter((b) => b.x > -80 && b.x < W + 80);
  },
  lowBall() {
    return this.air.filter((b) => !b.out && b.vy > 0).sort((a, b) => b.y - a.y)[0];
  },
  hitBall(p) {
    if (this.whiffT > 0) {
      this.whiffT = Math.max(this.whiffT, RC_WHIFF * 0.7); // 마구 누르면 계속 못 친다
      return;
    }
    let best = null;
    let bestD = Infinity;
    let early = null;
    for (const b of this.air) {
      const d = Math.hypot(p.x - b.x, p.y - b.y) - RC_BALLS[b.kind].r;
      if (b.out || d > 45) continue;
      if (b.y < this.ballTop()) early = b;
      // 막 올라가는 공을 연달아 누르는 것은 세지 않는다
      else if (d < bestD && b.vy > -RC_BALLS[b.kind].up * 0.45) {
        best = b;
        bestD = d;
      }
    }
    if (!best) {
      if (!early) return;
      // 아직 높다: 헛손질하고 잠깐 기다린다 (감점 없음)
      this.whiffT = RC_WHIFF;
      this.kidAct = { t: 0, miss: true };
      this.recessMiss(LINES.recess.early);
      this.recessPop('휙~', this.kidX, 400, '#868e96');
      Sfx.tone(260, 0.1, 'sine', 0.06);
      return;
    }
    const sweet = Math.abs(best.y - RC_SWEET.y) <= RC_SWEET.h;
    this.kidX = U.clamp(best.x, 90, 1200);
    this.kidAct = { t: 0, miss: false };
    best.hits++;
    let word = sweet ? '딱 맞았어!' : '톡!';
    if (best.hits % RC_MORPH === 0) {
      best.kind = this.newBallKind();
      word = '변신!';
    }
    const { up, r } = RC_BALLS[best.kind];
    best.vy = -up * (sweet ? 1.15 : U.rand(0.92, 1.03));
    best.y = Math.min(best.y, RC_FLOOR - r - 2);
    best.vx = U.clamp((best.x - p.x) * 3 + U.rand(-90, 90) + (W / 2 - best.x) * 0.12, -240, 240);
    best.squash = 0.12;
    this.msg = LINES.ask['rc-ball'];
    this.recessScore(best.x, best.y, word);
  },
  renderBall() {
    const toss = this.teachT < 0.5;
    drawTeacher2D(110, RC_FLOOR, toss ? 'hop' : null, toss ? 0.17 : this.t);
    const low = this.lowBall();
    // 칠 수 있는 띠: 공이 들어오면 진해진다
    const top = this.ballTop();
    const ready = this.air.some((b) => !b.out && b.vy > 0 && b.y >= top);
    D.rr(24, top, W - 48, RC_ZONE_BOTTOM - top, 24, ready ? 'rgba(255,224,102,0.42)' : 'rgba(255,255,255,0.28)');
    D.rr(24, RC_SWEET.y - RC_SWEET.h, W - 48, RC_SWEET.h * 2, 16, 'rgba(255,255,255,0.3)');
    ctx.save();
    ctx.setLineDash([22, 16]);
    D.rr(24, top, W - 48, RC_ZONE_BOTTOM - top, 24, null, ready ? '#f08c00' : '#ffffff', 5);
    ctx.restore();
    const act = this.kidAct;
    const jump = act ? Math.sin(Math.min(1, act.t / RC_JUMP) * Math.PI) * (act.miss ? 22 : 44) : 0;
    drawPlayKid(this.kidX, RC_FLOOR - jump, 0.8, { arms: act ? (act.miss ? 1.6 + act.t * 4 : 3) : 2.2, t: this.t, walk: !act && !!low, sad: !!act && act.miss, shadowY: jump });
    for (const b of this.air) {
      const { r } = RC_BALLS[b.kind];
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.ellipse(b.x, RC_FLOOR + 4, r * U.clamp(b.y / RC_FLOOR, 0.35, 1), 8, 0, 0, Math.PI * 2);
      ctx.fill();
      drawPlayBall(b, r);
      if (!b.out && b.vy > 0 && b.y >= top) D.circle(b.x, b.y, r + 8 + Math.sin(this.t * 16) * 3, null, '#f76707', 6); // 지금 쳐요
    }
    this.renderRecessHud();
  },

  // ───────── 줄넘기 ─────────
  startRope() {
    this.beginRecess();
    this.rope = { a: Math.PI, speed: 1, jump: -1, stop: 0, trick: null, did: false, bonus: 0 }; // trick: 하고 있는 동작 { kind, t }, did: 이번 바퀴에 했는지.
    // a: 0 = 발밑, π = 머리 위. jump: 뛴 뒤 지난 시간
  },
  ropePeriod() {
    return { 1: 1.9, 2: 1.6, 3: 1.35 }[this.diff];
  },
  updateRope(dt) {
    if (this.tickRecess(dt)) return;
    const r = this.rope;
    if (r.jump >= 0) {
      r.jump += dt;
      if (r.jump > ROPE_AIR) r.jump = -1;
    }
    if (r.trick && (r.trick.t += dt) >= ROPE_TRICK) {
      // 줄이 오기 전에 다 했다 → 보너스
      r.trick = null;
      this.msg = LINES.recess.trick;
      if (r.bonus < ROPE_BONUS) {
        r.bonus++;
        this.recessPop('멋져요! +1', 640, 250, '#9c36b5');
        addPoint(640, 300);
      } else this.recessPop('멋져요!', 640, 250, '#9c36b5');
    }
    if (r.stop > 0) {
      // 줄에 걸림: 잠깐 쉬고 머리 위에서 다시 돈다
      r.stop -= dt;
      if (r.stop <= 0) r.a = Math.PI;
      return;
    }
    const before = r.a;
    r.a += ((Math.PI * 2) / this.ropePeriod()) * r.speed * dt;
    if (before < Math.PI * 2 && r.a >= Math.PI * 2) {
      r.a -= Math.PI * 2;
      r.did = false;
      r.trick = null;
      if (r.jump >= 0) {
        this.msg = LINES.ask['rc-rope'];
        this.recessScore(640, 330, `${this.count + 1}번!`);
        if (this.count % 5 === 0) {
          r.speed = U.rand(0.85, 1.2);
          this.recessPop(r.speed > 1 ? '빠르게!' : '천천히!', 640, 270, '#1971c2');
        }
      } else {
        r.stop = 1.1;
        Sfx.tone(260, 0.15, 'triangle', 0.08);
        this.recessMiss(LINES.recess.tangle);
      }
    }
  },
  /** 줄이 한 바퀴 도는 사이에 하는 동작: spin 빙글 돌기, touch 땅 짚기. 안 해도 괜찮다 */
  ropeTrick(kind) {
    const r = this.rope;
    if (r.jump >= 0 || r.stop > 0 || r.trick || r.did) return;
    r.trick = { kind, t: 0 };
    r.did = true;
    Sfx.tone(kind === 'spin' ? 760 : 340, 0.16, 'sine', 0.08);
  },
  jumpRope() {
    const r = this.rope;
    if (r.jump >= 0 || r.stop > 0 || r.trick) return;
    r.jump = 0;
    Sfx.tone(420, 0.1, 'triangle', 0.07);
  },
  /** 지금 뛰면 되는 때 (줄이 발밑에 오기 조금 전) */
  ropeSoon() {
    const left = ((Math.PI * 2 - this.rope.a) / (Math.PI * 2)) * (this.ropePeriod() / this.rope.speed);
    return this.rope.stop <= 0 && this.rope.jump < 0 && left < 0.45;
  },
  renderRope() {
    const r = this.rope;
    const high = r.jump >= 0 ? Math.sin((r.jump / ROPE_AIR) * Math.PI) * 90 : 0;
    const wave = r.stop > 0 ? 0.95 : Math.cos(r.a);
    const rope = () => {
      ctx.strokeStyle = '#e8590c';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(306, 450);
      ctx.bezierCurveTo(460, 450 + wave * 172, 820, 450 + wave * 172, 974, 450);
      ctx.stroke();
    };
    const front = r.a < Math.PI; // 내려온 뒤에는 앞으로 올라간다
    drawTeacher2D(250, RC_FLOOR, null, this.t);
    drawPlayKid(1030, RC_FLOOR, 1, { t: this.t, arms: 1.7, look: { hair: 'bob', hairColor: '#7a4a2a', top: 'vest', bottom: 'jeans' } });
    if (!front) rope();
    const k = r.trick ? r.trick.t / ROPE_TRICK : 0;
    const spin = r.trick && r.trick.kind === 'spin' ? Math.cos(k * Math.PI * 2) : 1;
    const low = r.trick && r.trick.kind === 'touch' ? Math.sin(k * Math.PI) : 0;
    ctx.save();
    ctx.translate(640, RC_FLOOR - high);
    ctx.scale(Math.max(0.12, Math.abs(spin)), 1 - low * 0.32);
    drawPlayKid(0, 0, 1.05, { t: this.t, arms: high ? 2.4 : r.trick ? 1.3 : 0.5, sad: r.stop > 0, shadowY: high, back: spin < 0, reach: low });
    ctx.restore();
    if (front) rope();
    if (this.ropeSoon()) D.text('지금!', 640, 262, { size: 64, color: '#e8590c', outline: '#ffffff' });
    const can = r.jump < 0 && r.stop <= 0 && !r.trick && !r.did;
    [['spin', '🌀 빙글 돌기'], ['touch', '✋ 땅 짚기']].forEach(([id, label], i) => D.button({ id: 'trick-' + id, x: 872 + i * 196, y: 612, w: 188, h: 96, label, size: 27, fill: can ? '#eebefa' : '#e9ecef', onTap: () => this.ropeTrick(id) }));
    this.renderRecessHud();
  },

  // ───────── 무궁화 꽃이 피었습니다 ─────────
  startStatue() {
    this.beginRecess();
    this.st = { mode: 'ready', t: 0, dur: 2.4, x: STATUE_START, moved: 0, caught: false, step: 0 };
  },
  startChant() {
    const s = this.st;
    // 빠를 때도 느릴 때도 있다
    Object.assign(s, { mode: 'chant', t: 0, dur: U.rand(...{ 1: [2.6, 3.8], 2: [2.1, 3.6], 3: [1.7, 3.4] }[this.diff]), moved: 0, caught: false });
    this.msg = LINES.ask['rc-statue'];
    Voice.speak(LINES.recess.chant);
    if (Speech.audio) Speech.audio.playbackRate = U.clamp(CHANT_LEN / s.dur, 0.6, 1.4);
  },
  updateStatue(dt) {
    if (this.tickRecess(dt)) return;
    const s = this.st;
    s.t += dt;
    const walking = this.hold != null && !s.caught && s.mode !== 'tag' && s.mode !== 'ready';
    if (walking) {
      s.x = Math.min(STATUE_GOAL, s.x + 125 * dt);
      s.step += dt;
      s.moved += dt;
    }
    if (s.mode === 'ready') {
      if (s.t >= s.dur) this.startChant();
    } else if (s.mode === 'chant') {
      if (s.x >= STATUE_GOAL) {
        // 술래까지 왔다
        Object.assign(s, { mode: 'tag', t: 0 });
        this.msg = LINES.recess.tag;
        this.recessScore(s.x, 380, '톡!');
      } else if (s.t >= s.dur) Object.assign(s, { mode: 'look', t: 0 });
    } else if (s.mode === 'look') {
      const grace = { 1: 0.6, 2: 0.5, 3: 0.4 }[this.diff];
      if (walking && s.t > grace) {
        s.caught = true;
        this.shake = 0.35;
        Sfx.tone(240, 0.2, 'triangle', 0.08);
        this.recessPop('어이쿠!', s.x, 380, '#1971c2');
        this.recessMiss(LINES.recess.moved);
      }
      if (s.t >= grace + 1) {
        if (!s.caught && s.moved > 0.25) this.recessScore(s.x, 380, '멈추기 성공!');
        this.startChant();
      }
    } else if (s.t > 1.8) {
      s.x = STATUE_START;
      this.startChant();
    }
  },
  holdWalk(p) {
    if (this.hold == null) this.hold = p.id;
  },
  renderStatue() {
    const s = this.st;
    const look = s.mode === 'look' || s.mode === 'tag';
    // 나무와 술래. 노래할 때는 나무를 보고(뒷모습) 있다
    // (큰 이모지는 그리는 데 오래 걸려 도형으로 그린다)
    D.rr(1112, 440, 56, 138, 10, '#8d5524', '#5c3d2e', 4);
    for (const [x, y, r] of [[1066, 400, 66], [1210, 400, 70], [1140, 330, 92], [1140, 420, 70]]) D.circle(x, y, r, '#51a351');
    for (const [x, y] of [[1100, 320], [1175, 355], [1215, 420], [1130, 270]]) D.circle(x, y, 13, '#f783ac');
    drawTeacher2D(1040, RC_FLOOR, s.mode === 'tag' ? 'smile' : null, this.t);
    if (!look) {
      D.circle(1040, RC_FLOOR - 172, 45, '#5c3d2e');
      D.rr(1006, RC_FLOOR - 182, 68, 40, 16, '#5c3d2e');
    }
    const going = this.hold != null && !s.caught && (s.mode === 'chant' || s.mode === 'look');
    drawPlayKid(s.x + (this.shake > 0 ? Math.sin(this.shake * 50) * 8 : 0), RC_FLOOR, 1, { t: s.step * 1.4, walk: going, arms: s.mode === 'tag' ? 2.8 : 0.5, sad: s.caught });
    if (s.mode === 'chant') {
      // 노래가 한 글자씩 나온다
      const text = LINES.recess.chant;
      const n = Math.ceil(text.length * U.clamp(s.t / s.dur, 0, 1));
      D.rr(330, 200, 620, 84, 42, 'rgba(255,255,255,0.94)', '#e64980', 4);
      D.text(text.slice(0, n), 640, 244, { size: 46, color: '#c2255c' });
    } else if (s.mode === 'look') D.text(s.caught ? '앗!' : '👀 멈춰!', 640, 244, { size: 70, color: '#e03131', outline: '#ffffff' });
    // 어디를 눌러도 되지만, 눌러야 하는 것을 보여 준다
    const on = this.hold != null;
    D.rr(1010, 612 + (on ? 4 : 0), 250, 92, 28, on ? '#06d6a0' : '#ffffff', '#2b2d42', 4);
    D.text(on ? '걷는 중!' : '👣 꾹 눌러요', 1135, 660 + (on ? 4 : 0), { size: 34, color: on ? '#ffffff' : '#2b2d42' });
    this.renderRecessHud();
  },

  // ───────── 사방치기 ─────────
  startHop() {
    this.beginRecess();
    this.hopRound = 0;
    this.lastStone = 0;
    this.newHop();
  },
  newHop() {
    const back = Day.level(G.save.day) >= 4 && this.hopRound % 2 === 1; // 8 → 1로 돌아오는 판
    let stone;
    do stone = 1 + Math.floor(Math.random() * 8);
    while (stone === this.lastStone);
    this.lastStone = stone;
    const order = HOP_CELLS.map((c) => c.n).filter((n) => n !== stone);
    if (back) order.reverse();
    this.hop = { stone, order, i: 0, back, at: null, t: 9, clear: 0 };
    this.wrongStreak = 0;
    this.hopRound++;
  },
  updateHop(dt) {
    if (this.tickRecess(dt)) return;
    const h = this.hop;
    h.t += dt;
    if (h.clear > 0) {
      h.clear -= dt;
      if (h.clear <= 0) this.newHop();
    }
  },
  tapHop(p) {
    const h = this.hop;
    const c = HOP_CELLS.find((x) => U.inRect(p, x));
    if (!c || h.clear > 0 || c.n === h.at) return;
    if (c.n !== h.order[h.i]) {
      this.shake = 0.35;
      this.shakeI = c.n;
      this.wrongStreak++;
      Sfx.bad();
      if (this.wrongStreak >= 2) this.msg = LINES.recess.hint;
      else this.msg = c.n === h.stone ? LINES.recess.stone : LINES.ask['rc-hop'];
      return;
    }
    h.at = c.n;
    h.i++;
    h.t = 0;
    this.wrongStreak = 0;
    this.msg = LINES.ask['rc-hop'];
    const done = h.i >= h.order.length;
    if (done) h.clear = 0.9;
    this.recessScore(c.x + 60, c.y, done ? '한 바퀴 성공!' : '폴짝!');
  },
  renderHop() {
    const h = this.hop;
    const next = h.order[h.i];
    D.rr(270, 196, 930, 326, 24, '#e9c98f', '#b08d57', 4);
    D.text(h.back ? '8 → 1 거꾸로!' : '1 → 8 차례로!', 460, 236, { size: 32, color: '#7f5539' });
    for (const c of HOP_CELLS) {
      const passed = h.order.indexOf(c.n) >= 0 && h.order.indexOf(c.n) < h.i;
      const sx = this.shake > 0 && this.shakeI === c.n ? Math.sin(this.shake * 50) * 8 : 0;
      const flash = c.n === next && this.wrongStreak >= 2 && Math.sin(this.t * 10) > -0.3;
      D.rr(c.x + sx, c.y, c.w, c.h, 14, flash ? '#ffe066' : passed ? '#b2f2bb' : '#fffdf7', flash ? '#f59f00' : '#ffffff', 7);
      D.text(String(c.n), c.x + sx + 60, c.y + 64, { size: 68, color: c.n === h.stone ? '#ced4da' : '#1d3557' });
      if (c.n === h.stone) {
        const x = c.x + sx + 60;
        const y = c.y + 60;
        poly([[x - 36, y + 22], [x - 28, y - 14], [x - 4, y - 28], [x + 26, y - 18], [x + 38, y + 12], [x + 22, y + 28], [x - 22, y + 30]], '#adb5bd', '#495057', 5);
        D.circle(x - 8, y - 8, 7, '#dee2e6');
      }
    }
    // 칸 사이를 폴짝 뛰어다닌다
    const pos = (n) => {
      const c = HOP_CELLS.find((x) => x.n === n);
      return c ? { x: c.x + 60, y: c.y + 96 } : h.back ? { x: 1215, y: 420 } : { x: 215, y: 420 };
    };
    const to = pos(h.at);
    const from = pos(h.i > 1 ? h.order[h.i - 2] : null);
    const k = Math.min(1, h.t / 0.25);
    drawPlayKid(U.lerp(from.x, to.x, k), U.lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * 50, 0.62, { t: this.t, arms: k < 1 ? 2.6 : 0.5 });
    drawTeacher2D(120, RC_FLOOR, h.clear > 0 ? 'hop' : null, this.t);
    this.renderRecessHud();
  },

  // ───────── 비눗방울 ─────────
  startBubble() {
    this.beginRecess();
    this.bubbles = [];
    this.spawnT = 0.3;
    this.blowT = 9;
  },
  updateBubble(dt) {
    if (this.tickRecess(dt)) return;
    this.spawnT -= dt;
    this.blowT += dt;
    if (this.spawnT <= 0 && this.bubbles.length < 9) {
      this.spawnT = { 1: 0.85, 2: 0.7, 3: 0.55 }[this.diff];
      this.blowT = 0;
      const r = U.rand(38, 80);
      const inside = Math.random() < 0.35 ? ['🦋', '🐠', '⭐', '🌸', '🍓', '🐝'][Math.floor(Math.random() * 6)] : null;
      this.bubbles.push({ x: 215, y: 440, r, vx: U.rand(110, 420), vy: U.rand(-90, 20), t: Math.random() * 6, inside, big: r > 58 });
    }
    const speed = { 1: 55, 2: 75, 3: 95 }[this.diff];
    for (const b of this.bubbles) {
      b.t += dt;
      b.vx += (Math.sin(b.t * 1.3) * 40 - b.vx) * dt * 0.7; // 불어 낸 힘이 줄고 살랑살랑 흔들린다
      b.vy += (-speed * (62 / b.r) - b.vy) * dt * 0.8; // 작은 방울이 더 빨리 오른다
      b.x = U.clamp(b.x + b.vx * dt, b.r, W - b.r);
      b.y += b.vy * dt;
    }
    this.bubbles = this.bubbles.filter((b) => b.y > 100 - b.r);
  },
  popBubble(p) {
    // 겹쳐 있으면 위에 그린 것부터
    const b = [...this.bubbles].reverse().find((x) => Math.hypot(p.x - x.x, p.y - x.y) <= x.r + 14);
    if (!b) return;
    this.bubbles.splice(this.bubbles.indexOf(b), 1);
    if (b.big) for (const s of [-1, 1]) this.bubbles.push({ x: b.x + s * 40, y: b.y, r: b.r * 0.55, vx: s * 150, vy: -60, t: Math.random() * 6, inside: null, big: false });
    this.recessScore(b.x, b.y, b.inside ? `${b.inside} 퐁!` : '퐁!');
  },
  renderBubble() {
    drawTeacher2D(110, RC_FLOOR, this.blowT < 0.35 ? 'smile' : null, this.t);
    ctx.strokeStyle = '#1971c2';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(158, 465);
    ctx.lineTo(182, 442);
    ctx.stroke();
    D.circle(196, 430, 17, null, '#1971c2', 6);
    drawPlayKid(640, RC_FLOOR, 0.9, { t: this.t, arms: 2.4 + Math.sin(this.t * 4) * 0.3 });
    for (const b of this.bubbles) {
      const r = b.r * (1 + Math.sin(b.t * 5) * 0.03);
      const g = ctx.createRadialGradient(b.x - r * 0.3, b.y - r * 0.35, r * 0.1, b.x, b.y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.55, 'rgba(208,235,255,0.35)');
      g.addColorStop(0.85, 'rgba(229,153,247,0.45)');
      g.addColorStop(1, 'rgba(116,192,252,0.75)');
      D.circle(b.x, b.y, r, g, 'rgba(255,255,255,0.95)', 4);
      if (b.inside) D.emoji(b.inside, b.x, b.y + 3, r);
      D.circle(b.x - r * 0.38, b.y - r * 0.42, r * 0.13, 'rgba(255,255,255,0.95)');
    }
    this.renderRecessHud();
  },

  // ───────── 콩주머니 던지기 ─────────
  startBag() {
    this.beginRecess();
    const w = { 1: 170, 2: 140, 3: 110 }[this.diff];
    const v = { 1: 60, 2: 95, 3: 130 }[this.diff];
    // 멀리 있을수록 작고 느리다
    this.baskets = [
      { x: 420, y: 250, w: w * 0.8, v: v * 0.8, color: '#74c0fc', in: 0 },
      { x: 860, y: 335, w: w * 0.9, v: -v, color: '#ffa94d', in: 0 },
      { x: 540, y: 425, w, v: v * 1.25, color: '#f783ac', in: 0 },
    ];
    this.bag = { color: 0, fly: null, t: 0 };
    this.aim = null;
  },
  updateBag(dt) {
    if (this.tickRecess(dt)) return;
    for (const b of this.baskets) {
      b.x += b.v * dt;
      if ((b.x < 260 && b.v < 0) || (b.x > 1080 && b.v > 0)) b.v *= -1;
      b.in = Math.max(0, b.in - dt);
    }
    const g = this.bag;
    g.t += dt;
    if (!g.fly || (g.fly.t += dt) < BAG_FLY) return;
    const { x, y } = g.fly;
    this.bag = { color: (g.color + 1) % 4, fly: null, t: 0 };
    const hit = this.baskets.find((b) => Math.abs(x - b.x) <= b.w / 2 + 24 && Math.abs(y - b.y) <= 48);
    if (hit) {
      hit.in = 0.4;
      this.recessScore(hit.x, hit.y, '쏙!');
    } else {
      this.recessPop('통!', x, y, '#1971c2');
      Sfx.tone(220, 0.1, 'sine', 0.08);
    }
  },
  aimBag(p) {
    if (this.hold != null || this.bag.fly) return;
    this.hold = p.id;
    this.aim = { x: p.x, y: p.y };
  },
  dragBag(p) {
    if (this.aim && p.id === this.hold) this.aim = { x: p.x, y: p.y };
  },
  throwBag(p) {
    if (!this.aim || p.id !== this.hold) return;
    this.aim = null;
    if (p.y > BAG_HOME.y - 70) return; // 주머니 근처에서 놓으면 던지지 않는다
    this.bag.fly = { x: U.clamp(p.x, 40, 1240), y: Math.max(200, p.y), t: 0 };
    Sfx.tone(560, 0.1, 'triangle', 0.07);
  },
  renderBag() {
    for (const b of this.baskets) {
      const s = b.in > 0 ? Math.sin(b.in * 30) * 5 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 64, b.w * 0.48, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      poly([[b.x - b.w / 2, b.y], [b.x + b.w / 2, b.y], [b.x + b.w * 0.36, b.y + 64 + s], [b.x - b.w * 0.36, b.y + 64 + s]], b.color, '#2b2d42', 4);
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.w / 2, 17, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#5c3d2e';
      ctx.fill();
      ctx.strokeStyle = '#2b2d42';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    drawTeacher2D(120, RC_FLOOR, this.baskets.some((b) => b.in > 0) ? 'hop' : null, this.t);
    drawPlayKid(BAG_HOME.x - 80, RC_FLOOR + 14, 0.8, { t: this.t, arms: this.bag.fly ? 2.6 : 1 });
    if (this.aim && this.aim.y < BAG_HOME.y - 70) {
      // 날아갈 길
      ctx.setLineDash([12, 14]);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(BAG_HOME.x, BAG_HOME.y);
      ctx.quadraticCurveTo((BAG_HOME.x + this.aim.x) / 2, Math.min(BAG_HOME.y, this.aim.y) - 110, this.aim.x, this.aim.y);
      ctx.stroke();
      ctx.setLineDash([]);
      D.circle(this.aim.x, this.aim.y, 32, null, '#e03131', 6);
    }
    const g = this.bag;
    const k = g.fly ? Math.min(1, g.fly.t / BAG_FLY) : 0;
    const x = g.fly ? U.lerp(BAG_HOME.x, g.fly.x, k) : BAG_HOME.x;
    const y = g.fly ? U.lerp(BAG_HOME.y, g.fly.y, k) - Math.sin(k * Math.PI) * 90 : BAG_HOME.y;
    const s = (1 - k * 0.35) * Math.min(1, 0.4 + g.t * 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k * 7);
    ctx.scale(s, s);
    D.rr(-34, -34, 68, 68, 20, ['#ff6b6b', '#ffd43b', '#51cf66', '#845ef7'][g.color], '#2b2d42', 4);
    ctx.setLineDash([6, 6]);
    D.rr(-24, -24, 48, 48, 12, null, '#ffffff', 3);
    ctx.setLineDash([]);
    ctx.restore();
    this.renderRecessHud();
  },
};
const ROPE_AIR = 0.62; // 한 번 뛰어 떠 있는 시간(초)
const ROPE_TRICK = 0.5; // 줄넘기 동작 하나 (초)
const ROPE_BONUS = 5; // 동작으로 받는 점수는 여기까지
const STATUE_START = 220;
const STATUE_GOAL = 940; // 여기까지 가면 술래를 톡
const CHANT_LEN = 2.2; // 미리 만든 노래 음성의 길이(초)
const BAG_HOME = { x: 640, y: 545 };
const BAG_FLY = 0.45;

// ───────── 그림 ─────────
/** 공 다섯 가지 */
function drawPlayBall(b, r) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.squash > 0) ctx.scale(1.14, 0.86);
  if (b.kind === 'balloon') {
    // 풍선은 돌지 않고 끈이 흔들린다
    const color = ['#ff6b6b', '#4dabf7', '#ffd43b', '#b197fc'][b.color];
    ctx.strokeStyle = '#868e96';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.quadraticCurveTo(Math.sin(b.y / 30) * 14, r + 22, 0, r + 44);
    ctx.stroke();
    poly([[-9, r + 8], [9, r + 8], [0, r - 6]], color, '#2b2d42', 3);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.88, r, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 4;
    ctx.stroke();
    D.circle(-r * 0.3, -r * 0.4, r * 0.16, 'rgba(255,255,255,0.8)');
  } else {
    ctx.rotate(b.spin);
    if (b.kind === 'beach') {
      ['#ff6b6b', '#ffffff', '#4dabf7', '#ffffff', '#ffd43b', '#ffffff'].forEach((c, i) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      });
      D.circle(0, 0, r, null, '#2b2d42', 4);
      D.circle(0, 0, r * 0.18, '#ffffff', '#2b2d42', 3);
    } else if (b.kind === 'bouncy') {
      D.circle(0, 0, r, ['#f06595', '#20c997', '#fd7e14', '#7950f2'][b.color], '#2b2d42', 4);
      D.emoji('⭐', 0, 2, r * 1.1);
    } else D.emoji(b.kind === 'soccer' ? '⚽' : '🏀', 0, 3, r * 2);
  }
  ctx.restore();
}

/** 중간놀이 속 아이: 내가 고른 머리·옷 색으로 그린 2D 그림. 기준은 발바닥 가운데, s=1이면 키 약 170 */
function drawPlayKid(x, fy, s, { t = 0, walk = false, arms = 0.5, sad = false, shadowY = 0, back = false, reach = 0, look = G.save.avatar.look } = {}) {
  const top = Wardrobe.colorOf(look, 'top');
  const bottom = Wardrobe.item('top', look.top).long ? top : Wardrobe.colorOf(look, 'bottom');
  const hair = look.hairColor;
  const step = walk ? Math.sin(t * 11) * 9 : 0;
  ctx.save();
  ctx.translate(x, fy);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 2 + shadowY / s, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (look.hair === 'long' || look.hair === 'half') D.rr(-34, -146, 68, 74, 22, hair);
  if (look.hair === 'braids') for (const k of [-1, 1]) D.rr(k * 32 - 8, -130, 16, 58, 8, hair);
  if (look.hair === 'ponytail') D.rr(18, -150, 24, 62, 12, hair);
  if (look.hair === 'curly') for (const k of [-1, 1]) for (let i = 0; i < 3; i++) D.circle(k * 30, -152 + i * 17, 13, hair);
  // 다리·신발
  for (const k of [-1, 1]) {
    const lift = Math.max(0, k * step);
    D.rr(k * 11 - 7, -52 - lift, 14, 46, 6, SKIN);
    D.rr(k * 11 - 10, -10 - lift, 20, 12, 6, '#ffffff', '#4361ee', 2);
  }
  if (Wardrobe.item('top', look.top).long || ['skirt', 'check', 'tutu'].includes(look.bottom)) poly([[-26, -78], [26, -78], [38, -40], [-38, -40]], bottom, null);
  else D.rr(-24, -70, 48, 28, 8, bottom);
  // 팔: 0 = 아래, π = 위
  ctx.lineCap = 'round';
  for (const k of [-1, 1]) {
    const hx = U.lerp(k * (24 + Math.sin(arms) * 34), k * 36, reach);
    const hy = U.lerp(-98 + Math.cos(arms) * 38, -6, reach); // reach 1 = 땅을 짚음
    ctx.strokeStyle = top;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(k * 24, -98);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    D.circle(hx, hy, 8, SKIN);
  }
  D.rr(-28, -110, 56, 52, 16, top, 'rgba(0,0,0,0.12)', 2);
  // 머리
  if (look.hair === 'pigtails') for (const k of [-1, 1]) D.circle(k * 38, -132, 13, hair);
  if (look.hair === 'bun') D.circle(0, -182, 15, hair);
  if (look.hair === 'buns') for (const k of [-1, 1]) D.circle(k * 26, -174, 13, hair);
  D.circle(0, -140, 36, hair);
  if (back) {
    D.circle(0, -134, 33, hair); // 뒤통수
    ctx.restore();
    return;
  }
  D.circle(0, -134, 31, SKIN);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -140, 34, Math.PI, 0);
  ctx.quadraticCurveTo(0, -154, -34, -140);
  ctx.fill();
  for (const k of [-1, 1]) {
    D.circle(k * 11, -132, 4, '#2b2d42');
    D.circle(k * 19, -122, 5, 'rgba(255,120,150,0.45)');
  }
  ctx.strokeStyle = '#2b2d42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (sad) ctx.arc(0, -115, 5, 0, Math.PI * 2);
  else ctx.arc(0, -124, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();
}
