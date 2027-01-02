// 미술 그림과 우리 작품: 밑그림 19장의 칸이 새지 않는지, 게시판, 저장, 진도 파일 (PHONE=1이면 휴대폰 터치)
// 그리는 과정은 group-lessons.mjs의 ONLY=art에서 실제 입력으로 시험한다.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/art.mjs --url http://localhost:3100 --out test-results/art
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE } = process.env;
async function tap(t, key) {
  await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
  const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
  if (PHONE) await t.tapAt(p.x, p.y);
  else await t.clickAt(p.x, p.y);
  await sleep(150);
}
export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE'");
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)");

  await t.step('밑그림 칸: 채우기가 선을 넘지 않음', async () => {
    for (const [list, mirror] of [['ART_PAGES', false], ['ART_HALVES', true]]) {
      const n = await t.js(`${list}.length`);
      await t.js("(window.sheet = Object.assign(document.createElement('canvas'), { width: 1240, height: 720 }), true)");
      const out = [];
      for (let i = 0; i < n; i++) out.push(await t.js(`(() => {
        // 아직 안 칠한 칸을 찾아 차례로 채우며, 한 번에 칠해진 넓이를 잰다
        Paint.open(${list}[${i}], ${mirror});
        const W = Paint.W, H = Paint.H, cols = ['#ff8fab', '#ffd43b', '#74c0fc', '#a9e34b', '#ffd8b5', '#cc5de8', '#38d9a9'];
        let areas = [], t0 = performance.now(), slow = 0;
        for (let y = 6; y < H; y += 7) for (let x = ${mirror ? 504 : 6}; x < W; x += 7) {
          if (Paint.wall[y * W + x] || Paint.cx.getImageData(x, y, 1, 1).data[3]) continue;
          const a = performance.now();
          Paint.fill({ x, y }, cols[areas.length % 7]);
          slow = Math.max(slow, performance.now() - a);
          areas.push(0);
          if (areas.length > 150) return { name: ${list}[${i}].name, n: areas.length };
        }
        const px = Paint.cx.getImageData(0, 0, W, H).data; let empty = 0, left = 0;
        for (let k = 0; k < W * H; k++) if (!Paint.wall[k] && !px[k * 4 + 3]) { if (k % W >= W / 2 || !${mirror}) empty++; }
        const c = sheet.getContext('2d'); Paint.drawTo(c, 10 + (${i} % 4) * 308, 10 + Math.floor(${i} / 4) * 236, 300);
        return { name: ${list}[${i}].name, n: areas.length, empty, slow: Math.round(slow) }; })()`));
      console.error(JSON.stringify(out));
      await t.check(`${list}: 칸이 5개 이상이고 모두 채워짐`, String(out.every((o) => o.n >= 5 && o.n < 150 && o.empty < 3000)));
      await t.js("(Scenes.SHEET = { enter() {}, update() {}, render() { fillScreen('#adb5bd'); ctx.drawImage(sheet, 20, 0); } }, goto('SHEET'), true)");
      await sleep(200);
      await t.shot('sheet-' + list, list);
    }
  });
  await t.step('우리 작품 게시판', async () => {
    await t.js("(Paint.close(), G.save.day = 50, G.save.todayDay = 0, goto('SCHOOL'), true)");
    await tap(t, 'gallery');
    await t.check('작품 없음', "G.state === 'GALLERY' && G.scene.items.length === 0");
    await t.shot('gallery-empty', '빈 게시판');
    await tap(t, 'gallery-close');
    await t.waitFor("G.state === 'SCHOOL'");
    await t.js(`((() => { for (let i = 0; i < 26; i++) { Paint.open(ART_PAGES[i % 12], false); G.save.day = i + 1;
      for (let k = 0; k < 30; k++) Paint.fill({ x: 20 + Math.random() * 960, y: 20 + Math.random() * 540 }, PAINT_COLORS[4 + k % 11]);
      Gallery.add(ART_PAGES[i % 12].name, Paint.toImage()); } Paint.close(); G.save.day = 50; })(), true)`);
    await t.check('24점까지, 벽에 걸린 처음 4점은 남고 오래된 것부터 빠짐', "Gallery.all().length === 24 && Gallery.all().slice(0, 5).map(a => a.day).join() === '1,2,3,4,7'");
    console.error('저장 크기 KB', await t.js("Math.round(localStorage.getItem(ART_KEY).length / 1024)"));
    await t.waitFor("G.state === 'SCHOOL'");
    await t.shot('school', '학교의 우리 작품 단추');
    await tap(t, 'gallery');
    await sleep(400);
    await t.shot('gallery', '게시판');
    for (let i = 0; i < 2; i++) { const c = await t.js('(({ x, y }) => ({ x: view.ox + (x + 70) * view.scale, y: view.oy + (y + 40) * view.scale }))(G.scene.cards()[0])'); await (PHONE ? t.tapAt(c.x, c.y) : t.clickAt(c.x, c.y)); await sleep(200); }
    await t.check('가장 최근 그림이 크게', 'Show.get(G.scene.big).day === 26');
    await t.shot('gallery-big', '크게 보기');
    await tap(t, 'art-small');
    await tap(t, 'gallery-next');
    await t.check('다음 쪽', 'G.scene.page === 1 && !G.scene.big');
    await tap(t, 'gallery-close');
    await t.waitFor("G.state === 'SCHOOL'");
    await t.reload();
    await t.waitFor("G.state === 'TITLE'");
    await t.check('새로고침해도 그대로', 'Gallery.all().length === 24');
    await t.js("(G.save.day = 50, G.save.todayDay = 0, goto('LESSON', { index: 0 }), true)");
    await sleep(500);
    await t.shot('class-wall', '교실 벽의 최근 그림');
  });
  await t.step('진도 파일에 그림도 함께', async () => {
    await t.js("(window.file = Backup.text(), Gallery.replace([]), Gallery.add('새 그림', 'data:image/png;base64,iVBORw0KGgo='), true)");
    await t.js("(Backup.apply(Backup.parse(file), true, Backup.parseArt(file)), true)");
    await t.check('불러오면 그림 24점', 'Gallery.all().length === 24');
    await t.js("(window.u = Backup.undo(), window.ua = Backup.undoArt(), Backup.apply(u, false, ua), true)");
    await t.check('되돌리면 전의 그림', "Gallery.all().length === 1 && Gallery.all()[0].title === '새 그림' && Backup.undoArt() === null");
    await t.js("(window.old = JSON.parse(file), delete old.art, Backup.apply(Backup.parse(JSON.stringify(old)), true, Backup.parseArt(JSON.stringify(old))), true)");
    await t.check('그림 없는 옛 파일은 지금 그림을 지우지 않음', 'Gallery.all().length === 1 && Backup.undoArt() === null');
    await t.check('이상한 그림 값은 버림', "Gallery.clean([{ img: 'javascript:alert(1)' }, { img: 'https://x.y/a.png' }, null, 3, { img: 'data:image/svg+xml;base64,AAAA' }]).length === 0 && Gallery.clean('x').length === 0");
  });
};
