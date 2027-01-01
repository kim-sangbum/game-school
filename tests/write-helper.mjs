// 손으로 쓰는 문제(q.write)의 답을 실제 마우스·손가락 입력으로 쓴다. 다른 시험도 가져다 쓴다.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 획 하나: HUD 좌표의 점들을 눌러서 긋는다 */
export async function stroke(t, pts) {
  const v = await t.js('({ x: view.ox, y: view.oy, s: view.scale })');
  const list = pts.map(([x, y]) => ({ x: v.x + x * v.s, y: v.y + y * v.s }));
  const touch = t.device && t.device.touch;
  const send = (i, type) => (touch
    ? t.cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [list[i]] })
    : t.cdp.send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[type], ...list[i], button: 'left', buttons: type === 'up' ? 0 : 1, clickCount: 1, pointerType: 'mouse' }));
  await send(0, 'down');
  for (let i = 1; i < list.length; i++) await send(i, 'move');
  await send(list.length - 1, 'up');
}
/** 지금 문제의 아직 안 맞은 칸에 texts(없으면 정답)를 쓴다. wob: 삐뚤빼뚤한 정도 */
export async function writeCells(t, { texts = null, wob = 0.012, mirror = false } = {}) {
  const cells = await t.js(`G.scene.pad.cells.map((c, i) => [c, ${JSON.stringify(texts)} ? ${JSON.stringify(texts)}[i] : c.text]).filter(([c, s]) => !c.ok && s).map(([c, text]) => Ink.model({ kind: c.kind, text }).map(m => {
    const out = [m.pts[0]];
    m.pts.slice(1).forEach((p, i) => { const q = m.pts[i], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.12)); for (let k = 1; k <= n; k++) out.push([q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n]); });
    return out.map(([u, v], i) => [c.x + c.w / 2 + ((${mirror} ? 1 - u : u) - 0.5 + Math.sin(i * 1.7) * ${wob}) * c.h, c.y + (v + Math.cos(i * 2.3) * ${wob}) * c.h]);
  }))`);
  for (const c of cells) for (const s of c) await stroke(t, s);
}
/** 쓰고 「다 썼어요」까지 */
export async function writeAnswer(t, opts) {
  await writeCells(t, opts);
  const b = await t.js("(() => { const b = G.buttons.find(b => b.key === 'write-done'); return b && { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()");
  if (t.device && t.device.touch) await t.tapAt(b.x, b.y);
  else await t.clickAt(b.x, b.y);
  await sleep(200);
}
