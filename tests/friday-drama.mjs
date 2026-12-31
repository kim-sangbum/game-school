// 금요일: 중간놀이 뒤 운동장·체육관에서 시청각실까지 실제로 걸어가 연극 수업을 하고, 금요일 준비물(실내화)을 확인한다.
// 실행: node ~/.claude/skills/dev-webgame-browser-test/scripts/tool.mjs run tests/friday-drama.mjs --url http://localhost:3100 --out test-results/friday
import { doGroup } from './group-play.mjs';
import { walkGuide, tapButton, dragL } from './phase1-3d-flow.mjs';

export default async (t) => {
  await t.setDevice('1280x720');
  await t.goto();
  await t.waitFor("G.state === 'TITLE' && World3D.ok && !!G.scene.three", { timeout: 10000 });
  await t.js("(Object.keys(GUIDES).forEach(id => { G.save.guides[id] = true; }), Store.persist(), true)"); // 짝꿍 안내는 guide.mjs에서 시험한다
  await t.step('금요일 준비물: 실내화', async () => {
    await t.check('난이도 2 금요일 가방에 실내화, 수요일은 관찰 공책', "Day.neededItems(45).some(i => i.name === '실내화') && Day.neededItems(43).some(i => i.name === '관찰 공책')");
    await t.check('목요일 알림장 문장과 음성', "Day.homework(4).sentence === '내일은 실내화를 가져오세요' && Speech.has(Day.homework(4).sentence) && Speech.has(LINES.hwStart)");
  });
  await t.step('걸어서 시청각실 → 연극', async () => {
    await t.js("(G.save.day = 10, G.save.todayDay = 10, G.save.todayPeriod = 3, goto('SCHOOL', { from: Day.schedule(10)[2].place }), true)");
    await t.check('다음 장소는 시청각실', "G.scene.slot.place === 'av'");
    await walkGuide(t);
    await t.check('시청각실에 들어가면 연극 수업', "G.state === 'LESSON' && G.scene.slot.game === 'drama'");
    await doGroup(t, { tapButton, dragL }, { checks: false });
    await tapButton(t, 'lesson-next');
    await t.waitFor("G.state === 'SCHOOL'");
    await walkGuide(t);
    await t.check('연극 뒤 식당까지 걸어가 급식', "G.state === 'LESSON' && G.scene.slot.game === 'lunch'");
  });
};
