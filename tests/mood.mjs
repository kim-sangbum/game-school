// 기분과 간식: 규칙(rules), 가게에서 사고 먹기(snack), 걸으면서 먹기·인사·놀이기구(walk)
// 실행: ONLY=rules|snack|walk node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/mood.mjs --url http://localhost:3100 --out test-results/mood  (PHONE=1)
import { stroke } from './write-helper.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { ONLY, PHONE } = process.env;
export default async (t) => {
  await t.setDevice(PHONE ? { width: 844, height: 390, deviceScaleFactor: 3, mobile: true, touch: true } : '1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && !!G.scene.three", { timeout: 15000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), true)");
  const press = async (key) => {
    const b = await t.js(`(() => { const b = G.buttons.find(b => b.key === '${key}'); return b && { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()`);
    if (!b) throw new Error('버튼 없음: ' + key);
    if (PHONE) await t.tapAt(b.x, b.y);
    else await t.clickAt(b.x, b.y);
    await sleep(300);
  };
  const on = (x) => !ONLY || ONLY === x;

  if (on('rules')) await t.step('기분 규칙', async () => {
    const r = await t.js('(() => { const m = Array.from({ length: 100 }, (_, i) => Mood.morning(i + 1)); return { min: Math.min(...m), max: Math.max(...m), same: m.filter((v, i) => i && v === m[i - 1]).length, kinds: new Set(m).size, voice: Object.values(LINES.mood).concat(Object.values(LINES.snack)).filter(s => !Speech.has(s)) }; })()');
    await t.check('아침 기분 40~80, 날마다 다름, 음성 있음 ' + JSON.stringify(r), String(r.min >= 40 && r.max <= 80 && r.same === 0 && r.kinds > 20 && !r.voice.length));
    await t.js("(Object.assign(G.save, { day: 5, moodDay: 5, mood: 22 }), true)");
    await t.js('(() => { for (let i = 0; i < 500; i++) Mood.tire(0.5); return true; })()');
    await t.check('오래 걸어도 20 아래로 안 내려감', 'G.save.mood === 20');
    await t.js('(Mood.add(500), true)');
    await t.check('100이 가장 높음', 'G.save.mood === 100');
    await t.js('(G.save.day = 6, true)');
    await t.check('다음 날은 그날 아침 기분부터', 'Mood.value === Mood.morning(6)');
    await t.check('저장 값 정리: 모르는 간식은 버리고 3개까지', "(() => { const s = Store.clean({ ...JSON.parse(JSON.stringify(G.save)), mood: 900, snacks: ['gimbap', 'x', 'ice', 'cookie', 'donut'] }); return s.mood === 100 && s.snacks.join() === 'gimbap,ice,cookie'; })()");
    await t.js("(() => { const s = JSON.parse(JSON.stringify(G.save)); for (const k of ['mood', 'moodDay', 'snacks', 'snackDay', 'snackN', 'happyDay']) delete s[k]; window.__old = Store.clean(s); return true; })()");
    await t.check('옛 저장 값도 열림', '__old.mood === 60 && __old.moodDay === 0 && __old.snacks.length === 0');
    await t.js("(G.save.day = 3, goto('PREP'), true)");
    await sleep(900);
    await t.check('아침에 까닭을 말해 줌', '!!G.toast && G.toast.text.includes(Mood.reason(3))');
    await t.shot('morning', '아침 기분');
    const v0 = await t.js('Mood.value');
    await t.js("(goto('LESSON', { index: Day.schedule(3).findIndex(s => s.id === 'recess') }), G.scene.start(), G.scene.recessStars = 4, G.scene.finish('끝'), true)");
    await t.check('중간놀이를 마치면 오름', `G.save.mood >= Math.min(100, ${v0} + 13)`);
    await t.js("(G.save.mood = 40, goto('LESSON', { index: Day.schedule(3).findIndex(s => s.id === 'lunch') }), G.scene.start(), G.scene.foods.forEach(f => { f.placed = true; }), G.scene.startEat(), true)");
    await sleep(300);
    await t.js('(G.scene.foods.forEach(f => G.scene.eat(f)), true)');
    await t.check('급식: 한 입마다 +1, 골고루 상 +8', 'G.save.mood === 40 + G.scene.foods.length + 8');
    await t.js("(G.save.mood = 90, goto('GAME_OVER'), true)");
    const p = await t.js('G.save.points');
    await sleep(500);
    await t.shot('happy-home', '좋은 기분으로 집에');
    await t.check('좋은 기분으로 집에 오면 10점, 하루 한 번', `G.scene.happy && G.save.happyDay === 3 && (goto('GAME_OVER'), !G.scene.happy && G.save.points === ${p})`);
  });

  if (on('snack')) await t.step('간식 사고 먹기', async () => {
    await t.js("(Object.assign(G.save, { day: 4, points: 200, snacks: [], snackDay: 0, snackN: 0, moodDay: 4, mood: 30 }), goto('STORE'), true)");
    await sleep(300);
    await press('dept-snack');
    await t.shot('shelf', '간식 진열대');
    await t.check('간식 12종', "G.buttons.filter(b => /^shop-(?!tab)/.test(b.key)).length === 12");
    await press('shop-cookie');
    await t.shot('pick', '어디에서 먹을까요');
    await press('snack-bag');
    await t.check('가방에 담고 10점 냄', "G.save.snacks.join() === 'cookie' && G.save.points === 190");
    for (const id of ['banana', 'bungeo']) { await press('shop-' + id); await press('snack-bag'); }
    await t.check('가방 3개', "G.save.snacks.length === 3 && G.save.points === 155");
    await press('shop-hoppang');
    await press('snack-bag');
    await t.check('네 번째는 못 담음', "G.save.snacks.length === 3 && G.save.points === 155 && !!G.scene.pick");
    await press('snack-eat');
    await t.check('자리에서 먹기', "G.state === 'SNACK' && G.save.points === 140 && Mood.eaten() === 1");
    await sleep(500);
    await t.shot('eat-0', '먹기 전');
    const m = await t.js('G.scene.mouth');
    await stroke(t, Array.from({ length: 12 }, (_, i) => [640 + ((m.x - 640) * i) / 11, 500 + ((m.y - 500) * i) / 11]));
    await t.check('끌어서 한 입: 기분 +3', 'G.scene.left === 4 && G.save.mood === 33');
    await t.shot('eat-1', '한 입');
    for (let i = 0; i < 4; i++) { await sleep(700); await stroke(t, [[640, 500], [641, 500]]); await sleep(650); if (i === 1) await t.shot('eat-3', '세 입'); }
    await t.check('눌러서도 먹음 → 다 먹으면 +15', 'G.scene.left === 0 && G.save.mood === 45 && G.scene.msg === LINES.snack.done');
    await t.shot('eat-5', '다 먹음');
    await press('snack-done');
    await t.check('편의점 간식 진열대로', "G.state === 'STORE' && STORE_DEPTS[G.scene.dept].id === 'snack'");
    await t.js('(G.save.snackN = 3, true)');
    await press('shop-ice');
    await t.check('3개 먹으면 배불러요', "G.scene.msg === LINES.snack.full && G.buttons.find(b => b.key === 'snack-eat').disabled");
    await t.shot('full', '배불러요');
    await t.js("(() => { const h = document.createElement('canvas'); G.scene.pick = null; G.scene.render = () => { fillScreen('#fff4e6'); SNACKS.forEach((s, i) => [5, 3, 1, 0].forEach((l, k) => SnackArt.draw(s.id, 60 + i * 104, 190 + k * 130, 100, l))); }; return true; })()");
    await sleep(300);
    await t.shot('art', '간식 그림 (5·3·1·0입 남음)');
  });

  if (on('walk')) await t.step('걸으면서 먹기·인사·놀이기구', async () => {
    const key = (type, k) => t.cdp.send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: { ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39 }[k] });
    await t.js("(Object.assign(G.save, { day: 4, moodDay: 4, mood: 28, snacks: ['gimbap', 'juice'], snackDay: 0, snackN: 0 }), goto('COMMUTE', { home: true, at: 'store' }), true)");
    await sleep(700);
    await t.shot('walk-bag', '가방 간식 버튼');
    await t.check('기분이 낮으면 터벅터벅', 'Mood.gait() === -1');
    await press('munch-0');
    await t.check('먹기 시작: 가방에서 빠짐', "G.save.snacks.join() === 'juice' && !!G.scene.munch && Mood.eaten() === 1");
    const x0 = await t.js('G.scene.player.x');
    await key('keyDown', 'ArrowUp');
    await sleep(1500);
    await t.shot('walk-eat', '걸으면서 먹기');
    await key('keyUp', 'ArrowUp');
    await t.check('먹으면서도 걷는다', `Math.abs(G.scene.player.x - ${x0}) > 100`);
    await t.waitFor('!G.scene.munch', { timeout: 9000 });
    await t.check('기분이 20쯤 오름', 'G.save.mood >= 42 && G.save.mood <= 50');
    await t.js("(G.save.mood = 25, G.scene.cheerCd = 0, G.scene.tipT = 0, G.scene.buddySay = null, true)");
    await sleep(400);
    await t.check('짝꿍이 간식을 권함', 'G.scene.buddySay && G.scene.buddySay.text === LINES.mood.bag');
    await t.shot('cheer', '짝꿍이 권하는 말');
    const g = await t.js("(() => { const s = G.scene; s.mode = 'walk'; const R = RIDES[Object.keys(RIDES)[0]]; const z = R.zone; s.player.x = z.x + z.w / 2; s.player.y = z.y + z.h / 2; return G.save.mood; })()");
    await t.waitFor(`G.save.mood >= ${g} + 9`, { timeout: 9000 });
    await t.check('놀이기구 +10', `G.save.mood >= ${g} + 9`);
    await t.js("(G.save.mood = 92, goto('COMMUTE', { home: true, at: 'store' }), true)");
    await sleep(500);
    await key('keyDown', 'ArrowUp');
    await sleep(700);
    await t.shot('walk-happy', '통통 걷기');
    await key('keyUp', 'ArrowUp');
    await t.check('기분이 좋으면 통통', 'Mood.gait() === 1');
  });
};
