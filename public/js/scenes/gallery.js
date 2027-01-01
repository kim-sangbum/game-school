'use strict';
/*
 * 우리 작품: 미술 시간에 그린 그림을 모아 교실 뒤 게시판에 건다.
 *  - Gallery: 저장소. 그림은 커서 진도(save)와 다른 열쇠에 둔다(진도는 점수를 받을 때마다 통째로 저장하므로).
 *    방(room)이 둘이다: school(미술 시간, 「우리 작품」)과 academy(미술 학원 전시실). 내 방 벽에 건 한 점은 따로 복사해 둔다.
 *  - GALLERY 장면(2D): { room, back, arg }. back·arg는 스티커북과 같다.
 */
const ART_KEY = 'hakgyo-ganeun-gil.art.v1';
const ART_KEYS = { school: ART_KEY, academy: 'hakgyo-ganeun-gil.academy-art.v1' };
const WALL_KEY = 'hakgyo-ganeun-gil.wall-art.v1';
const ART_MAX = 24;
const BOARD_N = 8; // 한 번에 보이는 그림 (4×2)

const Gallery = {
  lists: {}, // 방 → [{ day, title, img }] 최근 것이 뒤
  hung: undefined, // 내 방 벽의 그림 (아직 안 읽었으면 undefined)
  pics: new Map(), // img 글자 → Image
  /** 저장 값·불러온 파일에서 그림만 골라낸다 */
  clean(v) {
    if (!Array.isArray(v)) return [];
    return v.filter((a) => a && typeof a.img === 'string' && a.img.length < 400000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(a.img))
      .map((a) => ({ day: Number.isInteger(a.day) && a.day > 0 ? a.day : 1, title: String(a.title || '').slice(0, 20), img: a.img })).slice(-ART_MAX);
  },
  read(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  },
  all(room = 'school') {
    return (this.lists[room] = this.lists[room] || this.clean(this.read(ART_KEYS[room])));
  },
  /** 저장 공간이 모자라면 오래된 그림부터 뺀다 */
  save(room = 'school') {
    const list = this.all(room);
    while (!G.admin) {
      try {
        localStorage.setItem(ART_KEYS[room], JSON.stringify(list));
        return;
      } catch (e) {
        if (list.length < 2) return; // 이번 실행 동안만 유지
        list.shift();
      }
    }
  },
  add(title, img, room = 'school') {
    const list = this.all(room);
    list.push({ day: G.save.day, title, img });
    while (list.length > ART_MAX) list.shift();
    this.save(room);
  },
  replace(list, room = 'school') {
    this.lists[room] = this.clean(list);
    this.pics.clear();
    this.save(room);
  },
  /** 내 방 벽에 건 그림 (없으면 null). 전시실에서 빠져도 벽에는 남는다 */
  wall() {
    if (this.hung === undefined) this.hung = this.clean([this.read(WALL_KEY)])[0] || null;
    return this.hung;
  },
  setWall(work) {
    this.hung = work;
    if (G.admin) return;
    try {
      if (work) localStorage.setItem(WALL_KEY, JSON.stringify(work));
      else localStorage.removeItem(WALL_KEY);
    } catch (e) {
      /* 이번 실행 동안만 유지 */
    }
  },
  /** 액자에 넣어 그린다 (그림은 다음 프레임부터 보일 수 있다) */
  frame(a, x, y, w, color = '#a47148') {
    const h = w * 0.58;
    if (!this.pics.has(a.img)) this.pics.set(a.img, Object.assign(new Image(), { src: a.img }));
    const im = this.pics.get(a.img);
    const b = Math.max(4, w * 0.03);
    D.rr(x - b, y - b + 4, w + b * 2, h + b * 2, 6, 'rgba(0,0,0,0.2)');
    D.rr(x - b, y - b, w + b * 2, h + b * 2, 6, color);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    if (im.complete && im.naturalWidth) ctx.drawImage(im, x, y, w, h);
  },
};

Scenes.GALLERY = {
  pausable: true,
  enter(arg = {}) {
    this.back = arg.back || 'TITLE';
    this.backArg = arg.arg;
    this.t = 0;
    this.room = arg.room || 'school';
    this.items = Gallery.all(this.room).slice().reverse(); // 최근 것부터
    this.page = 0;
    this.big = null;
    this.msg = this.room === 'academy' ? (this.items.length ? LINES.academy.show : LINES.academy.showNone) : this.items.length ? LINES.art.gallery : LINES.art.none;
  },
  update(dt) {
    this.t += dt;
  },
  pages() {
    return Math.max(1, Math.ceil(this.items.length / BOARD_N));
  },
  render() {
    fillScreen('#fdf0d5');
    D.rr(560, 16, 600, 70, 35, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    D.text(`🖼️ ${this.room === 'academy' ? '전시실' : '우리 작품'} ${this.items.length} / ${ART_MAX}`, 860, 52, { size: 32 });
    D.rr(40, 108, 1200, 490, 20, '#d9a066', '#8d5524', 10); // 코르크 게시판
    const COLORS = ['#ff8787', '#4dabf7', '#51cf66', '#fcc419', '#b197fc'];
    this.items.slice(this.page * BOARD_N, (this.page + 1) * BOARD_N).forEach((a, i) => {
      const x = 76 + (i % 4) * 288;
      const y = 134 + Math.floor(i / 4) * 232;
      const w = 264;
      G.buttons.push({ key: 'art-' + i, x: x - 8, y: y - 8, w: w + 16, h: 212, onTap: () => { this.big = a; Sfx.tap(); } });
      Gallery.frame(a, x, y, w, COLORS[(this.page * BOARD_N + i) % 5]);
      D.circle(x + w / 2, y - 6, 8, '#e03131', '#ffffff', 2);
      D.text(`${a.title} · ${a.day}일`, x + w / 2, y + 180, { size: 22, color: '#ffffff', outline: '#8d5524' });
    });
    if (!this.items.length) {
      D.emoji('🎨', 640, 290, 110);
      D.text(this.msg, 640, 410, { size: 36, color: '#ffffff', outline: '#8d5524' });
    }
    D.button({ id: 'gallery-close', x: 40, y: 614, w: 200, h: 96, label: '닫기', size: 38, fill: '#ff9f1c', color: '#ffffff', onTap: () => goto(this.back, this.backArg) });
    const n = this.pages();
    if (n > 1) {
      const turn = (d) => () => {
        this.page = (this.page + d + n) % n;
        Sfx.tap();
      };
      D.button({ id: 'gallery-prev', x: 900, y: 614, w: 110, h: 96, label: '◀', size: 42, fill: '#b2f2bb', onTap: turn(-1) });
      D.text(`${this.page + 1}/${n}`, 1070, 664, { size: 32 });
      D.button({ id: 'gallery-next', x: 1130, y: 614, w: 110, h: 96, label: '▶', size: 42, fill: '#b2f2bb', onTap: turn(1) });
    }
    if (this.big) {
      fillScreen('rgba(20, 24, 40, 0.65)');
      D.blocker();
      Gallery.frame(this.big, 240, 112, 800);
      D.text(`${this.big.title} · ${this.big.day}일째`, 360, 660, { size: 34, color: '#ffffff' });
      Scenes.ART_ACADEMY.wallButton(this.big, 540, 612);
      D.button({ id: 'art-small', x: 876, y: 612, w: 240, h: 96, label: '작게 보기', size: 36, onTap: () => { this.big = null; Sfx.tap(); } });
    }
  },
};
