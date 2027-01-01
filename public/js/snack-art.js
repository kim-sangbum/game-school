'use strict';
/* 간식 그림 (data/snack.js). SnackArt.draw(id, x, y, size, left): left는 남은 입 수(5 → 0). 그림은 한 번만 그려 캔버스에 남겨 둔다 */
const SnackArt = {
  PX: 360, // 좌표는 가운데가 0, 한 변 200
  cache: new Map(),
  draw(id, x, y, size, left = SNACK_BITES) {
    const key = id + left;
    if (!this.cache.has(key)) this.cache.set(key, this.paint(id, left));
    ctx.drawImage(this.cache.get(key), x - size / 2, y - size / 2, size, size);
  },
  paint(id, left) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = this.PX;
    const c = cv.getContext('2d');
    c.scale(this.PX / 200, this.PX / 200);
    c.translate(100, 100);
    c.lineCap = c.lineJoin = 'round';
    const s = snackOf(id);
    if (s.pic) {
      c.font = '160px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(s.pic, 0, 10);
    } else this[id](c, left / SNACK_BITES);
    if (!s.drink && left < SNACK_BITES) {
      // 위에서부터 한 입씩 베어 문 자리
      c.globalCompositeOperation = 'destination-out';
      const y = -72 + ((SNACK_BITES - left) / SNACK_BITES) * 122; // 마지막 한 입도 보이게
      c.fillRect(-100, -100, 200, y + 92);
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.arc(i * 30 + (left % 2) * 12, y - 6 + (i % 2 ? 5 : 0), 21, 0, Math.PI * 2);
        c.fill();
      }
    }
    return cv;
  },
  shape(c, path, fill, stroke, lw = 4) {
    c.beginPath();
    path();
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = lw;
      c.stroke();
    }
  },
  /** 붕어빵: 노릇하게 구운 빵 */
  bungeo(c) {
    const body = () => {
      c.moveTo(-82, 4);
      c.bezierCurveTo(-70, -50, 0, -62, 42, -18);
      c.lineTo(80, -46);
      c.quadraticCurveTo(70, 0, 84, 46);
      c.lineTo(42, 24);
      c.bezierCurveTo(0, 66, -66, 54, -82, 4);
    };
    this.shape(c, body, '#d98e3f', '#8a4b16', 6);
    c.save();
    c.beginPath();
    body();
    c.clip();
    const g = c.createLinearGradient(0, -60, 0, 60);
    g.addColorStop(0, 'rgba(255,225,160,0.75)');
    g.addColorStop(0.5, 'rgba(255,200,120,0.15)');
    g.addColorStop(1, 'rgba(120,60,10,0.45)');
    c.fillStyle = g;
    c.fillRect(-100, -100, 200, 200);
    c.strokeStyle = '#9c5a1f';
    c.lineWidth = 4;
    for (let y = -36; y <= 36; y += 18) for (let x = -24; x <= 30; x += 20) {
      c.beginPath();
      c.arc(x + (Math.abs(y / 18) % 2) * 10, y, 11, -1.2, 1.2);
      c.stroke();
    }
    for (const y of [-22, 0, 22]) {
      c.beginPath();
      c.moveTo(56, y * 0.6);
      c.lineTo(78, y * 1.3);
      c.stroke();
    }
    c.beginPath();
    c.arc(-44, 2, 34, -1, 1);
    c.stroke();
    c.restore();
    c.fillStyle = '#5c3210';
    c.beginPath();
    c.arc(-56, -10, 6, 0, Math.PI * 2);
    c.fill();
  },
  /** 호빵 */
  hoppang(c) {
    this.shape(c, () => c.ellipse(0, 46, 84, 18, 0, 0, Math.PI * 2), '#e9dcc3');
    this.shape(c, () => {
      c.moveTo(-82, 36);
      c.bezierCurveTo(-88, -50, -40, -70, 0, -70);
      c.bezierCurveTo(40, -70, 88, -50, 82, 36);
      c.quadraticCurveTo(0, 62, -82, 36);
    }, '#fffaf0', '#c9b79c', 5);
    this.shape(c, () => c.ellipse(-28, -30, 26, 14, -0.5, 0, Math.PI * 2), '#ffffff');
    c.strokeStyle = '#dccbb0';
    c.lineWidth = 5;
    for (const k of [-1, 0, 1]) {
      c.beginPath();
      c.moveTo(k * 5, -56);
      c.quadraticCurveTo(k * 20, -44, k * 26, -28);
      c.stroke();
    }
  },
  straw(c, x, top, bottom) {
    c.strokeStyle = '#ff6b6b';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(x + 22, top);
    c.lineTo(x + 8, top + 8);
    c.lineTo(x, bottom);
    c.stroke();
  },
  /** 바나나우유: 배가 볼록한 통 */
  banana(c, full) {
    this.straw(c, 8, -94, -40);
    const jar = () => {
      c.moveTo(-40, -58);
      c.bezierCurveTo(-44, -30, -66, -26, -66, 10);
      c.bezierCurveTo(-66, 50, -50, 66, -42, 84);
      c.lineTo(42, 84);
      c.bezierCurveTo(50, 66, 66, 50, 66, 10);
      c.bezierCurveTo(66, -26, 44, -30, 40, -58);
    };
    this.shape(c, jar, '#fffbe6');
    c.save();
    c.beginPath();
    jar();
    c.clip();
    c.fillStyle = '#ffe066';
    c.fillRect(-80, 84 - 130 * full, 160, 140);
    c.restore();
    this.shape(c, jar, 'rgba(0,0,0,0)', '#c99a06', 5);
    this.shape(c, () => c.roundRect(-46, -66, 92, 16, 6), '#40c057', '#2b8a3e', 3);
    c.fillStyle = '#2b8a3e';
    c.font = '800 27px Pretendard, sans-serif';
    c.textAlign = 'center';
    c.fillText('바나나', 0, 20);
    c.fillText('우유', 0, 50);
  },
  /** 사과주스: 속이 보이는 병 */
  juice(c, full) {
    this.straw(c, 6, -96, -50);
    const cup = () => {
      c.moveTo(-50, -56);
      c.lineTo(50, -56);
      c.lineTo(40, 86);
      c.lineTo(-40, 86);
    };
    this.shape(c, cup, '#f8f9fa');
    c.save();
    c.beginPath();
    cup();
    c.clip();
    c.fillStyle = '#ffc034';
    c.fillRect(-80, 86 - 128 * full, 160, 140);
    c.restore();
    this.shape(c, cup, 'rgba(0,0,0,0)', '#868e96', 5);
    this.shape(c, () => c.roundRect(-56, -66, 112, 14, 6), '#e03131', '#a51111', 3);
    c.font = '54px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('🍎', 0, 20);
  },
};
