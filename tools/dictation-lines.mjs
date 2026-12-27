// 받아쓰기 문장 목록을 게임 데이터(public/js/data/korean.js)에서 뽑아 JSON으로 쓴다.
// 이 목록으로 dev-korean-tts-generator 스킬이 mp3를 만든다 (README의 「음성 다시 만들기」 참고).
// 실행: node tools/dictation-lines.mjs [출력 경로, 기본 tools/dictation-lines.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = readFileSync(root + 'public/js/data/korean.js', 'utf8');
const ctx = {};
vm.runInNewContext(`${src}\nthis.KOREAN = KOREAN; this.text = dictationText;`, ctx);
const lines = [];
for (const [level, list] of Object.entries(ctx.KOREAN.dictation)) for (const parts of list) lines.push(ctx.text(parts, level));
const out = process.argv[2] || root + 'tools/dictation-lines.json';
writeFileSync(out, JSON.stringify(lines, null, 1) + '\n', 'utf8');
console.log(JSON.stringify({ ok: true, lines: lines.length, out }));
