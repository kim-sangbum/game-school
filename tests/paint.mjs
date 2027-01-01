// 그림 도구: 굵기 슬라이드, 색 만들기, 되돌리기·앞으로, 새로 그리기, 스티커 붙이기 → 저장한 그림 (PHONE=1)
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/paint.mjs --url http://localhost:3100 --out test-results/paint
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { PHONE } = process.env;
export default async (t) => {
  const scr = (x, y) => t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
  const drag = async (x0, y0, x1, y1) => {
    const a = await scr(x0, y0);
    const b = await scr(x1, y1);
    const ev = (type, p, extra) => (PHONE
      ? t.cdp.send('Input.dispatchTouchEvent', { type: { mousePressed: 'touchStart', mouseMoved: 'touchMove', mouseReleased: 'touchEnd' }[type], touchPoints: type === 'mouseReleased' ? [] : [{ x: p.x, y: p.y, id: 1 }] })
      : t.cdp.send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...extra }));
    await ev('mousePressed', a);
    for (let i = 1; i <= 6; i++) {
      await ev('mouseMoved', { x: a.x + ((b.x - a.x) * i) / 6, y: a.y + ((b.y - a.y) * i) / 6 });
      await sleep(25);
    }
    await ev('mouseReleased', b);
    await sleep(80);
  };
  const press = async (x, y) => {
    const p = await scr(x, y);
    await (PHONE ? t.tapAt(p.x, p.y) : t.clickAt(p.x, p.y));
    await sleep(110);
  };
  const tap = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 4000 });
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
    await press(b.x, b.y);
  };
  const ink = (x, y) => `Paint.cx.getImageData(${Math.round((x - 150) / 0.85)}, ${Math.round((y - 106) / 0.85)}, 1, 1).data`;
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE'", { timeout: 20000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), G.save.stickers = [...SHOP_TABS[0].items.slice(0, 10).map(x => x.id || x), ...STICKERS.slice(0, 12)].map(id => ({ id, x: null, y: null })), Store.persist(), goto('ART_ACADEMY', {}), true)");
  await tap('page-free');

  await t.step('굵기', async () => {
    await tap('tool-pen');
    await tap('color-4');
    await drag(300, 200, 800, 200);
    await t.check('가는 펜: 12px 옆은 안 칠해짐', `${ink(550, 200)}[3] === 255 && ${ink(550, 212)}[3] === 0`);
    await drag(1040, 431, 1256, 431);
    await t.check('슬라이드를 끝까지 밀면 가장 굵음', 'PaintDesk.sizes.pen === 40');
    await drag(300, 260, 800, 260);
    await t.check('굵은 펜: 12px 옆도 칠해짐', `${ink(550, 272)}[3] === 255`);
    await tap('tool-crayon');
    await t.check('도구마다 굵기를 따로 기억', "PaintDesk.sizes.crayon === 30 && PaintDesk.sizes.pen === 40");
    await drag(300, 330, 800, 330);
    await t.shot('size', '굵기');
  });
  await t.step('색 만들기', async () => {
    await tap('palette-mix');
    await press(1014 + 14 + 224 * 0.5, 164 + 106); // 가운데 = 하늘색, 아래 = 진하게
    const c1 = await t.js('PaintDesk.color');
    await drag(1240, 310, 1140, 310); // 어둡게
    const c2 = await t.js('PaintDesk.color');
    await t.check(`색판에서 고르고 어둡게 ${c1} → ${c2}`, String(/^#0?[0-4].*(f|e|d).*/.test(c1) && parseInt(c2.slice(3, 5), 16) < parseInt(c1.slice(3, 5), 16) - 60));
    await tap('tool-brush');
    await drag(300, 400, 800, 400);
    await t.check('만든 색으로 칠해지고 「내 색」에 남음', `G.save.myColors[0] === '${c2}' && '#' + [...${ink(550, 400)}].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('') === '${c2}'`);
    await t.shot('mix', '색 만들기');
    await tap('palette-basic');
  });
  await t.step('되돌리기·앞으로·새로', async () => {
    const n = await t.js('Paint.touched');
    await tap('paint-undo');
    await t.check('되돌리기', `Paint.touched === ${n - 1} && ${ink(550, 400)}[3] === 0`);
    await tap('paint-redo');
    await t.check('앞으로 가기', `Paint.touched === ${n} && ${ink(550, 400)}[3] === 255 && !Paint.future.length`);
    await tap('paint-new');
    await t.check('새로 그리기는 한 번 묻는다', `PaintDesk.sure && Paint.touched === ${n}`);
    await t.shot('new', '새로 그리기 묻기');
    await tap('paint-new');
    await t.check('깨끗한 종이', `Paint.touched === 0 && ${ink(550, 400)}[3] === 0`);
    await tap('paint-undo');
    await t.check('잘못 지워도 되돌릴 수 있음', `Paint.touched === ${n} && ${ink(550, 400)}[3] === 255`);
    await tap('paint-undo');
    await drag(300, 500, 500, 500);
    await t.check('되돌린 뒤 새로 그리면 앞으로는 비워짐', '!Paint.future.length');
  });
  await t.step('스티커', async () => {
    const have = await t.js('G.save.stickers.length');
    await tap('tool-sticker');
    await t.shot('stickers', '모은 스티커');
    await tap('mine-0');
    await press(400, 300);
    await t.check('눌러서 붙이기', 'Paint.stickers.length === 1 && PaintDesk.sel === 0');
    await drag(400, 300, 620, 380);
    await t.check('끌어서 옮기기', 'Math.abs(Paint.stickers[0].x - (620 - 150) / 0.85) < 12 && Paint.stickers.length === 1');
    await drag(1100, 431, 1230, 431);
    await t.check('크기 바꾸기', 'Paint.stickers[0].size > 200');
    await tap('sticker-turn');
    await tap('sticker-turn');
    await t.check('돌리기', 'Paint.stickers[0].rot === 2');
    await t.shot('sticker-on', '붙인 스티커');
    await tap('sticker-next');
    await tap('mine-2');
    await press(860, 200);
    await t.check('둘째 스티커', 'Paint.stickers.length === 2');
    await tap('sticker-off');
    await t.check('떼기', 'Paint.stickers.length === 1');
    await tap('paint-undo');
    await t.check('뗀 것도 되돌리기', 'Paint.stickers.length === 2');
    await t.check('모은 스티커는 줄지 않음', `G.save.stickers.length === ${have}`);
  });
  await t.step('저장', async () => {
    await tap('paint-done');
    await t.check('전시실에 걸림', "G.scene.mode === 'result' && Gallery.all('academy').length === 1");
    const px = await t.js("new Promise(r => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 500; c.height = 290; const x = c.getContext('2d'); x.drawImage(im, 0, 0); r([...x.getImageData(276, 161, 1, 1).data]); }; im.src = Gallery.all('academy')[0].img; })");
    await t.check(`저장한 그림에 스티커가 있음 (${px})`, String(px[0] + px[1] + px[2] < 740));
    await sleep(300);
    await t.shot('result', '완성');
  });
};
