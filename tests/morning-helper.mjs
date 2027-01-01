// 아침에 일어나기(MORNING)를 「모두 넘기기」로 지나 등교준비(PREP)로 간다. 다른 시험이 가져다 쓴다.
export async function skipMorning(t) {
  await t.waitFor("G.state === 'PREP' || (G.state === 'MORNING' && G.buttons.some(b => b.key === 'skip-all' || b.key === 'guide-next'))", { timeout: 5000 });
  for (let i = 0; i < 6 && (await t.js("G.state === 'MORNING'")); i++) {
    const b = await t.js("(() => { const b = G.buttons.find(b => b.key === (G.guide ? 'guide-next' : 'skip-all')); return b && { x: view.ox + (b.x + b.w / 2) * view.scale, y: view.oy + (b.y + b.h / 2) * view.scale }; })()");
    if (b) await (t.device && t.device.touch ? t.tapAt(b.x, b.y) : t.clickAt(b.x, b.y));
    await new Promise((r) => setTimeout(r, 250));
  }
  await t.waitFor("G.state === 'PREP'", { timeout: 3000 });
}
