'use strict';
/*
 * PIANO (피아노 학원, 2D): 노래 고르기(menu) → 단계 고르기 → 치기(play) → 결과(result), 자유 연주(free).
 *  1 반짝이는 건반 → 2 계이름 → 3 오선 악보 → 4 박자(아무 건반이나 때맞춰) → 5 왼손 화음 + 오른손 가락
 * 건반과 화음은 버튼이 아니라 onDown에서 바로 소리 낸다(누르는 순간, 여러 손가락). 틀려도 벌칙은 없다.
 * 「우리 집 노래」는 건반을 눌러 가락을 넣은 뒤(record, save.mySong) 다른 노래처럼 다섯 단계로 연습한다.
 * save.piano = { 노래 id: 마친 단계 비트 }
 */
const KEYBOARD = { x: 20, y: 396, w: 1240, h: 314 };
const SCORE = { x: 196, y: 106, w: 1068, h: 276 };
const PADS = { C: { name: '도미솔', notes: [48, 52, 55], color: '#ffa8a8' }, F: { name: '파라도', notes: [53, 57, 60], color: '#a5d8ff' }, G: { name: '솔시레', notes: [43, 47, 50], color: '#b2f2bb' } };
const NOTE_NAMES = { 0: '도', 2: '레', 4: '미', 5: '파', 7: '솔', 9: '라', 11: '시' };
const NOTE_COLORS = { 0: '#ff6b6b', 2: '#ff922b', 4: '#fcc419', 5: '#51cf66', 7: '#339af0', 9: '#5c7cfa', 11: '#cc5de8' };
const WHITES = [0, 2, 4, 5, 7, 9, 11];
const ROW_N = 8; // 악보 한 줄에 보이는 음
const RHYTHM = { lead: 3, window: 0.3, speed: 190, hit: 330 }; // 박자: 시작 전 박 수, 맞는 시간 차(초), 음표 빠르기(px/초), 동그라미 x

const PianoSound = {
  /** 피아노 비슷한 소리: 배음 셋, 빨리 커졌다가 천천히 작아진다 */
  play(m, vol = 0.16) {
    const ac = Sfx.ac;
    if (!ac) return;
    const t0 = ac.currentTime;
    const f = 440 * 2 ** ((m - 69) / 12);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * 0.35, t0 + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + 1.5);
    g.connect(ac.destination);
    for (const [k, v, type] of [[1, 1, 'triangle'], [2, 0.35, 'sine'], [3, 0.12, 'sine']]) {
      const o = ac.createOscillator();
      const og = ac.createGain();
      o.type = type;
      o.frequency.value = f * k;
      og.gain.value = v;
      o.connect(og).connect(g);
      o.start(t0);
      o.stop(t0 + 1.55);
    }
  },
};

Scenes.PIANO = {
  pausable: true,
  enter(arg = {}) {
    this.from = arg.from;
    Academy.visit('piano');
    this.t = 0;
    this.held = new Map(); // 손가락 → 누르고 있는 건반
    this.lit = {}; // 건반 → 눌린 빛이 남은 시간
    this.sparks = [];
    this.menu(LINES.academy.pianoHello);
    Guide.first('piano', () => {});
  },
  guideId: () => 'piano',
  menu(msg) {
    this.mode = 'menu';
    this.pick = null;
    this.demo = null;
    this.msg = msg;
    this.held.clear();
  },
  say(text) {
    this.msg = text;
  },
  onPause() {
    this.held.clear();
    this.demo = null;
  },
  stepsOf: (id) => G.save.piano[id] || 0,

  /** 관리자 모드의 「넘기기」 */
  adminSkip() {
    if (this.mode === 'play') {
      this.endT = 0;
      this.hits = this.notes.length;
      this.finish();
    } else if (this.mode === 'record') this.menu(LINES.academy.pianoHello);
    else Academy.leave('piano', this.from);
  },

  // ───────── 우리 집 노래 넣기 ─────────
  record() {
    Sfx.tap();
    this.mode = 'record';
    this.pick = null;
    this.demo = null;
    this.draft = (this.draft || G.save.mySong).map((n) => [...n]);
    this.song = { beat: 0.5 };
    this.say(LINES.academy.ownAsk);
  },
  recordKey(m, k) {
    PianoSound.play(m);
    this.glow(m);
    if (!WHITES.includes(m % 12)) return this.say(LINES.academy.ownWhite);
    if (this.draft.length >= OWN_MAX) return this.say(LINES.academy.ownFull);
    this.draft.push([m, 1]);
    this.sparks.push({ x: k.x + k.w / 2, t: 0, m });
    return this.say(LINES.academy.ownAsk);
  },
  recordDone() {
    const sv = G.save;
    if (JSON.stringify(sv.mySong) !== JSON.stringify(this.draft)) {
      sv.mySong = this.draft;
      delete sv.piano.own; // 노래가 바뀌면 단계도 처음부터
      Store.persist();
    }
    this.draft = null;
    Sfx.good();
    this.menu(LINES.academy.ownDone);
    this.pick = ownSong(sv.mySong);
  },

  // ───────── 시작과 끝 ─────────
  start(song, step) {
    this.mode = 'play';
    this.song = song;
    this.step = step;
    this.notes = parseSong(song);
    this.i = 0;
    this.miss = 0; // 지금 음에서 틀린 횟수
    this.got = { note: false, chord: false };
    this.demo = null;
    this.beat = song.beat * (step === 4 ? 1.3 : 1);
    this.clock = -RHYTHM.lead * this.beat - 1.2; // 박자 단계의 시간(초)
    this.hits = 0;
    this.judge = null;
    for (const n of this.notes) n.state = null;
    this.say(PIANO_STEPS[step - 1].ask);
  },
  free() {
    this.mode = 'free';
    this.played = 0;
    this.last = null;
    this.demo = null;
    this.say(LINES.academy.pianoFree);
  },
  finish() {
    const half = this.mode === 'play' && this.step === 4 && this.hits < this.notes.length / 2;
    const free = this.mode === 'free';
    if (!free && !half) {
      G.save.piano[this.song.id] = this.stepsOf(this.song.id) | (1 << (this.step - 1));
      Store.persist();
    }
    this.result = { free, half, fresh: Academy.finish('piano') };
    this.mode = 'result';
    this.held.clear();
    Sfx.good();
    this.say(half ? LINES.academy.pianoAgain : free ? LINES.academy.pianoFreeDone : LINES.academy.pianoDone);
  },

  // ───────── 건반 ─────────
  /** 지금 화면의 건반 [{ m, x, y, w, h, black }] (검은건반이 뒤쪽) */
  keys() {
    let lo = 60;
    let hi = 84;
    let area = KEYBOARD;
    if (this.mode === 'play' && this.step === 5) {
      // 왼쪽은 화음 판, 건반은 이 노래에 나오는 곳만 크게
      lo = Math.min(...this.notes.map((n) => n.m));
      hi = Math.max(...this.notes.map((n) => n.m), lo + 12);
      area = { ...KEYBOARD, x: 330, w: 930 };
    }
    const white = [];
    for (let m = lo; m <= hi; m++) if (WHITES.includes(m % 12)) white.push(m);
    const w = area.w / white.length;
    const out = white.map((m, i) => ({ m, x: area.x + i * w, y: area.y, w, h: area.h }));
    white.forEach((m, i) => {
      if (i < white.length - 1 && white[i + 1] - m === 2) out.push({ m: m + 1, x: area.x + (i + 1) * w - w * 0.3, y: area.y, w: w * 0.6, h: area.h * 0.58, black: true });
    });
    return out;
  },
  padRects: () => Object.entries(PADS).map(([id, P], i) => ({ id, P, x: 20, y: KEYBOARD.y + i * 106, w: 290, h: 98 })),
  onDown(p) {
    if (!['play', 'free', 'record'].includes(this.mode)) return;
    if (this.mode === 'play' && this.step === 5) {
      const pad = this.padRects().find((r) => U.inRect(p, r));
      if (pad) {
        this.pressChord(pad.id);
        return;
      }
    }
    const k = this.keys().reverse().find((r) => U.inRect(p, r));
    if (!k) return;
    this.held.set(p.id, k.m);
    this.press(k.m, k);
  },
  /** 자유 연주에서는 미끄러뜨려 칠 수 있다 */
  onMove(p) {
    if (this.mode !== 'free' || !this.held.has(p.id)) return;
    const k = this.keys().reverse().find((r) => U.inRect(p, r));
    if (!k || k.m === this.held.get(p.id)) return;
    this.held.set(p.id, k.m);
    this.press(k.m, k);
  },
  onUp(p) {
    this.held.delete(p.id);
  },
  glow(m) {
    this.lit[m] = 0.35;
  },
  press(m, k) {
    if (this.demo) this.demo = null;
    if (this.mode === 'record') {
      this.recordKey(m, k);
      return;
    }
    if (this.mode === 'free') {
      this.played++;
      this.last = m;
      PianoSound.play(m);
      this.glow(m);
      this.sparks.push({ x: k.x + k.w / 2, t: 0, m });
      return;
    }
    if (this.step === 4) {
      this.tapBeat(m);
      return;
    }
    PianoSound.play(m);
    this.glow(m);
    const cur = this.notes[this.i];
    if (!cur) return;
    if (m === cur.m) {
      this.got.note = true;
      this.sparks.push({ x: k.x + k.w / 2, t: 0, m });
      this.next();
    } else if (!this.got.note) {
      this.miss++;
      const far = (m - cur.m) % 12 === 0;
      this.msg = far ? (cur.m > m ? LINES.academy.higher : LINES.academy.lower) : this.miss > 1 ? LINES.academy.glowKey : LINES.academy.tryAgain;
    }
  },
  pressChord(id) {
    this.demo = null;
    for (const m of PADS[id].notes) PianoSound.play(m, 0.09);
    this.lit[id] = 0.35;
    const cur = this.notes[this.i];
    if (!cur || !cur.ch || this.got.chord) return;
    if (cur.ch === id) {
      this.got.chord = true;
      this.next();
    } else this.miss++;
  },
  /** 눌러야 할 것을 다 눌렀으면 다음 음으로 */
  next() {
    const cur = this.notes[this.i];
    if (!this.got.note || (this.step === 5 && cur.ch && !this.got.chord)) return;
    this.i++;
    this.miss = 0;
    this.got = { note: false, chord: false };
    this.msg = PIANO_STEPS[this.step - 1].ask;
    if (this.i >= this.notes.length) this.endT = 0.9;
  },
  /** 박자: 때가 맞으면 그 음이 울린다 (건반은 아무거나) */
  tapBeat(m) {
    const n = this.notes.find((x) => !x.state && Math.abs(x.at * this.beat - this.clock) <= RHYTHM.window);
    if (!n) {
      PianoSound.play(m, 0.04);
      this.judge = { text: '조금 기다려요', t: 0.6, ok: false };
      return;
    }
    n.state = 'hit';
    this.hits++;
    PianoSound.play(n.m);
    this.glow(n.m);
    this.judge = { text: '딱!', t: 0.5, ok: true };
  },

  // ───────── 시간 ─────────
  update(dt) {
    this.t += dt;
    for (const k in this.lit) this.lit[k] = Math.max(0, this.lit[k] - dt);
    for (const s of this.sparks) s.t += dt;
    this.sparks = this.sparks.filter((s) => s.t < 0.9);
    if (this.judge && (this.judge.t -= dt) <= 0) this.judge = null;
    if (this.mode !== 'play' && !(this.mode === 'record' && this.demo)) return;
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) this.finish();
      return;
    }
    if (this.demo) {
      const d = this.demo;
      d.t += dt;
      while (d.i < this.notes.length && this.notes[d.i].at * this.song.beat <= d.t) {
        const n = this.notes[d.i++];
        PianoSound.play(n.m);
        this.glow(n.m);
        if (this.step === 5 && n.ch) {
          for (const m of PADS[n.ch].notes) PianoSound.play(m, 0.07);
          this.lit[n.ch] = 0.35;
        }
      }
      if (d.i >= this.notes.length) this.demo = null;
      return;
    }
    if (this.step === 4) {
      const before = Math.floor(this.clock / this.beat);
      this.clock += dt;
      if (Math.floor(this.clock / this.beat) !== before && this.clock < this.notes[this.notes.length - 1].at * this.beat) Sfx.tone(1100, 0.04, 'square', 0.02);
      for (const n of this.notes) if (!n.state && this.clock - n.at * this.beat > RHYTHM.window) n.state = 'miss';
      if (this.notes.every((n) => n.state)) this.endT = 0.9;
    }
  },

  // ───────── 그리기 ─────────
  render() {
    fillScreen('#e5dbff');
    Academy.title('piano', this.mode === 'play' || (this.mode === 'result' && !this.result.free) ? this.song.name : null);
    if (this.mode === 'menu') this.renderMenu();
    else {
      this.renderScore();
      this.renderKeys();
      for (const s of this.sparks) D.text('♪', s.x + Math.sin(s.t * 8) * 10, KEYBOARD.y - 10 - s.t * 90, { size: 44, color: NOTE_COLORS[s.m % 12] || '#495057', outline: '#ffffff' });
      if (this.mode === 'result') this.renderResult();
    }
  },
  renderMenu() {
    const own = ownSong(G.save.mySong);
    [...SONGS, own || { id: 'own', name: '우리 집 노래', icon: '🏠', empty: true }].forEach((s, i) => {
      const done = this.stepsOf(s.id);
      D.button({
        id: 'song-' + s.id, x: 20 + (i % 5) * 249, y: 108 + Math.floor(i / 5) * 126, w: 240, h: 116, fill: s.id === 'own' ? '#e5f9ee' : done === 31 ? '#fff3bf' : '#ffffff',
        draw: (x, y) => {
          D.emoji(s.icon, x + 38, y + 58, 50);
          D.text(s.name, x + 150, y + 40, { size: s.name.length > 6 ? 23 : 28 });
          if (s.empty) D.text('+ 노래 넣기', x + 150, y + 84, { size: 24, color: '#2b8a3e' });
          else for (let k = 0; k < 5; k++) D.circle(x + 92 + k * 29, y + 84, 11, done & (1 << k) ? '#fcc419' : '#f1f3f5', done & (1 << k) ? '#e67700' : '#ced4da', 3);
        },
        onTap: () => {
          if (s.empty) return this.record();
          Sfx.tap();
          this.pick = s;
          this.say(s.name);
        },
      });
    });
    D.button({
      id: 'piano-free', x: 20, y: 490, w: 1236, h: 104, fill: '#d0bfff',
      draw: (x, y) => D.text('🎹 마음대로 치기', x + 618, y + 54, { size: 42 }),
      onTap: () => this.free(),
    });
    D.msgBar(this.msg, 20, 740);
    D.button({ id: 'academy-leave', x: 1000, y: 612, w: 256, h: 96, label: '나가기', size: 38, fill: '#ff9f1c', color: '#ffffff', onTap: () => Academy.leave('piano', this.from) });
    if (this.pick) this.renderSteps();
  },
  renderSteps() {
    const s = this.pick;
    const done = this.stepsOf(s.id);
    const next = PIANO_STEPS.findIndex((_, k) => !(done & (1 << k)));
    fillScreen('rgba(20, 24, 40, 0.55)');
    D.blocker();
    D.rr(60, 130, 1160, 440, 36, '#fffdf7', '#2b2d42', 4);
    D.text(`${s.icon} ${s.name}`, 640, 184, { size: 44 });
    PIANO_STEPS.forEach((st, k) => {
      const ok = done & (1 << k);
      D.button({
        id: 'step-' + (k + 1), x: 82 + k * 226, y: 230, w: 212, h: 210, fill: ok ? '#d3f9d8' : k === next ? '#ffe066' : '#ffffff', stroke: k === next ? '#e8590c' : null,
        draw: (x, y) => {
          D.text(`${k + 1}단계`, x + 106, y + 32, { size: 28, color: '#868e96' });
          if (st.icon === '도') D.text('도', x + 106, y + 100, { size: 64, color: NOTE_COLORS[0] });
          else D.emoji(st.icon, x + 106, y + 100, 72);
          D.text(st.name, x + 106, y + 168, { size: 32 });
          if (ok) D.emoji('✅', x + 184, y + 30, 32);
        },
        onTap: () => this.start(s, k + 1),
      });
    });
    if (s.id === 'own') D.button({ id: 'own-edit', x: 820, y: 460, w: 280, h: 92, label: '노래 고치기', size: 34, fill: '#e5f9ee', onTap: () => this.record() });
    D.button({ id: 'step-close', x: 500, y: 460, w: 280, h: 92, label: '다른 노래', size: 36, onTap: () => { Sfx.tap(); this.pick = null; } });
  },
  renderRecord() {
    const d = this.draft;
    D.button({ id: 'own-done', x: 20, y: 250, w: 160, h: 132, fill: '#06d6a0', disabled: d.length < OWN_MIN, draw: (x, y) => { D.text('다', x + 80, y + 46, { size: 32, color: '#ffffff' }); D.text('넣었어요', x + 80, y + 88, { size: 32, color: '#ffffff' }); }, onTap: () => this.recordDone() });
    D.text(this.msg, 700, 138, { size: 30, color: '#495057' });
    D.text(`${d.length} / ${OWN_MAX}`, 1200, 138, { size: 26, color: '#868e96' });
    // 마지막 음 열 개 (들어 볼 때는 울리는 음 둘레)
    const end = this.demo ? U.clamp(this.demo.i + 4, Math.min(10, d.length), d.length) : d.length;
    const from = Math.max(0, end - 10);
    d.slice(from, end).forEach(([m, len], j) => {
      const at = from + j;
      const on = this.demo ? at === this.demo.i - 1 : at === d.length - 1;
      const x = 262 + j * 104;
      D.circle(x, 212, on ? 42 : 36, NOTE_COLORS[m % 12], on ? '#2b2d42' : '#ffffff', on ? 5 : 3);
      D.text(NOTE_NAMES[m % 12], x, 214, { size: on ? 40 : 34, color: '#ffffff' });
      if (m >= 72) D.circle(x, 212 - (on ? 52 : 46), 6, '#2b2d42');
      D.rr(x - 20 * len, 264, 40 * len, 10, 5, NOTE_COLORS[m % 12]);
    });
    if (!d.length) D.emoji('🎵', 730, 214, 90);
    const last = d[d.length - 1];
    OWN_LENGTHS.forEach(([v, name, mark], k) => D.button({ id: 'own-len-' + k, x: 214 + k * 138, y: 290, w: 130, h: 80, fill: last && last[1] === v ? '#ffe066' : '#ffffff', disabled: !last, label: `${mark} ${name}`, size: 28, onTap: () => { Sfx.tap(); last[1] = v; } }));
    D.button({ id: 'own-back', x: 646, y: 290, w: 190, h: 80, label: '하나 지우기', size: 28, disabled: !last, onTap: () => { Sfx.tap(); d.pop(); this.demo = null; } });
    D.button({ id: 'own-clear', x: 844, y: 290, w: 190, h: 80, label: '처음부터', size: 28, disabled: !last, onTap: () => { Sfx.tap(); d.length = 0; this.demo = null; } });
    D.button({ id: 'own-play', x: 1042, y: 290, w: 204, h: 80, label: '🎧 들어 보기', size: 28, disabled: !last, fill: this.demo ? '#ffe066' : '#ffffff', onTap: () => { this.notes = rawNotes(d); this.demo = this.demo ? null : { i: 0, t: -0.3 }; } });
  },
  renderScore() {
    const back = this.mode === 'free' ? '그만' : '노래';
    D.button({ id: 'piano-back', x: 20, y: 106, w: 160, h: 132, draw: (x, y) => { D.text('◀', x + 80, y + 48, { size: 44 }); D.text(back, x + 80, y + 100, { size: 30 }); }, onTap: () => this.menu(LINES.academy.pianoHello) });
    D.rr(SCORE.x, SCORE.y, SCORE.w, SCORE.h, 24, '#fffdf7', '#2b2d42', 3);
    if (this.mode === 'record') return this.renderRecord();
    if (this.mode === 'free') {
      D.button({ id: 'piano-finish', x: 20, y: 250, w: 160, h: 132, fill: '#06d6a0', disabled: this.played < 8, draw: (x, y) => { D.text('다', x + 80, y + 46, { size: 32, color: '#ffffff' }); D.text('쳤어요!', x + 80, y + 88, { size: 32, color: '#ffffff' }); }, onTap: () => this.finish() });
      D.text(this.msg, 730, 146, { size: 30, color: '#495057' });
      if (this.last != null) {
        const name = NOTE_NAMES[this.last % 12];
        D.circle(730, 272, 84, NOTE_COLORS[this.last % 12] || '#495057', '#2b2d42', 4);
        D.text(name || '♯', 730, 276, { size: 84, color: '#ffffff' });
      } else D.emoji('🎵', 730, 272, 120);
      return;
    }
    if (this.step !== 4) D.button({ id: 'piano-demo', x: 20, y: 250, w: 160, h: 132, fill: this.demo ? '#ffe066' : '#ffffff', draw: (x, y) => { D.emoji('🎧', x + 80, y + 48, 52); D.text('들어 보기', x + 80, y + 102, { size: 27 }); }, onTap: () => { Voice.stop(); this.demo = this.demo ? null : { i: 0, t: -0.3 }; } });
    else D.rr(20, 250, 160, 132, 22, '#fffdf7', '#2b2d42', 3), D.text('딱!', 100, 288, { size: 34, color: '#e8590c' }), D.text(`${this.hits} / ${this.notes.length}`, 100, 340, { size: 34 });
    D.text(this.msg, 730, 138, { size: 30, color: '#495057' });
    if (this.step === 4) this.renderTrack();
    else this.renderRow();
    // 어디까지 쳤는지
    const k = (this.step === 4 ? this.notes.filter((n) => n.state).length : this.i) / this.notes.length;
    D.rr(SCORE.x + 30, 358, SCORE.w - 60, 12, 6, '#e9ecef');
    if (k > 0) D.rr(SCORE.x + 30, 358, Math.max(12, (SCORE.w - 60) * k), 12, 6, '#845ef7');
  },
  /** 지금 줄의 음 8개: 계이름 카드 또는 오선 */
  renderRow() {
    const cur = this.demo ? Math.max(0, this.demo.i - 1) : Math.min(this.i, this.notes.length - 1);
    const from = Math.floor(cur / ROW_N) * ROW_N;
    const list = this.notes.slice(from, from + ROW_N);
    const staff = this.step === 3;
    const x0 = staff ? SCORE.x + 190 : SCORE.x + 76;
    const gap = (SCORE.x + SCORE.w - 70 - x0) / (ROW_N - 1);
    if (staff) drawStaff(SCORE.x + 26, 296, SCORE.w - 52);
    list.forEach((n, j) => {
      const at = from + j;
      const x = x0 + j * gap;
      const on = at === cur;
      const past = at < cur;
      if (staff) {
        if (on) D.rr(x - 44, 166, 88, 184, 18, '#fff3bf', '#fcc419', 4);
        if (on) drawStaff(x - 42, 296, 84, false);
        drawStaffNote(x, 296, n, past ? '#adb5bd' : on ? '#e8590c' : '#2b2d42');
        return;
      }
      const bob = on ? Math.sin(this.t * 6) * 5 : 0;
      ctx.globalAlpha = past ? 0.35 : 1;
      D.circle(x, 236 + bob, on ? 54 : 44, NOTE_COLORS[n.m % 12], on ? '#2b2d42' : '#ffffff', on ? 6 : 3);
      D.text(NOTE_NAMES[n.m % 12], x, 239 + bob, { size: on ? 52 : 42, color: '#ffffff' });
      if (n.m >= 72) D.circle(x, 236 + bob - (on ? 70 : 58), 7, '#2b2d42'); // 높은 음은 위에 점
      // 길게 내는 음
      if (n.d >= 2) D.rr(x - 30, 308, 60, 12, 6, NOTE_COLORS[n.m % 12]);
      if (this.step === 5 && n.ch) {
        D.rr(x - 48, 324, 96, 28, 14, PADS[n.ch].color, '#2b2d42', 2);
        D.text(PADS[n.ch].name, x, 339, { size: 21 });
      }
      ctx.globalAlpha = 1;
    });
  },
  /** 박자: 음표가 왼쪽 동그라미로 흘러온다 */
  renderTrack() {
    const y = 250;
    ctx.save();
    D.path(SCORE.x + 4, SCORE.y + 50, SCORE.w - 8, SCORE.h - 76, 10);
    ctx.clip();
    D.rr(SCORE.x + 20, y - 46, SCORE.w - 40, 92, 46, '#f3f0ff');
    const pulse = 1 - ((((this.clock / this.beat) % 1) + 1) % 1);
    D.circle(RHYTHM.hit, y, 54 + pulse * 6, '#fff3bf', '#e8590c', 7);
    for (const n of this.notes) {
      const x = RHYTHM.hit + (n.at * this.beat - this.clock) * RHYTHM.speed;
      if (x < SCORE.x - 60 || x > SCORE.x + SCORE.w + 60 || n.state === 'hit') continue;
      ctx.globalAlpha = n.state === 'miss' ? 0.3 : 1;
      D.circle(x, y, 38, NOTE_COLORS[n.m % 12], '#2b2d42', 3);
      D.text('♪', x, y + 2, { size: 44, color: '#ffffff' });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (this.judge) D.text(this.judge.text, RHYTHM.hit + (this.judge.ok ? 0 : 40), 182, { size: this.judge.ok ? 46 : 28, color: this.judge.ok ? '#e8590c' : '#868e96', outline: '#ffffff' });
    if (this.clock < 0) D.text(this.clock > -this.beat * 3 ? String(Math.min(3, Math.ceil(-this.clock / this.beat))) : '준비', 730, 250, { size: 84, color: '#5f3dc4', outline: '#ffffff' });
  },
  renderKeys() {
    const held = new Set(this.held.values());
    const cur = this.mode === 'play' && !this.demo && this.step !== 4 ? this.notes[this.i] : null;
    const show = cur && (this.step === 1 || this.step === 5 || this.miss >= 2); // 반짝임으로 알려 줄지
    const blink = Math.sin(this.t * 8) > -0.4;
    const keyOn = show && !this.got.note ? cur.m : null;
    for (const k of this.keys()) {
      const on = held.has(k.m) || this.lit[k.m] > 0;
      const hint = k.m === keyOn && blink;
      const c = NOTE_COLORS[k.m % 12];
      if (k.black) {
        D.rr(k.x, k.y, k.w, k.h, 8, on ? '#868e96' : '#2b2d42', '#000000', 2);
        continue;
      }
      D.rr(k.x + 1, k.y + (on ? 5 : 0), k.w - 2, k.h - 6, 12, on ? c : hint ? '#ffe066' : '#ffffff', hint ? '#e8590c' : '#2b2d42', hint ? 7 : 3);
      D.text(NOTE_NAMES[k.m % 12], k.x + k.w / 2, k.y + k.h - 42, { size: Math.min(34, k.w * 0.42), color: on ? '#ffffff' : c });
      if (k.m >= 72) D.circle(k.x + k.w / 2, k.y + k.h - 74, 4, on ? '#ffffff' : c);
    }
    const to = keyOn && this.keys().find((k) => k.m === keyOn);
    if (to) D.emoji('👇', to.x + to.w / 2, to.y + to.h * 0.68 + Math.sin(this.t * 8) * 5, 46); // 검은건반보다 앞에
    if (this.step !== 5 || this.mode === 'free') return;
    if (this.mode === 'result' && this.result.free) return;
    for (const r of this.padRects()) {
      const hint = show && cur.ch === r.id && !this.got.chord && blink;
      const on = this.lit[r.id] > 0;
      D.rr(r.x, r.y + (on ? 4 : 0), r.w, r.h, 22, on ? '#ffffff' : hint ? '#ffe066' : r.P.color, hint ? '#e8590c' : '#2b2d42', hint ? 7 : 3);
      D.text(r.P.name, r.x + r.w / 2, r.y + r.h / 2 + 2, { size: 42 });
    }
  },
  renderResult() {
    const { free, half, fresh } = this.result;
    fillScreen('rgba(20, 24, 40, 0.5)');
    D.blocker();
    D.rr(290, 130, 700, 440, 36, '#fffdf7', '#2b2d42', 4);
    D.emoji(half ? '🥁' : '🎉', 640, 204, 92);
    D.text(free ? '멋진 연주였어요!' : half ? `딱! ${this.hits}번. 한 번 더 해 볼까요?` : `${this.song.name} ${this.step}단계 끝!`, 640, 302, { size: 44 });
    D.text(fresh ? `오늘 학원 포인트 +${POINTS.academy}` : '오늘 포인트는 이미 받았어요', 640, 366, { size: 28, color: fresh ? '#d9480f' : '#868e96' });
    const again = { id: 'piano-again', label: '다시', fill: '#ffffff', color: '#2b2d42', go: () => (free ? this.free() : this.start(this.song, this.step)) };
    const list = { id: 'piano-list', label: '노래 고르기', fill: '#ff9f1c', color: '#ffffff', go: () => this.menu(LINES.academy.pianoHello) };
    const more = { id: 'piano-next', label: '다음 단계', fill: '#06d6a0', color: '#ffffff', go: () => this.start(this.song, this.step + 1) };
    const row = free || half || this.step === 5 ? [again, list] : [again, list, more];
    const w = (640 - (row.length - 1) * 16) / row.length;
    row.forEach((b, i) => D.button({ id: b.id, x: 320 + i * (w + 16), y: 440, w, h: 100, label: b.label, size: 34, fill: b.fill, color: b.color, onTap: () => { Sfx.tap(); b.go(); } }));
  },
};

// ───────── 오선 악보 ─────────
const STAFF_GAP = 22;
/** 오선. y = 맨 아랫줄(미) */
function drawStaff(x, y, w, clef = true) {
  ctx.strokeStyle = '#495057';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(x, y - i * STAFF_GAP);
    ctx.lineTo(x + w, y - i * STAFF_GAP);
  }
  ctx.stroke();
  if (!clef) return;
  // 높은음자리표: 둘째 줄(솔)을 감고 위로 올라갔다가 아래로 내려온다
  const g = y - STAFF_GAP;
  const u = STAFF_GAP;
  const cx = x + 58;
  ctx.strokeStyle = '#2b2d42';
  ctx.lineWidth = 6;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + u * 0.1, g + u * 0.45);
  ctx.bezierCurveTo(cx - u * 0.8, g + u * 0.3, cx - u * 0.5, g - u * 0.75, cx + u * 0.2, g - u * 0.7);
  ctx.bezierCurveTo(cx + u * 1.3, g - u * 0.6, cx + u * 1.2, g + u, cx + u * 0.1, g + u);
  ctx.bezierCurveTo(cx - u * 1.6, g + u, cx - u * 1.7, g - u * 0.9, cx - u * 0.5, g - u * 1.9);
  ctx.bezierCurveTo(cx + u * 0.5, g - u * 2.7, cx + u * 0.9, g - u * 3.4, cx + u * 0.5, g - u * 4.1);
  ctx.bezierCurveTo(cx - u * 0.1, g - u * 4.2, cx - u * 0.4, g - u * 3.2, cx - u * 0.2, g - u * 2.4);
  ctx.lineTo(cx + u * 0.5, g + u * 1.7);
  ctx.bezierCurveTo(cx + u * 0.5, g + u * 2.4, cx - u * 0.5, g + u * 2.4, cx - u * 0.5, g + u * 1.8);
  ctx.stroke();
}
/** 음표 하나 (박 길이에 맞는 모양) */
function drawStaffNote(x, y, n, color) {
  const line = Math.floor((n.m - 60) / 12) * 7 + WHITES.indexOf(n.m % 12) - 2; // 아랫줄 미에서 몇 칸 위인지
  const ny = y - (line * STAFF_GAP) / 2;
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  if (line <= -2) {
    ctx.beginPath();
    ctx.moveTo(x - 24, y + STAFF_GAP);
    ctx.lineTo(x + 24, y + STAFF_GAP);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x, ny);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  if (n.d < 2) ctx.fill();
  ctx.stroke();
  ctx.restore();
  const up = line < 4;
  const sx = x + (up ? 13 : -13);
  const ey = ny + (up ? -62 : 62);
  if (n.d < 4) {
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, ny);
    ctx.lineTo(sx, ey);
    if (n.d < 1) ctx.quadraticCurveTo(sx + 20, ey + (up ? 18 : -18), sx + 14, ey + (up ? 36 : -36));
    ctx.stroke();
  }
  if (n.d === 1.5 || n.d === 3 || n.d === 6) D.circle(x + 26, ny - 6, 4, color);
}
