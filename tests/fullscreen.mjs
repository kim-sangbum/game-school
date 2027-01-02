// 안드로이드에서 처음 누를 때 전체화면 (js/fullscreen.js)
export default async (t) => {
  const phone = { width: 800, height: 360, deviceScaleFactor: 2, mobile: true, touch: true };
  const full = () => t.js('!!document.fullscreenElement');
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}')`, { timeout: 15000 });
    const p = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return [view.ox + (b.x + b.w / 2) * view.scale, view.oy + (b.y + b.h / 2) * view.scale]; })()`);
    await t.tapAt(p[0], p[1]);
    await t.sleep(900);
  };
  const open = async (userAgent) => {
    await t.setDevice({ ...phone, userAgent });
    await t.goto();
    await t.cdp.send('Page.bringToFront'); // 맨 앞 창이 아니면 크롬이 전체화면을 거절한다
    await t.waitFor("G.state === 'TITLE' && G.buttons.length > 3", { timeout: 20000 });
    return t.js("(G.buttons.find(b => /book|sticker/.test(b.key)) || G.buttons[0]).key");
  };
  const key = await open('Mozilla/5.0 (Linux; Android 15; SM-S921N) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36');
  await press(key);
  await t.check('처음 누르면 전체화면, 누른 것도 됨', (await full()) && await t.js("G.state !== 'TITLE'"));
  await t.js('document.exitFullscreen().then(() => true)');
  await t.js("goto('TITLE'), true");
  await press(key);
  await t.check('끄면 다시 켜지 않음', !(await full()));
  await t.js("document.dispatchEvent(new Event('visibilitychange')), goto('TITLE'), true");
  await press(key);
  await t.check('나갔다 오면 다시 켜짐', await full());
  await t.js('document.exitFullscreen().then(() => true)');
  await press(await open('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0'));
  await t.check('컴퓨터에서는 그대로', !(await full()));
};
