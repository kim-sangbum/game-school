// Three.js(ES module)를 불러와 전역 THREE로 넘기고, 클래식 스크립트(app.js)에게 준비됐다고 알린다.
import * as THREE from 'three';

window.THREE = THREE;
window.dispatchEvent(new Event('three-ready'));
