/**
 * 圆形遮罩（iris）转场：页面/弹窗从一个点"撑开"或"收拢"。
 *
 * 实现取舍：
 * - 用 `clip-path: circle(r at x y)` 而不是缩放一个实心圆盖住内容 ——
 *   盖住内容需要造一块和页面同色的假面，主题/图片下必然穿帮；
 * - 半径用弹簧曲线采样（30fps 关键帧，浏览器在关键帧之间线性插值），
 *   观感上是"撑开时先快后慢再定住"，比单条 cubic-bezier 更像有质量；
 * - clip-path 不是合成层属性，会触发重绘。所以这里做了两件事：
 *   1) 只在页面级切换用，且一次只作用于一个元素；
 *   2) 低性能档位（`data-motion-tier="low"`）直接退化成淡入。
 */

import { EASE } from './easing';
import { SPRING, springSamples, type SpringSpec } from './spring';
import { motionAllowed, motionTier } from './env';

export interface CircleOrigin {
  x: number;
  y: number;
}

/** 元素中心（视口坐标），带边界保护 */
export function originOfElement(element: Element | null | undefined, fallback?: CircleOrigin): CircleOrigin {
  const rect = element?.getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) {
    return fallback ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  }
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** 指针位置 → 原点，并夹在元素内（避免从屏幕外撑开导致半径过大） */
export function originOfPointer(
  event: { clientX: number; clientY: number },
  bounds?: Element | null,
): CircleOrigin {
  const rect = bounds?.getBoundingClientRect();
  if (!rect) return { x: event.clientX, y: event.clientY };
  return {
    x: Math.min(rect.right, Math.max(rect.left, event.clientX)),
    y: Math.min(rect.bottom, Math.max(rect.top, event.clientY)),
  };
}

/** 从原点覆盖整个元素所需半径（到四角最远点的距离 + 2px 余量） */
export function coverRadius(rect: DOMRect, origin: CircleOrigin): number {
  const dx = Math.max(Math.abs(origin.x - rect.left), Math.abs(rect.right - origin.x));
  const dy = Math.max(Math.abs(origin.y - rect.top), Math.abs(rect.bottom - origin.y));
  return Math.hypot(dx, dy) + 2;
}

function localOrigin(rect: DOMRect, origin: CircleOrigin): CircleOrigin {
  return { x: origin.x - rect.left, y: origin.y - rect.top };
}

function circle(radius: number, origin: CircleOrigin): string {
  return `circle(${radius.toFixed(2)}px at ${origin.x.toFixed(2)}px ${origin.y.toFixed(2)}px)`;
}

export interface CircleRevealOptions {
  origin?: CircleOrigin;
  /** 弹簧，默认 page */
  spec?: SpringSpec;
  /** 起始半径占比（0 = 从一点撑开；0.06 = 从一个小圆开始，更柔和） */
  fromScale?: number;
  /** 覆盖时长上限（毫秒） */
  maxDuration?: number;
  /** 结束后回调 */
  onFinish?: () => void;
}

/**
 * 让元素以圆形遮罩从 `origin` 撑开、露出完整内容。
 * 返回动画对象（可 cancel）；不允许动效时返回 null，元素保持原样。
 */
export function playCircleReveal(
  element: HTMLElement | null | undefined,
  options: CircleRevealOptions = {},
): Animation | null {
  if (!element || typeof element.animate !== 'function' || !motionAllowed()) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return null;

  const origin = localOrigin(rect, options.origin ?? originOfElement(element));
  const full = coverRadius(rect, {
    x: origin.x + rect.left,
    y: origin.y + rect.top,
  });
  const fromScale = options.fromScale ?? 0;
  const start = full * fromScale;

  // 低档位（实测掉帧）或超大元素：只做淡入，别拿重绘预算硬扛
  if (motionTier() === 'low') {
    const fade = element.animate(
      [{ opacity: '0' }, { opacity: '1', offset: 1 }],
      { duration: 180, easing: EASE.snappy, fill: 'both' },
    );
    fade.addEventListener('finish', () => {
      fade.cancel();
      options.onFinish?.();
    });
    return fade;
  }

  const spec = options.spec ?? SPRING.page;
  const samples = springSamples(spec, { frameRate: 30, maxSeconds: 0.72 });
  const lastIndex = Math.max(1, samples.length - 1);
  const maxDuration = options.maxDuration ?? 720;
  const duration = Math.min(maxDuration, Math.round((lastIndex / 30) * 1000));

  const frames: Keyframe[] = samples.map((progress, index) => ({
    clipPath: circle(start + (full - start) * Math.min(1, Math.max(0, progress)), origin),
    offset: index / lastIndex,
    easing: EASE.linear,
  }));

  element.style.willChange = 'clip-path';
  const animation = element.animate(frames, { duration: Math.max(1, duration), fill: 'both' });
  const cleanup = () => {
    try {
      animation.cancel();
    } catch {
      /* 元素已卸载 */
    }
    element.style.removeProperty('will-change');
    element.style.removeProperty('clip-path');
    options.onFinish?.();
  };
  animation.addEventListener('finish', cleanup);
  return animation;
}

/**
 * 反向：把元素收成一个圆点（登录页进主界面、弹窗关闭时的"收回触发点"）。
 */
export function playCircleCollapse(
  element: HTMLElement | null | undefined,
  options: CircleRevealOptions = {},
): Animation | null {
  if (!element || typeof element.animate !== 'function' || !motionAllowed()) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return null;
  const origin = localOrigin(rect, options.origin ?? originOfElement(element));
  const full = coverRadius(rect, { x: origin.x + rect.left, y: origin.y + rect.top });
  const toScale = options.fromScale ?? 0.02;

  if (motionTier() === 'low') {
    const fade = element.animate([{ opacity: '1' }, { opacity: '0' }], {
      duration: 140,
      easing: 'ease-in',
      fill: 'both',
    });
    fade.addEventListener('finish', () => {
      fade.cancel();
      options.onFinish?.();
    });
    return fade;
  }

  const spec = options.spec ?? SPRING.page;
  const samples = springSamples(spec, { frameRate: 30, maxSeconds: 0.6 });
  const lastIndex = Math.max(1, samples.length - 1);
  const frames: Keyframe[] = samples.map((progress, index) => {
    const inverted = Math.min(1, Math.max(0, 1 - Math.min(1, progress)));
    const radius = full * toScale + (full - full * toScale) * inverted;
    return { clipPath: circle(radius, origin), offset: index / lastIndex, easing: EASE.linear };
  });

  element.style.willChange = 'clip-path';
  // 退场要「缩短时长，别让人等」：默认走完整收拢曲线，调用方可给上限
  const duration = Math.min(options.maxDuration ?? 1000, Math.round((lastIndex / 30) * 1000));
  const animation = element.animate(frames, { duration: Math.max(1, duration), fill: 'both' });
  const cleanup = () => {
    try {
      animation.cancel();
    } catch {
      /* 忽略 */
    }
    element.style.removeProperty('will-change');
    options.onFinish?.();
  };
  animation.addEventListener('finish', cleanup);
  return animation;
}
