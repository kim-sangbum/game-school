'use strict';
/*
 * 게임에 나오는 동네·학교 이름은 이 파일에서만 관리한다.
 * 아이의 집과 학교가 드러나지 않도록 가명을 쓴다. 실제 이름으로 바꾸지 않는다.
 */
window.NEIGHBORHOOD = {
  school: '햇살초등학교',
  home: '101동',
  road: '무지개길',
  buildings: {
    home: '101동', // 출발 (우리 집)
    neighbor: '102동', // 우리 집 옆
    south: '201동', // 횡단보도 A 앞
    north: '301동', // 도로 건너편, 공원 옆
  },
  store: '편의점 · 동네마트',
  kinder: '병설유치원',
  park: '숲속 산책로',
  sideGate: '주차장 쪽문',
  mainGate: '정문',
  myClass: 3, // 우리 반: 1학년 3반 (게임 설정)
};
