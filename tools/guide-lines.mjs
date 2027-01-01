// 게임이 읽어 주는 고정 문장 목록을 모아 JSON으로 쓴다 → dev-korean-tts-generator 스킬로 mp3 생성.
//  - public/js/data/lines.js 의 문장, 시간표(한 학기 100일치)에서 만들어지는 안내, 알림장 문장, 국어 정답 설명, 아침 알림장 읽기
// 실행: node tools/guide-lines.mjs [출력 경로, 기본 tools/guide-lines.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const load = (f) => readFileSync(root + 'public/js/' + f, 'utf8');
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['data/neighborhood.js', 'data/lines.js', 'data/guide.js', 'data/special.js', 'day.js', 'data/korean.js', 'data/group.js', 'data/art-pages.js', 'data/academy.js']) vm.runInContext(load(f), ctx);
vm.runInContext('this.LINES = LINES; this.GUIDES = GUIDES; this.Day = Day; this.KOREAN = KOREAN; this.specialLines = [...Object.values(SPECIAL_LINES).flatMap((l) => [l.ask, l.end]), ...Object.values(SPECIAL_QUIZ).flat().flatMap(([, ask, tip]) => [ask, tip]), ...MIXES.flatMap((m) => [mixAsk(m), mixTip(m)])]; this.spacingAnswer = spacingAnswer; this.batchimSay = batchimSay; this.artAsks = ART_TOPICS.map((x) => x.ask); this.academyLines = [...SONGS.map((s) => s.name), ...PIANO_STEPS.map((s) => s.ask), ...Object.values(TKD_MOVES).map((m) => m + "!")];', ctx);
const { LINES, GUIDES, Day, KOREAN } = ctx;

// Voice.clean과 같게: 그림 글자 빼고 빈칸 정리
const clean = (t) => t.replace(/\p{Extended_Pictographic}|️/gu, '').replace(/\s+/g, ' ').trim();
const out = new Set();
const add = (t) => {
  const c = clean(t);
  if (c) out.add(c);
};
const walk = (v, key) => {
  if (key === 'place') return; // 장소 이름 낱말은 따로 읽지 않는다
  if (typeof v === 'string') add(v);
  else if (Array.isArray(v)) v.forEach((x) => walk(x));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
};
walk(LINES);
for (const pages of Object.values(GUIDES)) pages.forEach((p) => add(p.text)); // 짝꿍 안내 말풍선

for (let day = 1; day <= Day.TERM; day++) {
  const sched = Day.schedule(day);
  sched.forEach((s, i) => {
    add(LINES.intro(s));
    add(LINES.done(s));
    add(LINES.notNow(s));
    add(LINES.next(s));
    const next = sched[i + 1];
    if (next) add(LINES.breakNext(next));
  });
  const hw = Day.homework(day);
  add(hw.sentence);
  add(Day.noteSpeech(day));
}
add(LINES.intro(Day.AFTER_ENGLISH)); // 방과후 영어
add(LINES.done(Day.AFTER_ENGLISH));
// 국어 정답 읽기와 설명 (받아쓰기 정답은 audio/dictation의 파일을 그대로 쓴다)
for (const rows of Object.values(KOREAN.batchim)) for (const [, prompt, ans] of rows) add(ctx.batchimSay(prompt, ans));
for (const src of Object.values(KOREAN.spacing).flat()) {
  add(ctx.spacingAnswer(src));
  for (const [, j] of src.matchAll(/\+([가-힣]+)/g)) add(LINES.tip.josa(j));
}
for (const [, ans] of KOREAN.meaning) add(ans);

ctx.specialLines.forEach(add); // 특별한 날
ctx.artAsks.forEach(add); // 미술 시간 그리기 주제
ctx.academyLines.forEach(add); // 학원: 노래 이름, 피아노 단계 안내, 태권도 동작

const file = process.argv[2] || root + 'tools/guide-lines.json';
writeFileSync(file, JSON.stringify([...out], null, 1) + '\n', 'utf8');
console.log(JSON.stringify({ ok: true, lines: out.size, out: file }));
