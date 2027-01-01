'use strict';
/*
 * STICKER_BOOK (스티커북, 2D): 모은 스티커를 도화지 4장에 자유롭게 붙인다. 별·벌칙 없음.
 * 들어올 때 { back: 장면 이름, arg: 돌아갈 때 줄 값 }을 받고 「닫기」로 그 장면에 돌아간다.
 * 스티커 = { id, x, y, page, size, rot }. x·y는 도화지 왼쪽 위 기준 스티커 가운데, x가 null이면 상자 안.
 * 좌표와 크기는 도화지 1000×560(SHEET_W×SHEET_H) 기준으로 저장하고, 화면에는 SHEET.k배로 줄여 그린다.
 * page·size·rot는 붙일 때 생긴다(옛 저장 값에는 없다). 배열 뒤쪽일수록 위에 그린다.
 */
const SHEET_W = 1000;
const SHEET_H = 560;
const SHEET = { x: 140, y: 104, w: 840, h: 470.4, k: 0.84 };
const BOX = { x: 992, y: 118, w: 278, h: 554, cols: 3, rows: 5, cw: 90, ch: 88 }; // 한 번에 15종
const BOX_N = BOX.cols * BOX.rows;
const STICKER_SIZES = [64, 96, 144];
const STICKER_HIT = 114; // 작은 스티커도 이만큼은 눌린다 (화면에서 96)
const TAP_MOVE = 12; // 이보다 적게 움직이면 끌기가 아니라 누르기
const BOOK_PAGES = [
  { name: '들판', icon: '🌼', draw: drawMeadowSheet },
  { name: '바다', icon: '🌊', draw: drawSeaSheet },
  { name: '우주', icon: '🚀', draw: drawSpaceSheet },
  { name: '우리 교실', icon: '🏫', draw: drawClassSheet },
];

// ───────── 도화지 배경 (도화지 왼쪽 위가 0,0) ─────────
function sheetHill(cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function sheetRect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function drawMeadowSheet() {
  sheetRect(0, 0, 1000, 560, '#d0ebff');
  D.circle(880, 90, 50, '#ffe066');
  for (const [x, y] of [[190, 100], [560, 70]]) for (const [dx, r] of [[-45, 28], [0, 40], [45, 28]]) D.circle(x + dx, y, r, '#ffffff');
  sheetHill(250, 560, 480, 230, '#b2f2bb');
  sheetHill(800, 580, 460, 220, '#8ce99a');
  [[90, 470], [240, 400], [400, 500], [620, 470], [770, 410], [930, 490]].forEach(([x, y], i) => {
    for (let k = 0; k < 5; k++) D.circle(x + Math.cos(k * 1.257) * 10, y + Math.sin(k * 1.257) * 10, 7, ['#ffc9de', '#ffffff', '#ffec99'][i % 3]);
    D.circle(x, y, 6, '#ffa94d');
  });
}
function drawSeaSheet() {
  sheetRect(0, 0, 1000, 120, '#e7f5ff');
  sheetRect(0, 120, 1000, 440, '#74c0fc');
  for (let x = 40; x <= 1000; x += 80) D.circle(x, 124, 40, '#74c0fc');
  sheetRect(0, 300, 1000, 260, '#4dabf7');
  sheetHill(500, 590, 640, 110, '#ffe8a3');
  for (const x of [120, 840]) for (const dx of [-26, 0, 26]) D.rr(x + dx - 6, 400 + Math.abs(dx), 12, 120, 6, '#40c057');
  for (const [x, y, r] of [[300, 260, 12], [330, 220, 8], [650, 330, 14], [680, 280, 9], [500, 400, 10]]) D.circle(x, y, r, null, '#d0ebff', 3);
}
function drawSpaceSheet() {
  sheetRect(0, 0, 1000, 560, '#2b2d6e');
  for (let i = 0; i < 60; i++) D.circle((i * 373) % 1000, (i * 211) % 540, 1.5 + (i % 3), i % 4 ? '#ffffff' : '#ffe066');
  D.circle(820, 130, 62, '#ffc078');
  ctx.strokeStyle = '#ffe8cc';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(820, 130, 105, 24, -0.3, 0, Math.PI * 2);
  ctx.stroke();
  D.circle(140, 120, 34, '#b197fc');
  sheetHill(500, 640, 700, 170, '#ced4da');
  for (const [x, y] of [[220, 530], [480, 510], [760, 525]]) sheetHill(x, y, 46, 14, '#adb5bd');
}
function drawClassSheet() {
  sheetRect(0, 0, 1000, 560, '#fff3d6');
  sheetRect(0, 440, 1000, 120, '#e9c46a');
  D.rr(270, 50, 460, 220, 12, '#2d6a4f', '#8d5524', 10);
  for (const x of [50, 790]) {
    D.rr(x, 70, 160, 170, 10, '#a5d8ff', '#ffffff', 10);
    sheetRect(x + 76, 70, 8, 170, '#ffffff');
  }
  for (const x of [130, 420, 710]) {
    for (const dx of [16, 138]) sheetRect(x + dx, 390, 12, 90, '#8d5524');
    D.rr(x, 360, 166, 34, 8, '#d9a066', '#8d5524', 4);
  }
}

Scenes.STICKER_BOOK = {
  pausable: true,

  enter(arg = {}) {
    this.back = arg.back || 'TITLE';
    this.backArg = arg.arg;
    this.t = 0;
    this.page = G.save.bookPage || 0;
    this.trayPage = 0;
    this.selected = null; // 고른 스티커 (크기·돌리기 버튼이 보인다)
    this.drag = null; // { id(포인터), s, x, y, dx, dy, sx, sy, moved }
    this.peel = null; // 뗄지 묻는 중인 산 스티커
    this.pop = null; // 방금 붙인 스티커 { s, t }
    this.msg = G.save.stickers.length ? LINES.book.start : LINES.book.empty;
    if (this.guideId()) Guide.first('book', () => Voice.speak(this.msg));
    else Voice.speak(this.msg);
  },
  /** 붙일 스티커가 없으면 방법도 알려 주지 않는다 */
  guideId() {
    return G.save.stickers.length ? 'book' : null;
  },
  update(dt) {
    this.t += dt;
    if (this.pop && (this.pop.t += dt) > 0.25) this.pop = null;
  },
  close() {
    goto(this.back, this.backArg);
  },

  // ───────── 스티커 ─────────
  sizeOf: (s) => STICKER_SIZES[s.size == null ? 1 : s.size] * ((SHOP_BY_ID[s.id] || {}).scale || 1),
  placed() {
    return G.save.stickers.filter((s) => s.x != null && (s.page || 0) === this.page);
  },
  /** 상자 안 스티커를 종류별로 묶는다 (최근에 받은 것부터) */
  trayGroups() {
    const m = new Map();
    for (const s of G.save.stickers.slice().reverse()) {
      if (s.x != null || (this.drag && this.drag.moved && this.drag.s === s)) continue;
      if (!m.has(s.id)) m.set(s.id, []);
      m.get(s.id).push(s);
    }
    return [...m.values()];
  },
  trayPages() {
    return Math.max(1, Math.ceil(this.trayGroups().length / BOX_N));
  },
  slotRect: (i) => ({ x: BOX.x + 4 + (i % BOX.cols) * BOX.cw, y: BOX.y + 4 + Math.floor(i / BOX.cols) * BOX.ch, w: BOX.cw, h: BOX.ch }),
  trayShown() {
    return this.trayGroups().slice(this.trayPage * BOX_N, (this.trayPage + 1) * BOX_N);
  },
  /** 스티커가 도화지 밖으로 잘리지 않게 */
  clampTo(s, x, y) {
    const h = this.sizeOf(s) / 2;
    s.x = Math.round(U.clamp(x, h, SHEET_W - h));
    s.y = Math.round(U.clamp(y, h, SHEET_H - h));
  },
  toTop(s) {
    const a = G.save.stickers;
    a.push(a.splice(a.indexOf(s), 1)[0]);
  },
  resize(d) {
    const s = this.selected;
    s.size = U.clamp((s.size == null ? 1 : s.size) + d, 0, STICKER_SIZES.length - 1);
    this.clampTo(s, s.x, s.y);
    this.changed(s);
  },
  rotate() {
    this.selected.rot = ((this.selected.rot || 0) + 1) % 8;
    this.changed(this.selected);
  },
  changed(s) {
    this.pop = { s, t: 0 };
    Sfx.tap();
    Store.persist();
  },
  setPage(i) {
    this.page = i;
    this.deselect();
    G.save.bookPage = i;
    Store.persist();
    Sfx.tap();
  },

  // ───────── 입력 ─────────
  onDown(p) {
    if (this.drag) return; // 한 번에 하나만
    const q = { x: (p.x - SHEET.x) / SHEET.k, y: (p.y - SHEET.y) / SHEET.k };
    const hit = this.placed().reverse().find((s) => {
      const h = Math.max(this.sizeOf(s), STICKER_HIT) / 2;
      return Math.abs(q.x - s.x) <= h && Math.abs(q.y - s.y) <= h;
    });
    if (hit) {
      this.drag = { id: p.id, s: hit, x: p.x, y: p.y, dx: SHEET.x + hit.x * SHEET.k - p.x, dy: SHEET.y + hit.y * SHEET.k - p.y, sx: p.x, sy: p.y, moved: false };
      return;
    }
    this.deselect();
    const groups = this.trayShown();
    const i = groups.findIndex((g, k) => U.inRect(p, this.slotRect(k)));
    if (i >= 0) this.drag = { id: p.id, s: groups[i][0], x: p.x, y: p.y, dx: 0, dy: 0, sx: p.x, sy: p.y, moved: false };
  },
  onMove(p) {
    const d = this.drag;
    if (!d || d.id !== p.id) return;
    d.x = p.x;
    d.y = p.y;
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) > TAP_MOVE) {
      d.moved = true;
      this.selected = null;
      Sfx.tap();
    }
  },
  onUp(p, cancelled) {
    const d = this.drag;
    if (!d || d.id !== p.id) return;
    this.drag = null;
    if (cancelled) return;
    const s = d.s;
    if (!d.moved) {
      if (s.x != null) this.select(s);
      return;
    }
    if (U.inRect(p, SHEET)) {
      const first = s.x == null && isShopSticker(s.id);
      s.page = this.page;
      this.clampTo(s, (p.x + d.dx - SHEET.x) / SHEET.k, (p.y + d.dy - SHEET.y) / SHEET.k);
      this.toTop(s);
      this.select(s);
      this.changed(s);
      if (first) Voice.speak(this.msg);
    } else if (s.x != null && U.inRect(p, BOX) && isShopSticker(s.id)) {
      // 산 스티커는 떼면 사라지므로 한 번 묻는다 (그동안 제자리에 있다)
      this.peel = s;
      this.msg = LINES.book.peel;
      Voice.speak(this.msg);
    } else if (s.x != null && U.inRect(p, BOX)) {
      // 떼기: 상자로 돌아가고 크기·방향은 처음대로
      Object.assign(s, { x: null, y: null, page: 0, size: 1, rot: 0 });
      this.toTop(s);
      this.trayPage = 0;
      this.msg = LINES.book.back;
      Sfx.tap();
      Store.persist();
    }
    this.trayPage = Math.min(this.trayPage, this.trayPages() - 1);
  },
  /** 산 스티커 떼기: 사라진다 */
  tearOff(yes) {
    const s = this.peel;
    this.peel = null;
    this.msg = LINES.book.start;
    Sfx.tap();
    if (!yes) return;
    G.save.stickers.splice(G.save.stickers.indexOf(s), 1);
    Store.persist();
    this.msg = LINES.book.gone;
  },
  onPause() {
    this.drag = null;
  },
  deselect() {
    if (this.selected) this.msg = LINES.book.start;
    this.selected = null;
  },
  select(s) {
    this.selected = s;
    this.msg = isShopSticker(s.id) ? LINES.book.shop : LINES.book.edit;
  },

  // ───────── 그리기 ─────────
  drawSticker(s, x, y, scale = 1) {
    const k = this.pop && this.pop.s === s ? 1 + Math.sin((this.pop.t / 0.25) * Math.PI) * 0.2 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((s.rot || 0) * Math.PI) / 4);
    drawStickerArt(s.id, this.sizeOf(s) * k * scale, this.t);
    ctx.restore();
  },
  render() {
    fillScreen('#ffe8cc');
    const bought = G.save.stickers.filter((s) => isShopSticker(s.id)).length;
    const kinds = new Set(G.save.stickers.map((s) => s.id).filter((id) => !isShopSticker(id))).size;
    D.rr(560, 16, 600, 70, 35, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    D.text(`📖 모은 스티커 ${kinds} / ${STICKERS.length + SPECIAL_STICKERS.length}${bought ? ` · 🏪 ${bought}장` : ''}`, 860, 52, { size: 32 });

    // 도화지
    D.rr(SHEET.x - 6, SHEET.y - 2, SHEET.w + 12, SHEET.h + 12, 26, 'rgba(0,0,0,0.15)');
    ctx.save();
    D.path(SHEET.x, SHEET.y, SHEET.w, SHEET.h, 22);
    ctx.clip();
    ctx.translate(SHEET.x, SHEET.y);
    ctx.scale(SHEET.k, SHEET.k);
    BOOK_PAGES[this.page].draw();
    const d = this.drag;
    for (const s of this.placed()) if (!(d && d.moved && d.s === s)) this.drawSticker(s, s.x, s.y);
    ctx.restore();
    D.rr(SHEET.x, SHEET.y, SHEET.w, SHEET.h, 22, null, '#ffffff', 8);

    this.renderLeft();
    this.renderTray();
    D.text(this.msg, SHEET.x + SHEET.w / 2, 636, { size: 38 });
    if (this.selected && !(d && d.moved)) this.renderTools();
    if (d && d.moved) this.drawSticker(d.s, d.x + d.dx, d.y + d.dy, SHEET.k);
    if (this.peel) this.renderPeel();
  },
  renderPeel() {
    fillScreen('rgba(20, 24, 40, 0.55)');
    D.blocker();
    D.rr(320, 150, 640, 420, 36, '#fffdf7', '#2b2d42', 4);
    ctx.save();
    ctx.translate(640, 265);
    drawStickerArt(this.peel.id, 170, this.t);
    ctx.restore();
    D.text(LINES.book.peel, 640, 396, { size: 36 });
    D.button({ id: 'peel-no', x: 356, y: 446, w: 274, h: 100, label: '그대로 둘래요', size: 34, fill: '#06d6a0', color: '#ffffff', onTap: () => this.tearOff(false) });
    D.button({ id: 'peel-yes', x: 650, y: 446, w: 274, h: 100, label: '뗄래요', size: 34, onTap: () => this.tearOff(true) });
  },
  renderLeft() {
    D.button({ id: 'book-close', x: 16, y: 104, w: 112, h: 100, label: '닫기', size: 34, fill: '#ff9f1c', color: '#ffffff', onTap: () => this.close() });
    BOOK_PAGES.forEach((pg, i) => {
      const on = i === this.page;
      D.button({
        id: 'book-page-' + i, x: 16, y: 218 + i * 112, w: 112, h: 100, fill: on ? '#ffe066' : '#ffffff', stroke: on ? '#e8590c' : null,
        draw: (x, y) => {
          D.emoji(pg.icon, x + 56, y + 40, 46);
          D.text(pg.name, x + 56, y + 80, { size: 22 });
        },
        onTap: () => this.setPage(i),
      });
    });
  },
  renderTray() {
    const d = this.drag;
    const peel = d && d.moved && d.s.x != null; // 붙인 것을 떼는 중
    const over = peel && U.inRect(d, BOX);
    D.rr(BOX.x, BOX.y, BOX.w, BOX.h, 22, over ? '#ffd8a8' : '#fffdf7', peel ? '#e8590c' : '#2b2d42', peel ? 6 : 3);
    if (peel) {
      D.text('여기에', BOX.x + BOX.w / 2, 360, { size: 40, color: '#e8590c' });
      D.text('떼기', BOX.x + BOX.w / 2, 416, { size: 52, color: '#e8590c' });
      return;
    }
    const groups = this.trayGroups();
    const pages = this.trayPages();
    this.trayShown().forEach((g, i) => {
      const r = this.slotRect(i);
      ctx.save();
      ctx.translate(r.x + 43, r.y + 45);
      drawStickerArt(g[0].id, isShopSticker(g[0].id) ? 80 : 73, this.t);
      ctx.restore();
      if (g.length > 1) {
        D.rr(r.x + 46, r.y + 58, 42, 27, 13, '#e8590c');
        D.text('×' + g.length, r.x + 67, r.y + 72, { size: 20, color: '#ffffff' });
      }
    });
    if (!groups.length) D.text('비었어요', BOX.x + BOX.w / 2, 340, { size: 26, color: '#868e96' });
    if (pages > 1) {
      const turn = (d) => () => {
        this.trayPage = (this.trayPage + d + pages) % pages;
        Sfx.tap();
      };
      D.button({ id: 'tray-prev', x: BOX.x + 8, y: 566, w: 96, h: 96, label: '◀', size: 40, fill: '#b2f2bb', onTap: turn(-1) });
      D.text(`${this.trayPage + 1}/${pages}`, BOX.x + BOX.w / 2, 616, { size: 28, color: '#2b9348' });
      D.button({ id: 'tray-next', x: BOX.x + BOX.w - 104, y: 566, w: 96, h: 96, label: '▶', size: 40, fill: '#b2f2bb', onTap: turn(1) });
    }
  },
  /** 고른 스티커 둘레 점선 + 크게·작게·돌리기 (스티커 아래, 자리가 없으면 위) */
  renderTools() {
    const s = this.selected;
    const half = (this.sizeOf(s) / 2) * SHEET.k + 8;
    const cx = SHEET.x + s.x * SHEET.k;
    const cy = SHEET.y + s.y * SHEET.k;
    ctx.save();
    ctx.setLineDash([12, 8]);
    D.rr(cx - half, cy - half, half * 2, half * 2, 18, null, '#e8590c', 4);
    ctx.restore();
    const w = 116;
    const total = w * 3 + 16;
    const x0 = U.clamp(cx - total / 2, SHEET.x + 8, SHEET.x + SHEET.w - total - 8);
    const below = cy + half + 12;
    const y = below + 96 <= SHEET.y + SHEET.h - 4 ? below : cy - half - 12 - 96;
    const size = s.size == null ? 1 : s.size;
    const tools = [
      ['bigger', '크게', size === STICKER_SIZES.length - 1, () => this.resize(1)],
      ['smaller', '작게', size === 0, () => this.resize(-1)],
      ['rotate', '돌리기', false, () => this.rotate()],
    ];
    tools.forEach(([id, label, disabled, onTap], i) => D.button({ id: 'book-' + id, x: x0 + i * (w + 8), y, w, h: 96, label, size: 32, disabled, onTap }));
  },
};
