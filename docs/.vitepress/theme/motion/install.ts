/**
 * 把动效指令注册到应用实例。
 *
 * 只注册指令，不注册全局组件 —— 指令零渲染开销，组件会进模板编译产物。
 */

import type { App } from 'vue';
import { vMagnetic, vReveal, vSpotlight, vTilt } from './directives';
import { motionTier } from './env';

export function installMotion(app: App): void {
  app.directive('magnetic', vMagnetic);
  app.directive('tilt', vTilt);
  app.directive('spotlight', vSpotlight);
  app.directive('reveal', vReveal);
  // 把档位写到根节点，CSS 与调试面板都能读到（也是验收时的证据）
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.motionTier = motionTier();
  }
}
