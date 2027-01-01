'use strict';
/*
 * 쓰기 칸 (plan.md v1.17 「손으로 써서 답하기」): LESSON의 quiz 가운데 q.write가 있는 문제.
 * 왼쪽 칠판에 문제, 오른쪽에 쓰는 칸. 손가락(마우스)으로 쓰고 「다 썼어요」를 누르면 Ink.judge가 알아본다.
 *  - 알아볼 수 없으면 틀린 것으로 치지 않는다. 두 번 맞지 않으면(tries) 흐린 답과 쓰는 순서를 보여 준다.
 *  - 획의 좌표는 칸 높이를 1로 한 값(칸 가운데의 정사각형 기준)으로 둔다.
 */
const PAD_AREA = { x: 650, y: 92, w: 436, h: 404 };
const PAD_COLORS = { digit: '#1864ab', shape: '#d9480f', hangul: '#5f3dc4' };

const LessonWrite = {
  makePad(q) {
    const { rows, faint } = q.write;
    const one = rows.length === 1;
    const cells = [];
    rows.forEach((row, r) => {
      const n = row.cells.length;
      const wide = row.cells[0].kind !== 'digit';
      const h = one ? (wide || n === 1 ? PAD_AREA.h - 4 : 300) : 192;
      const w = one ? (wide ? h : n === 1 ? 300 : row.unit ? 166 : 206) : 170;
      const gap = 12;
      const unitW = row.unit ? 76 : 0;
      const x0 = PAD_AREA.x + (PAD_AREA.w - n * w - (n - 1) * gap - unitW) / 2;
      const y = one ? PAD_AREA.y + (PAD_AREA.h - h) / 2 : PAD_AREA.y + r * (h + 16);
      row.cells.forEach((c, i) => cells.push({ ...c, x: x0 + i * (w + gap), y, w, h, strokes: [], ok: false, unit: i === n - 1 ? row.unit : null, unitX: x0 + n * (w + gap) + 24 }));
    });
    return { cells, faint, tries: 0, last: 0, t: 0, pen: null, solvedAt: 0 };
  },
  /** 지금 이 칸에 흐리게 보여 줄 부분: 'all' | ['cho', 'jung'] | null */
  faintOf(c) {
    if (c.ok || this.solved) return null;
    return this.pad.tries >= 2 ? 'all' : this.pad.faint || null;
  },

  // ───────── 쓰기 ─────────
  padUpdate(dt) {
    if (this.pad) this.pad.t += dt;
  },
  padPoint: (c, p) => [(U.clamp(p.x, c.x + 4, c.x + c.w - 4) - c.x - c.w / 2) / c.h + 0.5, (U.clamp(p.y, c.y + 4, c.y + c.h - 4) - c.y) / c.h],
  padDown(p) {
    const pad = this.pad;
    if (!pad || this.solved || pad.pen) return;
    const i = pad.cells.findIndex((c) => !c.ok && p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h);
    if (i < 0) return;
    const c = pad.cells[i];
    const pts = [this.padPoint(c, p)];
    c.strokes.push(pts);
    pad.last = i;
    pad.pen = { id: p.id, c, pts };
  },
  padMove(p) {
    const pen = this.pad && this.pad.pen;
    if (!pen || pen.id !== p.id) return;
    const q = this.padPoint(pen.c, p);
    const l = pen.pts[pen.pts.length - 1];
    if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.008) pen.pts.push(q);
  },
  padUp(p) {
    if (this.pad && this.pad.pen && this.pad.pen.id === p.id) this.pad.pen = null;
  },
  wipe() {
    const c = this.pad.cells[this.pad.last];
    if (!c.ok) c.strokes = [];
    this.pad.pen = null;
    this.pad.t = 0;
    Sfx.tap();
  },
  /** 「다 썼어요」: 맞은 칸은 그대로 두고, 아닌 칸만 지운다 */
  submitWriting() {
    const pad = this.pad;
    if (this.solved) return;
    pad.pen = null;
    const left = pad.cells.filter((c) => !c.ok);
    if (left.some((c) => !c.strokes.some((s) => s.length > 1))) {
      Sfx.tap();
      this.msg = LINES.write.empty;
      this.sayOnce(this.msg);
      return;
    }
    const got = left.map((c) => [c, Ink.judge(c.strokes, c, { trace: this.faintOf(c) === 'all' })]);
    const wrote = pad.cells.map((c) => {
      const r = (got.find(([x]) => x === c) || [])[1];
      return r && r.other ? r.other : c.text;
    });
    got.forEach(([c, r]) => { if (r.ok) c.ok = true; });
    const miss = got.filter(([, r]) => !r.ok);
    if (!miss.length) {
      pad.t = 0;
      this.correct(868, 290);
      return;
    }
    pad.tries++;
    pad.t = 0;
    miss.forEach(([c]) => { c.strokes = []; });
    pad.last = pad.cells.indexOf(miss[0][0]);
    if (miss.every(([, r]) => r.other)) {
      this.wrong(0, LINES.write.follow, LINES.write.wrong, this.wroteText(wrote));
      return;
    }
    // 알아볼 수 없거나 뒤집힌 글씨: 틀린 것으로 치지 않는다
    Sfx.tap();
    this.msg = miss.some(([, r]) => r.mirror) ? LINES.write.mirror : pad.tries >= 2 ? LINES.write.follow : LINES.write.again;
    this.sayOnce(this.msg);
  },
  /** 쓴 답을 부모님 화면에 남길 글로 */
  wroteText(texts) {
    const q = this.quiz[this.qi];
    if (q.write.line) return q.write.line.replace(WRITE_BLANK, texts[0]);
    if (SHAPES[texts[0]]) return shapeLabel(texts[0]);
    let i = 0;
    return q.write.rows.map((r) => r.cells.map(() => texts[i++]).join('') + (r.unit || '')).join(' ');
  },

  // ───────── 그리기 ─────────
  renderWrite(q) {
    this.renderWriteBoard(q);
    for (const c of this.pad.cells) this.renderCell(c);
    if (!this.solved) {
      D.button({ id: 'write-wipe', x: 650, y: 506, w: 176, h: 96, label: '🧽 지우기', size: 32, onTap: () => this.wipe() });
      D.button({ id: 'write-done', x: 842, y: 506, w: 244, h: 96, label: '다 썼어요!', size: 38, fill: '#ff9f1c', color: '#ffffff', onTap: () => this.submitWriting() });
    }
  },
  /** 칸 하나: 점선 십자, 흐린 글자와 쓰는 순서, 쓴 획 */
  renderCell(c) {
    const shake = this.shake > 0 && !c.ok ? Math.sin(this.shake * 50) * 8 : 0;
    const x = c.x + shake;
    D.rr(x, c.y + 6, c.w, c.h, 24, 'rgba(0,0,0,0.2)');
    D.rr(x, c.y, c.w, c.h, 24, c.ok ? '#ebfbee' : '#fffdf7', c.ok ? '#2b8a3e' : '#2b2d42', 4);
    if (c.unit) D.text(c.unit, c.unitX, c.y + c.h / 2, { size: 56, color: '#ffffff' });
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#dee2e6';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(x + c.w / 2, c.y + 12);
    ctx.lineTo(x + c.w / 2, c.y + c.h - 12);
    ctx.moveTo(x + 12, c.y + c.h / 2);
    ctx.lineTo(x + c.w - 12, c.y + c.h / 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const at = ([u, v]) => [x + c.w / 2 + (u - 0.5) * c.h, c.y + v * c.h];
    const line = (pts, color, w) => {
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p)));
      if (pts.length === 1) ctx.lineTo(at(pts[0])[0] + 0.1, at(pts[0])[1]);
      ctx.stroke();
    };
    if (!this.solved && !c.strokes.length && !this.faintOf(c)) D.text(c.kind === 'shape' ? '여기에 그려요' : '여기에 써요', x + c.w / 2, c.y + c.h - 34, { size: 24, color: '#adb5bd' });
    const thick = Math.max(10, c.h * 0.045);
    const faint = this.faintOf(c);
    const model = (faint || this.solved) && Ink.model(c).filter((m) => faint !== this.pad.faint || !Array.isArray(faint) || faint.includes(m.part));
    if (faint) for (const m of model) line(m.pts, '#ced4da', thick * 1.5);
    for (const s of c.strokes) line(s, this.solved ? 'rgba(43, 138, 62, 0.28)' : c.ok ? '#2b8a3e' : PAD_COLORS[c.kind], thick);
    if (model && (this.solved || !c.strokes.length)) this.drawOrder(model, line, at, thick, this.solved);
    ctx.restore();
  },
  /** 쓰는 순서: 획을 차례로 그린다. 맞힌 뒤에는 한 번, 흐린 글자 위에서는 되풀이한다 */
  drawOrder(model, line, at, thick, once) {
    const speed = 1.5; // 1초에 가는 길이
    const pause = 0.25;
    const lens = model.map((m) => m.pts.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - m.pts[i][0], p[1] - m.pts[i][1]), 0));
    const total = lens.reduce((n, l) => n + l / speed + pause, 0);
    let t = this.pad.t - 0.4;
    if (!once) t %= total + 1.4;
    model.forEach((m, i) => {
      const go = U.clamp(t * speed, 0, lens[i]);
      if (t >= 0) {
        const pts = [m.pts[0]];
        let left = go;
        for (let k = 1; k < m.pts.length && left > 0; k++) {
          const [[x0, y0], [x1, y1]] = [m.pts[k - 1], m.pts[k]];
          const d = Math.hypot(x1 - x0, y1 - y0) || 1e-6;
          const f = Math.min(1, left / d);
          pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]);
          left -= d;
        }
        line(pts, once ? '#2b8a3e' : '#ff9f1c', thick * 0.8);
        if (go < lens[i]) D.circle(...at(pts[pts.length - 1]), thick * 0.9, '#e8590c');
      }
      t -= lens[i] / speed + pause;
    });
    if (model.length > 1) {
      model.forEach((m, i) => {
        // 시작하는 곳이 겹치는 획(ㅁ의 1·2번)은 번호를 비켜 놓는다
        const same = model.slice(0, i).filter((o) => Math.hypot(o.pts[0][0] - m.pts[0][0], o.pts[0][1] - m.pts[0][1]) < 0.06).length;
        const [px, py] = at(m.pts[0]);
        D.circle(px + same * 26 - 4, py - 4, 13, '#ffffff', '#e8590c', 2);
        D.text(String(i + 1), px + same * 26 - 4, py - 3, { size: 18, color: '#e8590c' });
      });
    }
  },

  /** 왼쪽 칠판 (x 212~636): 문제 */
  renderWriteBoard(q) {
    const cx = 424;
    const b = q.board;
    const white = '#ffffff';
    if (!b) {
      if (q.type === 'dictation') {
        D.button({ id: 'dict-listen', x: 222, y: 126, w: 198, h: 96, label: '🔊 듣기', size: 32, fill: '#ffd166', onTap: () => this.dictate() });
        D.button({ id: 'dict-slow', x: 432, y: 126, w: 198, h: 96, label: '🐢 천천히', size: 32, fill: '#b2f2bb', onTap: () => this.dictate(true) });
      } else {
        D.rr(cx - 95, 118, 190, 150, 24, white, '#2b2d42', 4);
        D.emoji(q.pic, cx, 196, 105);
        if (q.write.sub) D.text(q.write.sub, cx, 292, { size: 25, color: white });
      }
      const short = q.write.line.length <= 6;
      this.blankText(q.write.line, cx, short ? 346 : q.type === 'dictation' ? 310 : 336, 400, short ? 62 : 42, this.solved ? q.write.rows[0].cells[0].text : null);
      return;
    }
    if (b.kind === 'expr') {
      const text = b.text.replace('?', this.solved ? q.options[q.answer] : '?');
      let size = 92;
      ctx.font = D.font(size);
      while (ctx.measureText(text).width > 396) ctx.font = D.font((size -= 2));
      D.text(text, cx, 236, { size, color: white });
    } else if (b.kind === 'story') {
      D.rr(cx - 65, 116, 130, 122, 22, white, '#2b2d42', 4);
      D.emoji(b.pic, cx, 180, 84);
      this.wrapText(b.text, cx, 318, 400, 31, white);
    } else if (b.kind === 'clock') {
      drawClock(cx, 246, 124, b.h, b.m);
    } else if (b.kind === 'object') {
      D.rr(cx - 110, 122, 220, 190, 26, white, '#2b2d42', 4);
      D.emoji(b.pic, cx, 220, 125);
      D.text(b.name, cx, 350, { size: 36, color: white });
    } else if (b.kind === 'shapes') {
      for (const it of b.items) drawShape(it.s, 240 + (it.x - 276) * 0.53, 176 + (it.y - 155) * 1.05, 24);
    } else if (b.kind === 'pattern') {
      // 오른쪽 칸이 커서 한 줄에 4개씩 놓는다
      const ans = this.solved ? q.write.rows[0].cells[0].text : null;
      const per = b.seq.length > 6 ? 4 : 3;
      b.seq.forEach((s, i) => {
        const x = cx + ((i % per) - (per - 1) / 2) * 100;
        const y = 186 + Math.floor(i / per) * 120;
        if (!s) D.rr(x - 42, y - 42, 84, 84, 18, 'rgba(255,255,255,0.25)', white, 3);
        if (s || ans) drawShape(s || ans, x, y, 34);
        else D.text('?', x, y + 2, { size: 54, color: white });
      });
    }
  },
  /** 빈칸(WRITE_BLANK) 한 글자가 네모로 보이는 글. fill을 주면 빈칸에 그 글자 */
  blankText(text, cx, cy, maxW, size, fill) {
    const plain = (s) => s.replace(WRITE_BLANK, '가');
    ctx.font = D.font(size);
    const words = text.split(' ');
    const lines = [];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if (last !== undefined && ctx.measureText(plain(`${last} ${w}`)).width <= maxW) lines[lines.length - 1] = `${last} ${w}`;
      else lines.push(w);
    }
    lines.forEach((l, i) => {
      const y = cy + (i - (lines.length - 1) / 2) * size * 1.3;
      ctx.font = D.font(size);
      let x = cx - ctx.measureText(plain(l)).width / 2;
      const [a, b] = l.split(WRITE_BLANK);
      const put = (s, color) => {
        D.text(s, x, y, { size, color, align: 'left' });
        x += ctx.measureText(s).width;
      };
      put(a, '#ffffff');
      if (b === undefined) return;
      if (fill) put(fill, '#ffd43b');
      else {
        const w = ctx.measureText('가').width;
        D.rr(x + 2, y - size * 0.5, w - 4, size * 0.94, 8, 'rgba(255,255,255,0.28)', '#ffd43b', 3);
        x += w;
      }
      put(b, '#ffffff');
    });
  },
};
