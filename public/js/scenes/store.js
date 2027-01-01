'use strict';
/*
 * STORE (편의점, 2D): 하굣길에 편의점 문으로 들어온다 (COMMUTE → STORE → 같은 문 앞으로 돌아감). 포인트로 산다.
 *  - 스티커: 같은 것을 여러 번 살 수 있고 스티커북 상자로 간다. 물건은 data/shop.js, 그림은 shop-art.js.
 *  - 간식: 자리에서 먹거나(SNACK) 가방에 담아 걸으면서 먹는다. 물건은 data/snack.js, 그림은 snack-art.js.
 *  - 꾸미기: 한 번만 산다(save.owned). 내 캐릭터가 입은 모습을 먼저 보고, 산 뒤 바로 입을 수 있다. 물건은 wardrobe.js DECO_TABS.
 */
const SHELF = { x: 164, y: 110, w: 1100, h: 488, cols: 6 };
const STORE_DEPTS = [
  { id: 'sticker', name: '스티커', icon: '🌟', tabs: SHOP_TABS },
  { id: 'deco', name: '꾸미기', icon: '🎀', tabs: DECO_TABS },
  { id: 'snack', name: '간식', icon: '🍙', tabs: SNACK_TABS },
];

Scenes.STORE = {
  pausable: true,

  /** dept·tab: 스티커북에 다녀와도 보던 진열대 그대로 */
  enter(arg = {}) {
    this.t = 0;
    this.dept = arg.dept || 0;
    this.tab = arg.tab || 0;
    this.pick = null; // 살까 말까 고르는 중인 물건
    this.look = null; // 고른 꾸미기를 내 캐릭터가 입은 그림
    this.sold = null; // 방금 산 스티커 { id, t }
    this.msg = LINES.store.hello;
    if (!arg.seen) Guide.first('store', () => Voice.speak(this.msg));
  },
  guideId: () => 'store',
  update(dt) {
    this.t += dt;
    if (this.sold && (this.sold.t += dt) > 1.2) this.sold = null;
    if (this.deco()) DressCard.next(this.shelf().items);
  },
  say(text) {
    this.msg = text;
    Voice.speak(text);
  },
  deco() {
    return STORE_DEPTS[this.dept].id === 'deco';
  },
  shelf() {
    return STORE_DEPTS[this.dept].tabs[this.tab];
  },
  /** 상자에 있는 같은 스티커 수 */
  inBox: (id) => G.save.stickers.filter((s) => s.id === id && s.x == null).length,
  cellRect(i) {
    const rows = Math.ceil(this.shelf().items.length / SHELF.cols);
    const w = SHELF.w / SHELF.cols;
    const h = Math.min(SHELF.h / rows, 244);
    return { x: SHELF.x + (i % SHELF.cols) * w, y: SHELF.y + Math.floor(i / SHELF.cols) * h, w, h };
  },
  choose(it) {
    Sfx.tap();
    this.pick = it;
    if (it.snack) this.say(G.save.points < it.price ? LINES.store.short : Mood.full() ? LINES.snack.full : LINES.snack.ask);
    else if (it.cat) {
      this.look = DressCard.tryOn(it.cat, it.id);
      this.say(Wardrobe.owns(it.cat, it) ? LINES.store.have : G.save.points >= it.price ? LINES.store.askDeco : LINES.store.short);
    } else this.say(G.save.points >= it.price ? LINES.store.ask : LINES.store.short);
  },
  cancel(msg = LINES.store.hello) {
    Sfx.tap();
    this.pick = null;
    this.look = null;
    if (msg === LINES.store.hello) this.msg = msg;
    else this.say(msg);
  },
  buy() {
    const it = this.pick;
    if (!it || G.save.points < it.price) return;
    G.save.points -= it.price;
    if (it.cat) {
      G.save.owned.push(`${it.cat}:${it.id}`);
      this.pick = { ...it, fresh: true }; // 그대로 「지금 해 볼까요?」로 이어진다
      this.say(LINES.store.boughtDeco);
    } else {
      G.save.stickers.push({ id: it.id, x: null, y: null });
      this.pick = null;
      this.sold = { id: it.id, t: 0 };
      this.say(LINES.store.bought);
    }
    Store.persist();
    Sfx.good();
  },
  /** 간식 사기: 자리에서 먹기(eat) 또는 가방에 담기 */
  buySnack(eat) {
    const it = this.pick;
    if (!it || G.save.points < it.price || (eat ? Mood.full() : G.save.snacks.length >= SNACK_BAG)) return;
    G.save.points -= it.price;
    Sfx.good();
    if (!eat) G.save.snacks.push(it.id);
    Store.persist();
    if (eat) goto('SNACK', { id: it.id });
    else this.cancel(LINES.snack.bag);
  },
  /** 가진 꾸미기를 바로 입는다 */
  wear() {
    Wardrobe.putOn(this.pick.cat, this.pick.id);
    Store.persist();
    this.cancel(LINES.store.wear);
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
    this.renderDepts();
    if (this.sold) this.renderSold();
    if (this.pick) this.renderPick();
  },
  /** 위쪽: 진열대 고르기 */
  renderDepts() {
    const w = 612 / STORE_DEPTS.length; // 세 칸
    STORE_DEPTS.forEach((dept, i) => {
      const on = i === this.dept;
      D.button({
        id: 'dept-' + dept.id, x: 544 + i * w, y: 8, w: w - 10, h: 92, fill: on ? '#ffe066' : '#ffffff', stroke: on ? '#e8590c' : null,
        draw: (x, y) => {
          D.emoji(dept.icon, x + 36, y + 46, 46);
          D.text(dept.name, x + w / 2 + 24, y + 48, { size: 32 });
        },
        onTap: () => {
          Sfx.tap();
          this.dept = i;
          this.tab = 0;
        },
      });
    });
  },
  renderTabs() {
    STORE_DEPTS[this.dept].tabs.forEach((tab, i) => {
      const on = i === this.tab;
      D.button({
        id: 'shop-tab-' + tab.id, x: 16, y: 110 + i * 99, w: 136, h: 92, fill: on ? '#ffe066' : '#ffffff', stroke: on ? '#e8590c' : null,
        draw: (x, y) => {
          this.art(tab.icon, x + 68, y + 34, 58, i === this.tab ? this.t : 0);
          D.text(tab.name, x + 68, y + 76, { size: tab.name.length > 4 ? 21 : 23 });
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
    const tab = this.shelf();
    D.rr(SHELF.x - 4, SHELF.y - 2, SHELF.w + 8, SHELF.h + 6, 20, '#c98f5a', '#8d5524', 4);
    tab.items.forEach((it, i) => {
      const r = this.cellRect(i);
      const roomy = r.h > 155;
      const price = it.price || tab.price;
      const mine = !!it.cat && Wardrobe.owns(it.cat, it);
      const can = G.save.points >= price;
      const n = it.cat || it.snack ? 0 : this.inBox(it.id);
      D.button({
        id: `shop-${it.cat ? it.cat + '-' : ''}${it.id}`, x: r.x + 6, y: r.y + 6, w: r.w - 12, h: r.h - 16, r: 16, fill: mine ? '#ebfbee' : '#fffdf7',
        draw: (x, y) => {
          const cx = x + (r.w - 12) / 2;
          const py = y + r.h - 16 - 24;
          if (it.cat) {
            const pic = DressCard.get(it.cat, it.id);
            const ph = Math.min(r.h - 102, 126); // 이름과 값 자리를 뺀 높이
            const pw = Math.min(r.w - 24, ph * 2);
            const sw = (DressCard.H * pw) / ph; // 그림 양옆 빈 곳은 잘라 낸다
            if (pic) ctx.drawImage(pic, (DressCard.W - sw) / 2, 0, sw, DressCard.H, cx - pw / 2, y + 8, pw, ph);
            D.text(it.name, cx, py - 36, { size: it.name.length > 6 ? 21 : 24 });
          } else if (it.snack) {
            SnackArt.draw(it.id, cx, y + 70, 124);
            D.text(it.name, cx, y + 150, { size: 26 });
            D.text(`기분 +${it.mood}`, cx, y + 180, { size: 21, color: '#e8590c' });
          } else {
            this.art(it.id, cx, y + (roomy ? 84 : 52), roomy ? 138 : 92);
            if (roomy) D.text(it.name, cx, y + 168, { size: it.name.length > 6 ? 22 : 25 });
          }
          if (mine) {
            D.text('✔ 있어요', cx, py + 1, { size: 24, color: '#2b9348' });
            return;
          }
          D.rr(cx - 54, py - 18, 108, 36, 18, can ? '#fff3bf' : '#e9ecef');
          drawCoin(cx - 33, py, 13);
          D.text(`${price}점`, cx + 14, py + 1, { size: 23, color: can ? '#d9480f' : '#868e96' });
          if (n) {
            D.rr(x + r.w - 62, y + 6, 44, 28, 14, '#2b9348');
            D.text('×' + n, x + r.w - 40, y + 21, { size: 20, color: '#ffffff' });
          }
        },
        onTap: () => this.choose({ ...it, price }),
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
    if (STORE_DEPTS[this.dept].id === 'snack') {
      // 가방에 담은 간식
      D.rr(1000, 614, 264, 90, 26, 'rgba(255,255,255,0.97)', '#2b2d42', 3);
      D.emoji('🎒', 1038, 660, 50);
      for (let i = 0; i < SNACK_BAG; i++) {
        D.rr(1068 + i * 64, 630, 58, 58, 14, '#f1f3f5', '#adb5bd', 2);
        if (G.save.snacks[i]) SnackArt.draw(G.save.snacks[i], 1097 + i * 64, 659, 52);
      }
      return;
    }
    D.button({ id: 'sticker-book', x: 1000, y: 612, w: 264, h: 96, label: '📖 스티커북', size: 36, onTap: () => goto('STICKER_BOOK', { back: 'STORE', arg: { dept: this.dept, tab: this.tab, seen: true } }) });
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
    const mine = !!it.cat && Wardrobe.owns(it.cat, it);
    if (it.snack) SnackArt.draw(it.id, 480, 296, 290);
    else if (this.look) ctx.drawImage(this.look, 334, 124, 300, 343);
    else this.art(it.id, 470, 300, 270);
    if (mine) {
      D.text(it.name, 800, 210, { size: it.name.length > 7 ? 33 : 42 });
      D.text(it.fresh ? '🎉 이제 내 거예요!' : '✔ 가지고 있어요', 800, 290, { size: 32, color: '#2b9348' });
      D.text('지금 해 볼까요?', 800, 350, { size: 32 });
      D.button({ id: 'deco-later', x: 336, y: 480, w: 290, h: 100, label: '나중에', size: 38, onTap: () => this.cancel(it.fresh ? LINES.store.keep : undefined) });
      D.button({ id: 'deco-wear', x: 654, y: 480, w: 290, h: 100, label: '해 볼래요!', size: 42, fill: '#ff9f1c', color: '#ffffff', onTap: () => this.wear() });
      return;
    }
    D.text(it.name, 790, 190, { size: it.name.length > 7 ? 33 : 42 });
    drawCoin(718, 262, 24);
    D.text(`${it.price}점`, 800, 264, { size: 42, color: '#d9480f' });
    D.text(can ? `사면 ${have - it.price}점 남아요` : `${it.price - have}점 더 모아요`, 790, 330, { size: 30, color: can ? '#2b9348' : '#e03131' });
    D.text(can ? `지금 ${have}점` : `지금 ${have}점 · 수업 하나에 ${POINTS.lesson}점`, 790, 378, { size: 25, color: '#495057' });
    if (it.snack) {
      const bagFull = G.save.snacks.length >= SNACK_BAG;
      if (can) D.text(Mood.full() ? '오늘은 배불러요' : bagFull ? LINES.snack.bagFull : `오늘 먹은 간식 ${Mood.eaten()} / ${SNACK_DAY}`, 790, 430, { size: 25, color: '#e8590c' });
      const two = (a, b, color) => (x, y) => {
        D.text(a, x + 99, y + 34, { size: 30, color });
        D.text(b, x + 99, y + 70, { size: 30, color });
      };
      D.button({ id: 'shop-no', x: 326, y: 480, w: 198, h: 100, label: can ? '안 살래요' : '알겠어요', size: 33, onTap: () => this.cancel() });
      D.button({ id: 'snack-bag', x: 541, y: 480, w: 198, h: 100, fill: '#ffe066', disabled: !can || bagFull, draw: two('🎒 가방에', '담을래요', '#2b2d42'), onTap: () => this.buySnack(false) });
      D.button({ id: 'snack-eat', x: 756, y: 480, w: 198, h: 100, fill: '#06d6a0', disabled: !can || Mood.full(), draw: two('😋 여기서', '먹을래요', '#ffffff'), onTap: () => this.buySnack(true) });
      return;
    }
    D.button({ id: 'shop-no', x: 336, y: 480, w: 290, h: 100, label: can ? '안 살래요' : '알겠어요', size: 38, onTap: () => this.cancel() });
    D.button({ id: 'shop-buy', x: 654, y: 480, w: 290, h: 100, label: '살래요!', size: 42, fill: '#06d6a0', color: '#ffffff', disabled: !can, onTap: () => this.buy() });
  },
};
