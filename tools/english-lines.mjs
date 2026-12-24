// 방과후 영어에서 읽을 글자 이름 26개와 낱말 26개를 게임 데이터(public/js/data/english.js)에서 뽑아 JSON으로 쓴다.
// 이 목록으로 dev-korean-tts-generator 스킬이 영어 음성 mp3를 만든다 (명령은 CLAUDE.md).
// 실행: node tools/english-lines.mjs [출력 경로, 기본 tools/english-lines.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const ctx = {};
vm.runInNewContext(`${readFileSync(root + 'public/js/data/english.js', 'utf8')}\nthis.ABC = ABC;`, ctx);
const lines = [...Object.keys(ctx.ABC), ...Object.values(ctx.ABC).map(([word]) => word)];
const out = process.argv[2] || root + 'tools/english-lines.json';
writeFileSync(out, JSON.stringify(lines, null, 1) + '\n', 'utf8');
console.log(JSON.stringify({ ok: true, lines: lines.length, out }));
