'use strict';
/*
 * 그림 그리기 도구 (미술 시간, 나중에 미술 학원도 함께 쓴다).
 *  - Paint: 종이 한 장. 칠한 것(paint)과 밑그림 선(lines)을 따로 두고 겹쳐 보여 주므로 색이 선을 지우지 않는다.
 *  - PaintDesk: 1280×720 화면의 종이·도구·물감 단추와 입력.
 */
const PAINT_COLORS = ['#212529', '#868e96', '#ffffff', '#a0522d', '#ff4d4f', '#ff8fab', '#ff922b', '#ffd43b', '#a9e34b', '#2f9e44', '#38d9a9', '#74c0fc', '#1c7ed6', '#5f3dc4', '#cc5de8', '#ffd8b5'];
const PAINT_STAMPS = ['⭐', '💖', '🌸', '🌈', '☁️', '🦋', '🐶', '🐱', '🐰', '🌳', '🍎', '👑', '🎈', '🚗', '🐟', '🌙'];
const PAINT_UNDO = 12;

const Paint = {
  W: 1000,
  H: 580,
  /** page: 밑그림(없으면 빈 종이), mirror: 왼쪽 반을 미리 칠하고 오른쪽만 칠하게 한다 */
  open(page, mirror = false) {
    const make = (k = 1) => Object.assign(document.createElement('canvas'), { width: this.W * k, height: this.H * k });
    this.paint = make();
    this.cx = this.paint.getContext('2d');
    this.cx.lineCap = this.cx.lineJoin = 'round';
    this.mirror = mirror;
    this.touched = 0; // 칠한 횟수
    this.history = [];
    this.stroke = null;
    this.lines = this.wall = null;
    if (!page) return;
    this.lines = make(2);
    this.drawLines(this.lines.getContext('2d'), page.shapes, 2);
    // 색이 넘어가지 않는 벽: 선, 반쪽 그림은 가운데 선도
    const w = make();
    const wx = w.getContext('2d');
    this.drawLines(wx, page.shapes, 1);
    if (mirror) wx.fillRect(this.W / 2 - 2, 0, 4, this.H);
    const px = wx.getImageData(0, 0, this.W, this.H).data;
    this.wall = new Uint8Array(this.W * this.H);
    for (let i = 0; i < this.wall.length; i++) this.wall[i] = px[i * 4 + 3] > 110 ? 1 : 0;
    if (mirror) this.paintHalf(page.shapes);
  },
  close() {
    this.paint = this.cx = this.lines = this.wall = this.stroke = null;
    this.history = [];
  },

  // ───────── 밑그림 ─────────
  shape(c, s) {
    c.save();
    if (s.flip) {
      c.translate(this.W, 0);
      c.scale(-1, 1);
    }
    const p = new Path2D(s.d);
    if (s.k === 'e') p.ellipse(s.x, s.y, s.rx, s.ry, s.rot, 0, Math.PI * 2);
    else if (s.k === 'o') p.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    else if (s.k === 'r') {
      const { x, y, w, h, r } = s;
      p.moveTo(x + r, y);
      p.arcTo(x + w, y, x + w, y + h, r);
      p.arcTo(x + w, y + h, x, y + h, r);
      p.arcTo(x, y + h, x, y, r);
      p.arcTo(x, y, x + w, y, r);
      p.closePath();
    }
    return p; // 부르는 쪽에서 그리고 c.restore()
  },
  drawLines(c, shapes, k) {
    c.scale(k, k);
    c.lineWidth = 7;
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = c.fillStyle = '#2b2d42';
    for (const s of shapes) {
      const p = this.shape(c, s);
      if (s.k === 'o') c.fill(p);
      else {
        if (s.k !== 'l') {
          c.globalCompositeOperation = 'destination-out'; // 뒤에 가려진 선을 지운다
          c.fill(p);
          c.globalCompositeOperation = 'source-over';
        }
        c.stroke(p);
      }
      c.restore();
    }
  },
  /** 반쪽 그림의 왼쪽을 칠한다 (색은 그때그때 다르다) */
  paintHalf(shapes) {
    const pal = U.shuffle(['#ff4d4f', '#ff8fab', '#ff922b', '#ffd43b', '#a9e34b', '#2f9e44', '#74c0fc', '#1c7ed6', '#cc5de8']);
    const c = this.cx;
    c.save();
    c.beginPath();
    c.rect(0, 0, this.W / 2, this.H);
    c.clip();
    for (const s of shapes) {
      if (s.k === 'l' || s.k === 'o') continue;
      const p = this.shape(c, s);
      c.fillStyle = pal[s.c];
      c.fill(p);
      c.restore();
    }
    c.restore();
  },

  // ───────── 칠하기 ─────────
  /** 칠할 수 있는 곳인지 (반쪽 그림은 오른쪽만) */
  allowed(q) {
    return q.x >= 0 && q.y >= 0 && q.x < this.W && q.y < this.H && !(this.mirror && q.x < this.W / 2);
  },
  remember() {
    const c = document.createElement('canvas');
    c.width = this.W;
    c.height = this.H;
    c.getContext('2d').drawImage(this.paint, 0, 0);
    this.history.push(c);
    if (this.history.length > PAINT_UNDO) this.history.shift();
    this.touched++;
  },
  undo() {
    const c = this.history.pop();
    if (!c) return;
    this.stroke = null;
    this.cx.clearRect(0, 0, this.W, this.H);
    this.cx.drawImage(c, 0, 0);
    this.touched--;
  },
  /** 선 긋기 시작: tool = pen | crayon | brush | rainbow | eraser */
  begin(q, tool, color) {
    this.remember();
    this.stroke = { x: q.x, y: q.y, tool, color, len: 0 };
    this.lineTo({ x: q.x + 0.1, y: q.y });
  },
  lineTo(q) {
    const s = this.stroke;
    if (!s) return;
    const c = this.cx;
    const d = Math.hypot(q.x - s.x, q.y - s.y);
    c.save();
    if (this.mirror) {
      c.beginPath();
      c.rect(this.W / 2, 0, this.W / 2, this.H);
      c.clip();
    }
    if (s.tool === 'eraser') c.globalCompositeOperation = 'destination-out';
    if (s.tool === 'crayon') {
      // 까슬까슬한 점을 흩뿌린다
      c.fillStyle = s.color;
      const n = Math.ceil(Math.max(1, d) * 5) + 40;
      for (let i = 0; i < n; i++) {
        const k = Math.random();
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * 15;
        c.globalAlpha = 0.35 + Math.random() * 0.55;
        c.fillRect(s.x + (q.x - s.x) * k + Math.cos(a) * r - 1.8, s.y + (q.y - s.y) * k + Math.sin(a) * r - 1.8, 3.6, 3.6);
      }
    } else {
      s.len += d;
      c.strokeStyle = s.tool === 'rainbow' ? `hsl(${(s.len * 0.7) % 360}, 95%, 62%)` : s.color;
      c.lineWidth = { pen: 9, brush: 40, rainbow: 26, eraser: 48 }[s.tool];
      c.beginPath();
      c.moveTo(s.x, s.y);
      c.lineTo(q.x, q.y);
      c.stroke();
    }
    c.restore();
    s.x = q.x;
    s.y = q.y;
  },
  end() {
    this.stroke = null;
  },
  stamp(q, icon) {
    this.remember();
    const c = this.cx;
    c.save();
    if (this.mirror) {
      c.beginPath();
      c.rect(this.W / 2, 0, this.W / 2, this.H);
      c.clip();
    }
    c.font = `96px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(icon, q.x, q.y + 6);
    c.restore();
  },
  /** 채우기: 밑그림이 있으면 선으로 둘러싸인 곳, 빈 종이면 같은 색으로 이어진 곳. 채웠으면 true */
  fill(q, color) {
    const { W: w, H: h, wall } = this;
    let x0 = Math.floor(q.x);
    let y0 = Math.floor(q.y);
    let open;
    if (wall) {
      // 선을 눌렀으면 가장 가까운 빈 곳
      let best = null;
      for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
        const x = x0 + dx;
        const y = y0 + dy;
        if (!this.allowed({ x, y }) || wall[y * w + x]) continue;
        const far = dx * dx + dy * dy;
        if (!best || far < best.far) best = { x, y, far };
      }
      if (!best) return false;
      x0 = best.x;
      y0 = best.y;
      open = (i) => !wall[i];
    } else {
      const px = this.cx.getImageData(0, 0, w, h).data;
      const at = (i, k) => 255 + ((px[i * 4 + k] - 255) * px[i * 4 + 3]) / 255; // 흰 종이 위에서 보이는 색
      const i0 = y0 * w + x0;
      const c0 = [at(i0, 0), at(i0, 1), at(i0, 2)];
      open = (i) => Math.abs(at(i, 0) - c0[0]) + Math.abs(at(i, 1) - c0[1]) + Math.abs(at(i, 2) - c0[2]) < 90;
    }
    this.remember();
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tx = tmp.getContext('2d');
    const img = tx.createImageData(w, h);
    const out = new Uint32Array(img.data.buffer);
    const n = parseInt(color.slice(1), 16);
    const ink = (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16);
    // 가로줄 단위로 번져 간다
    const todo = [y0 * w + x0];
    while (todo.length) {
      const i = todo.pop();
      if (out[i] || !open(i)) continue;
      const row = i - (i % w);
      let a = i;
      let b = i;
      while (a > row && !out[a - 1] && open(a - 1)) a--;
      while (b < row + w - 1 && !out[b + 1] && open(b + 1)) b++;
      for (let j = a; j <= b; j++) {
        out[j] = ink;
        for (const u of [j - w, j + w]) if (u >= 0 && u < out.length && !out[u] && open(u) && (j === a || !open(u - 1) || out[u - 1])) todo.push(u);
      }
    }
    tx.putImageData(img, 0, 0);
    // 선 밑까지 조금 넓혀 흰 틈이 남지 않게
    const c = this.cx;
    const r = wall ? 3 : 1;
    c.save();
    if (this.mirror) {
      c.beginPath();
      c.rect(w / 2, 0, w / 2, h);
      c.clip();
    }
    for (const [dx, dy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) c.drawImage(tmp, dx, dy);
    c.restore();
    return true;
  },

  // ───────── 보여 주기 ─────────
  drawTo(c, x, y, w) {
    const h = (w * this.H) / this.W;
    c.fillStyle = '#ffffff';
    c.fillRect(x, y, w, h);
    c.drawImage(this.paint, x, y, w, h);
    if (this.lines) c.drawImage(this.lines, x, y, w, h);
  },
  /** 저장할 작은 그림 (JPEG 글자) */
  toImage() {
    const c = document.createElement('canvas');
    c.width = 500;
    c.height = 290;
    this.drawTo(c.getContext('2d'), 0, 0, 500);
    return c.toDataURL('image/jpeg', 0.86);
  },
};

const PAPER = { x: 150, y: 106, w: 850, h: 493, k: 0.85 };
const PAINT_TOOLS = [['pen', '사인펜', '🖊️'], ['crayon', '크레용', '🖍️'], ['brush', '굵은 붓', '🖌️'], ['rainbow', '무지개', '🌈'], ['eraser', '지우개', null]];
const PaintDesk = {
  /** 새 종이. tool: 처음 고른 도구 */
  open(page, mirror, tool) {
    Paint.open(page, mirror);
    this.tool = tool;
    this.color = '#ff4d4f';
    this.icon = PAINT_STAMPS[0];
    this.finger = null;
    this.onBlocked = null; // 반쪽 그림의 왼쪽을 눌렀을 때
  },
  paper: (p) => ({ x: (p.x - PAPER.x) / PAPER.k, y: (p.y - PAPER.y) / PAPER.k }),
  down(p) {
    if (this.finger != null || !U.inRect(p, PAPER)) return;
    const q = this.paper(p);
    if (!Paint.allowed(q)) {
      if (this.onBlocked) this.onBlocked();
      return;
    }
    if (this.tool === 'fill') {
      if (Paint.fill(q, this.color)) Sfx.tone(440, 0.15, 'sine', 0.08);
    } else if (this.tool === 'stamp') {
      Paint.stamp(q, this.icon);
      Sfx.tap();
    } else {
      this.finger = p.id;
      Paint.begin(q, this.tool, this.color);
    }
  },
  move(p) {
    if (this.finger === p.id) Paint.lineTo(this.paper(p));
  },
  up(p) {
    if (this.finger !== p.id) return;
    this.finger = null;
    Paint.end();
  },
  /** 화면이 숨겨지거나 멈추면 긋던 선을 끝낸다 */
  stop() {
    this.finger = null;
    Paint.end();
  },
  setTool(id) {
    this.tool = id;
    Sfx.tap();
  },

  render() {
    D.rr(PAPER.x - 4, PAPER.y + 4, PAPER.w + 8, PAPER.h + 8, 6, 'rgba(0,0,0,0.18)');
    Paint.drawTo(ctx, PAPER.x, PAPER.y, PAPER.w);
    D.rr(PAPER.x, PAPER.y, PAPER.w, PAPER.h, 4, null, '#ced4da', 3);
    if (Paint.mirror) {
      const x = PAPER.x + PAPER.w / 2;
      ctx.save();
      ctx.setLineDash([14, 10]);
      ctx.strokeStyle = '#e8590c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, PAPER.y + 4);
      ctx.lineTo(x, PAPER.y + PAPER.h - 4);
      ctx.stroke();
      ctx.restore();
    }
    const tool = (id, x, y, w, h, name, draw) => D.button({
      id: 'tool-' + id, x, y, w, h, r: 18, fill: this.tool === id ? '#ffe066' : '#ffffff', stroke: this.tool === id ? '#e8590c' : null,
      draw: (bx, by) => {
        draw(bx + w / 2, by + h / 2 - 12);
        D.text(name, bx + w / 2, by + h - 18, { size: 21 });
      },
      onTap: () => this.setTool(id),
    });
    PAINT_TOOLS.forEach(([id, name, icon], i) => tool(id, 14, 106 + i * 100, 122, 94, name, (x, y) => {
      if (icon) D.emoji(icon, x, y, 42);
      else {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.35);
        D.rr(-26, -14, 52, 28, 7, '#ff8fab', '#2b2d42', 3);
        D.rr(-26, -14, 22, 28, 7, '#4dabf7', '#2b2d42', 3);
        ctx.restore();
      }
    }));
    // 물감 또는 도장 (4×4)
    const stamps = this.tool === 'stamp';
    (stamps ? PAINT_STAMPS : PAINT_COLORS).forEach((v, i) => {
      const x = 1014 + (i % 4) * 63;
      const y = 112 + Math.floor(i / 4) * 66;
      const on = stamps ? v === this.icon : v === this.color && this.tool !== 'rainbow' && this.tool !== 'eraser';
      D.button({
        id: (stamps ? 'stamp-' : 'color-') + i, x, y, w: 60, h: 60, r: 16, fill: stamps ? '#ffffff' : v, stroke: on ? '#e8590c' : 'rgba(43,45,66,0.35)',
        draw: (bx, by) => {
          if (stamps) D.emoji(v, bx + 30, by + 32, 40);
          if (on) D.rr(bx + 2, by + 2, 56, 56, 14, null, '#e8590c', 6);
        },
        onTap: () => {
          if (stamps) this.icon = v;
          else {
            this.color = v;
            if (this.tool === 'rainbow' || this.tool === 'eraser') this.tool = 'brush'; // 색을 고르면 바로 칠할 수 있게
          }
          Sfx.tap();
        },
      });
    });
    tool('fill', 1014, 386, 120, 102, '채우기', (x, y) => this.bucket(x, y));
    tool('stamp', 1146, 386, 120, 102, '도장', (x, y) => D.emoji(this.icon, x, y, 44));
    D.button({ id: 'paint-undo', x: 1014, y: 500, w: 252, h: 96, label: '↩ 되돌리기', size: 32, disabled: !Paint.history.length, onTap: () => { Paint.undo(); Sfx.tap(); } });
  },
  /** 물감 통 (지금 고른 색) */
  bucket(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.3);
    ctx.beginPath();
    ctx.moveTo(-20, -14);
    ctx.lineTo(20, -14);
    ctx.lineTo(15, 20);
    ctx.lineTo(-15, 20);
    ctx.closePath();
    ctx.fillStyle = '#ced4da';
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 3;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -14, 20, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    D.circle(x + 30, y + 6, 7, this.color, '#2b2d42', 2);
  },
};
