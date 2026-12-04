/**
 * 共享元素（FLIP）过渡：把一个元素从「另一处的位置」弹簧搬到它自己的位置。
 *
 * 典型场景是列表→详情：侧栏里 32px 的头像被点开，详情页里 96px 的大头像
 * 应该从那个小头像的位置"长"出来，而不是凭空出现。
 *
 * 做法（FLIP 的 A 与 B）：
 * 1. 先记下来源矩形（点击时的小头像，或任意已知矩形）；
 * 2. 目标元素已经在最终布局上，读它自己的矩形；
 * 3. 用 `translate + scale` 把目标元素"反向"摆到来源位置，再弹簧回到 0。
 * 只写 transform，不碰布局，所以整段动画里页面不会抖。
 */

import { clamp01 } from './easing';
import { keyframesOf } from './feedback';
import { motionAllowed } from './env';
import { SPRING, springFrames, type SpringSpec } from './spring';

export interface FlipOptions {
  /** 弹簧，默认 settle（落地稳，头像不要回弹太多） */
  spec?: SpringSpec;
  /** 起始透明度，默认 0.55（小头像的光学尺寸更小，淡一点更像同一个东西） */
  fromOpacity?: number;
  /** 是否只做位移不做缩放（比如整块面板搬家） */
  noScale?: boolean;
  onFinish?: () => void;
}

/** 元素矩形；元素不存在或未布局时返回 null */
export function rectOf(element: Element | null | undefined): DOMRect | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (!rect.width && !rect.height) return null;
  return rect;
}

/** 按选择器找来源矩形（用于"侧栏里那个头像"这种跨组件的元素） */
export function rectOfSelector(selector: string): DOMRect | null {
  if (typeof document === 'undefined') return null;
  return rectOf(document.querySelector(selector));
}

/**
 * 让 `target` 从 `fromRect` 位置弹簧归位。返回动画总时长（毫秒，0 表示没播）。
 */
export function playFlipFrom(
  target: HTMLElement | null | undefined,
  fromRect: DOMRect | null | undefined,
  options: FlipOptions = {},
): number {
  if (!target || !fromRect) return 0;
  if (!motionAllowed()) return 0;
  const to = target.getBoundingClientRect();
  if (!to.width || !to.height) return 0;

  const dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2);
  const dy = fromRect.top + fromRect.height / 2 - (to.top + to.height / 2);
  const scale = options.noScale ? 1 : Math.max(0.2, fromRect.width / to.width);
  const fromOpacity = options.fromOpacity ?? 0.55;

  // 上一次搬家还没播完就重开（快速连点不同联系人）会看到闪一下，先清干净
  for (const previous of target.getAnimations()) {
    if (keyframesOf(previous).some((frame) => 'transform' in frame)) {
      try {
        previous.cancel();
      } catch {
        /* 忽略 */
      }
    }
  }

  const frames = springFrames(options.spec ?? SPRING.settle, (progress) => {
    const x = dx * (1 - progress);
    const y = dy * (1 - progress);
    const s = scale + (1 - scale) * progress;
    return {
      transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`,
      opacity: String(fromOpacity + (1 - fromOpacity) * clamp01(progress)),
    };
  });

  target.style.willChange = 'transform, opacity';
  target.style.transformOrigin = 'center center';
  const duration = Math.max(1, Math.round(((frames.length - 1) / 60) * 1000));
  const animation = target.animate(frames, { duration, easing: 'linear', fill: 'both' });
  const cleanup = () => {
    try {
      animation.cancel();
    } catch {
      /* 元素已卸载 */
    }
    target.style.removeProperty('will-change');
    target.style.removeProperty('transform-origin');
    options.onFinish?.();
  };
  animation.addEventListener('finish', cleanup);
  return duration;
}
