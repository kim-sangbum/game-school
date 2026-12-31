'use strict';
/* 시작: Three.js 준비를 기다림 → 저장 불러오기 → 화면 맞추기 → 타이틀 → 게임 루프 */
let booted = false;

function boot() {
  if (booted) return;
  booted = true;
  const loading = document.getElementById('loading');
  if (!World3D.init()) {
    document.getElementById('loading-text').textContent = '이 기기에서는 3D 화면을 쓸 수 없어요. 다른 브라우저로 열어 주세요.';
    return;
  }
  loading.hidden = true;
  G.save = Store.load();
  Wardrobe.checkUnlocks();
  resize();
  goto('TITLE');
  requestAnimationFrame(frame);
}

Speech.loading = Speech.load(); // 받아쓰기 음성 목록 (수업까지 한참 남아 기다리지 않는다)
if (window.THREE) boot();
else window.addEventListener('three-ready', boot, { once: true });
Install.start();

// 자동 시험용 손잡이 (브라우저 콘솔에서 __game.G 등으로 상태 확인, 읽기 전용으로 쓴다)
window.__game = { G, Scenes, Day, Store, Wardrobe, goto };
