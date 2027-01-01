'use strict';
/*
 * STORE (편의점 스티커 가게, 2D): 하굣길에 편의점 문으로 들어온다 (COMMUTE → STORE → 같은 문 앞으로 돌아감).
 * 포인트로 스티커를 산다. 같은 것을 여러 번 살 수 있고, 산 것은 스티커북 상자로 간다. 물건은 data/shop.js, 그림은 shop-art.js.
 */
const SHELF = { x: 164, y: 110, w: 1100, h: 488, cols: 6 };

Scenes.STORE = {
  pausable: true,

  /** tab: 스티커북에 다녀와도 보던 칸 그대로 */
  enter(arg = {}) {
    this.t = 0;
    this.tab = arg.tab || 0;
    this.pick = null; // 살까 말까 고르는 중인 스티커
    this.sold = null; // 방금 산 것 { id, t }
    this.msg = LINES.store.hello;
    if (!arg.tab && !arg.seen) Guide.first('store', () => Voice.speak(this.msg));
  },
  guideId: () => 'store',
  update(dt) {
    this.t += dt;
    if (this.sold && (this.sold.t += dt) > 1.2) this.sold = null;
  },
  say(text) {
    this.msg = text;
    Voice.speak(text);
  },
  /** 상자에 있는 같은 스티커 수 */
  inBox: (id) => G.save.stickers.filter((s) => s.id === id && s.x == null).length,
  cellRect(i) {
    const rows = Math.ceil(SHOP_TABS[this.tab].items.length / SHELF.cols);
    const w = SHELF.w / SHELF.cols;
    const h = SHELF.h / rows;
    return { x: SHELF.x + (i % SHELF.cols) * w, y: SHELF.y + Math.floor(i / SHELF.cols) * h, w, h };
  },
  choose(it) {
    Sfx.tap();
    this.pick = it;
    this.say(G.save.points >= it.price ? LINES.store.ask : LINES.store.short);
  },
  cancel() {
    Sfx.tap();
    this.pick = null;
    this.msg = LINES.store.hello;
  },
  buy() {
    const it = this.pick;
    if (!it || G.save.points < it.price) return;
    G.save.points -= it.price;
    G.save.stickers.push({ id: it.id, x: null, y: null });
    Store.persist();
    this.pick = null;
    this.sold = { id: it.id, t: 0 };
    Sfx.good();
    this.say(LINES.store.bought);
  },
  leave() {
    goto('COMMUTE', { home: true, at: 'store' });
  },

  // ───────── 그리기 ─────────
  render() {
    fillScreen('#fff4e0');
    // 차양과 바닥
    const left = Math.floor(-view.ox / view.scale / 80) * 80;
    for (let x = left, i = 0; x < W - left; x += 80, i++) {
      D.rr(x, -60, 80, 156, 26, i % 2 ? '#ffffff' : '#2b9348');
    }
    ctx.fillStyle = '#e9c891';
    ctx.fillRect(left, 604, W - left * 2, 400);
    this.renderTabs();
    this.renderShelf();
    this.renderBottom();
    drawPointBox(560, 12, 250);
    if (this.sold) this.renderSold();
    if (this.pick) this.renderPick();
  },
  renderTabs() {
    SHOP_TABS.forEach((tab, i) => {
      const on = i === this.tab;
      D.button({
        id: 'shop-tab-' + tab.id, x: 16, y: 110 + i * 99, w: 136, h: 92, fill: on ? '#ffe066' : '#ffffff', stroke: on ? '#e8590c' : null,
        draw: (x, y) => {
          this.art(tab.icon, x + 68, y + 34, 58, i === this.tab ? this.t : 0);
          D.text(tab.name, x + 68, y + 76, { size: 23 });
        },
        onTap: () => {
          Sfx.tap();
          this.tab = i;
        },
      });
    });
  },
  art(id, x, y, s, t = this.t) {
    ctx.save();
    ctx.translate(x, y);
    drawStickerArt(id, s, t);
    ctx.restore();
  },
  renderShelf() {
    const tab = SHOP_TABS[this.tab];
    D.rr(SHELF.x - 4, SHELF.y - 2, SHELF.w + 8, SHELF.h + 6, 20, '#c98f5a', '#8d5524', 4);
    tab.items.forEach((it, i) => {
      const r = this.cellRect(i);
      const roomy = r.h > 200;
      const can = G.save.points >= tab.price;
      const n = this.inBox(it.id);
      D.button({
        id: 'shop-' + it.id, x: r.x + 6, y: r.y + 6, w: r.w - 12, h: r.h - 16, r: 16, fill: '#fffdf7',
        draw: (x, y) => {
          const cx = x + (r.w - 12) / 2;
          this.art(it.id, cx, y + (roomy ? 84 : 52), roomy ? 138 : 92);
          if (roomy) D.text(it.name, cx, y + 168, { size: it.name.length > 6 ? 22 : 25 });
          const py = y + r.h - 16 - 24;
          D.rr(cx - 50, py - 18, 100, 36, 18, can ? '#fff3bf' : '#e9ecef');
          drawCoin(cx - 30, py, 13);
          D.text(`${tab.price}점`, cx + 14, py + 1, { size: 23, color: can ? '#d9480f' : '#868e96' });
          if (n) {
            D.rr(x + r.w - 62, y + 6, 44, 28, 14, '#2b9348');
            D.text('×' + n, x + r.w - 40, y + 21, { size: 20, color: '#ffffff' });
          }
        },
        onTap: () => this.choose({ ...it, price: tab.price }),
      });
    });
  },
  renderBottom() {
    D.button({ id: 'store-leave', x: 16, y: 612, w: 136, h: 96, label: '나가기', size: 34, fill: '#ff9f1c', color: '#ffffff', onTap: () => this.leave() });
    this.clerk(206, 660);
    D.rr(256, 614, 590, 90, 26, 'rgba(255,255,255,0.97)', '#2b2d42', 3);
    let size = 32;
    ctx.font = D.font(size);
    while (size > 22 && ctx.measureText(this.msg).width > 556) ctx.font = D.font(--size);
    D.text(this.msg, 551, 660, { size });
    if (Voice.ok) D.button({ id: 'speak-msg', x: 860, y: 612, w: 96, h: 96, label: '🔊', size: 44, onTap: () => Voice.speak(this.msg) });
    D.button({ id: 'sticker-book', x: 1000, y: 612, w: 264, h: 96, label: '📖 스티커북', size: 36, onTap: () => goto('STICKER_BOOK', { back: 'STORE', arg: { tab: this.tab, seen: true } }) });
  },
  /** 초록 모자를 쓴 점원 */
  clerk(x, y) {
    D.circle(x, y + 2, 38, '#5c4033');
    D.circle(x, y + 8, 31, '#ffe0c7');
    ctx.fillStyle = '#2b9348';
    ctx.beginPath();
    ctx.arc(x, y - 2, 36, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    D.rr(x - 42, y - 8, 84, 10, 5, '#237a3b');
    for (const k of [-1, 1]) {
      D.circle(x + k * 12, y + 13, 4, '#2b2d42');
      D.circle(x + k * 20, y + 22, 5, '#ffb3c1');
    }
    ctx.beginPath();
    ctx.arc(x, y + 19, 8, 0.3, Math.PI - 0.3);
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 3;
    ctx.stroke();
  },
  /** 방금 산 스티커가 스티커북 버튼으로 날아간다 */
  renderSold() {
    const k = U.clamp((this.sold.t - 0.35) / 0.85, 0, 1);
    const e = k * k * (3 - 2 * k);
    this.art(this.sold.id, U.lerp(640, 1040, e), U.lerp(330, 650, e) - Math.sin(e * Math.PI) * 60, U.lerp(230, 50, e));
  },
  renderPick() {
    const it = this.pick;
    const have = G.save.points;
    const can = have >= it.price;
    fillScreen('rgba(20, 24, 40, 0.55)');
    D.blocker();
    D.rr(300, 104, 680, 500, 36, '#fffdf7', '#2b2d42', 4);
    this.art(it.id, 470, 300, 270);
    D.text(it.name, 790, 190, { size: it.name.length > 7 ? 33 : 42 });
    drawCoin(718, 262, 24);
    D.text(`${it.price}점`, 800, 264, { size: 42, color: '#d9480f' });
    D.text(can ? `사면 ${have - it.price}점 남아요` : `${it.price - have}점 더 모아요`, 790, 330, { size: 30, color: can ? '#2b9348' : '#e03131' });
    D.text(can ? `지금 ${have}점` : `지금 ${have}점 · 수업 하나에 ${POINTS.lesson}점`, 790, 378, { size: 25, color: '#495057' });
    D.button({ id: 'shop-no', x: 336, y: 480, w: 290, h: 100, label: can ? '안 살래요' : '알겠어요', size: 38, onTap: () => this.cancel() });
    D.button({ id: 'shop-buy', x: 654, y: 480, w: 290, h: 100, label: '살래요!', size: 42, fill: '#06d6a0', color: '#ffffff', disabled: !can, onTap: () => this.buy() });
  },
};
