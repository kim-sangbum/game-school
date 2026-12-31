'use strict';
/*
 * 앱처럼 설치하기: 서비스 워커(sw.js) 등록과 설치 버튼. 부모님 화면(parent.js)이 쓴다.
 * 내 컴퓨터의 서버에서는 켜지 않는다(같은 주소를 다른 게임도 쓴다). 시험할 때는 주소에 ?sw=1을 붙인다.
 */
const Install = {
  prompt: null, // 브라우저가 준 설치 창 (안드로이드·컴퓨터의 크롬 계열)
  offline: false, // 오프라인 준비가 끝났는지
  standalone: () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true,
  isApple: () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  async start() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // 아이가 놀 때 설치 띠가 뜨지 않게, 부모님 화면에서만 보여 준다
      this.prompt = e;
    });
    window.addEventListener('appinstalled', () => { this.prompt = null; });
    const on = window.APP_CONFIG.staticSite || new URLSearchParams(location.search).has('sw');
    if (!on || !('serviceWorker' in navigator)) return;
    try {
      navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.kept) this.offline = true; });
      await navigator.serviceWorker.register('sw.js');
      const reg = await navigator.serviceWorker.ready;
      // 설치한 앱의 진도와 음성은 저장 공간이 모자라도 지우지 말아 달라고 한다
      if (this.standalone() && navigator.storage && navigator.storage.persist) navigator.storage.persist();
      // 글꼴까지 다 받은 뒤, 지금까지 받은 파일을 모두 저장해 달라고 한다
      if (document.readyState !== 'complete') await new Promise((r) => window.addEventListener('load', r, { once: true }));
      await Promise.all([document.fonts.ready, Speech.loading]);
      const keep = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(reg.scope) && !u.endsWith('.mp3'));
      reg.active.postMessage({ keep: [reg.scope, ...new Set(keep)] });
    } catch (e) {
      /* 등록이 안 되면 오프라인 기능만 없다 */
    }
  },
  /** 브라우저의 설치 창을 띄운다 */
  async ask() {
    const p = this.prompt;
    this.prompt = null;
    p.prompt();
    await p.userChoice;
  },
};
