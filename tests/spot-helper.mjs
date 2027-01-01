// 노란 동그라미(타는 곳·가게 문)까지 실제로 걸어가 선다. walk(dir, cond, timeout)은 시험마다 있는 걷기 함수
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 막히지 않은 쪽 66px 밖에서 걸어 들어가, 안에서 멈춘다 */
export async function standOn(t, id, walk) {
  const a = await t.js(`(() => { const s = G.scene, c = s.spotPos('${id}'); for (const [dir, dx, dy] of [['up', 0, 66], ['down', 0, -66], ['left', 66, 0], ['right', -66, 0]]) { let ok = true; for (let k = 0.2; k <= 1; k += 0.1) if (s.isBlocked(footBox(c.x + dx * k, c.y + dy * k))) ok = false; if (!ok) continue; s.rideLock = null; Object.assign(s.player, { x: c.x + dx, y: c.y + dy }); s.buddy = { x: c.x + dx + 40, y: c.y + dy }; s.yaw = 0; s.followCamera(1); return dir; } return null; })()`);
  if (!a) throw new Error(id + ' 동그라미로 가는 길이 모두 막힘');
  await sleep(150);
  await walk(a, `G.state !== 'COMMUTE' || G.scene.mode === 'ride' || (() => { const c = G.scene.spotPos('${id}'), p = G.scene.player; return Math.hypot(p.x - c.x, p.y - c.y) < 20; })()`);
}
