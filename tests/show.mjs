// 내 작품: 걸기·옮기기·내리기·버리기(manage), 방·부엌·학교·교실·학원에 보이는지(places), 옛 저장·이상한 값(old)
// 실행: ONLY=manage|places|old node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/show.mjs --url http://localhost:3100 --out test-results/show-manage  (PHONE=1)
import { stroke } from './write-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
export default async (t) => {
  const tag = PHONE ? 'phone-' : '';
  const want = (x) => !ONLY || ONLY === x;
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  const ready = "G.state === 'TITLE' && World3D.ok && !!G.scene.three && Speech.has(LINES.show.start)";
  await t.waitFor(ready, { timeout: 15000 });
  const at = async (x, y) => {
    const p = await t.js(`({ x: view.ox + ${x} * view.scale, y: view.oy + ${y} * view.scale })`);
    if (PHONE) await t.tapAt(p.x, p.y);
    else await t.clickAt(p.x, p.y);
    await sleep(130);
  };
  const press = async (key) => {
    await t.waitFor(`G.buttons.some(b => b.key === '${key}' && !b.disabled)`, { timeout: 5000 });
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; })()`);
    await at(b.x, b.y);
  };
  const mid = (o) => [o.x + o.w / 2, o.y + o.h / 2];
  const card = async (ref) => mid(await t.js(`G.scene.cards().find(c => c.ref === ${JSON.stringify(ref)})`));
  const slot = async (i) => mid(await t.js(`G.scene.slotRects()[${i}]`));
  const drag = async (a, b) => {
    await stroke(t, Array.from({ length: 10 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 9, a[1] + ((b[1] - a[1]) * i) / 9]));
    await sleep(130);
  };
  // 학교 그림 6점, 학원 그림 3점, 스티커 도화지 2장 (산 스티커 포함)
  const fill = () => t.js(`((() => {
    Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; });
    G.save.show = {}; G.save.stickers = [];
    Gallery.replace([]); Gallery.replace([], 'academy');
    for (let i = 0; i < 9; i++) { Paint.open(ART_PAGES[i], false); G.save.day = i + 1;
      for (let k = 0; k < 24; k++) Paint.fill({ x: 20 + Math.random() * 960, y: 20 + Math.random() * 540 }, PAINT_COLORS[4 + k % 11]);
      Gallery.add(ART_PAGES[i].name, Paint.toImage(), i < 6 ? 'school' : 'academy'); }
    Paint.close();
    const shop = Object.keys(SHOP_BY_ID)[0];
    for (let i = 0; i < 6; i++) G.save.stickers.push({ id: i % 3 ? STICKERS[i] : shop, x: 150 + i * 130, y: 200 + (i % 2) * 150, page: i < 4 ? 0 : 2, size: 2, rot: i % 3 });
    G.save.day = 9; Store.persist();
  })(), true)`);
  const show = 'JSON.parse(localStorage.getItem(SAVE_KEY)).show';

  if (want('manage')) {
    await t.step('걸기·옮기기·내리기', async () => {
      await t.check('문장마다 음성', 'Object.values(LINES.show).every(s => Speech.has(s))');
      await fill();
      await t.check('그린 곳에 저절로 걸림', "Show.list('school').filter(Boolean).length === 4 && Show.list('academy').filter(Boolean).length === 3 && !Show.list('room').some(Boolean)");
      await press('my-art');
      await sleep(300);
      await t.check('모든 작품이 한곳에: 도화지 2 + 그림 9', "G.state === 'GALLERY' && G.scene.items.length === 11 && G.scene.items[0] === 'b:0' && G.scene.items[1] === 'b:2'");
      await t.shot(tag + 'room-empty', '내 방, 빈 벽');
      await drag(await card('b:0'), await slot(0));
      await t.check('끌어서 도화지를 방에 걸기', `${show}['room-0'] === 'b:0'`);
      const art = await t.js('G.scene.items[2]');
      await at(...(await card(art)));
      await t.check('눌러서 고름', `G.scene.pick === '${art}'`);
      await t.shot(tag + 'picked', '고른 작품');
      await at(...(await slot(1)));
      await t.check('자리를 눌러 걸기, 학원 벽에서는 내려옴', `${show}['room-1'] === '${art}' && Object.values(${show}).filter(r => r === '${art}').length === 1`);
      await drag(await slot(0), await slot(1));
      await t.check('찬 자리로 끌면 서로 바뀜', `${show}['room-0'] === '${art}' && ${show}['room-1'] === 'b:0'`);
      await drag(await slot(0), [640, 590]);
      await t.check('밖으로 끌면 내려오고 작품은 남음', `!${show}['room-0'] && G.scene.items.includes('${art}')`);
      await at(...(await slot(1)));
      await press('art-down');
      await t.check('「내리기」 단추', `!${show}['room-1']`);
      await drag(await card('b:0'), await slot(2));
      await press('place-kitchen');
      await drag(await card(art), await slot(0));
      await drag(await card('b:2'), await slot(1));
      await t.shot(tag + 'kitchen', '부엌');
      await press('place-school');
      await sleep(150);
      await t.shot(tag + 'school', '학교');
      await press('place-academy');
      await sleep(150);
      await t.shot(tag + 'academy', '미술학원');
      await at(...(await card('b:0')));
      await at(...(await card('b:0')));
      await t.check('두 번 누르면 크게', "G.scene.big === 'b:0'");
      await t.shot(tag + 'big', '크게');
      await press('art-small');
      await t.reload();
      await t.waitFor(ready, { timeout: 15000 });
      await t.check('새로고침해도 그대로', `G.save.show['kitchen-0'] === '${art}' && G.save.show['kitchen-1'] === 'b:2' && G.save.show['room-2'] === 'b:0' && !!Show.list('kitchen')[0]`);
    });
    await t.step('휴지통', async () => {
      await press('my-art');
      await press('place-kitchen');
      const bin = await t.js('[SHOW_BIN.x + 90, SHOW_BIN.y + 130]');
      const ref = await t.js("G.save.show['kitchen-0']");
      await drag(await slot(0), bin);
      await t.check('버리기 전에 물음', `G.scene.ask === '${ref}' && !!Show.get('${ref}')`);
      await sleep(200);
      await t.shot(tag + 'ask', '버릴까요');
      await press('trash-no');
      await t.check('그대로 두기', `!!Show.get('${ref}') && G.save.show['kitchen-0'] === '${ref}'`);
      await drag(await card(ref), bin);
      await press('trash-yes');
      await sleep(200);
      await t.shot(tag + 'junk', '구겨짐');
      await t.check('그림이 사라짐', `!Show.get('${ref}') && !G.save.show['kitchen-0'] && !localStorage.getItem(ART_KEYS.academy).includes('"id":"${ref.slice(2)}"') && G.scene.items.length === 10`);
      const n = await t.js('G.save.stickers.length');
      await at(...(await card('b:0')));
      await at(...bin);
      await press('trash-yes');
      await t.check('도화지를 버리면 스티커는 산 것까지 모두 상자로', `G.save.stickers.length === ${n} && G.save.stickers.filter(s => s.x == null).length === 4 && !G.save.show['room-2'] && !G.scene.items.includes('b:0')`);
      await t.reload();
      await t.waitFor(ready, { timeout: 15000 });
      await t.check('새로고침해도 돌아오지 않음', `!Show.get('${ref}') && Show.all().length === 9`);
    });
  }
  if (want('places')) {
    await t.step('벽마다 보임', async () => {
      await fill();
      await t.js("((() => { const a = Show.all(); a.slice(0, 5).forEach((r, i) => Show.hang(r, 'room-' + i)); a.slice(5, 7).forEach((r, i) => Show.hang(r, 'kitchen-' + i)); a.slice(7, 11).forEach((r, i) => Show.hang(r, 'school-' + i)); })(), true)");
      await t.js("(goto('PREP'), true)");
      const count = "(() => { let n = 0; G.scene.three.scene.traverse(o => { if (o.name === 'my-art') n++; }); return n; })()";
      await t.waitFor(`${count} === 5`, { timeout: 5000 });
      await sleep(600);
      await t.js('(G.toast = null, true)');
      await sleep(100);
      await t.shot(tag + 'in-room', '내 방 다섯 점');
      await t.js("(Object.assign(G.save, { morningDay: 9, morningAt: 2, morningBits: 3 }), goto('MORNING'), G.scene.pickMeal(BREAKFASTS[5]), true)");
      await sleep(500);
      await t.shot(tag + 'in-kitchen', '부엌 두 점');
      await t.js("(Object.assign(G.save, { todayDay: 0, arrivedDay: 9 }), goto('SCHOOL', { from: 'class' }), true)");
      await t.waitFor(`${count} === 4`, { timeout: 5000 });
      await sleep(900);
      await t.shot(tag + 'in-school', '학교 복도');
      for (const [game, kind] of [['korean', '국어'], ['math-calc', '수학'], ['music', '음악'], ['tidy', '정리'], ['care', '돌봄'], ['drama', '연극']]) {
        await t.js(`(goto('LESSON', { slot: { id: 'x', game: '${game}', place: 'class', label: '1교시', name: '${kind}', sub: '' } }), true)`);
        await sleep(200);
        if (game === 'korean') await t.shot(tag + 'class-intro', '교실 시작');
        await press('lesson-start');
        await sleep(500);
        await t.shot(tag + 'class-' + game, kind);
      }
      await t.js("((() => { Show.hang(Show.all()[0], 'academy-0'); Show.hang(Show.all()[1], 'academy-1'); })(), goto('ART_ACADEMY', { from: 'note' }), true)");
      await sleep(600);
      await t.shot(tag + 'in-academy', '미술학원 벽');
      await t.js("(goto('GAME_OVER'), true)");
      await sleep(400);
      await t.shot(tag + 'over', '하교 후 화면');
      await t.js("(goto('TITLE'), true)");
      await sleep(400);
      await t.shot(tag + 'title', '첫 화면');
    });
  }
  if (want('old')) {
    await t.step('예전에 방에 건 그림과 옛 저장', async () => {
      await fill();
      await t.js(`((() => { const s = JSON.parse(JSON.stringify(G.save)); delete s.show; const a = Gallery.all('academy')[0]; localStorage.setItem(WALL_KEY, JSON.stringify({ day: a.day, title: a.title, img: a.img })); localStorage.setItem(SAVE_KEY, JSON.stringify(s)); window.wall = a.id; sessionStorage.setItem('wall', a.id); })(), true)`);
      await t.reload();
      await t.waitFor(ready, { timeout: 15000 });
      await t.check('내 방의 한 점이 그대로', "G.save.show['room-0'] === 'a:' + sessionStorage.getItem('wall') && localStorage.getItem(WALL_KEY) === null");
      await t.check('학교·학원 벽은 최근 그림으로', "Show.list('school').filter(Boolean).length === 4 && Show.list('academy').filter(Boolean).length === 2");
      await t.check('이상한 값은 버림', "JSON.stringify(Show.clean({ 'room-0': 'b:1', 'room-1': 'b:1', 'room-9': 'b:2', 'kitchen-0': 'a:<x>', 'school-0': 5 })) === '{\"room-0\":\"b:1\"}'");
      await t.js("(Admin.enter(), Show.trash(Show.all()[2]), Admin.exit(), true)");
      await t.check('관리자 연습장에서 버린 것은 실제로는 그대로', 'Show.all().length === 11');
      await t.js("(window.f = Backup.text(), Show.trash(Show.all()[2]), Backup.apply(Backup.parse(f), true, Backup.parseArt(f)), true)");
      await t.check('진도 파일에 자리까지 담김', "Show.all().length === 11 && !!Show.list('room')[0]");
    });
  }
};
