'use strict';
/*
 * LESSON의 특별한 날 활동 (LESSON에 섞어 쓴다). 날짜와 내용은 js/data/special.js.
 *  - spots(톡톡 누르기): 생일 촛불 5개 / 소풍 나무 10그루에서 보물 5개 / 운동회 박 3개(5번씩). 하나 끝날 때마다 별 +1.
 *    틀림이 없다. 빈 나무에서는 작은 동물이 나온다.
 *  - special 고르기: 그림·질문(또는 섞을 색 두 개)과 그림 보기 3장. 진행은 lesson.js의 quiz와 같다.
 *  - ceremony(방학식): 수료증을 받는다. 학기를 이어 가거나 다시 시작하는 것은 하교 화면(homework.js)에서 고른다.
 * 풍선·물놀이는 중간놀이(lesson-play.js), 책꽂이는 교실 정리(lesson-group.js)를 같이 쓴다.
 */
const SPOT_END = 1.6; // 마지막 하나를 끝낸 뒤 결과로 넘어가기까지(초)

const LessonSpecial = {
  startSpots() {
    const make = {
      'sp-birthday': () => [0, 1, 2, 3, 4].map((i) => ({ x: 440 + i * 100, y: 262, r: 50, need: 1, prize: '💨' })),
      'sp-picnic': () => {
        const inside = U.shuffle(['🎁', '💎', '👑', '🏆', '🍀', null, null, null, null, null]);
        const pals = U.shuffle(['🐿️', '🐞', '🐌', '🐰', '🐥']);
        return inside.map((prize, i) => ({ x: 200 + (i % 5) * 220, y: 270 + Math.floor(i / 5) * 200, r: 84, need: 1, prize, pal: prize ? null : pals.pop() }));
      },
      'sp-sports': () => ['#ff6b6b', '#4dabf7', '#ffd43b'].map((color, i) => ({ x: 300 + i * 340, y: 290, r: 110, need: 5, prize: ['참', '잘', '했어요'][i], color })),
    }[this.slot.game];
    this.spots = make().map((s) => ({ ...s, hits: 0, t: 9 })); // t: 마지막으로 눌린 뒤 지난 시간
    this.endT = 0;
    this.msg = this.game.ask;
    Voice.speak(this.msg);
  },
  spotLeft() {
    return this.spots.filter((s) => s.prize && s.hits < s.need).length;
  },
  updateSpots(dt) {
    for (const s of this.spots) s.t += dt;
    if (this.endT > 0) {
      this.endT -= dt;
      if (this.endT <= 0) this.finish(this.game.end);
    }
  },
  tapSpot(p) {
    const s = this.spots.find((x) => x.hits < x.need && Math.hypot(p.x - x.x, p.y - x.y) <= x.r);
    if (!s || this.endT > 0) return;
    s.hits++;
    s.t = 0;
    if (s.hits < s.need || !s.prize) {
      Sfx.tap();
      return;
    }
    addStar(s.x, s.y);
    if (!this.spotLeft()) this.endT = SPOT_END;
  },
  renderSpots() {
    this[{ 'sp-birthday': 'renderCake', 'sp-picnic': 'renderPicnic', 'sp-sports': 'renderGourds' }[this.slot.game]]();
    const total = this.spots.filter((s) => s.prize).length;
    D.rr(960, 96, 200, 70, 35, 'rgba(255,255,255,0.92)', '#2b2d42', 3);
    D.text(`${this.slot.icon} ${total - this.spotLeft()} / ${total}`, 1060, 132, { size: 32 });
  },
  renderCake() {
    D.text('생일 축하해요!', 640, 150, { size: 48, color: '#ffffff' });
    for (const s of this.spots) {
      D.rr(s.x - 11, 290, 22, 80, 8, '#74c0fc', '#2b2d42', 3);
      if (!s.hits) D.emoji('🔥', s.x, s.y - 4 + Math.sin(this.t * 9 + s.x) * 2, 62);
      else if (s.t < 0.9) D.emoji('💨', s.x + s.t * 30, s.y - s.t * 40, 56);
    }
    D.rr(340, 550, 600, 26, 13, '#dee2e6', '#2b2d42', 3);
    D.rr(370, 460, 540, 96, 22, '#ffc9de', '#2b2d42', 4);
    D.rr(400, 364, 480, 104, 22, '#fff3bf', '#2b2d42', 4);
    for (let i = 0; i < 6; i++) D.emoji('🍓', 440 + i * 80, 412, 44);
    D.text(G.save.avatar.name, 640, 512, { size: 40, color: '#c2255c' });
  },
  renderPicnic() {
    ctx.fillStyle = '#b2f2bb'; // 풀밭
    ctx.fillRect(-2000, 250, 5000, 350);
    for (const s of this.spots) {
      const open = s.hits > 0;
      const wob = s.t < 0.4 ? Math.sin(s.t * 40) * 6 : 0;
      if (open) {
        D.emoji('🌳', s.x + 44, s.y + 6, 110);
        D.circle(s.x - 18, s.y + 24, 46, s.prize ? '#fff3bf' : '#ffffff', s.prize ? '#f59f00' : '#adb5bd', 4);
        D.emoji(s.prize || s.pal, s.x - 18, s.y + 27, 58);
      } else D.emoji('🌳', s.x + wob, s.y, 150);
    }
  },
  renderGourds() {
    for (const s of this.spots) {
      const done = s.hits >= s.need;
      const sx = !done && s.t < 0.35 ? Math.sin(s.t * 45) * 10 : 0;
      ctx.strokeStyle = '#7f5539';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.x, 90);
      ctx.lineTo(s.x + sx, s.y - (done ? 110 : s.r));
      ctx.stroke();
      // 박: 반쪽 두 개. 누를수록 벌어지고, 다 되면 양쪽으로 열려 띠가 내려온다
      const gap = done ? 62 : s.hits * 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s.x + sx + side * gap, done ? s.y - 40 : s.y, s.r * (done ? 0.8 : 1), Math.PI * (side < 0 ? 0.5 : -0.5), Math.PI * (side < 0 ? 1.5 : 0.5));
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = '#2b2d42';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      if (done) {
        const h = Math.min(1, s.t * 2.5) * 190;
        D.rr(s.x - 52, s.y - 90, 104, Math.max(30, h + 40), 12, '#ffffff', '#2b2d42', 4);
        if (h > 150) [...s.prize].forEach((ch, i) => D.text(ch, s.x, s.y + (s.prize.length > 1 ? -40 + i * 56 : 20), { size: s.prize.length > 1 ? 50 : 70, color: '#e8590c' }));
        D.emoji('🎊', s.x - 110, s.y + 90, 60);
        D.emoji('🎉', s.x + 110, s.y + 90, 60);
      } else {
        D.text(`${s.need - s.hits}`, s.x + sx, s.y + 4, { size: 76, color: '#ffffff', outline: '#2b2d42' });
        if (s.t < 0.3) D.emoji('💥', s.x + sx, s.y - 70, 60);
      }
    }
  },

  // ───────── 고르기: 입학식·안전·색 섞기 ─────────
  renderSpecialQuiz(q) {
    if (q.mix) {
      const [a, b, c] = q.mix;
      [[a, 420], ['+', 530], [b, 640], ['=', 750], [this.solved ? c : '?', 860]].forEach(([v, x]) => {
        if (MIX_COLORS[v]) {
          D.circle(x, 190, 66, MIX_COLORS[v], '#ffffff', 6);
          D.text(v, x, 290, { size: 32, color: '#ffffff' });
        } else D.text(v, x, 194, { size: 84, color: '#ffffff' });
      });
    } else {
      D.rr(540, 92, 200, 160, 26, '#ffffff', '#2b2d42', 4);
      D.emoji(q.pic, 640, 176, 110);
      D.rr(260, 264, 760, 64, 20, '#2d6a4f', '#ffffff', 3); // 시청각실 배경에서도 글자가 잘 보이게
      D.text(q.ask, 640, 298, { size: 34, color: '#ffffff' });
    }
    q.options.forEach((opt, i) => {
      const x = 130 + i * 350;
      this.optButton('opt-' + i, i, x, 424, 320, 164, opt, 32, () => this.pick(i, x + 160, 500), i === q.answer, (bx, by) => {
        if (q.mix) D.circle(bx + 160, by + 62, 40, MIX_COLORS[opt], '#2b2d42', 4);
        else D.emoji(q.icons[i], bx + 160, by + 62, 76);
        D.text(opt, bx + 160, by + 132, { size: 32 });
      });
    });
  },

  // ───────── 방학식 ─────────
  startCeremony() {
    this.msg = this.game.ask;
    Voice.speak(this.msg);
  },
  renderCeremony() {
    const sv = G.save;
    D.rr(300, 104, 680, 484, 16, '#fffdf2', '#c9a227', 10);
    D.rr(320, 124, 640, 444, 10, null, '#e9c46a', 3);
    D.text('수 료 증', 640, 190, { size: 64, color: '#7f5539' });
    D.text(sv.avatar.name, 640, 270, { size: 50, color: '#1d3557' });
    D.text(`위 어린이는 1학년 1학기 ${Day.TERM}일 동안`, 640, 340, { size: 30 });
    D.text('즐겁게 배우고 씩씩하게 자랐습니다', 640, 386, { size: 30 });
    D.text(`⭐ ${sv.totalStars}개  ·  스티커 ${sv.stickers.length}장`, 640, 452, { size: 34, color: '#e76f51' });
    D.text(`${window.NEIGHBORHOOD.school} 1학년 ${window.NEIGHBORHOOD.myClass}반 선생님`, 580, 524, { size: 28, color: '#7f5539' });
    D.circle(866, 510, 42, '#e63946', '#ffffff', 5);
    D.text('참 잘', 866, 498, { size: 22, color: '#ffffff' });
    D.text('했어요', 866, 526, { size: 22, color: '#ffffff' });
    D.button({
      id: 'cert-take', x: 900, y: 610, w: 360, h: 96, label: '🎓 수료증 받기', fill: '#ff9f1c', color: '#ffffff', size: 36,
      onTap: () => {
        addStar(640, 300);
        this.finish(this.game.end);
      },
    });
  },
};
