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
    this.history = []; // 되돌리기: { paint, stickers, touched }
    this.future = []; // 앞으로 가기
    this.stickers = []; // 붙인 스티커 { id, x, y, size, rot } — 선 위에 그린다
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
    this.future = [];
    this.stickers = [];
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
  /** 지금 모습 한 장 */
  shot() {
    const c = document.createElement('canvas');
    c.width = this.W;
    c.height = this.H;
    c.getContext('2d').drawImage(this.paint, 0, 0);
    return { paint: c, stickers: this.stickers.map((x) => ({ ...x })), touched: this.touched };
  },
  /** 바꾸기 직전에 부른다 */
  remember() {
    this.history.push(this.shot());
    if (this.history.length > PAINT_UNDO) this.history.shift();
    this.future = [];
    this.touched++;
  },
  show(shot) {
    this.stroke = null;
    this.cx.clearRect(0, 0, this.W, this.H);
    this.cx.drawImage(shot.paint, 0, 0);
    this.stickers = shot.stickers;
    this.touched = shot.touched;
  },
  undo() {
    if (!this.history.length) return;
    this.future.push(this.shot());
    this.show(this.history.pop());
  },
  redo() {
    if (!this.future.length) return;
    this.history.push(this.shot());
    this.show(this.future.pop());
  },
  /** 새로 그리기: 처음 종이로 (되돌리기로 살릴 수 있다) */
  clear() {
    this.remember();
    this.touched = 0;
    this.stickers = [];
    const c = this.cx;
    if (this.mirror) c.clearRect(this.W / 2, 0, this.W / 2, this.H);
    else c.clearRect(0, 0, this.W, this.H);
  },
  /** 그 자리에 있는 스티커 가운데 맨 위의 차례 (없으면 -1) */
  stickerAt(q) {
    for (let i = this.stickers.length - 1; i >= 0; i--) if (Math.hypot(q.x - this.stickers[i].x, q.y - this.stickers[i].y) < this.stickers[i].size * 0.5) return i;
    return -1;
  },
  /** 선 긋기 시작: tool = pen | crayon | brush | rainbow | eraser */
  begin(q, tool, color, size) {
    this.remember();
    this.stroke = { x: q.x, y: q.y, tool, color, size, len: 0 };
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
      const grain = Math.max(2, Math.min(3.6, s.size / 6));
      const n = Math.min(900, Math.ceil(Math.max(1, d) * s.size * 0.17 * (3.6 / grain)) + Math.round(s.size * 1.4));
      for (let i = 0; i < n; i++) {
        const k = Math.random();
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * s.size * 0.5;
        c.globalAlpha = 0.35 + Math.random() * 0.55;
        c.fillRect(s.x + (q.x - s.x) * k + Math.cos(a) * r - grain / 2, s.y + (q.y - s.y) * k + Math.sin(a) * r - grain / 2, grain, grain);
      }
    } else {
      s.len += d;
      c.strokeStyle = s.tool === 'rainbow' ? `hsl(${(s.len * 0.7) % 360}, 95%, 62%)` : s.color;
      c.lineWidth = s.size;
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
  stamp(q, icon, size) {
    this.remember();
    const c = this.cx;
    c.save();
    if (this.mirror) {
      c.beginPath();
      c.rect(this.W / 2, 0, this.W / 2, this.H);
      c.clip();
    }
    c.font = `${size}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(icon, q.x, q.y + size * 0.06);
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
    const k = w / this.W;
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    for (const t of this.stickers) {
      c.save();
      c.translate(x + t.x * k, y + t.y * k);
      c.rotate((t.rot * Math.PI) / 8);
      const d = (t.size * k * 360) / 320;
      c.drawImage(stickerImage(t.id), -d / 2, -d / 2, d, d);
      c.restore();
    }
    c.restore();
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
/** 굵기·크기 [가장 작게, 처음, 가장 크게] (종이 px) */
const PAINT_SIZES = { pen: [3, 9, 40], crayon: [10, 30, 90], brush: [14, 40, 130], rainbow: [8, 26, 100], eraser: [14, 48, 160], stamp: [40, 96, 260], sticker: [60, 140, 340] };
const SIZE_BAR = { x: 1014, y: 402, w: 252, h: 58 };
const HUE_PAD = { x: 1014, y: 164, w: 252, h: 118 }; // 가로 = 색, 세로 = 아래로 갈수록 진하게
const DARK_BAR = { x: 1014, y: 290, w: 252, h: 40 }; // 왼쪽 = 어둡게
/** 색(0~360)·진하기·밝기(0~1) → #rrggbb */
function hsvHex(h, s, v) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0');
  };
  return '#' + f(5) + f(3) + f(1);
}

const PaintDesk = {
  sizes: Object.fromEntries(Object.entries(PAINT_SIZES).map(([k, v]) => [k, v[1]])), // 도구마다 기억한다
  hsv: [200, 0.8, 1],
  /** 새 종이. tool: 처음 고른 도구 */
  open(page, mirror, tool) {
    Paint.open(page, mirror);
    this.tool = tool;
    this.color = '#ff4d4f';
    this.icon = PAINT_STAMPS[0];
    this.mix = false; // 「색 만들기」 판을 보는 중
    this.own = [...new Set(G.save.stickers.map((x) => x.id))]; // 모은 스티커 (붙여도 줄지 않는다)
    this.sticker = this.own[0] || null;
    this.page = 0;
    this.sel = -1; // 고른 스티커
    this.bar = null; // 밀고 있는 조절판 { id, what }
    this.sure = false; // 「새로」를 한 번 눌렀는지
    this.finger = null;
    this.onBlocked = null; // 반쪽 그림의 왼쪽을 눌렀을 때
  },
  paper: (p) => ({ x: (p.x - PAPER.x) / PAPER.k, y: (p.y - PAPER.y) / PAPER.k }),
  /** 조절판(굵기·색·밝기) 가운데 누른 것 */
  barAt(p) {
    if (this.tool !== 'fill' && U.inRect(p, SIZE_BAR)) return 'size';
    if (this.mix && this.tool !== 'stamp' && this.tool !== 'sticker') return U.inRect(p, HUE_PAD) ? 'hue' : U.inRect(p, DARK_BAR) ? 'dark' : null;
    return null;
  },
  slide(p) {
    const along = (b) => U.clamp((p.x - b.x - 14) / (b.w - 28), 0, 1);
    if (this.bar.what === 'size') {
      const [lo, , hi] = PAINT_SIZES[this.tool];
      const k = along(SIZE_BAR);
      this.sizes[this.tool] = Math.round(lo + (hi - lo) * k * k); // 가는 쪽을 더 섬세하게
      const on = this.tool === 'sticker' && Paint.stickers[this.sel];
      if (on) {
        if (!this.bar.kept) Paint.remember(); // 한 번 미는 동안은 되돌리기 한 번
        this.bar.kept = true;
        Paint.stickers[this.sel].size = this.sizes.sticker;
      }
      return;
    }
    if (this.bar.what === 'hue') {
      this.hsv[0] = along(HUE_PAD) * 359;
      this.hsv[1] = U.clamp((p.y - HUE_PAD.y - 6) / (HUE_PAD.h - 12), 0, 1);
    } else this.hsv[2] = along(DARK_BAR);
    this.pickColor(hsvHex(...this.hsv));
  },
  pickColor(c) {
    this.color = c;
    if (this.tool === 'rainbow' || this.tool === 'eraser') this.tool = 'brush'; // 색을 고르면 바로 칠할 수 있게
  },
  /** 만든 색으로 칠하면 「내 색」에 남는다 */
  keepColor() {
    const sv = G.save;
    if (PAINT_COLORS.includes(this.color) || sv.myColors[0] === this.color || ['rainbow', 'eraser', 'stamp', 'sticker'].includes(this.tool)) return;
    sv.myColors = [this.color, ...sv.myColors.filter((c) => c !== this.color)].slice(0, 5);
    Store.persist();
  },
  down(p) {
    this.sure = false;
    if (this.finger != null || this.bar) return;
    const what = this.barAt(p);
    if (what) {
      this.bar = { id: p.id, what };
      this.slide(p);
      return;
    }
    if (!U.inRect(p, PAPER)) return;
    const q = this.paper(p);
    if (this.tool === 'sticker') {
      this.stickDown(p, q);
      return;
    }
    if (!Paint.allowed(q)) {
      if (this.onBlocked) this.onBlocked();
      return;
    }
    this.keepColor();
    if (this.tool === 'fill') {
      if (Paint.fill(q, this.color)) Sfx.tone(440, 0.15, 'sine', 0.08);
    } else if (this.tool === 'stamp') {
      Paint.stamp(q, this.icon, this.sizes.stamp);
      Sfx.tap();
    } else {
      this.finger = p.id;
      Paint.begin(q, this.tool, this.color, this.sizes[this.tool]);
    }
  },
  /** 스티커: 붙인 것을 누르면 고르고, 빈 곳을 누르면 새로 붙인다. 그대로 끌면 옮긴다 */
  stickDown(p, q) {
    const i = Paint.stickerAt(q);
    if (i < 0) {
      if (!Paint.allowed(q)) {
        if (this.onBlocked) this.onBlocked();
        return;
      }
      if (!this.sticker) return;
      Paint.remember();
      Paint.stickers.push({ id: this.sticker, x: q.x, y: q.y, size: this.sizes.sticker, rot: 0 });
      this.sel = Paint.stickers.length - 1;
    } else {
      this.sel = i;
      this.sizes.sticker = Paint.stickers[i].size;
    }
    const s = Paint.stickers[this.sel];
    this.finger = p.id;
    this.drag = { dx: s.x - q.x, dy: s.y - q.y, kept: i < 0 };
    Sfx.tap();
  },
  move(p) {
    if (this.bar && this.bar.id === p.id) {
      this.slide(p);
      return;
    }
    if (this.finger !== p.id) return;
    const q = this.paper(p);
    if (!this.drag) {
      Paint.lineTo(q);
      return;
    }
    const at = { x: U.clamp(q.x + this.drag.dx, 0, Paint.W - 1), y: U.clamp(q.y + this.drag.dy, 0, Paint.H - 1) };
    const s = Paint.stickers[this.sel];
    if (!s || !Paint.allowed(at) || Math.hypot(at.x - s.x, at.y - s.y) < 2) return;
    if (!this.drag.kept) Paint.remember();
    this.drag.kept = true;
    Object.assign(Paint.stickers[this.sel], at);
  },
  up(p) {
    if (this.bar && this.bar.id === p.id) this.bar = null;
    if (this.finger !== p.id) return;
    this.finger = this.drag = null;
    Paint.end();
  },
  /** 화면이 숨겨지거나 멈추면 긋던 선을 끝낸다 */
  stop() {
    this.finger = this.drag = this.bar = null;
    Paint.end();
  },
  setTool(id) {
    this.tool = id;
    this.sel = -1;
    this.sure = false;
    Sfx.tap();
  },
  step(what) {
    Paint[what]();
    this.sel = -1;
    this.sure = false;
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
        if (name) D.text(name, bx + w / 2, by + h - 18, { size: 21 });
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
    if (this.tool === 'stamp') this.renderGrid('stamp-', PAINT_STAMPS, this.icon, (v) => { this.icon = v; }, (v) => D.emoji(v, 0, 2, 40), '도장');
    else if (this.tool === 'sticker') this.renderStickers();
    else this.renderColors();
    this.renderSize();
    tool('fill', 1014, 468, 80, 66, '', (x, y) => this.bucket(x - 5, y - 5));
    tool('stamp', 1100, 468, 80, 66, '', (x, y) => D.emoji(this.icon, x, y + 2, 32));
    tool('sticker', 1186, 468, 80, 66, '', (x, y) => this.drawSticker(this.sticker || '⭐', x, y + 2, 36));
    [['채우기', 1054], ['도장', 1140], ['스티커', 1226]].forEach(([name, x]) => D.text(name, x, 522, { size: 17 }));
    const small = (id, x, icon, name, off, onTap, fill = '#ffffff') => D.button({
      id, x, y: 540, w: 80, h: 60, fill, disabled: off,
      draw: (bx, by) => {
        D.text(icon, bx + 40, by + 22, { size: 30, color: off ? '#adb5bd' : '#2b2d42' });
        D.text(name, bx + 40, by + 47, { size: 17, color: off ? '#adb5bd' : '#2b2d42' });
      },
      onTap,
    });
    small('paint-undo', 1014, '↩', '되돌리기', !Paint.history.length, () => this.step('undo'));
    small('paint-redo', 1100, '↪', '앞으로', !Paint.future.length, () => this.step('redo'));
    small('paint-new', 1186, this.sure ? '❗' : '📄', this.sure ? '한 번 더' : '새로', !Paint.touched, () => {
      if (this.sure) this.step('clear');
      else {
        this.sure = true;
        Sfx.tap();
      }
    }, this.sure ? '#ffc9c9' : '#ffffff');
    this.renderPicked();
  },
  drawSticker(id, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    drawStickerArt(id, s);
    ctx.restore();
  },
  /** 4×4 칸에서 고르기 */
  renderGrid(key, list, now, pick, draw, title) {
    if (title) D.text(title, 1140, 134, { size: 26 });
    list.forEach((v, i) => {
      const on = v === now;
      D.button({
        id: key + i, x: 1014 + (i % 4) * 64, y: 164 + Math.floor(i / 4) * 58, w: 60, h: 54, r: 14, fill: '#ffffff', stroke: on ? '#e8590c' : 'rgba(43,45,66,0.35)',
        draw: (x, y) => {
          ctx.save();
          ctx.translate(x + 30, y + 27);
          draw(v);
          ctx.restore();
          if (on) D.rr(x + 2, y + 2, 56, 50, 12, null, '#e8590c', 6);
        },
        onTap: () => {
          pick(v);
          Sfx.tap();
        },
      });
    });
  },
  /** 모은 스티커 (16장씩) */
  renderStickers() {
    if (!this.own.length) {
      D.text('아직 모은', 1140, 220, { size: 28 });
      D.text('스티커가 없어요', 1140, 260, { size: 28 });
      return;
    }
    const pages = Math.ceil(this.own.length / 16);
    const turn = (id, x, label, d) => D.button({ id, x, y: 106, w: 72, h: 52, label, size: 28, disabled: pages < 2, onTap: () => { this.page = (this.page + d + pages) % pages; Sfx.tap(); } });
    turn('sticker-prev', 1014, '◀', -1);
    turn('sticker-next', 1194, '▶', 1);
    D.text(`${this.page + 1} / ${pages}`, 1140, 134, { size: 26 });
    this.renderGrid('mine-', this.own.slice(this.page * 16, this.page * 16 + 16), this.sticker, (v) => { this.sticker = v; this.sel = -1; }, (v) => drawStickerArt(v, 44));
  },
  renderColors() {
    [['basic', '물감', false], ['mix', '색 만들기', true]].forEach(([id, name, on], i) => D.button({
      id: 'palette-' + id, x: 1014 + i * 108, y: 106, w: i ? 144 : 102, h: 52, label: name, size: 25, fill: this.mix === on ? '#ffe066' : '#ffffff',
      onTap: () => { this.mix = on; Sfx.tap(); },
    }));
    const cell = (id, c, x, y, w, h) => {
      const on = c === this.color && this.tool !== 'rainbow' && this.tool !== 'eraser';
      D.button({
        id, x, y, w, h, r: 14, fill: c, stroke: on ? '#e8590c' : 'rgba(43,45,66,0.35)',
        draw: (bx, by) => on && D.rr(bx + 2, by + 2, w - 4, h - 4, 12, null, '#e8590c', 6),
        onTap: () => { this.pickColor(c); Sfx.tap(); },
      });
    };
    if (!this.mix) {
      PAINT_COLORS.forEach((c, i) => cell('color-' + i, c, 1014 + (i % 4) * 64, 164 + Math.floor(i / 4) * 58, 60, 54));
      return;
    }
    // 색판: 가로로 색이 바뀌고, 아래로 갈수록 진해진다
    const P = HUE_PAD;
    const [hue, sat, val] = this.hsv;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(P.x, P.y, P.w, P.h, 14);
    ctx.clip();
    const across = ctx.createLinearGradient(P.x + 14, 0, P.x + P.w - 14, 0);
    for (let i = 0; i <= 6; i++) across.addColorStop(i / 6, `hsl(${i * 60}, 100%, 50%)`);
    ctx.fillStyle = across;
    ctx.fillRect(P.x, P.y, P.w, P.h);
    const white = ctx.createLinearGradient(0, P.y + 6, 0, P.y + P.h - 6);
    white.addColorStop(0, 'rgba(255,255,255,1)');
    white.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = white;
    ctx.fillRect(P.x, P.y, P.w, P.h);
    ctx.restore();
    D.rr(P.x, P.y, P.w, P.h, 14, null, '#2b2d42', 3);
    const B = DARK_BAR;
    const dark = ctx.createLinearGradient(B.x + 14, 0, B.x + B.w - 14, 0);
    dark.addColorStop(0, '#000000');
    dark.addColorStop(1, hsvHex(hue, sat, 1));
    D.rr(B.x, B.y, B.w, B.h, 14, dark, '#2b2d42', 3);
    const made = hsvHex(hue, sat, val);
    D.circle(P.x + 14 + (hue / 359) * (P.w - 28), P.y + 6 + sat * (P.h - 12), 13, made, '#ffffff', 5);
    D.circle(B.x + 14 + val * (B.w - 28), B.y + B.h / 2, 15, made, '#ffffff', 5);
    // 내 색
    for (let i = 0; i < 5; i++) {
      const c = G.save.myColors[i];
      if (c) cell('my-' + i, c, 1014 + i * 51, 340, 48, 52);
      else D.rr(1014 + i * 51, 340, 48, 52, 14, 'rgba(255,255,255,0.5)', '#ced4da', 2);
    }
    if (!G.save.myColors.length) D.text('칠한 색이 여기 남아요', 1140, 367, { size: 21, color: '#5c5f73' });
  },
  /** 굵기 슬라이드 */
  renderSize() {
    const B = SIZE_BAR;
    const off = this.tool === 'fill';
    D.rr(B.x, B.y, B.w, B.h, 18, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    if (off) {
      D.text('눌러서 채워요', B.x + B.w / 2, B.y + B.h / 2 + 2, { size: 24, color: '#5c5f73' });
      return;
    }
    const [lo, , hi] = PAINT_SIZES[this.tool];
    const size = this.sizes[this.tool];
    const k = Math.sqrt(U.clamp((size - lo) / (hi - lo), 0, 1));
    const y = B.y + B.h / 2;
    ctx.beginPath();
    ctx.moveTo(B.x + 14, y);
    ctx.lineTo(B.x + B.w - 14, y - 13);
    ctx.lineTo(B.x + B.w - 14, y + 13);
    ctx.closePath();
    ctx.fillStyle = '#dee2e6';
    ctx.fill();
    D.circle(B.x + 14 + k * (B.w - 28), y, 21, '#ffffff', '#e8590c', 5);
    D.circle(B.x + 14 + k * (B.w - 28), y, 3 + k * 11, ['eraser', 'stamp', 'sticker', 'rainbow'].includes(this.tool) ? '#868e96' : this.color, '#2b2d42', 1);
    // 미는 동안 실제 크기를 종이 가운데에 보여 준다
    if (this.bar && this.bar.what === 'size' && this.sel < 0) D.circle(PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2, Math.max(2, (size * PAPER.k) / 2), 'rgba(134,142,150,0.45)', '#2b2d42', 3);
  },
  /** 고른 스티커: 점선 테두리와 돌리기·떼기 단추 */
  renderPicked() {
    const s = this.tool === 'sticker' && Paint.stickers[this.sel];
    if (!s) return;
    const x = PAPER.x + s.x * PAPER.k;
    const y = PAPER.y + s.y * PAPER.k;
    const r = (s.size * PAPER.k) / 2 + 8;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = '#e8590c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (this.finger != null) return; // 끄는 동안에는 단추가 가리지 않게
    const by = y - r - 62 > PAPER.y ? y - r - 62 : Math.min(y + r + 6, PAPER.y + PAPER.h - 58);
    const bx = U.clamp(x, PAPER.x + 64, PAPER.x + PAPER.w - 64);
    const btn = (id, dx, label, fill, onTap) => D.button({ id, x: bx + dx, y: by, w: 58, h: 56, label, size: 30, fill, onTap: () => { Paint.remember(); onTap(Paint.stickers[this.sel]); Sfx.tap(); } });
    btn('sticker-turn', -61, '⟳', '#d0ebff', (t) => { t.rot = (t.rot + 1) % 16; });
    btn('sticker-off', 3, '✕', '#ffc9c9', () => { Paint.stickers.splice(this.sel, 1); this.sel = -1; });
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
