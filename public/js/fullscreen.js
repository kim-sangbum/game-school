// 안드로이드에서는 화면을 처음 누를 때 전체화면으로 바꾼다 (브라우저는 사람이 눌렀을 때만 허락한다).
// 뒤로 가기로 전체화면을 끄면 그 뜻을 따르고, 앱을 나갔다 돌아왔을 때만 다시 켠다.
(() => {
  const root = document.documentElement;
  if (!/Android/i.test(navigator.userAgent) || !root.requestFullscreen) return;
  let want = true;
  const isFull = () => document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches;
  addEventListener('click', (e) => {
    // 글자를 넣는 칸은 자판이 닫힐 수 있으니 다음에 누를 때 한다
    if (!want || isFull() || e.target.closest('input, textarea')) return;
    want = false;
    root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) want = true; });
})();
