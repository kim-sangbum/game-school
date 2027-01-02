'use strict';
/*
 * ART_ACADEMY (미술 학원, 2D): 빈 종이나 밑그림 12장 가운데 골라(menu) 그린다(paint). 그림 도구는 js/paint.js.
 * 다 그리면 「내 작품」(js/show.js)에 모인다. 미술학원 자리에 건 4점은 고르는 화면 위쪽 벽에 보인다.
 */
Scenes.ART_ACADEMY = {
  pausable: true,
  enter(arg = {}) {
    this.from = arg.from;
    this.t = 0;
    this.thumbs = []; // 밑그림 작은 그림 (한 프레임에 하나씩 그린다)
    this.menu();
    if (arg.seen) return; // 전시실에서 돌아옴
    Academy.visit('art');
    Guide.first('artroom', () => {});
  },
  guideId: () => 'artroom',
  menu() {
    this.mode = 'menu';
    this.result = null;
    this.sure = false;
    this.msg = LINES.academy.artHello;
    Paint.close();
  },
  say(text) {
    this.msg = text;
  },
  open(page) {
    Sfx.tap();
    this.mode = 'paint';
    this.page = page;
    this.sure = false;
    PaintDesk.open(page, false, page ? 'fill' : 'crayon');
    this.say(page ? LINES.art.color : LINES.academy.artFree);
  },
  /** 그리던 그림을 두고 나가기: 칠한 것이 있으면 한 번 더 묻는다 */
  /** 관리자 모드의 「넘기기」: 그리던 그림은 다 그린 것으로 */
  adminSkip() {
    if (this.mode === 'paint') {
      Paint.touched = Math.max(1, Paint.touched);
      this.done();
    } else Academy.leave('art', this.from);
  },
  quit() {
    if (Paint.touched && !this.sure) {
      this.sure = true;
      this.say(LINES.academy.artQuit);
      return;
    }
    Sfx.tap();
    this.menu();
  },
  done() {
    if (!Paint.touched) {
      this.say(LINES.art.empty);
      return;
    }
    PaintDesk.stop();
    const work = Gallery.add(this.page ? this.page.name : '내 그림', Paint.toImage(), 'academy');
    this.result = { work, fresh: Academy.finish('art') };
    this.mode = 'result';
    Paint.close();
    Sfx.good();
    this.say(LINES.academy.artDone);
  },
  update(dt) {
    this.t += dt;
    if (this.thumbs.length < ART_PAGES.length) {
      const c = Object.assign(document.createElement('canvas'), { width: 320, height: 186 });
      Paint.drawLines(c.getContext('2d'), ART_PAGES[this.thumbs.length].shapes, 0.32);
      this.thumbs.push(c);
    }
  },
  onPause() {
    if (this.mode === 'paint') PaintDesk.stop();
  },
  onDown(p) {
    if (this.mode !== 'paint') return;
    this.sure = false;
    PaintDesk.down(p);
  },
  onMove(p) {
    if (this.mode === 'paint') PaintDesk.move(p);
  },
  onUp(p) {
    if (this.mode === 'paint') PaintDesk.up(p);
  },

  // ───────── 그리기 ─────────
  render() {
    fillScreen('#ffe8cc');
    Academy.title('art');
    if (this.mode === 'paint') {
      PaintDesk.render();
      D.msgBar(this.msg, 20, 660);
      D.button({ id: 'art-quit', x: 810, y: 612, w: 176, h: 96, label: this.sure ? '한 번 더!' : '그만', size: 34, fill: this.sure ? '#ffa8a8' : '#ffffff', onTap: () => this.quit() });
      D.button({ id: 'paint-done', x: 1000, y: 612, w: 264, h: 96, label: '다 했어요!', fill: '#06d6a0', color: '#ffffff', size: 38, onTap: () => this.done() });
      return;
    }
    this.renderMenu();
    if (this.mode === 'result') this.renderResult();
  },
  renderMenu() {
    const card = (i, id, name, draw, onTap, fill = '#ffffff') => D.button({
      id, x: 20 + (i % 7) * 178, y: 236 + Math.floor(i / 7) * 187, w: 170, h: 180, fill,
      draw: (x, y) => {
        draw(x + 85, y + 72);
        D.text(name, x + 85, y + 150, { size: name.length > 7 ? 20 : 24 });
      },
      onTap,
    });
    // 벽에 걸린 내 작품
    Show.list('academy').forEach((a, i) => {
      const x = 232 + i * 212;
      if (a) Gallery.frame(a, x, 112, 180, SHOW_COLORS[i]);
      else D.rr(x, 112, 180, 104, 8, 'rgba(255,255,255,0.35)', '#e0b184', 3);
    });
    card(0, 'page-free', '마음대로 그리기', (x, y) => {
      D.rr(x - 74, y - 43, 148, 86, 4, '#ffffff', '#ced4da', 3);
      D.emoji('🖍️', x, y, 60);
    }, () => this.open(null), '#ffec99');
    ART_PAGES.forEach((p, i) => card(i + 1, 'page-' + p.id, p.name, (x, y) => {
      D.rr(x - 76, y - 45, 152, 90, 4, '#ffffff', '#dee2e6', 2);
      if (this.thumbs[i]) ctx.drawImage(this.thumbs[i], x - 74, y - 43, 148, 86);
    }, () => this.open(p)));
    card(13, 'art-show', '내 작품', (x, y) => D.emoji('🖼️', x, y, 90), () => goto('GALLERY', { place: 'academy', back: 'ART_ACADEMY', arg: { from: this.from, seen: true } }), '#d0ebff');
    D.msgBar(this.msg, 20, 740);
    D.button({ id: 'academy-leave', x: 1000, y: 612, w: 256, h: 96, label: '나가기', size: 38, fill: '#ff9f1c', color: '#ffffff', onTap: () => Academy.leave('art', this.from) });
  },
  renderResult() {
    const { work, fresh } = this.result;
    fillScreen('rgba(20, 24, 40, 0.5)');
    D.blocker();
    D.rr(140, 116, 1000, 480, 36, '#fffdf7', '#2b2d42', 4);
    Gallery.frame(work, 190, 176, 520);
    D.text('멋진 작품이에요!', 930, 200, { size: 42 });
    D.text('「내 작품」에 모았어요', 930, 258, { size: 32, color: '#495057' });
    D.text(fresh ? `오늘 학원 포인트 +${POINTS.academy}` : '오늘 포인트는 이미 받았어요', 930, 312, { size: 26, color: fresh ? '#d9480f' : '#868e96' });
    this.wallButton(work, 770, 350);
    D.button({ id: 'art-more', x: 770, y: 466, w: 320, h: 96, label: '또 그리기', size: 38, fill: '#06d6a0', color: '#ffffff', onTap: () => { Sfx.tap(); this.menu(); } });
  },
  /** 이 그림을 내 방 벽에 */
  wallButton(work, x, y) {
    const ref = 'a:' + work.id;
    const on = (Show.slotOf(ref) || '').startsWith('room');
    D.button({
      id: 'art-wall', x, y, w: 320, h: 96, label: on ? '✔ 내 방에 걸림' : '🏠 내 방에 걸기', size: 34, fill: on ? '#d3f9d8' : '#ffe066',
      onTap: () => {
        const free = Show.free('room');
        if (on) Show.down(ref);
        else if (free) Show.hang(ref, free);
        Sfx.good();
        if (!on) this.msg = free ? LINES.academy.artWall : LINES.show.full;
      },
    });
  },
};
