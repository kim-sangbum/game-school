'use strict';
/*
 * 급식 음식 그림 (plan.md v1.15). data/menu.js의 art를 읽어 그린다.
 *  - FoodArt.draw(음식, x, y, size, left): left는 남은 입 수(3 → 0). 한 입마다 더미가 줄고 그릇이 빈다.
 *  - FoodArt.bite(음식, x, y): 숟가락·젓가락에 올린 한 입
 * 도형이 많아서 음식·남은 양마다 한 번만 그려 캔버스에 남겨 둔다(clear로 비운다).
 */
const FoodArt = {
  BITES: 3,
  PX: 400, // 저장해 두는 그림 한 변(px). 그림 좌표는 가운데가 0, 한 변 200
  cache: new Map(),
  clear() {
    this.cache.clear();
  },

  draw(food, x, y, size, left = this.BITES) {
    const key = food.name + left;
    if (!this.cache.has(key)) this.cache.set(key, this.paint(food, left));
    ctx.drawImage(this.cache.get(key), x - size / 2, y - size / 2, size, size);
  },
  paint(food, left) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = this.PX;
    const c = cv.getContext('2d');
    c.scale(this.PX / 200, this.PX / 200);
    c.translate(100, 100);
    c.lineCap = c.lineJoin = 'round';
    this[food.art[0]](c, food.art, left, this.rnd(food.name));
    return cv;
  },
  /** 이름으로 정한 씨앗: 같은 음식은 늘 같은 모양 */
  rnd(name) {
    let s = [...name].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7);
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  },

  // ───────── 기본 도형 ─────────
  ell(c, x, y, rx, ry, fill, stroke, lw = 2) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  },
  box(c, w, h, r, fill, stroke = 'rgba(70,40,20,0.35)', lw = 1.6) {
    c.beginPath();
    c.roundRect(-w / 2, -h / 2, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  },
  line(c, pts, color, lw) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    if (pts.length === 6) c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    else c.lineTo(pts[2], pts[3]);
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.stroke();
  },
  /** 음식 조각 하나 (가운데 0,0, 크기 s) */
  piece(c, type, color, s, r = Math.random) {
    const edge = 'rgba(70,40,20,0.35)';
    const shine = 'rgba(255,255,255,0.5)';
    switch (type) {
      case 'dot':
        this.ell(c, 0, 0, s, s * 0.8, color, edge, 0.8);
        break;
      case 'bean':
        this.ell(c, 0, 0, s, s * 0.72, color, edge, 1.2);
        this.ell(c, -s * 0.3, -s * 0.25, s * 0.28, s * 0.16, shine);
        break;
      case 'cube':
        this.box(c, s * 1.15, s, s * 0.2, color);
        c.fillStyle = 'rgba(255,255,255,0.28)';
        c.fillRect(-s * 0.42, -s * 0.38, s * 0.8, s * 0.24);
        break;
      case 'tofu':
        this.box(c, s * 1.5, s * 1.15, 2, color, 'rgba(120,90,50,0.3)');
        break;
      case 'friedtofu':
        this.box(c, s * 1.5, s, 4, color);
        this.box(c, s * 1.2, s * 0.68, 4, '#c98a3a', null);
        c.fillStyle = '#9d2c14';
        for (let i = 0; i < 4; i++) c.fillRect(-s * 0.45 + i * s * 0.27, -s * 0.15 + (i % 2) * s * 0.2, 3, 3);
        break;
      case 'disc':
        this.ell(c, 0, 0, s, s * 0.72, color, edge, 1.4);
        this.ell(c, 0, 0, s * 0.62, s * 0.42, 'rgba(255,255,255,0.45)');
        break;
      case 'ring':
        this.ell(c, 0, 0, s, s * 0.75, null, color, s * 0.45);
        break;
      case 'leaf':
        c.beginPath();
        c.moveTo(-s, 0);
        c.quadraticCurveTo(-s * 0.2, -s * 0.9, s, 0);
        c.quadraticCurveTo(-s * 0.1, s * 0.8, -s, 0);
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.22)';
        c.lineWidth = 1.2;
        c.stroke();
        this.line(c, [-s * 0.7, 0, s * 0.6, 0], 'rgba(255,255,255,0.35)', 1.4);
        break;
      case 'seaweed':
        this.line(c, [-s, 2, 0, -s * 0.9, s, 3], color, s * 0.55);
        this.line(c, [-s * 0.8, 0, 0, -s * 0.8, s * 0.8, 1], 'rgba(160,220,170,0.35)', 1.6);
        break;
      case 'strip':
        this.line(c, [-s / 2, 2, 0, -s * 0.35, s / 2, 2], 'rgba(70,40,20,0.3)', 6);
        this.line(c, [-s / 2, 2, 0, -s * 0.35, s / 2, 2], color, 4.4);
        break;
      case 'sprout':
        this.line(c, [-s / 2, 4, 0, -s * 0.4, s / 2, 0], 'rgba(150,130,70,0.5)', 4.6);
        this.line(c, [-s / 2, 4, 0, -s * 0.4, s / 2, 0], color, 3);
        this.ell(c, s / 2, -1, 4.6, 3.6, '#ffd23f', 'rgba(120,90,20,0.5)', 1);
        break;
      case 'cloud':
        for (const [dx, dy, k] of [[-0.55, 0.1, 0.55], [0, -0.2, 0.65], [0.55, 0.12, 0.5], [0.05, 0.25, 0.5]]) this.ell(c, dx * s, dy * s, k * s, k * s * 0.75, color);
        this.ell(c, -s * 0.1, -s * 0.2, s * 0.3, s * 0.16, 'rgba(255,255,255,0.45)');
        break;
      case 'sheet':
        this.box(c, s * 1.5, s, 2, color, '#0f1a15', 1.4);
        for (let i = 0; i < 9; i++) this.ell(c, (r() - 0.5) * s * 1.3, (r() - 0.5) * s * 0.8, 1, 1, 'rgba(190,230,200,0.5)');
        break;
      case 'fishcake':
        this.box(c, s * 1.5, s * 0.75, 5, color);
        this.line(c, [-s * 0.5, -s * 0.12, s * 0.5, -s * 0.12], 'rgba(150,80,20,0.4)', 2);
        break;
      case 'dumpling':
        c.beginPath();
        c.moveTo(-s, s * 0.35);
        c.quadraticCurveTo(0, -s * 1.3, s, s * 0.35);
        c.quadraticCurveTo(0, s * 0.75, -s, s * 0.35);
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = 'rgba(120,70,20,0.45)';
        c.lineWidth = 1.8;
        c.stroke();
        for (let i = -2; i <= 2; i++) this.line(c, [i * s * 0.28, -s * (0.42 - Math.abs(i) * 0.1), i * s * 0.22, -s * (0.16 - Math.abs(i) * 0.06)], 'rgba(120,70,20,0.45)', 1.6);
        break;
      case 'eggroll':
        this.box(c, s * 1.25, s, s * 0.35, color, '#d99a1a', 2);
        c.beginPath();
        for (let a = 0; a < 12; a += 0.4) c.lineTo(Math.cos(a) * a * s * 0.036, Math.sin(a) * a * s * 0.028);
        c.strokeStyle = '#e8a317';
        c.lineWidth = 1.8;
        c.stroke();
        for (const [dx, dy, col] of [[-0.3, 0.16, '#ff8c42'], [0.3, -0.12, '#5cb85c'], [0.12, 0.28, '#ff8c42']]) this.ell(c, dx * s, dy * s, 2.4, 2.4, col);
        break;
      case 'meat':
      case 'nugget':
      case 'patty': {
        const k = type === 'patty' ? 1.15 : 1;
        c.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const q = s * k * (type === 'patty' ? 0.95 : 0.72 + r() * 0.3);
          c.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.68);
        }
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = 'rgba(60,25,10,0.5)';
        c.lineWidth = 2;
        c.stroke();
        this.line(c, [-s * 0.45, -s * 0.15, 0, -s * 0.42, s * 0.3, -s * 0.2], 'rgba(255,255,255,0.45)', 3);
        if (type === 'patty') for (const dx of [-0.35, 0, 0.35]) this.line(c, [dx * s - 5, s * 0.25, dx * s + 5, -s * 0.05], 'rgba(50,20,8,0.55)', 3);
        break;
      }
      case 'rib':
        this.box(c, s * 1.5, s * 0.95, 7, color, 'rgba(60,25,10,0.5)', 2);
        this.box(c, s * 0.42, s * 1.15, 5, '#fff3dc', 'rgba(120,80,40,0.6)', 1.6);
        this.line(c, [-s * 0.6, -s * 0.28, -s * 0.3, -s * 0.28], 'rgba(255,255,255,0.45)', 3);
        break;
      case 'fish': {
        // 노릇하게 구운 생선 토막: 갈색 껍질, 가운데 흰 살, 석쇠 자국
        const body = (k, fill, stroke, lw) => {
          c.beginPath();
          c.moveTo(-s * k, -s * 0.34 * k);
          c.quadraticCurveTo(0, -s * 0.72 * k, s * k, -s * 0.3 * k);
          c.quadraticCurveTo(s * 1.12 * k, 0, s * 0.94 * k, s * 0.36 * k);
          c.quadraticCurveTo(0, s * 0.66 * k, -s * 0.96 * k, s * 0.34 * k);
          c.quadraticCurveTo(-s * 1.1 * k, 0, -s * k, -s * 0.34 * k);
          c.fillStyle = fill;
          c.fill();
          if (stroke) {
            c.strokeStyle = stroke;
            c.lineWidth = lw;
            c.stroke();
          }
        };
        body(1, '#a85f22', '#5e3210', 2.4);
        body(0.84, color);
        this.line(c, [-s * 0.72, s * 0.06, 0, -s * 0.06, s * 0.74, s * 0.04], '#fff1d2', s * 0.2); // 흰 살
        for (const dx of [-0.48, -0.08, 0.32]) this.line(c, [dx * s - 3, s * 0.38, dx * s + 7, -s * 0.4], '#6b3a14', 3.6);
        this.line(c, [-s * 0.6, -s * 0.34, 0, -s * 0.54, s * 0.5, -s * 0.36], 'rgba(255,255,255,0.4)', 2.4);
        break;
      }
      case 'broccoli':
        // 데쳐서 볶은 브로콜리
        c.beginPath();
        c.moveTo(-s * 0.2, 0);
        c.lineTo(-s * 0.3, s * 0.72);
        c.lineTo(s * 0.3, s * 0.72);
        c.lineTo(s * 0.2, 0);
        c.fillStyle = '#b9d98a';
        c.fill();
        c.strokeStyle = '#5f8a3a';
        c.lineWidth = 1.6;
        c.stroke();
        for (const [dx, dy, k] of [[-0.5, -0.02, 0.38], [0.5, -0.02, 0.38], [-0.24, -0.38, 0.4], [0.26, -0.38, 0.4], [0, -0.05, 0.42]]) this.ell(c, dx * s, dy * s, k * s, k * s * 0.85, color, '#2f6b2a', 1.4);
        for (let i = 0; i < 9; i++) this.ell(c, (r() - 0.5) * s * 1.3, (r() - 0.72) * s * 0.7, 2, 1.6, 'rgba(210,240,150,0.75)');
        this.ell(c, -s * 0.2, -s * 0.5, s * 0.2, s * 0.08, 'rgba(255,255,255,0.4)');
        break;
      case 'sausage':
        this.box(c, s * 1.5, s * 0.72, s * 0.36, color, '#99271a', 1.8);
        for (const dx of [-0.3, 0, 0.3]) this.line(c, [dx * s - 2, -s * 0.2, dx * s + 2, s * 0.16], '#ffb8a0', 2.2);
        break;
      case 'quail':
        this.ell(c, 0, 0, s * 0.95, s * 0.72, color, 'rgba(70,35,10,0.55)', 1.8);
        this.ell(c, -s * 0.3, -s * 0.26, s * 0.3, s * 0.15, 'rgba(255,255,255,0.65)');
        break;
      case 'kimchi':
        c.beginPath();
        c.moveTo(-s, s * 0.1);
        c.quadraticCurveTo(-s * 0.7, -s * 0.8, 0, -s * 0.5);
        c.quadraticCurveTo(s * 0.8, -s * 0.7, s, 0);
        c.quadraticCurveTo(s * 0.4, s * 0.7, -s * 0.2, s * 0.45);
        c.quadraticCurveTo(-s * 0.8, s * 0.6, -s, s * 0.1);
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = 'rgba(90,20,0,0.4)';
        c.lineWidth = 1.6;
        c.stroke();
        this.line(c, [-s * 0.5, s * 0.15, 0, -s * 0.2, s * 0.6, -s * 0.05], '#fff6da', 5);
        break;
      case 'cucumber':
        this.box(c, s * 1.3, s * 0.95, 6, color, '#22592a', 2);
        this.box(c, s * 0.95, s * 0.5, 4, '#d4f0b0', null);
        this.line(c, [-s * 0.4, 0, s * 0.4, 0], '#e5482d', 4);
        break;
      case 'mushroom':
        c.beginPath();
        c.arc(0, 0, s * 0.8, Math.PI, 0);
        c.quadraticCurveTo(0, s * 0.25, -s * 0.8, 0);
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = 'rgba(70,40,20,0.5)';
        c.lineWidth = 1.6;
        c.stroke();
        c.beginPath();
        c.roundRect(-s * 0.2, 0, s * 0.4, s * 0.6, 3);
        c.fillStyle = '#f6e7d2';
        c.fill();
        c.stroke();
        break;
      case 'eggplant':
        this.box(c, s * 1.3, s * 0.72, 7, color, '#3a2056', 1.8);
        this.box(c, s * 1.0, s * 0.36, 5, '#d9c8a6', null);
        break;
      case 'anchovy':
        this.line(c, [-s * 0.7, 2, 0, -s * 0.3, s * 0.6, 0], '#5f4a2c', 6.4);
        this.line(c, [-s * 0.7, 2, 0, -s * 0.3, s * 0.6, 0], color, 4.6);
        this.ell(c, s * 0.62, 0, 1.3, 1.3, '#1f1a12');
        break;
      case 'shrimp':
        c.beginPath();
        c.arc(0, 0, s * 0.7, 0.3, Math.PI * 1.5);
        c.strokeStyle = '#d3562e';
        c.lineWidth = s * 0.66;
        c.stroke();
        c.strokeStyle = color;
        c.lineWidth = s * 0.46;
        c.stroke();
        break;
      case 'tteok':
        this.box(c, s * 2, s * 0.9, s * 0.42, color, 'rgba(130,20,0,0.5)', 1.8);
        this.line(c, [-s * 0.6, -s * 0.16, s * 0.5, -s * 0.16], 'rgba(255,255,255,0.5)', 3);
        break;
      case 'cutlet':
        this.box(c, s * 0.95, s * 2, 7, color, '#8f5317', 2);
        this.box(c, s * 0.6, s * 1.6, 5, '#e9ad5f', null);
        for (let i = 0; i < 9; i++) this.ell(c, (r() - 0.5) * s * 0.7, (r() - 0.5) * s * 1.6, 1.6, 1.6, '#b06a20');
        break;
      case 'gimbap':
        this.ell(c, 0, 0, s, s, color);
        this.ell(c, 0, 0, s * 0.84, s * 0.84, '#ffffff');
        for (const [dx, dy, col] of [[-0.25, -0.2, '#ffd23f'], [0.25, -0.22, '#ff8c42'], [0, 0.25, '#5cb85c'], [0.32, 0.18, '#e4788c'], [-0.34, 0.2, '#8a5a3b']]) {
          c.fillStyle = col;
          c.fillRect(dx * s - 3.4, dy * s - 3.4, 7, 7);
        }
        break;
      case 'riceball':
        c.beginPath();
        c.moveTo(0, -s);
        c.quadraticCurveTo(s * 0.35, -s, s * 1.05, s * 0.5);
        c.quadraticCurveTo(s, s * 0.8, 0, s * 0.8);
        c.quadraticCurveTo(-s, s * 0.8, -s * 1.05, s * 0.5);
        c.quadraticCurveTo(-s * 0.35, -s, 0, -s);
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = '#ced4da';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#23352c';
        c.fillRect(-s * 0.35, s * 0.1, s * 0.7, s * 0.68);
        break;
      case 'yubu':
        this.ell(c, 0, -s * 0.25, s * 0.75, s * 0.42, '#ffffff', '#ced4da', 1.5);
        for (const [dx, col] of [[-0.35, '#ff8c42'], [0, '#5cb85c'], [0.35, '#5b3b2a']]) this.ell(c, dx * s, -s * 0.34, 2.6, 2.6, col);
        c.beginPath();
        c.moveTo(-s * 0.85, -s * 0.22);
        c.quadraticCurveTo(0, s * 0.22, s * 0.85, -s * 0.22);
        c.quadraticCurveTo(s * 0.9, s * 0.72, 0, s * 0.75);
        c.quadraticCurveTo(-s * 0.9, s * 0.72, -s * 0.85, -s * 0.22);
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = '#9a6420';
        c.lineWidth = 1.8;
        c.stroke();
        break;
      case 'pineapple':
        c.beginPath();
        c.moveTo(-s * 0.9, -s * 0.5);
        c.quadraticCurveTo(0, -s * 0.9, s * 0.9, -s * 0.5);
        c.lineTo(s * 0.35, s * 0.65);
        c.lineTo(-s * 0.35, s * 0.65);
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = '#d99a1a';
        c.lineWidth = 2.4;
        c.stroke();
        for (const dx of [-0.3, 0, 0.3]) this.line(c, [dx * s, -s * 0.4, dx * s * 0.5, s * 0.35], '#f0a91b', 1.6);
        break;
      case 'emoji':
        c.font = `${s * 1.9}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#000';
        c.fillText(color, 0, s * 0.1);
        break;
      default:
        throw new Error('모르는 음식 조각: ' + type);
    }
  },
  /** 조각들을 타원 안에 고르게 흩어 놓는다. 남은 입만큼만 보인다 */
  scatter(c, list, rx, ry, left, r, { heap = 0, cy = 0, tilt = 0.9 } = {}) {
    let all = [];
    for (const [type, color, n, s] of list) for (let i = 0; i < n; i++) all.push({ type, color, s, o: r() });
    all.sort((a, b) => a.o - b.o);
    const n = all.length;
    const turn = r() * 6;
    all.forEach((p, i) => {
      const a = turn + i * 2.4;
      const q = Math.sqrt((i + 0.5) / n);
      const fit = Math.max(0.2, 1 - (p.s * 0.55) / rx); // 큰 조각은 안쪽에
      p.x = Math.cos(a) * q * rx * fit;
      p.y = cy + Math.sin(a) * q * ry * fit - (1 - q) * heap;
      p.a = (r() - 0.5) * 2 * tilt;
      p.hide = (i * 7) % n; // 먹는 차례
    });
    const show = Math.ceil((n * left) / this.BITES);
    if (left < this.BITES) {
      const order = all.slice().sort((a, b) => b.hide - a.hide).slice(0, n - show);
      all = all.filter((p) => !order.includes(p));
    }
    all.sort((a, b) => a.y - b.y);
    for (const p of all) {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.a);
      this.piece(c, p.type, p.color, p.s, r);
      c.restore();
    }
  },

  // ───────── 음식 종류 ─────────
  /** 반찬 더미 (4번째가 있으면 양념) */
  pile(c, [, , list, sauce], left, r) {
    const few = list.reduce((a, l) => a + l[2], 0) <= 5;
    if (sauce) this.ell(c, 0, 14, 64, 34, sauce + '66');
    this.scatter(c, list, few ? 66 : 62, few ? 40 : 38, left, r, { heap: few ? 4 : 20, cy: 8, tilt: few ? 0.35 : 0.9 });
  },
  /** 밥그릇: 그릇 위로 봉긋한 밥 */
  bowl(c, [, color, list], left, r) {
    this.ell(c, 0, 4, 76, 26, '#dfe7ef', '#8fa3b8', 3); // 그릇 안쪽
    if (left) {
      const h = [0, 16, 40, 58][left];
      c.save();
      c.beginPath();
      c.ellipse(0, 6, 70, h, 0, Math.PI, 0);
      c.ellipse(0, 6, 70, 22, 0, 0, Math.PI);
      c.fillStyle = color;
      c.fill();
      c.strokeStyle = 'rgba(90,70,50,0.3)';
      c.lineWidth = 2;
      c.stroke();
      c.clip();
      // 밥알
      for (let i = 0; i < 70; i++) {
        c.save();
        c.translate((r() - 0.5) * 136, 24 - r() * (h + 20));
        c.rotate(r() * 3);
        this.ell(c, 0, 0, 5.4, 2.8, i % 3 ? 'rgba(255,255,255,0.5)' : null, 'rgba(90,70,50,0.2)', 0.9);
        c.restore();
      }
      for (const [type, col, n, s] of list) for (let i = 0; i < n; i++) {
        c.save();
        c.translate((r() - 0.5) * 112, 16 - r() * (h + 4) * 0.9);
        c.rotate((r() - 0.5) * 2);
        this.piece(c, type, col, s, r);
        c.restore();
      }
      c.restore();
    }
    // 그릇 앞쪽
    c.beginPath();
    c.ellipse(0, 4, 76, 26, 0, 0, Math.PI);
    c.quadraticCurveTo(-66, 62, -30, 68);
    c.lineTo(30, 68);
    c.quadraticCurveTo(66, 62, 76, 4);
    c.fillStyle = '#f4f8fb';
    c.fill();
    c.strokeStyle = '#8fa3b8';
    c.lineWidth = 3;
    c.stroke();
    this.line(c, [-60, 38, 0, 60, 60, 38], '#74c0fc', 5);
  },
  /** 납작한 접시 */
  dish(c, edge = '#b9c4cf') {
    this.ell(c, 0, 20, 86, 52, 'rgba(0,0,0,0.12)');
    this.ell(c, 0, 14, 86, 52, '#fbfdff', edge, 3);
    this.ell(c, 0, 14, 70, 40, null, '#dde5ec', 2);
  },
  plate(c, [, , list, sauce], left, r) {
    this.dish(c);
    if (sauce && left) this.ell(c, 0, 14, 64, 36, sauce);
    this.scatter(c, list, 62, 34, left, r, { heap: 8, cy: 12, tilt: list[0][0] === 'tteok' ? 1.2 : 0.18 });
  },
  /** 덮밥: 왼쪽 밥, 오른쪽 소스 */
  sauce(c, [, color, list, sauce], left, r) {
    this.dish(c);
    if (!left) return;
    const k = [0, 0.55, 0.8, 1][left];
    c.save();
    c.translate(0, 14);
    c.scale(k, k);
    this.ell(c, 14, 4, 56, 33, sauce, 'rgba(60,30,0,0.35)', 2);
    this.ell(c, -28, -8, 38, 30, color, 'rgba(90,70,50,0.3)', 2);
    for (let i = 0; i < 24; i++) this.ell(c, -28 + (r() - 0.5) * 52, -8 + (r() - 0.5) * 38, 4.4, 2.4, null, 'rgba(90,70,50,0.22)', 1);
    this.ell(c, 2, 2, 20, 14, sauce);
    c.translate(24, 4);
    this.scatter(c, list, 36, 24, 3, r);
    c.restore();
  },
  bibim(c, _, left, r) {
    this.ell(c, 0, 20, 84, 54, 'rgba(0,0,0,0.12)');
    this.ell(c, 0, 12, 84, 54, '#5b4636', '#3d2d21', 3);
    if (!left) return;
    const k = [0, 0.55, 0.8, 1][left];
    c.save();
    c.translate(0, 10);
    c.scale(k, k);
    this.ell(c, 0, 0, 70, 44, '#ffffff', '#d8cbb8', 2);
    // 둘레에 나물 여섯 가지
    const tops = [['strip', '#ff8c42', 16], ['leaf', '#2f8f46', 13], ['sprout', '#fff9df', 20], ['strip', '#8c5230', 16], ['leaf', '#b6de83', 12], ['strip', '#a98360', 16]];
    tops.forEach(([type, col, s], i) => {
      for (let j = 0; j < 6; j++) {
        const a = (i / 6) * Math.PI * 2 + (j % 3 - 1) * 0.24;
        c.save();
        c.translate(Math.cos(a) * (44 + (j > 2 ? 10 : 0)), Math.sin(a) * (26 + (j > 2 ? 7 : 0)));
        c.rotate((r() - 0.5) * 1.4);
        this.piece(c, type, col, s, r);
        c.restore();
      }
    });
    this.ell(c, 0, -2, 26, 18, '#ffffff', '#e3dccb', 2);
    this.ell(c, 0, -4, 12, 9, '#ffb703', '#e08e00', 1.5);
    c.restore();
  },
  soup(c, [, color, list], left, r) {
    // 은색 국그릇
    c.beginPath();
    c.ellipse(0, -6, 80, 46, 0, 0, Math.PI);
    c.quadraticCurveTo(-72, 58, -34, 66);
    c.lineTo(34, 66);
    c.quadraticCurveTo(72, 58, 80, -6);
    c.fillStyle = '#ced6de';
    c.fill();
    c.strokeStyle = '#7d8b99';
    c.lineWidth = 3;
    c.stroke();
    this.ell(c, 0, -6, 80, 46, '#e9eef2', '#7d8b99', 3);
    this.ell(c, 0, 0, 68, 36, '#b9c3cc');
    if (!left) return;
    const k = [0, 0.72, 0.87, 1][left];
    c.save();
    c.translate(0, [0, 8, 2, -3][left]);
    c.scale(k, k);
    c.beginPath();
    c.ellipse(0, 0, 71, 39, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    c.clip();
    this.ell(c, 0, 6, 62, 30, 'rgba(255,255,255,0.14)');
    this.scatter(c, list, 58, 29, left, r, { cy: 2 });
    this.ell(c, -34, -22, 16, 4, 'rgba(255,255,255,0.55)');
    c.restore();
  },
  noodle(c, [, color, list, sauce], left, r) {
    this.dish(c);
    if (!left) return;
    const k = [0, 0.55, 0.8, 1][left];
    c.save();
    c.translate(0, 10);
    c.scale(k, k);
    this.ell(c, 0, 4, 66, 37, color, 'rgba(120,80,20,0.4)', 2);
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28;
      const q = 14 + r() * 40;
      c.beginPath();
      c.ellipse(Math.cos(a) * 10, Math.sin(a) * 6 + 2, q, q * 0.56, 0, a, a + 2.4);
      c.strokeStyle = i % 2 ? 'rgba(150,100,30,0.45)' : 'rgba(255,255,255,0.6)';
      c.lineWidth = 2.6;
      c.stroke();
    }
    this.ell(c, 0, -2, 42, 23, sauce, 'rgba(60,20,0,0.3)', 2);
    this.scatter(c, list, 38, 20, 3, r, { cy: -4, heap: 8 });
    c.restore();
  },
  omelet(c, [, color], left) {
    this.dish(c);
    if (!left) return;
    c.save();
    c.beginPath();
    c.rect(-90, -60, [0, 72, 118, 180][left], 140); // 오른쪽부터 먹는다
    c.clip();
    c.beginPath();
    c.ellipse(0, 6, 66, 36, -0.08, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = '#d99a1a';
    c.lineWidth = 2.6;
    c.stroke();
    this.ell(c, -14, -10, 34, 10, 'rgba(255,255,255,0.35)');
    c.beginPath();
    for (let i = 0; i <= 8; i++) c.lineTo(-44 + i * 11, i % 2 ? 14 : -4);
    c.strokeStyle = '#d62828';
    c.lineWidth = 7;
    c.stroke();
    c.restore();
    if (left < 3) {
      // 잘린 자리에 보이는 볶음밥
      const x = [0, -18, 28][left];
      this.ell(c, x, 7, 9, [0, 34, 31][left], '#ff9a5c', '#d99a1a', 2);
      for (const [dy, col] of [[-14, '#5cb85c'], [0, '#fff3b0'], [13, '#d62828'], [22, '#5cb85c']]) this.ell(c, x, 7 + dy, 3, 3, col);
    }
  },
  /** 그림 글자 하나: 오른쪽 위부터 베어 먹는다 */
  whole(c, [, e], left) {
    if (!left) return;
    c.font = `132px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#000';
    c.fillText(e, 0, 8);
    c.globalCompositeOperation = 'destination-out';
    const cut = (x, y, q) => this.ell(c, x, y, q, q, '#000');
    if (left < 3) for (const [x, y] of [[66, -46], [44, -58], [70, -20]]) cut(x, y, 27);
    if (left < 2) for (const [x, y] of [[60, 14], [34, -24], [10, -56], [62, 46], [30, 20], [34, 58]]) cut(x, y, 29);
    c.globalCompositeOperation = 'source-over';
  },
  yogurt(c, _, left) {
    c.beginPath();
    c.moveTo(-44, -36);
    c.lineTo(-34, 56);
    c.quadraticCurveTo(0, 70, 34, 56);
    c.lineTo(44, -36);
    c.closePath();
    c.fillStyle = '#ffdeeb';
    c.fill();
    c.strokeStyle = '#e64980';
    c.lineWidth = 3;
    c.stroke();
    this.ell(c, 0, -36, 46, 17, '#fff0f6', '#e64980', 3);
    if (left) {
      const y = [0, -24, -30, -36][left];
      this.ell(c, 0, y, 39 - (3 - left) * 3, 12, '#ffffff', '#f3d9e3', 2);
      this.ell(c, -10, y - 1, 8, 3.4, '#f783ac');
      this.ell(c, 12, y + 1, 7, 3, '#f783ac');
    }
    c.font = `34px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('🍓', 0, 16);
  },

  // ───────── 한 입과 수저 ─────────
  /** 떠 올린 한 입. 음식 가운데가 (x, y) */
  bite(food, x, y) {
    const [kind, color, list, sauce] = food.art;
    const r = this.rnd(food.name + '입');
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = ctx.lineJoin = 'round';
    const put = (i, dx, dy, max = 24) => {
      const l = list[i % list.length];
      ctx.save();
      ctx.translate(dx, dy);
      this.piece(ctx, l[0], l[1], Math.min(max, l[3]), r);
      ctx.restore();
    };
    if (food.tool === 'chop') this.chopsticks();
    if (kind === 'soup') {
      this.spoon(color);
      put(0, -6, -3, 13);
      if (list[1]) put(1, 11, 1, 8);
    } else if (kind === 'yogurt') {
      this.spoon('#ffffff');
      this.ell(ctx, 0, -1, 9, 4, '#f783ac');
    } else if (kind === 'whole') {
      ctx.font = `62px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000';
      ctx.fillText(color, 0, 0);
    } else if (kind === 'noodle') {
      for (let i = -3; i <= 3; i++) {
        this.line(ctx, [i * 4, -8, i * 7, 20, i * 4 + 3, 46], i % 2 ? sauce : color, 5);
      }
      put(0, 0, -6, 10);
    } else if (food.tool === 'spoon') {
      // 밥·덮밥
      this.spoon('#ffffff');
      const base = kind === 'bibim' ? '#ff9a5c' : kind === 'omelet' ? '#ffd43b' : color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 25, 24, 0, Math.PI, 0);
      ctx.ellipse(0, 0, 25, 9, 0, 0, Math.PI);
      ctx.fillStyle = base;
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,70,50,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (sauce) this.ell(ctx, 4, -14, 18, 8, sauce);
      for (let i = 0; i < 9; i++) this.ell(ctx, (r() - 0.5) * 34, -3 - r() * 12, 4, 2.2, null, 'rgba(90,70,50,0.3)', 1);
      if (kind === 'omelet') this.line(ctx, [-12, -10, 0, -20, 12, -10], '#d62828', 5);
      else if (list.length && kind !== 'plate') for (let i = 0; i < 4; i++) put(i, -13 + i * 9, -7 - (i % 2) * 7, 9);
    } else {
      const thin = ['strip', 'sprout', 'anchovy'].includes(list[0][0]);
      if (thin) for (let i = 0; i < 5; i++) put(0, (i % 3) * 7 - 7, 8 - i * 4, 30); // 나물은 한 젓가락 듬뿍
      else put(0, 0, 0);
      if (!thin && list[0][3] < 20) {
        put(list.length > 1 && list[1][3] > 6 ? 1 : 0, 14, 7, 18);
        put(0, -13, 8, 18);
      }
    }
    ctx.restore();
  },
  spoon(fill) {
    this.line(ctx, [26, 4, 70, 14, 112, 52], '#8795a3', 13);
    this.line(ctx, [26, 4, 70, 14, 112, 52], '#dbe2e8', 8);
    this.ell(ctx, 0, 3, 35, 17, '#dbe2e8', '#8795a3', 3);
    this.ell(ctx, 0, 1, 28, 11, fill);
  },
  chopsticks() {
    for (const [a, b] of [[-10, -12], [12, 10]]) {
      this.line(ctx, [a - 14, b / 3, 118 + a, 66 + b], '#7d8b99', 8);
      this.line(ctx, [a - 14, b / 3, 118 + a, 66 + b], '#dfe6ec', 4.5);
    }
  },
};
