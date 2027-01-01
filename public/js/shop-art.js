'use strict';
/*
 * 편의점 스티커 그림 (data/shop.js의 60종)과 포인트 동전. 모두 2D 도형과 그림 글자로 그린다.
 * 좌표는 가운데가 (0,0), 한 변이 100인 칸 기준이고 크기에 맞춰 늘린다.
 */
const ShopArt = {
  /** (0,0)을 가운데로 한 변 s 크기로 그린다. t = 시간(초, 반짝이·움직이는 스티커) */
  draw(id, s, t) {
    const it = SHOP_BY_ID[id];
    if (!it) {
      D.emoji('❔', 0, 0, s * 0.8); // 새 판에서 산 것을 옛 판에서 연 경우
      return;
    }
    ctx.save();
    ctx.scale(s / 100, s / 100);
    this[it.tab](it, t);
    ctx.restore();
  },

  // ───────── 모양 ─────────
  path(name) {
    const c = ctx;
    const dot = (x, y, r) => {
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, Math.PI * 2);
    };
    const poly = (pts) => {
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    c.beginPath();
    if (name === 'heart') {
      c.moveTo(0, 40);
      c.bezierCurveTo(-62, -4, -42, -46, -18, -38);
      c.bezierCurveTo(-8, -35, -2, -28, 0, -20);
      c.bezierCurveTo(2, -28, 8, -35, 18, -38);
      c.bezierCurveTo(42, -46, 62, -4, 0, 40);
      c.closePath();
    } else if (name === 'star') {
      poly(Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 ? 21 : 44;
        return [Math.cos(a) * r, Math.sin(a) * r + 2];
      }));
    } else if (name === 'flower') {
      for (let i = 0; i < 6; i++) dot(Math.cos((i * Math.PI) / 3) * 24, Math.sin((i * Math.PI) / 3) * 24, 17);
      dot(0, 0, 22);
    } else if (name === 'cloud') {
      dot(-24, 8, 18);
      dot(-6, -8, 23);
      dot(20, 0, 20);
      dot(32, 12, 13);
      dot(4, 12, 18);
    } else if (name === 'moon') {
      c.arc(-2, 0, 40, -1.05, 1.05, true);
      c.arc(12, 0, 35, 1.45, -1.45, false);
      c.closePath();
    } else if (name === 'crown') poly([[-40, 30], [-44, -22], [-20, 0], [0, -36], [20, 0], [44, -22], [40, 30]]);
    else if (name === 'gem') poly([[-24, -30], [24, -30], [43, -8], [0, 40], [-43, -8]]);
    else if (name === 'house') poly([[-42, -4], [0, -42], [42, -4], [32, -4], [32, 38], [-32, 38], [-32, -4]]);
    else if (name === 'fish') {
      c.ellipse(-8, 0, 32, 23, 0, 0, Math.PI * 2);
      c.moveTo(14, 0);
      c.lineTo(42, -22);
      c.lineTo(42, 22);
      c.closePath();
    } else if (name === 'balloon') {
      c.ellipse(0, -8, 30, 35, 0, 0, Math.PI * 2);
      c.moveTo(0, 24);
      c.lineTo(8, 36);
      c.lineTo(-8, 36);
      c.closePath();
    } else if (name === 'drop') {
      c.moveTo(0, -44);
      c.bezierCurveTo(14, -18, 31, -4, 31, 13);
      c.arc(0, 13, 31, 0, Math.PI);
      c.bezierCurveTo(-31, -4, -14, -18, 0, -44);
    } else if (name === 'butterfly') {
      for (const k of [-1, 1]) {
        c.moveTo(k * 46, -14);
        c.ellipse(k * 24, -14, 22, 22, 0, k > 0 ? 0 : Math.PI, k > 0 ? Math.PI * 2 : Math.PI * 3);
        dot(k * 18, 18, 17);
      }
      c.moveTo(6, 0);
      c.ellipse(0, 0, 6, 30, 0, 0, Math.PI * 2);
    } else if (name === 'cat') {
      c.ellipse(0, 7, 38, 32, 0, 0, Math.PI * 2);
      for (const k of [-1, 1]) {
        // 두 귀가 모두 같은 방향으로 돌아야 겹친 곳이 비지 않는다
        poly(k < 0 ? [[-36, -4], [-35, -42], [-8, -20]] : [[8, -20], [35, -42], [36, -4]]);
      }
    } else if (name === 'bear') {
      c.ellipse(0, 6, 38, 34, 0, 0, Math.PI * 2);
      dot(-28, -26, 14);
      dot(28, -26, 14);
    } else if (name === 'bunny') {
      c.ellipse(0, 16, 33, 28, 0, 0, Math.PI * 2);
      for (const k of [-1, 1]) {
        c.moveTo(k * 15 + 9, -22);
        c.ellipse(k * 15, -22, 9, 24, 0, 0, Math.PI * 2);
      }
    }
  },
  /** 흰 테두리를 두른 모양을 칠하고, 그 안에만 inner를 그린다 */
  cut(shape, fill, inner) {
    this.path(shape);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 11;
    ctx.strokeStyle = 'rgba(43,45,66,0.25)';
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
    if (!inner) return;
    ctx.save();
    ctx.clip();
    inner();
    ctx.restore();
  },
  starAt(x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r / 44, r / 44);
    this.path('star');
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  },
  face(y) {
    for (const k of [-1, 1]) {
      D.circle(k * 13, y, 4, '#2b2d42');
      D.circle(k * 22, y + 9, 5, 'rgba(255,107,129,0.55)');
    }
    D.circle(0, y + 7, 3.2, '#2b2d42');
    ctx.beginPath();
    ctx.arc(0, y + 10, 6, 0.3, Math.PI - 0.3);
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  },

  // ───────── 글자 ─────────
  word(it) {
    const c = ctx;
    c.lineJoin = 'round';
    const edge = (w = 9) => {
      c.lineWidth = w + 2;
      c.strokeStyle = 'rgba(43,45,66,0.25)';
      c.stroke();
      c.lineWidth = w;
      c.strokeStyle = '#ffffff';
      c.stroke();
      c.fillStyle = it.fill;
      c.fill();
    };
    let maxW = 72;
    let y = 0;
    if (it.style === 'burst') {
      c.beginPath();
      for (let i = 0; i < 28; i++) {
        const a = (i * Math.PI) / 14;
        const r = i % 2 ? 36 : 45;
        c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      edge(7);
      maxW = 62;
    } else if (it.style === 'stamp') {
      D.circle(0, 0, 44, it.fill, it.ink, 5);
      D.circle(0, 0, 37, null, it.ink, 1.8);
      for (const k of [-1, 1]) this.starAt(0, k * 29, 5, it.ink);
      maxW = 60;
    } else if (it.style === 'heart') {
      this.cut('heart', it.fill);
      maxW = 62;
      y = -8;
    } else if (it.style === 'cloud') {
      c.beginPath();
      for (const [x, cy, r] of [[-26, -8, 20], [0, -16, 24], [26, -8, 20], [-24, 12, 20], [2, 16, 22], [26, 12, 20]]) {
        c.moveTo(x + r, cy);
        c.arc(x, cy, r, 0, Math.PI * 2);
      }
      edge(7);
      maxW = 74;
    } else if (it.style === 'ribbon') {
      for (const k of [-1, 1]) {
        c.beginPath();
        c.moveTo(k * 28, -8);
        c.lineTo(k * 47, -8);
        c.lineTo(k * 40, 6);
        c.lineTo(k * 47, 22);
        c.lineTo(k * 28, 22);
        c.closePath();
        edge(5);
        c.fillStyle = 'rgba(0,0,0,0.22)';
        c.fill();
      }
      D.path(-37, -21, 74, 34, 7);
      edge(6);
      y = -4;
      maxW = 64;
    } else {
      D.path(-44, -32, 88, 54, 20);
      c.moveTo(-20, 21);
      c.lineTo(-26, 41);
      c.lineTo(-2, 21);
      edge(6);
      y = -5;
      maxW = 74;
    }
    let size = it.lines.length > 1 ? 23 : 32;
    c.font = D.font(size, 900);
    const w = Math.max(...it.lines.map((l) => c.measureText(l).width));
    if (w > maxW) size *= maxW / w;
    it.lines.forEach((l, i) => D.text(l, 0, y + 1 + (i - (it.lines.length - 1) / 2) * size * 1.08, { size, weight: 900, color: it.ink }));
  },

  // ───────── 무늬 ─────────
  pattern(it) {
    const RAIN = ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#9775fa'];
    this.cut(it.shape, it.a || RAIN[0], () => {
      if (it.pattern === 'rainbow') RAIN.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(-50, -42 + i * 14, 100, 15);
      });
      else if (it.pattern === 'dots') {
        for (let r = -3; r <= 3; r++) for (let c = -3; c <= 3; c++) D.circle(c * 17 + (r & 1 ? 8.5 : 0), r * 14, 4, it.b);
      } else if (it.pattern === 'stripes') {
        ctx.save();
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = it.b;
        for (let x = -70; x < 70; x += 16) ctx.fillRect(x, -75, 8, 150);
        ctx.restore();
      } else if (it.pattern === 'checks') {
        ctx.fillStyle = it.b;
        for (let r = -4; r < 4; r++) for (let c = -4; c < 4; c++) if ((r + c) & 1) ctx.fillRect(c * 13, r * 13, 13, 13);
      } else for (const [x, y, r] of [[-26, -24, 6], [-30, 4, 7], [-16, 26, 6], [4, -28, 6], [6, 2, 8], [22, -14, 6], [20, 24, 7], [-10, -8, 5]]) this.starAt(x, y, r, it.b);
    });
    if (it.face) this.face(it.shape === 'bunny' ? 12 : 4);
    if (it.eye) D.circle(-24, -5, 4, '#2b2d42', '#ffffff', 2);
    if (it.shape === 'house') {
      D.rr(-9, 14, 18, 24, 4, '#ffffff', '#2b2d42', 2.5);
      D.circle(0, -12, 8, '#ffffff', '#2b2d42', 2.5);
    }
    if (it.shape === 'flower') D.circle(0, 0, 12, '#ffe066', '#ffffff', 3);
  },

  // ───────── 반짝이 ─────────
  glitter(it, t) {
    const g = ctx.createLinearGradient(-40, -40, 40, 40);
    it.colors.forEach((col, i) => g.addColorStop(i / 2, col));
    this.cut(it.shape, g, () => {
      // 잔 반짝이와 지나가는 빛줄기
      for (let i = 0; i < 26; i++) D.circle(((i * 37) % 90) - 45, ((i * 53) % 86) - 43, 1.3 + (i % 3) * 0.5, `rgba(255,255,255,${0.35 + 0.6 * Math.abs(Math.sin(t * 2.4 + i * 1.7))})`);
      ctx.save();
      ctx.rotate(-Math.PI / 5);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      const x = ((t * 60) % 190) - 95;
      ctx.fillRect(x, -75, 11, 150);
      ctx.fillRect(x + 16, -75, 4, 150);
      ctx.restore();
      if (it.shape === 'gem') {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (const [a, b, c, d] of [[-43, -8, 43, -8], [-24, -30, -14, -8], [24, -30, 14, -8], [-14, -8, 0, 40], [14, -8, 0, 40], [-14, -8, 0, -30], [14, -8, 0, -30]]) {
          ctx.moveTo(a, b);
          ctx.lineTo(c, d);
        }
        ctx.stroke();
      }
    });
    if (it.eye) D.circle(-24, -5, 4, '#2b2d42', '#ffffff', 2);
    for (let i = 0; i < 3; i++) {
      const k = Math.max(0, Math.sin(t * 2.6 + i * 2.1));
      this.twinkle([-32, 34, 10][i], [-28, -20, 34][i], 12 * k);
    }
  },
  /** 네 갈래 빛 */
  twinkle(x, y, r) {
    if (r < 1) return;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const q = i % 2 ? r * 0.25 : r;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(245,159,0,0.8)';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  },

  // ───────── 큰 그림 ─────────
  big(it) {
    D.circle(0, 0, 49, 'rgba(43,45,66,0.25)');
    D.circle(0, 0, 48, '#ffffff');
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.clip();
    const g = ctx.createLinearGradient(0, -44, 0, 44);
    g.addColorStop(0, it.bg[0]);
    g.addColorStop(1, it.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(-50, -50, 100, 100);
    if (it.dots) for (let i = 0; i < 16; i++) D.circle(((i * 41) % 88) - 44, ((i * 29) % 66) - 42, 1 + (i % 3) * 0.7, it.dots);
    ctx.fillStyle = it.ground;
    ctx.beginPath();
    ctx.ellipse(0, 46, 62, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [icon, x, y, s] of it.art) D.emoji(icon, x, y, s);
    ctx.restore();
  },

  // ───────── 움직이는 ─────────
  move(it, t) {
    const at = (x, y, rot, sx, sy, fn) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(sx, sy);
      fn();
      ctx.restore();
    };
    const pic = (e, s) => () => D.emoji(e, 0, 0, s);
    const shade = (w) => {
      ctx.fillStyle = 'rgba(43,45,66,0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 42, w, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    const puff = (x, y, dx, dy, r, speed) => {
      for (let i = 0; i < 3; i++) {
        const k = (t * speed + i / 3) % 1;
        D.circle(x + dx * k, y + dy * k, r * (0.5 + k * 0.7), `rgba(173,181,189,${0.85 * (1 - k)})`);
      }
    };
    switch (it.move) {
      case 'flap':
        at(Math.sin(t * 1.3) * 5, Math.sin(t * 2.2) * 7, 0.15, 0.35 + 0.65 * Math.abs(Math.cos(t * 5)), 1, pic('🦋', 74));
        break;
      case 'pinwheel':
        D.rr(-3, 0, 6, 48, 3, '#a47148');
        at(0, -10, t * 2.4, 1, 1, () => {
          ['#ff6b6b', '#ffd43b', '#51cf66', '#4dabf7'].forEach((col) => {
            ctx.rotate(Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -36);
            ctx.quadraticCurveTo(27, -32, 22, -12);
            ctx.closePath();
            ctx.fillStyle = col;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.fill();
            ctx.stroke();
          });
          D.circle(0, 0, 6, '#ffffff', '#2b2d42', 2.5);
        });
        break;
      case 'jump':
      case 'bounce': {
        const k = Math.abs(Math.sin(t * (it.move === 'jump' ? 3.2 : 4)));
        const squash = 1 - 0.22 * Math.max(0, 1 - k * 4);
        shade(24 - k * 12);
        const s = it.move === 'jump' ? 66 : 48;
        at(0, 42 - (s / 2) * squash - k * (it.move === 'jump' ? 22 : 40), it.move === 'jump' ? 0 : t * 2, 2 - squash, squash, pic(it.icon, s));
        break;
      }
      case 'drive':
        puff(30, 24, 18, -12, 7, 1.4);
        shade(30);
        at(Math.sin(t * 2) * 5 - 4, 14 + Math.abs(Math.sin(t * 14)) * -2, 0, 1, 1, pic(it.icon, 70));
        break;
      case 'rocket': {
        // 비스듬한 로켓 뒤(왼쪽 아래)로 불꽃
        const y = Math.sin(t * 3) * 4;
        for (let i = 0; i < 3; i++) D.circle(-22 - i * 8, 24 + y + i * 8, 10 - i * 2.6 + Math.sin(t * 24 + i * 2) * 2, ['#ffd43b', '#ff922b', '#ff6b6b'][i]);
        at(8, -8 + y, 0, 1, 1, pic('🚀', 68));
        break;
      }
      case 'firework':
        D.circle(0, 0, 47, '#1b1f5e', '#ffffff', 4);
        [[-14, -12, 0], [17, -4, 0.37], [-4, 17, 0.7]].forEach(([x, y, off], i) => {
          const k = (t * 0.7 + off) % 1;
          ctx.globalAlpha = 1 - k * k;
          for (let j = 0; j < 10; j++) {
            const a = (j * Math.PI) / 5;
            for (const r of [1, 0.6]) D.circle(x + Math.cos(a) * 21 * k * r, y + Math.sin(a) * 21 * k * r, 2.6 * r, [['#ffd43b', '#ff8787'], ['#74c0fc', '#ffffff'], ['#b197fc', '#8ce99a']][i][j % 2]);
          }
          ctx.globalAlpha = 1;
        });
        break;
      case 'dance':
        shade(20);
        at(Math.sin(t * 4) * 7, 6 - Math.abs(Math.sin(t * 4)) * 5, Math.sin(t * 4) * 0.28, 1, 1, pic(it.icon, 70));
        D.text('♪', 34 + Math.sin(t * 3) * 3, -28, { size: 22, color: '#e64980' });
        D.text('♫', -35, -22 + Math.sin(t * 3 + 2) * 4, { size: 20, color: '#4c6ef5' });
        break;
      case 'swim': {
        D.circle(0, 0, 47, '#a5d8ff', '#ffffff', 4);
        const x = Math.sin(t * 1.2);
        for (let i = 0; i < 3; i++) {
          const k = (t * 0.4 + i / 3) % 1;
          D.circle(-18 + i * 18, 32 - k * 62, 2.5 + i, null, 'rgba(255,255,255,0.9)', 2);
        }
        at(x * 15, Math.sin(t * 4) * 3, 0, Math.cos(t * 1.2) > 0 ? -1 : 1, 1, pic('🐠', 44)); // 그림은 왼쪽을 본다
        break;
      }
      case 'beat': {
        const k = (t * 1.3) % 1;
        const s = 0.86 + 0.14 * (Math.exp(-k * 9) + Math.exp(-Math.abs(k - 0.28) * 14));
        at(0, 0, 0, s, s, () => {
          this.cut('heart', '#ff5c7a');
          this.face(-10);
        });
        break;
      }
      case 'bell':
        at(0, -36, Math.sin(t * 6) * 0.4, 1, 1, () => D.emoji('🔔', 0, 36, 70));
        for (const k of [-1, 1]) if (Math.sin(t * 6) * k > 0.3) {
          ctx.strokeStyle = '#f59f00';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(k * 30, 4, 12, k > 0 ? -0.7 : Math.PI - 0.7, k > 0 ? 0.7 : Math.PI + 0.7);
          ctx.stroke();
        }
        break;
      case 'float':
        shade(16 + Math.sin(t * 2) * 4);
        at(Math.sin(t) * 5, -4 - Math.sin(t * 2) * 6, Math.sin(t * 1.5) * 0.12, 1, 1, pic(it.icon, 70));
        break;
      case 'hue':
        at(0, 0, Math.sin(t * 1.5) * 0.3, 1, 1, () => {
          this.cut('star', `hsl(${(t * 70) % 360}, 90%, 65%)`);
          this.face(-2);
        });
        for (let i = 0; i < 2; i++) this.twinkle(i ? 36 : -36, i ? 26 : -24, 9 * Math.max(0, Math.sin(t * 3 + i * 3)));
        break;
      case 'hatch': {
        const k = t % 4;
        shade(20);
        if (k < 1.6) at(0, 10, k > 0.7 ? Math.sin(t * 26) * 0.14 : 0, 1, 1, pic('🥚', 64));
        else if (k < 2.6) at(0, 10, 0, 1, 1, pic('🐣', 66));
        else at(0, 10 - Math.abs(Math.sin((k - 2.6) * 6)) * 12, 0, 1, 1, pic('🐥', 64));
        break;
      }
      case 'globe':
        D.rr(-27, 28, 54, 18, 6, '#a47148', '#ffffff', 3);
        D.circle(0, -6, 38, '#74c0fc', '#ffffff', 4);
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, -6, 35, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 30, 44, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        D.emoji('⛄', 0, 2, 38);
        for (let i = 0; i < 14; i++) D.circle(((i * 31) % 70) - 35 + Math.sin(t + i) * 4, ((i * 17 + t * 22) % 72) - 42, 1.8 + (i % 2), '#ffffff');
        ctx.restore();
        break;
      case 'train':
        puff(-22, -22, 30, -16, 8, 0.9);
        shade(30);
        at(Math.sin(t * 9), 12 + Math.sin(t * 18), 0, 1, 1, pic('🚂', 70));
        break;
    }
  },
};

/** 스티커 하나 (모은 것·산 것 모두). (0,0)이 가운데, s는 한 변 */
function drawStickerArt(id, s, t = 0) {
  if (isShopSticker(id)) ShopArt.draw(id, s, t);
  else D.emoji(id, 0, 0, s * 0.82);
}

/** 스티커 그림 한 장 (360×360, 그림 종이에 붙일 때 쓴다) */
const STICKER_IMAGES = new Map();
function stickerImage(id) {
  if (!STICKER_IMAGES.has(id)) {
    const cv = Object.assign(document.createElement('canvas'), { width: 360, height: 360 });
    const main = ctx;
    ctx = cv.getContext('2d');
    try {
      ctx.translate(180, 180);
      drawStickerArt(id, 320);
    } finally {
      ctx = main;
    }
    STICKER_IMAGES.set(id, cv);
  }
  return STICKER_IMAGES.get(id);
}

// ───────── 포인트 ─────────
/** 포인트 동전 (🪙는 오래된 기기에 없어서 그린다) */
function drawCoin(x, y, r) {
  D.circle(x, y, r, '#ffd43b', '#e67700', r * 0.16);
  D.circle(x, y, r * 0.72, null, '#fff3bf', r * 0.1);
  D.text('P', x, y + r * 0.08, { size: r * 1.1, weight: 900, color: '#d9480f' });
}
/** 포인트를 받는다: 저장하고 (x, y)에서 「+10」이 떠오른다 */
function addPoints(n, x, y) {
  G.save.points += n;
  G.dayLog.points = (G.dayLog.points || 0) + n;
  Store.persist();
  G.fx.push({ x, y, t: 0, points: n, life: 1.8 });
  Sfx.tone(988, 0.1, 'square', 0.04);
  Sfx.tone(1319, 0.25, 'square', 0.04, 0.1);
}
