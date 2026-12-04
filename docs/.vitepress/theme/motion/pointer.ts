/**
 * 指针动效原语：3D 倾斜、光斑跟随、磁力吸附。
 *
 * 分两层：
 * - `attachPointerTilt / attachMagnetic / attachSpotlight`：纯 DOM 版，返回 dispose。
 *   给 Vue 指令（v-tilt / v-magnetic / v-spotlight）用，也给组件里的 `ref` 用。
 * - `usePointerTilt / useMagnetic / useSpotlight`：Vue 组合式包装，跟随 ref 生命周期。
 *
 * 统一原则：
 * 1. 只写 CSS 自定义属性（消费方用 transform / opacity 吃），不碰几何属性；
 * 2. 所有弹簧共用一个 rAF 心跳（`ticker.ts`），静止即停并撤掉 will-change；
 * 3. `touch` 指针直接忽略 —— 手机上倾斜和光斑只会让人误以为界面在抖。
 */

import { onBeforeUnmount, watch, type Ref } from 'vue';
import { createSpringValue, SPRING, type SpringSpec } from './spring';
import { addFrameTask } from './ticker';
import { motionAllowed } from './env';

function paintVar(element: HTMLElement, name: string, value: string): void {
  element.style.setProperty(name, value);
}

function clearVars(element: HTMLElement, names: string[]): void {
  for (const name of names) element.style.removeProperty(name);
}

function clampTo(value: number, limit: number): number {
  return value > limit ? limit : value < -limit ? -limit : value;
}

export interface PointerTiltOptions {
  /** 最大倾斜角度（度），克制一点更耐看，默认 6 */
  maxTilt?: number;
  /** 是否同时驱动光斑（--spot-x/--spot-y/--spot-o），默认 true */
  spot?: boolean;
  /** 倾斜弹簧 */
  tiltSpec?: SpringSpec;
  /** 光斑弹簧（更慢，形成拖尾） */
  spotSpec?: SpringSpec;
  /** 进入倾斜时挂到元素上的标记属性名（默认 tilting → data-tilting） */
  activeAttribute?: string;
}

/**
 * 指针倾斜 + 光斑。默认参数与登录页一致（倾斜 170/18，光斑 85/15），
 * 读数上是"跟手但带惯性"，而不是硬贴指针。
 */
export function attachPointerTilt(element: HTMLElement, options: PointerTiltOptions = {}): () => void {
  const maxTilt = options.maxTilt ?? 6;
  const useSpot = options.spot !== false;
  const attribute = options.activeAttribute ?? 'tilting';

  const tiltX = createSpringValue(options.tiltSpec ?? SPRING.pointer);
  const tiltY = createSpringValue(options.tiltSpec ?? SPRING.pointer);
  const spotX = createSpringValue(options.spotSpec ?? SPRING.glow, 50);
  const spotY = createSpringValue(options.spotSpec ?? SPRING.glow, 42);
  const spotOpacity = createSpringValue(options.spotSpec ?? SPRING.glow);

  let inside = false;

  const task = addFrameTask((delta) => {
    // 注意：不能写成 `a.tick() || b.tick()`，短路会让后面的弹簧永远不推进
    const moving = [tiltX.tick(delta), tiltY.tick(delta)];
    if (useSpot) moving.push(spotX.tick(delta), spotY.tick(delta), spotOpacity.tick(delta));

    paintVar(element, '--tilt-x', `${tiltX.value.toFixed(2)}deg`);
    paintVar(element, '--tilt-y', `${tiltY.value.toFixed(2)}deg`);
    if (useSpot) {
      paintVar(element, '--spot-x', `${spotX.value.toFixed(1)}%`);
      paintVar(element, '--spot-y', `${spotY.value.toFixed(1)}%`);
      paintVar(element, '--spot-o', spotOpacity.value.toFixed(3));
    }

    const alive = moving.includes(true);
    if (!alive && !inside) {
      element.style.removeProperty('will-change');
      element.removeAttribute(`data-${attribute}`);
    }
    return alive;
  });

  function onPointerMove(event: PointerEvent): void {
    if (!motionAllowed() || event.pointerType === 'touch') return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    if (!inside) {
      inside = true;
      element.style.willChange = 'transform';
      element.setAttribute(`data-${attribute}`, 'true');
    }
    tiltX.target = (0.5 - py) * 2 * maxTilt;
    tiltY.target = (px - 0.5) * 2 * maxTilt;
    if (useSpot) {
      spotX.target = Math.min(100, Math.max(0, px * 100));
      spotY.target = Math.min(100, Math.max(0, py * 100));
      spotOpacity.target = 1;
    }
    task.wake();
  }

  function onPointerLeave(): void {
    if (!inside) return;
    inside = false;
    // 不写死目标 0，让弹簧自己回弹，读数上就是惯性/橡皮筋
    tiltX.target = 0;
    tiltY.target = 0;
    if (useSpot) spotOpacity.target = 0;
    task.wake();
  }

  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerleave', onPointerLeave);

  return () => {
    element.removeEventListener('pointermove', onPointerMove);
    element.removeEventListener('pointerleave', onPointerLeave);
    task.stop();
    clearVars(element, ['--tilt-x', '--tilt-y', ...(useSpot ? ['--spot-x', '--spot-y', '--spot-o'] : [])]);
    element.style.removeProperty('will-change');
    element.removeAttribute(`data-${attribute}`);
  };
}

export interface MagneticOptions {
  /** 最大位移（px），默认 4 —— 再大就开始影响可读性 */
  maxOffset?: number;
  /** 跟随弹簧，默认 pointer */
  spec?: SpringSpec;
  xVar?: string;
  yVar?: string;
}

/**
 * 磁力吸附：指针进入后元素朝指针轻微位移，离开时弹簧归零。
 * 用于图标按钮——位移只有几像素，但点上去会觉得"按钮在接你的手"。
 */
export function attachMagnetic(element: HTMLElement, options: MagneticOptions = {}): () => void {
  const maxOffset = options.maxOffset ?? 4;
  const xVar = options.xVar ?? '--magnet-x';
  const yVar = options.yVar ?? '--magnet-y';
  const springX = createSpringValue(options.spec ?? SPRING.pointer);
  const springY = createSpringValue(options.spec ?? SPRING.pointer);
  let inside = false;

  const task = addFrameTask((delta) => {
    const moving = [springX.tick(delta), springY.tick(delta)];
    paintVar(element, xVar, `${springX.value.toFixed(2)}px`);
    paintVar(element, yVar, `${springY.value.toFixed(2)}px`);
    const alive = moving.includes(true);
    if (!alive && !inside) {
      element.style.removeProperty('will-change');
      element.removeAttribute('data-magnetic');
    }
    return alive;
  });

  function onPointerMove(event: PointerEvent): void {
    if (!motionAllowed() || event.pointerType === 'touch') return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (!inside) {
      inside = true;
      element.style.willChange = 'transform';
      element.setAttribute('data-magnetic', 'true');
    }
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    // 用相对偏移而非绝对位移：指针在中心时不动，越靠边越跟手
    springX.target = clampTo((dx / rect.width) * maxOffset * 2, maxOffset);
    springY.target = clampTo((dy / rect.height) * maxOffset * 2, maxOffset);
    task.wake();
  }

  function onPointerLeave(): void {
    if (!inside) return;
    inside = false;
    springX.target = 0;
    springY.target = 0;
    task.wake();
  }

  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerleave', onPointerLeave);

  return () => {
    element.removeEventListener('pointermove', onPointerMove);
    element.removeEventListener('pointerleave', onPointerLeave);
    task.stop();
    clearVars(element, [xVar, yVar]);
  };
}

export interface SpotlightOptions {
  spec?: SpringSpec;
  /** 光斑最终不透明度（默认 1） */
  intensity?: number;
}

/**
 * 只做光斑跟随（不做倾斜）：用于卡片 hover 时那层很淡的光，
 * 消费方在 CSS 里用 radial-gradient(var(--spot-x) var(--spot-y)) 即可。
 */
export function attachSpotlight(element: HTMLElement, options: SpotlightOptions = {}): () => void {
  const spec = options.spec ?? SPRING.glow;
  const intensity = options.intensity ?? 1;
  const x = createSpringValue(spec, 50);
  const y = createSpringValue(spec, 50);
  const o = createSpringValue(spec);
  let inside = false;

  const task = addFrameTask((delta) => {
    const moving = [x.tick(delta), y.tick(delta), o.tick(delta)];
    paintVar(element, '--spot-x', `${x.value.toFixed(1)}%`);
    paintVar(element, '--spot-y', `${y.value.toFixed(1)}%`);
    paintVar(element, '--spot-o', (o.value * intensity).toFixed(3));
    const alive = moving.includes(true);
    if (!alive && !inside) element.removeAttribute('data-spotlight');
    return alive;
  });

  function onPointerMove(event: PointerEvent): void {
    if (!motionAllowed() || event.pointerType === 'touch') return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (!inside) {
      inside = true;
      element.setAttribute('data-spotlight', 'true');
    }
    x.target = Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100));
    y.target = Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100));
    o.target = 1;
    task.wake();
  }

  function onPointerLeave(): void {
    if (!inside) return;
    inside = false;
    o.target = 0;
    task.wake();
  }

  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerleave', onPointerLeave);

  return () => {
    element.removeEventListener('pointermove', onPointerMove);
    element.removeEventListener('pointerleave', onPointerLeave);
    task.stop();
    clearVars(element, ['--spot-x', '--spot-y', '--spot-o']);
    element.removeAttribute('data-spotlight');
  };
}

/* ---------------------------------------------------------------------------
 * Vue 包装：跟随 ref 挂载/卸载
 * ------------------------------------------------------------------------- */

export function usePointerTilt(
  target: Ref<HTMLElement | null>,
  options: PointerTiltOptions = {},
): { reset: () => void } {
  let dispose: (() => void) | null = null;

  function bind(element: HTMLElement | null): void {
    dispose?.();
    dispose = element ? attachPointerTilt(element, options) : null;
  }

  watch(target, (element) => bind(element), { immediate: true });

  onBeforeUnmount(() => {
    dispose?.();
    dispose = null;
  });

  return {
    reset: () => {
      dispose?.();
      dispose = target.value ? attachPointerTilt(target.value, options) : null;
    },
  };
}

export function useMagnetic(target: Ref<HTMLElement | null>, options: MagneticOptions = {}): void {
  let dispose: (() => void) | null = null;
  watch(
    target,
    (element) => {
      dispose?.();
      dispose = element ? attachMagnetic(element, options) : null;
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    dispose?.();
    dispose = null;
  });
}

export function useSpotlight(target: Ref<HTMLElement | null>, options: SpotlightOptions = {}): void {
  let dispose: (() => void) | null = null;
  watch(
    target,
    (element) => {
      dispose?.();
      dispose = element ? attachSpotlight(element, options) : null;
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    dispose?.();
    dispose = null;
  });
}
