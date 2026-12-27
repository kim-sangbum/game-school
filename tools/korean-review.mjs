// 국어 문제 500개를 부모님이 훑어보기 쉬운 표(HTML 한 파일)로 만든다. 게임 데이터(korean.js)를 그대로 읽는다.
// 실행: node tools/korean-review.mjs [출력 경로, 기본 design/korean-review.html (저장소에 올리지 않음)]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const ctx = { U: { shuffle: (a) => a } };
vm.createContext(ctx);
vm.runInContext(readFileSync(root + 'public/js/data/korean.js', 'utf8') + '\nthis.K = KOREAN; this.traps = dictationTraps; this.answer = spacingAnswer; this.wrong = spacingWrong; this.text = dictationText;', ctx);
const { K } = ctx;
const MONTH = ['3월', '4월', '5월', '6월', '7월'];
const ABOUT = [
  ['낱말 받침', '2어절', '낱말'], ['이어서 소리 나는 말', '3어절', '2어절 문장'], ['움직임·모양을 나타내는 말', '여러 토씨', '3어절 문장'],
  ['겹받침', '꾸미는 말', '겹받침이 든 문장'], ['소리가 달라지는 말', '세는 말, 뜻이 달라지는 문장', '4어절 문장'],
];
const row = (n, ...cells) => `<tr><td class="n">${n}</td>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const table = (heads, rows) => `<div class="wrap"><table><thead><tr><th>번호</th>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const b = (s) => `<b>${s}</b>`;
const parts = [1, 2, 3, 4, 5].map((lv) => {
  const id = (k, i) => `${lv}-${k}${i + 1}`;
  const batchim = K.batchim[lv].map(([pic, prompt, ans, w1, w2, jong], i) => row(id('받', i), pic, prompt || '(그림만)', b(ans), `${w1} · ${w2}`, jong));
  const spacing = [
    ...K.spacing[lv].map((s) => [ctx.answer(s), ctx.wrong(s).split, ctx.wrong(s).glued]),
    ...(lv === 5 ? K.meaning.map(([, a, x, y]) => [a, x, y]) : []),
  ].map(([a, x, y], i) => row(id('띄', i), b(a), x, y));
  const dictation = K.dictation[lv].map((p, i) => row(id('쓰', i), b(ctx.text(p, lv)), ctx.traps(p, lv).join(' · ')));
  const [x, y, z] = ABOUT[lv - 1];
  return `<section id="m${lv}"><h2>${MONTH[lv - 1]} (${lv}단계)</h2>
<h3>받침 ${batchim.length}개: ${x}</h3>${table(['그림', '문제', '정답', '오답', '받침'], batchim)}
<h3>띄어쓰기 ${spacing.length}개: ${y}</h3>${table(['정답', '오답 예 (띄운 것)', '오답 예 (붙인 것)'], spacing)}
<h3>받아쓰기 ${dictation.length}개: ${z}</h3>${table(['정답', '함정 카드'], dictation)}</section>`;
});
const total = [1, 2, 3, 4, 5].reduce((n, lv) => n + K.batchim[lv].length + K.spacing[lv].length + K.dictation[lv].length, K.meaning.length);
const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>국어 문제 검토표</title>
<style>
:root{color-scheme:light dark}
body{font:16px/1.6 "Malgun Gothic",system-ui,sans-serif;max-width:860px;margin:0 auto;padding:24px 16px}
nav{position:sticky;top:0;background:Canvas;padding:10px 0;border-bottom:1px solid GrayText;display:flex;gap:16px}
h2{margin-top:40px;scroll-margin-top:60px}h3{margin-top:28px}
.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%}
th,td{text-align:left;padding:6px 10px;border-bottom:1px solid color-mix(in srgb,CanvasText 18%,Canvas)}
.n{white-space:nowrap;opacity:.65}
@media print{nav{display:none}}
</style></head><body>
<h1>국어 문제 검토표</h1>
<p>한 학기에 나오는 국어 문제 ${total}개입니다. 이상한 문제가 있으면 <b>번호</b>로 알려 주세요. (예: 4-받12)</p>
<p>오답과 함정 카드는 일부러 틀리게 쓴 말입니다. 띄어쓰기 오답은 게임에서 자리가 바뀔 수 있어 예를 하나씩만 적었습니다.</p>
<nav>${MONTH.map((m, i) => `<a href="#m${i + 1}">${m}</a>`).join('')}</nav>
${parts.join('\n')}
</body></html>
`;
const out = process.argv[2] || root + 'design/korean-review.html';
writeFileSync(out, html, 'utf8');
console.log(JSON.stringify({ ok: true, total, out }));
