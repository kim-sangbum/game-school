'use strict';
/*
 * 캐릭터·소품 그림. 이미지 파일 없이 캔버스 도형과 이모지로 그린다.
 * drawKid의 기준점은 발바닥 가운데이고, s=1일 때 키가 약 175px이다.
 */
const SKIN = '#ffd9b8';

const OUTFIT_STYLE = {
  pajama: { top: '#a8dadc', sleeve: '#a8dadc', legs: '#a8dadc' },
  casual: { top: '#ff8fab', sleeve: '#ff8fab', legs: '#3d5a80' },
  dress: { top: '#c77dff', sleeve: '#c77dff', legs: SKIN },
  sport: { top: '#2a9d8f', sleeve: '#2a9d8f', legs: '#264653' },
  raincoat: { top: '#ffd166', sleeve: '#ffd166', legs: '#3d5a80' },
};

function drawShoe(x, y, type) {
  switch (type) {
    case 'sneakers':
      D.rr(x - 2, y - 4, 22, 12, 5, '#ffffff', '#4361ee', 2);
      break;
    case 'flats':
      D.rr(x - 2, y - 3, 22, 10, 5, '#d62828');
      break;
    case 'boots':
      D.rr(x - 2, y - 20, 22, 28, 5, '#f4a261', '#9c6644', 2);
      break;
    case 'slippers':
      D.rr(x - 2, y + 2, 22, 6, 3, '#4cc9f0');
      ctx.fillStyle = SKIN;
      ctx.fillRect(x, y - 4, 16, 6);
      break;
    default:
      D.rr(x, y - 4, 16, 10, 4, SKIN);
  }
}

/**
 * 아이 캐릭터.
 * look: { hair, outfit, band, shoes, bag, backpack, walkT }
 */
function drawKid(x, fy, s, look = {}) {
  const o = OUTFIT_STYLE[look.outfit] || OUTFIT_STYLE.pajama;
  const hair = look.hair || '#4a2e1f';
  const step = look.walkT ? Math.sin(look.walkT * 14) * 5 : 0;
  ctx.save();
  ctx.translate(x, fy);
  ctx.scale(s, s);

  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 책가방 (몸 뒤로 양옆이 보임)
  if (look.backpack) D.rr(-40, -112, 80, 64, 16, look.bag || '#ef476f', 'rgba(0,0,0,0.25)', 2);

  // 다리와 신발
  ctx.fillStyle = o.legs;
  ctx.fillRect(-18, -54 + Math.max(0, step), 14, 50 - Math.max(0, step));
  ctx.fillRect(4, -54 + Math.max(0, -step), 14, 50 - Math.max(0, -step));
  drawShoe(-19, -6 - Math.max(0, step), look.shoes);
  drawShoe(3, -6 - Math.max(0, -step), look.shoes);

  // 비옷 모자는 머리 뒤에
  if (look.outfit === 'raincoat') D.circle(0, -140, 40, '#ffd166', '#e0a800', 2);

  // 몸
  if (look.outfit === 'dress') {
    ctx.fillStyle = o.top;
    ctx.beginPath();
    ctx.moveTo(-26, -108);
    ctx.lineTo(26, -108);
    ctx.lineTo(42, -46);
    ctx.lineTo(-42, -46);
    ctx.closePath();
    ctx.fill();
    D.rr(-26, -110, 52, 26, 10, o.top);
  } else if (look.outfit === 'raincoat') {
    D.rr(-34, -110, 68, 78, 18, o.top, '#e0a800', 2);
    for (let i = 0; i < 3; i++) D.circle(0, -96 + i * 20, 3.5, '#e0a800');
  } else {
    D.rr(-30, -110, 60, 58, 16, o.top);
    if (look.outfit === 'sport') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-30, -86, 60, 6);
    }
    if (!look.outfit || look.outfit === 'pajama') {
      for (const [dx, dy] of [[-14, -94], [10, -80], [-6, -66], [14, -100]]) D.circle(dx, dy, 3.5, '#ffffff');
    }
  }

  // 팔
  D.rr(-44, -106, 14, 48, 7, o.sleeve);
  D.rr(30, -106, 14, 48, 7, o.sleeve);
  D.circle(-37, -56, 7, SKIN);
  D.circle(37, -56, 7, SKIN);

  // 가방끈
  if (look.backpack) {
    ctx.strokeStyle = look.bag || '#ef476f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-18, -110);
    ctx.lineTo(-20, -70);
    ctx.moveTo(18, -110);
    ctx.lineTo(20, -70);
    ctx.stroke();
  }

  // 머리
  D.circle(-34, -134, 11, hair);
  D.circle(34, -134, 11, hair);
  D.circle(0, -140, 32, SKIN);
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -142, 33, Math.PI * 1.05, Math.PI * 1.95);
  ctx.quadraticCurveTo(14, -150, 0, -146);
  ctx.quadraticCurveTo(-14, -152, -32, -150);
  ctx.closePath();
  ctx.fill();
  if (look.outfit === 'raincoat') {
    ctx.strokeStyle = '#e0a800';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -140, 38, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  D.circle(-11, -138, 4, '#2b2d42');
  D.circle(11, -138, 4, '#2b2d42');
  D.circle(-19, -128, 5, 'rgba(255,120,150,0.45)');
  D.circle(19, -128, 5, 'rgba(255,120,150,0.45)');
  ctx.strokeStyle = '#2b2d42';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -128, 7, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // 머리띠
  if (look.band) {
    const band = Day.BANDS.find((b) => b.id === look.band);
    if (band) D.emoji(band.icon, 0, -178, 30);
  }
  ctx.restore();
}

/** 교통지도 선생님 (노란 조끼, 깃발). 발바닥 기준. */
function drawTeacher(x, fy, s, whistle) {
  ctx.save();
  ctx.translate(x, fy);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 36, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#343a40';
  ctx.fillRect(-18, -64, 14, 62);
  ctx.fillRect(4, -64, 14, 62);
  D.rr(-32, -140, 64, 82, 14, '#457b9d');
  D.rr(-32, -140, 64, 64, 12, '#ffd60a');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-32, -104, 64, 8);
  // 깃발 든 팔
  D.rr(30, -176, 12, 50, 6, '#457b9d');
  ctx.strokeStyle = '#6c757d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(36, -176);
  ctx.lineTo(36, -214);
  ctx.stroke();
  ctx.fillStyle = whistle ? '#e63946' : '#ffd60a';
  ctx.fillRect(36, -214, 34, 24);
  D.rr(-44, -136, 12, 46, 6, '#457b9d');
  D.circle(0, -168, 28, SKIN);
  D.rr(-30, -204, 60, 22, 8, '#1d3557');
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(-36, -186, 72, 7);
  D.circle(-9, -166, 3.5, '#2b2d42');
  D.circle(9, -166, 3.5, '#2b2d42');
  if (whistle) {
    D.circle(0, -152, 6, '#adb5bd');
  } else {
    ctx.strokeStyle = '#2b2d42';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -156, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

/** 보행 신호 사람 모양 (빨강: 서 있음, 초록: 걷는 중) */
function drawPedIcon(x, y, s, green) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const c = green ? '#2ecc71' : '#ff4d4d';
  D.circle(0, -22, 7, c);
  ctx.strokeStyle = c;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(0, 8);
  if (green) {
    ctx.moveTo(0, 8); ctx.lineTo(-9, 24);
    ctx.moveTo(0, 8); ctx.lineTo(10, 22);
    ctx.moveTo(0, -8); ctx.lineTo(-11, 2);
    ctx.moveTo(0, -8); ctx.lineTo(11, -2);
  } else {
    ctx.moveTo(-5, 8); ctx.lineTo(-5, 26);
    ctx.moveTo(5, 8); ctx.lineTo(5, 26);
    ctx.moveTo(-8, -8); ctx.lineTo(-10, 8);
    ctx.moveTo(8, -8); ctx.lineTo(10, 8);
  }
  ctx.stroke();
  ctx.restore();
}

/** 준비물 아이콘 (이모지가 없는 베개·색종이·풀은 직접 그림) */
function drawItemIcon(item, cx, cy, size) {
  if (item.icon) {
    D.emoji(item.icon, cx, cy, size);
    return;
  }
  const u = size / 50;
  if (item.id === 'paper') {
    ['#ff6b6b', '#ffd43b', '#4dabf7'].forEach((c, i) => D.rr(cx - 23 * u + i * 9 * u, cy - 21 * u + i * 8 * u, 28 * u, 28 * u, 3 * u, c, '#2b2d42', 2));
    return;
  }
  if (item.id === 'glue') {
    D.rr(cx - 8 * u, cy - 25 * u, 16 * u, 14 * u, 4 * u, '#ffffff', '#2b2d42', 2);
    D.rr(cx - 12 * u, cy - 13 * u, 24 * u, 38 * u, 5 * u, '#51cf66', '#2b2d42', 2);
    D.rr(cx - 12 * u, cy - 2 * u, 24 * u, 13 * u, 0, '#ffec99');
    return;
  }
  if (item.id === 'pillow') {
    const w = size * 1.1;
    const h = size * 0.7;
    D.rr(cx - w / 2, cy - h / 2, w, h, h / 2.4, '#f8f9fa', '#74c0fc', 3);
    ctx.strokeStyle = '#a5d8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - w / 3, cy);
    ctx.lineTo(cx + w / 3, cy);
    ctx.stroke();
  }
}

/** 방 창문으로 보이는 날씨 */
function drawWeatherWindow(x, y, w, h, weather, t) {
  D.rr(x - 10, y - 10, w + 20, h + 20, 14, '#ffffff', '#b08968', 4);
  ctx.save();
  D.path(x, y, w, h, 8);
  ctx.clip();
  const sky = weather === 'sunny' ? '#8ecae6' : weather === 'cloudy' ? '#b8c4ce' : '#7d8a96';
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  if (weather === 'sunny') {
    D.circle(x + w * 0.7, y + h * 0.38, 34, '#ffd166');
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.5;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.7 + Math.cos(a) * 44, y + h * 0.38 + Math.sin(a) * 44);
      ctx.lineTo(x + w * 0.7 + Math.cos(a) * 58, y + h * 0.38 + Math.sin(a) * 58);
      ctx.stroke();
    }
  } else {
    const cloud = (cx, cy, c) => {
      D.circle(cx, cy, 26, c);
      D.circle(cx + 28, cy - 12, 30, c);
      D.circle(cx + 58, cy, 24, c);
    };
    cloud(x + 30 + ((t * 12) % 40), y + h * 0.35, '#f1f3f5');
    cloud(x + w * 0.5, y + h * 0.55, weather === 'rain' ? '#adb5bd' : '#e9ecef');
    if (weather === 'rain') {
      ctx.strokeStyle = '#d0ebff';
      ctx.lineWidth = 3;
      for (let i = 0; i < 18; i++) {
        const rx = x + ((i * 37) % w);
        const ry = y + ((i * 53 + t * 260) % h);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 16);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  ctx.strokeStyle = '#b08968';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
}

/** 책가방 (가방 챙기기의 놓는 곳) */
function drawBackpack(x, y, w, h, color, glow) {
  if (glow) D.rr(x - 10, y - 10, w + 20, h + 20, 50, 'rgba(255, 214, 10, 0.45)');
  D.rr(x + w * 0.3, y - 26, w * 0.4, 50, 20, null, '#6c757d', 10);
  D.rr(x, y, w, h, 44, color, 'rgba(0,0,0,0.3)', 4);
  D.rr(x + 20, y + 16, w - 40, h * 0.42, 34, 'rgba(255,255,255,0.25)', 'rgba(0,0,0,0.2)', 3);
  D.rr(x + w * 0.3, y + h * 0.62, w * 0.4, h * 0.24, 14, 'rgba(0,0,0,0.12)');
}
