'use strict';
/*
 * 내 작품 전시 (plan.md v1.22): 그림(Gallery)과 스티커 도화지를 방·부엌·학교·미술학원 벽에 건다.
 *  - 작품의 이름표(ref): 그림은 'a:<그림 id>', 스티커 도화지는 'b:<0~3>'
 *  - save.show = { 자리: ref }. 한 작품은 한 자리에만 걸린다. 스티커 도화지는 걸린 채로 스티커북을 따라 바뀐다.
 *  - GALLERY 장면(2D) = 「내 작품」: { place, back, arg }. 끌거나 눌러서 걸고, 내리고, 버린다. 버린 것은 되돌릴 수 없다.
 */
const SHOW_PLACES = [
  { id: 'room', icon: '🛏️', name: '내 방', n: 5, wall: '#ffe8d6', floor: '#e9c46a' },
  { id: 'kitchen', icon: '🍳', name: '부엌', n: 2, wall: '#fff4e6', floor: '#e9b872' },
  { id: 'school', icon: '🏫', name: '학교', n: 4, wall: '#fdf0d5', floor: '#d9b382' },
  { id: 'academy', icon: '🎨', name: '미술학원', n: 4, wall: '#ffe8cc', floor: '#e0a96d' },
];
const SHOW_COLORS = ['#ff8787', '#4dabf7', '#51cf66', '#fcc419', '#b197fc'];

const Show = {
  sheets: {}, // 스티커 도화지 그림 (화면이 바뀔 때마다 비운다)
  slots: (place) => Array.from({ length: SHOW_PLACES.find((p) => p.id === place).n }, (_, i) => `${place}-${i}`),
  /** 저장 값에서 아는 자리·이름표만. 같은 작품은 한 번만 */
  clean(v) {
    const out = {};
    for (const p of SHOW_PLACES) for (const s of this.slots(p.id)) if (/^(a:[0-9a-z]{2,16}|b:[0-3])$/.test(v[s]) && !Object.values(out).includes(v[s])) out[s] = v[s];
    return out;
  },
  /** 지금 걸린 것. 옛 저장이면 학교·학원 벽을 최근 그림으로 채워 준다 (전에는 저절로 걸려 있었다) */
  get map() {
    if (!G.save.show) {
      G.save.show = {};
      for (const room in ART_KEYS) for (const a of Gallery.all(room).slice(-4).reverse()) this.autoHang(room, a);
    }
    return G.save.show;
  },
  /** v1.21까지 내 방에 건 한 점을 옮긴다. 전시실에서 빠진 그림이면 도로 넣는다 */
  adoptWall(work) {
    if (!work) return;
    if (!Gallery.find(work.id)) {
      Gallery.all('academy').unshift(work);
      Gallery.save('academy');
    }
    const free = this.free('room');
    if (free) this.hang('a:' + work.id, free);
  },
  /** 첫 화면에서 한 번 */
  adopt() {
    if (G.admin) return;
    const work = Gallery.clean([Gallery.read(WALL_KEY)])[0];
    if (!work) return;
    this.adoptWall(work);
    localStorage.removeItem(WALL_KEY);
  },

  // ───────── 작품 ─────────
  /** 이름표 → Gallery.frame이 그릴 수 있는 것 (없어진 그림이면 null) */
  get(ref) {
    if (!ref) return null;
    if (ref[0] === 'a') return Gallery.find(ref.slice(2));
    const page = +ref.slice(2);
    return { canvas: this.sheet(page), title: BOOK_PAGES[page].name };
  },
  list(place) {
    return this.slots(place).map((s) => this.get(this.map[s]));
  },
  onSheet: (page) => G.save.stickers.filter((s) => s.x != null && (s.page || 0) === page),
  /** 스티커 도화지를 작은 종이에 그린다 */
  sheet(page) {
    if (!this.sheets[page]) {
      const cv = Object.assign(document.createElement('canvas'), { width: 500, height: 280 });
      const main = ctx;
      ctx = cv.getContext('2d');
      try {
        ctx.scale(0.5, 0.5);
        BOOK_PAGES[page].draw();
        for (const s of this.onSheet(page)) {
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(((s.rot || 0) * Math.PI) / 4);
          drawStickerArt(s.id, Scenes.STICKER_BOOK.sizeOf(s), 0);
          ctx.restore();
        }
      } finally {
        ctx = main;
      }
      this.sheets[page] = cv;
    }
    return this.sheets[page];
  },
  /** 내가 가진 모든 작품: 꾸민 도화지 → 최근 그림부터 */
  all() {
    const sheets = BOOK_PAGES.map((_, i) => i).filter((i) => this.onSheet(i).length || this.slotOf('b:' + i)).map((i) => 'b:' + i);
    const arts = Object.keys(ART_KEYS).flatMap((room) => Gallery.all(room).slice().reverse()).sort((a, b) => b.day - a.day);
    return [...sheets, ...new Set(arts.map((a) => 'a:' + a.id))];
  },

  // ───────── 걸기·내리기·버리기 ─────────
  slotOf(ref) {
    return Object.keys(this.map).find((s) => this.map[s] === ref) || null;
  },
  free(place) {
    return this.slots(place).find((s) => !this.get(this.map[s])) || null;
  },
  /** 걸기: 다른 자리에 있었으면 옮기고, 찬 자리면 서로 바꾼다 */
  hang(ref, slot) {
    const from = this.slotOf(ref);
    const was = this.map[slot];
    if (from === slot) return;
    if (from) delete this.map[from];
    if (from && this.get(was)) this.map[from] = was;
    this.map[slot] = ref;
    Store.persist();
  },
  down(ref) {
    const s = this.slotOf(ref);
    if (s) delete this.map[s];
    Store.persist();
  },
  /** 새로 그린 그림: 그린 곳에 빈자리가 있으면 건다 */
  autoHang(place, work) {
    const free = this.free(place);
    if (free && !this.slotOf('a:' + work.id)) this.hang('a:' + work.id, free);
  },
  /** 버리기 (되돌릴 수 없다). 도화지는 꾸민 모양만 사라지고 스티커는 상자로 */
  trash(ref) {
    this.down(ref);
    if (ref[0] === 'a') Gallery.remove(ref.slice(2));
    else for (const s of this.onSheet(+ref.slice(2))) Object.assign(s, { x: null, y: null, page: 0, size: 1, rot: 0 });
    this.sheets = {};
    Store.persist();
  },

  // ───────── 3D 벽 ─────────
  /** owner: 장면, spots: [{ x, y, z, w, ry }] 자리마다 벽에서의 위치. 액자까지 한 장의 그림이라 하나에 한 번만 그린다 */
  hang3D(owner, place, spots, scene) {
    this.list(place).forEach((a, i) => {
      if (!a) return;
      const put = () => {
        const into = scene && !owner.three ? scene : owner.three && owner.three.scene;
        if (!into || (owner.three && scene && owner.three.scene !== scene)) return; // 벌써 떠난 장면
        const cv = Object.assign(document.createElement('canvas'), { width: 512, height: 306 });
        const c = cv.getContext('2d');
        c.fillStyle = SHOW_COLORS[i];
        c.fillRect(0, 0, 512, 306);
        c.drawImage(a.canvas || Gallery.pic(a), 14, 14, 484, 278);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        const { x, y, z, w, ry = 0 } = spots[i];
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.598), new THREE.MeshBasicMaterial({ map: tex }));
        m.position.set(x, y, z);
        m.rotation.y = ry;
        m.name = 'my-art';
        into.add(m);
        owner.wallArt = m;
      };
      const im = a.canvas ? null : Gallery.pic(a);
      if (!im || (im.complete && im.naturalWidth)) put();
      else {
        const at = owner.three && owner.three.scene;
        im.addEventListener('load', () => {
          if (!at || (owner.three && owner.three.scene === at)) put();
        }, { once: true });
      }
    });
  },
};

// ───────── 「내 작품」 화면 ─────────
const SHOW_WALL = { x: 20, y: 104, w: 1050, h: 278 };
const SHOW_BIN = { x: 1086, y: 128, w: 178, h: 254 };
const SHOW_CARD = { w: 140, h: 82, n: 14, cols: 7 };

Scenes.GALLERY = {
  pausable: true,
  enter(arg = {}) {
    this.back = arg.back || 'TITLE';
    this.backArg = arg.arg;
    this.t = 0;
    this.place = arg.place || (this.back === 'SCHOOL' ? 'school' : 'room');
    this.page = 0;
    this.pick = null; // 눌러서 고른 작품
    this.big = null; // 크게 보는 작품
    this.ask = null; // 버릴지 묻는 작품
    this.junk = null; // 구겨져 들어가는 중 { art, x, y, t }
    this.drag = null; // { id, ref, x, y, sx, sy, moved, slot }
    this.refresh();
    this.msg = this.items.length ? LINES.show.start : LINES.show.none;
    if (this.items.length) Guide.first('show', () => {});
  },
  guideId: () => 'show',
  update(dt) {
    this.t += dt;
    if (this.junk && (this.junk.t += dt) > 0.9) this.junk = null;
  },
  refresh() {
    this.items = Show.all();
    this.page = Math.min(this.page, this.pages() - 1);
  },
  pages() {
    return Math.max(1, Math.ceil(this.items.length / SHOW_CARD.n));
  },

  // ───────── 자리 ─────────
  slotRects() {
    const slots = Show.slots(this.place);
    const n = slots.length;
    const w = { 5: 184, 4: 222, 2: 320 }[n];
    const h = w * 0.58;
    const gap = (SHOW_WALL.w - w * n) / (n + 1);
    return slots.map((slot, i) => ({ slot, x: SHOW_WALL.x + gap + i * (w + gap), y: SHOW_WALL.y + (208 - h) / 2 + 8, w, h }));
  },
  cards() {
    return this.items.slice(this.page * SHOW_CARD.n, (this.page + 1) * SHOW_CARD.n).map((ref, i) => ({ ref, x: 32 + (i % SHOW_CARD.cols) * 176, y: 398 + Math.floor(i / SHOW_CARD.cols) * 104, ...SHOW_CARD }));
  },
  /** p에서 가장 가까운 액자 (손가락이 조금 빗나가도 걸린다) */
  slotAt(p, more = 24) {
    return this.slotRects().find((r) => U.inRect(p, { x: r.x - more, y: r.y - more, w: r.w + more * 2, h: r.h + more * 2 }));
  },

  // ───────── 입력: 끌거나, 눌러서 고른 뒤 자리를 누른다 ─────────
  onDown(p) {
    if (this.drag || this.big || this.ask) return;
    const s = this.slotAt(p, 4);
    const hung = s && Show.get(Show.map[s.slot]) ? Show.map[s.slot] : null;
    const c = this.cards().find((r) => U.inRect(p, { x: r.x - 12, y: r.y - 6, w: r.w + 24, h: 102 }));
    this.drag = { id: p.id, ref: hung || (c && c.ref) || null, from: hung ? s.slot : null, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
  },
  onMove(p) {
    const d = this.drag;
    if (!d || d.id !== p.id) return;
    d.x = p.x;
    d.y = p.y;
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) > 14) {
      d.moved = true;
      this.pick = null;
      if (d.ref) Sfx.tap();
    }
  },
  onUp(p, cancelled) {
    const d = this.drag;
    if (!d || d.id !== p.id) return;
    this.drag = null;
    if (cancelled) return;
    if (!d.moved) {
      this.tap(p, d.ref);
      return;
    }
    if (!d.ref) return;
    const s = this.slotAt(p);
    if (U.inRect(p, SHOW_BIN)) this.askTrash(d.ref);
    else if (s) this.hang(d.ref, s.slot);
    else if (d.from) this.down(d.ref);
  },
  tap(p, ref) {
    const s = this.slotAt(p, 4);
    if (this.pick && s) this.hang(this.pick, s.slot);
    else if (this.pick && U.inRect(p, SHOW_BIN)) this.askTrash(this.pick);
    else if (ref && ref === this.pick) {
      this.big = ref;
      Sfx.tap();
    } else {
      this.pick = ref;
      this.msg = ref ? LINES.show.picked : this.items.length ? LINES.show.start : LINES.show.none;
      if (ref) Sfx.tap();
    }
  },
  onPause() {
    this.drag = null;
  },
  hang(ref, slot) {
    this.pick = null;
    Show.hang(ref, slot);
    this.msg = LINES.show.hung;
    Sfx.good();
  },
  down(ref) {
    this.pick = null;
    Show.down(ref);
    this.msg = LINES.show.down;
    Sfx.tap();
    this.refresh();
  },
  askTrash(ref) {
    this.pick = null;
    this.ask = ref;
    this.msg = ref[0] === 'b' ? LINES.show.askSheet : LINES.show.ask;
    Sfx.tap();
  },
  answer(yes) {
    const ref = this.ask;
    this.ask = null;
    Sfx.tap();
    this.msg = yes ? LINES.show.gone : LINES.show.keep;
    if (!yes) return;
    const art = Show.get(ref);
    this.junk = { art: art.canvas ? { canvas: art.canvas } : art, t: 0 };
    Show.trash(ref);
    this.refresh();
    for (let i = 0; i < 6; i++) Sfx.tone(180 + Math.random() * 260, 0.05, 'sawtooth', 0.03, i * 0.07); // 바스락
    Sfx.tone(140, 0.16, 'sine', 0.1, 0.72); // 툭
  },

  // ───────── 그리기 ─────────
  render() {
    fillScreen('#fdf0d5');
    const P = SHOW_PLACES.find((p) => p.id === this.place);
    SHOW_PLACES.forEach((p, i) => {
      const on = p === P;
      D.button({
        id: 'place-' + p.id, x: 540 + i * 156, y: 10, w: 148, h: 88, fill: on ? '#ff9f1c' : '#ffffff',
        draw: (x, y) => {
          D.emoji(p.icon, x + 74, y + 30, 38);
          D.text(`${p.name} ${Show.list(p.id).filter(Boolean).length}/${p.n}`, x + 74, y + 68, { size: 22, color: on ? '#ffffff' : '#2b2d42' });
        },
        onTap: () => {
          this.place = p.id;
          Sfx.tap();
        },
      });
    });
    // 고른 장소의 벽
    const B = SHOW_WALL;
    D.rr(B.x, B.y, B.w, B.h, 22, P.wall, '#2b2d42', 4);
    ctx.save();
    D.path(B.x + 2, B.y + 2, B.w - 4, B.h - 4, 20);
    ctx.clip();
    ctx.fillStyle = P.floor;
    ctx.fillRect(B.x, B.y + 226, B.w, 60);
    ctx.restore();
    D.text(`${P.icon} ${P.name}`, B.x + B.w / 2, B.y + 253, { size: 26, color: '#5c4326' });
    const d = this.drag && this.drag.moved && this.drag.ref ? this.drag : null;
    const over = d && this.slotAt(d);
    this.slotRects().forEach((r, i) => {
      const a = Show.get(Show.map[r.slot]);
      const aim = (over && over.slot === r.slot) || (this.pick && Math.sin(this.t * 6) > 0);
      if (a) {
        if (d && d.from === r.slot) ctx.globalAlpha = 0.3;
        Gallery.frame(a, r.x, r.y, r.w, SHOW_COLORS[i]);
        ctx.globalAlpha = 1;
      } else {
        ctx.save();
        ctx.setLineDash([12, 9]);
        D.rr(r.x, r.y, r.w, r.h, 10, 'rgba(255,255,255,0.55)', '#c9a27a', 4);
        ctx.restore();
        D.text(String(i + 1), r.x + r.w / 2, r.y + r.h / 2, { size: 40, color: '#c9a27a' });
      }
      if (aim || this.pick === Show.map[r.slot]) D.rr(r.x - 10, r.y - 10, r.w + 20, r.h + 20, 14, null, '#ff9f1c', 7);
    });
    this.drawBin(d && U.inRect(d, SHOW_BIN));
    // 가진 작품 모두
    for (const c of this.cards()) {
      const a = Show.get(c.ref);
      if (!a) continue;
      const at = Show.slotOf(c.ref);
      if (d && d.ref === c.ref) ctx.globalAlpha = 0.3;
      Gallery.frame(a, c.x, c.y, c.w, c.ref[0] === 'b' ? '#f783ac' : '#a47148');
      ctx.globalAlpha = 1;
      if (this.pick === c.ref) D.rr(c.x - 9, c.y - 9, c.w + 18, c.h + 18, 12, null, '#ff9f1c', 7);
      if (at) {
        D.circle(c.x + c.w - 4, c.y + 6, 19, '#ffffff', '#2b8a3e', 3);
        D.emoji(SHOW_PLACES.find((p) => at.startsWith(p.id)).icon, c.x + c.w - 4, c.y + 7, 24);
      }
    }
    if (!this.items.length) D.text('🎨 아직 작품이 없어요', 640, 490, { size: 36, color: '#7f5539' });
    this.drawBottom();
    if (d) Gallery.frame(Show.get(d.ref), d.x - 95, d.y - 55, 190, '#ff9f1c');
    if (this.junk) this.drawJunk();
    if (this.big) this.drawBig();
    if (this.ask) this.drawAsk();
  },
  drawBin(over) {
    const { x, y, w, h } = SHOW_BIN;
    const cx = x + w / 2;
    D.rr(x, y, w, h, 22, over ? '#ffc9c9' : 'rgba(255,255,255,0.75)', over ? '#e03131' : '#868e96', over ? 7 : 3);
    const open = over || this.junk ? -0.5 : 0;
    ctx.beginPath();
    ctx.moveTo(cx - 52, y + 84);
    ctx.lineTo(cx + 52, y + 84);
    ctx.lineTo(cx + 40, y + 190);
    ctx.lineTo(cx - 40, y + 190);
    ctx.closePath();
    ctx.fillStyle = '#74c0fc';
    ctx.fill();
    ctx.strokeStyle = '#1864ab';
    ctx.lineWidth = 5;
    ctx.stroke();
    for (const k of [-20, 0, 20]) D.rr(cx + k - 3, y + 102, 6, 70, 3, '#339af0');
    ctx.save();
    ctx.translate(cx - 58, y + 80);
    ctx.rotate(open);
    D.rr(0, -16, 116, 18, 8, '#339af0', '#1864ab', 4);
    D.rr(44, -28, 28, 12, 6, '#339af0', '#1864ab', 4);
    ctx.restore();
    D.text('휴지통', cx, y + 222, { size: 28, color: over ? '#c92a2a' : '#495057' });
  },
  drawBottom() {
    D.button({ id: 'gallery-close', x: 20, y: 612, w: 140, h: 96, label: '닫기', size: 36, fill: '#ff9f1c', color: '#ffffff', onTap: () => goto(this.back, this.backArg) });
    D.msgBar(this.msg, 176, 600);
    if (this.pick) {
      const at = Show.slotOf(this.pick);
      D.button({ id: 'art-big', x: 908, y: 612, w: 170, h: 96, label: '🔍 크게', size: 30, onTap: () => { this.big = this.pick; Sfx.tap(); } });
      D.button({ id: 'art-down', x: 1090, y: 612, w: 174, h: 96, label: '내리기', size: 32, fill: '#d0ebff', disabled: !at, onTap: () => this.down(this.pick) });
      return;
    }
    const n = this.pages();
    if (n < 2) return;
    const turn = (k) => () => {
      this.page = (this.page + k + n) % n;
      Sfx.tap();
    };
    D.button({ id: 'gallery-prev', x: 908, y: 612, w: 120, h: 96, label: '◀', size: 42, fill: '#b2f2bb', onTap: turn(-1) });
    D.text(`${this.page + 1}/${n}`, 1086, 662, { size: 32 });
    D.button({ id: 'gallery-next', x: 1144, y: 612, w: 120, h: 96, label: '▶', size: 42, fill: '#b2f2bb', onTap: turn(1) });
  },
  drawBig() {
    const a = Show.get(this.big);
    fillScreen('rgba(20, 24, 40, 0.65)');
    D.blocker();
    Gallery.frame(a, 240, 112, 800);
    D.rr(240, 612, 540, 96, 26, '#fffdf7', '#2b2d42', 3);
    D.text(a.day ? `${a.title} · ${a.day}일째` : `스티커북 · ${a.title}`, 510, 661, { size: 34 });
    D.button({ id: 'art-small', x: 800, y: 612, w: 240, h: 96, label: '작게 보기', size: 36, onTap: () => { this.big = this.pick = null; this.msg = LINES.show.start; Sfx.tap(); } });
  },
  drawAsk() {
    fillScreen('rgba(20, 24, 40, 0.55)');
    D.blocker();
    D.rr(290, 110, 700, 490, 36, '#fffdf7', '#2b2d42', 4);
    Gallery.frame(Show.get(this.ask), 460, 146, 360);
    D.text(this.msg, 640, 416, { size: 33 });
    D.button({ id: 'trash-no', x: 330, y: 464, w: 300, h: 104, label: '그대로 둘래요', size: 36, fill: '#06d6a0', color: '#ffffff', onTap: () => this.answer(false) });
    D.button({ id: 'trash-yes', x: 650, y: 464, w: 300, h: 104, label: '🗑️ 버릴래요', size: 36, onTap: () => this.answer(true) });
  },
  /** 그림이 작아지며 구겨져 종이 공이 되어 휴지통으로 */
  drawJunk() {
    const { art, t } = this.junk;
    const k = U.clamp(t / 0.35, 0, 1);
    const f = U.clamp((t - 0.35) / 0.4, 0, 1);
    const x = U.lerp(640, SHOW_BIN.x + SHOW_BIN.w / 2, f);
    const y = U.lerp(300, SHOW_BIN.y + 110, f) - Math.sin(f * Math.PI) * 130;
    if (f >= 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 7);
    if (k < 1) {
      const w = U.lerp(360, 90, k);
      ctx.scale(1, 1 - k * 0.25);
      Gallery.frame(art, -w / 2, -w * 0.29, w);
    } else {
      ctx.beginPath();
      for (let i = 0; i < 11; i++) ctx.lineTo(Math.cos(i * 0.571) * (i % 2 ? 38 : 47), Math.sin(i * 0.571) * (i % 2 ? 38 : 47));
      ctx.closePath();
      ctx.fillStyle = '#f8f9fa';
      ctx.fill();
      ctx.strokeStyle = '#adb5bd';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      for (const [a, b, c, e] of [[-26, -8, 6, 4], [6, 4, 24, -18], [6, 4, 2, 28]]) {
        ctx.moveTo(a, b);
        ctx.lineTo(c, e);
      }
      ctx.stroke();
    }
    ctx.restore();
  },
};
