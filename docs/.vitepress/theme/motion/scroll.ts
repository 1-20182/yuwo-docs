/**
 * 滚动驱动原语。
 *
 * 三个约定：
 * 1. 滚动回调永远 passive，且只在滚动时读 scrollTop（读一次、缓一帧），
 *    绝不在 rAF 里反复 getBoundingClientRect；
 * 2. 进度用弹簧平滑后再写 CSS 变量，避免滚轮一停就看到"生硬归零"；
 * 3. 入场动效走 IntersectionObserver，长列表只对真正进入视口的元素播动画。
 */

import { onBeforeUnmount, ref, watch, type Ref, type WatchSource } from 'vue';
import { clamp01, normalize } from './easing';
import { createSpringValue, SPRING, springDurationMs, playSpring, riseFrames } from './spring';
import { addFrameTask } from './ticker';
import { motionAllowed } from './env';

export interface ScrollMetrics {
  /** 当前滚动位置（px） */
  top: number;
  /** 最大可滚动距离（px），不可滚时为 0 */
  max: number;
  /** 0..1 进度 */
  progress: number;
  /** 触发滚动的元素 */
  target: Element;
}

function metricsOf(target: Element): ScrollMetrics {
  const top = target.scrollTop;
  const max = Math.max(0, target.scrollHeight - target.clientHeight);
  return { top, max, progress: max > 0 ? clamp01(top / max) : 0, target };
}

/**
 * 在容器上以捕获方式监听所有后代滚动（scroll 不冒泡，但捕获能收到），
 * 这样一个舞台里的聊天流、动态流、抽屉列表都能共用一份监听。
 */
export function observeContainerScroll(
  host: HTMLElement,
  handler: (metrics: ScrollMetrics) => void,
): () => void {
  let frame = 0;
  let pending: Element | null = null;

  const onScroll = (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.clientHeight === 0 && target === document.documentElement) return;
    pending = target;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (pending) handler(metricsOf(pending));
      pending = null;
    });
  };

  host.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return () => {
    host.removeEventListener('scroll', onScroll, { capture: true } as EventListenerOptions);
    if (frame) cancelAnimationFrame(frame);
  };
}

export interface ScrollSpringOptions {
  /** 把 [0, windowSize] 映射到 [0,1]；默认 64px 就到顶 */
  range?: number;
  /** 平滑弹簧，默认 glow（慢，读数上像"渐变"而不是"开关"） */
  spec?: typeof SPRING[keyof typeof SPRING];
}

export interface ScrollSpringOptions2 extends ScrollSpringOptions {
  /** 每帧把进度写到这个元素的 CSS 变量上（默认不写） */
  varHost?: Ref<HTMLElement | null>;
  /** 变量名，默认 --scroll-progress */
  cssVar?: string;
  /**
   * 内容换了（切换会话/联系人）时把进度归零。
   * 新滚动容器出生时 scrollTop 就是 0，不会发 scroll 事件，
   * 没有这个归零点顶栏会保留上一个页面的渐变。
   */
  resetKey?: WatchSource<unknown>;
}

export interface ScrollSpringReturn {
  /** 0..1 的平滑进度（低频更新，只用来做条件渲染/类切换） */
  progress: Ref<number>;
  /** 是否已经离开顶部（threshold 以上） */
  active: Ref<boolean>;
}

/**
 * 容器内任意滚动的「顶部进度」，弹簧平滑后返回 0..1。
 * 消费方式：写进 CSS 变量驱动渐变蒙版的透明度。
 */
export function useContainerScrollProgress(
  host: Ref<HTMLElement | null>,
  options: ScrollSpringOptions2 = {},
): ScrollSpringReturn {
  const range = options.range ?? 64;
  const spring = createSpringValue(options.spec ?? SPRING.glow);
  const progress = ref(0);
  const active = ref(false);

  let unsubscribe: (() => void) | null = null;
  let lastWritten = -1;
  let lastActive = false;

  function step(): boolean {
    const moving = spring.tick(1 / 60);
    const value = clamp01(spring.value);
    const varHost = options.varHost?.value ?? host.value;
    // 每帧只写 CSS 变量（不触发布局、不触发 Vue 更新）
    if (varHost && Math.abs(value - lastWritten) > 0.004) {
      varHost.style.setProperty(options.cssVar ?? '--scroll-progress', value.toFixed(3));
      lastWritten = value;
    }
    const nextActive = value > 0.04;
    if (nextActive !== lastActive) {
      lastActive = nextActive;
      active.value = nextActive;
    }
    // 进度本身低频同步，避免整棵树每帧重渲染
    if (Math.abs(value - progress.value) > 0.06) progress.value = value;
    return moving;
  }

  const task = addFrameTask(step);

  watch(
    host,
    (element) => {
      unsubscribe?.();
      unsubscribe = null;
      if (!element) return;
      unsubscribe = observeContainerScroll(element, (metrics) => {
        spring.target = normalize(metrics.top, 0, range);
        task.wake();
      });
    },
    { immediate: true },
  );

  if (options.resetKey) {
    watch(options.resetKey, () => {
      spring.target = 0;
      task.wake();
    });
  }

  onBeforeUnmount(() => {
    unsubscribe?.();
    task.stop();
  });

  return { progress, active };
}

export interface ParallaxOptions {
  /** 位移强度：0.12 表示滚动 100px 时反向位移 12px */
  speed?: number;
  /** 位移上限（px） */
  maxOffset?: number;
  /** 滚动容器；默认取元素的最近可滚动祖先 */
  scroller?: Ref<HTMLElement | null>;
  /** 方向 */
  axis?: 'y' | 'x';
}

function nearestScroller(element: HTMLElement | null): HTMLElement | null {
  let node = element?.parentElement ?? null;
  while (node) {
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) return node;
    node = node.parentElement;
  }
  return null;
}

/**
 * 视差：元素随滚动容器轻移。只写 transform，且位移按比例收敛，
 * 快速滚动时不会出现"图片飞出去"。
 */
export function useParallax(target: Ref<HTMLElement | null>, options: ParallaxOptions = {}): void {
  const speed = options.speed ?? 0.12;
  const maxOffset = options.maxOffset ?? 40;
  const axis = options.axis ?? 'y';
  const spring = createSpringValue(SPRING.drift);
  let unsubscribe: (() => void) | null = null;
  let observed: HTMLElement | null = null;

  function paint(): void {
    const element = target.value;
    if (!element) return;
    const value = Math.max(-maxOffset, Math.min(maxOffset, spring.value));
    if (axis === 'y') element.style.setProperty('--parallax-y', `${value.toFixed(2)}px`);
    else element.style.setProperty('--parallax-x', `${value.toFixed(2)}px`);
  }

  function step(): boolean {
    const moving = spring.tick(1 / 60);
    paint();
    return moving;
  }

  const task = addFrameTask(step);

  function bind(element: HTMLElement | null): void {
    unsubscribe?.();
    unsubscribe = null;
    observed = null;
    if (!element || !motionAllowed()) return;
    const scroller = options.scroller?.value ?? nearestScroller(element);
    if (!scroller) return;
    observed = scroller;
    unsubscribe = observeContainerScroll(scroller, (metrics) => {
      spring.target = -metrics.top * speed;
      task.wake();
    });
  }

  watch(
    [target, () => options.scroller?.value ?? null],
    () => bind(target.value),
    { immediate: true },
  );

  onBeforeUnmount(() => {
    unsubscribe?.();
    task.stop();
    void observed;
  });
}

export interface RevealOptions {
  /** 进入视口前就提前多少像素开始（默认 48px） */
  margin?: string;
  /** 只播一次（默认 true） */
  once?: boolean;
  /** 上浮距离 */
  distance?: number;
  /** 交错间隔，配合列表使用 */
  step?: number;
}

/**
 * 让元素在进入视口时播一次弹簧上浮。
 * 用途：长列表里"图片懒入场"、动态流卡片、抽屉里的分组。
 */
export function useReveal(target: Ref<HTMLElement | null>, options: RevealOptions = {}): void {
  if (typeof IntersectionObserver === 'undefined') return;
  const once = options.once !== false;
  const distance = options.distance ?? 10;
  let observer: IntersectionObserver | null = null;
  let done = false;

  function observe(element: HTMLElement | null): void {
    observer?.disconnect();
    observer = null;
    if (!element || done) return;
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const index = Number(element.dataset.revealIndex ?? 0);
          playSpring(element, {
            spec: SPRING.enter,
            build: riseFrames(distance),
            delay: Math.min(220, index * (options.step ?? 0)),
          });
          if (once) {
            done = true;
            observer?.disconnect();
            observer = null;
          }
        }
      },
      { rootMargin: options.margin ?? '0px 0px -8% 0px', threshold: 0.01 },
    );
    observer.observe(element);
  }

  watch(target, (element) => observe(element), { immediate: true });

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });
}

/** 直接给一个列表批量播放入场（已渲染的子节点） */
export function revealChildren(
  host: HTMLElement | null,
  selector: string,
  options: { step?: number; start?: number; distance?: number } = {},
): number {
  if (!host || !motionAllowed()) return 0;
  const items = Array.from(host.querySelectorAll<HTMLElement>(selector));
  const step = options.step ?? 28;
  let total = options.start ?? 0;
  items.forEach((element, index) => {
    const delay = (options.start ?? 0) + index * step;
    const duration = playSpring(element, {
      spec: SPRING.enter,
      build: riseFrames(options.distance ?? 10),
      delay,
    });
    total = Math.max(total, delay + duration);
  });
  return total;
}

export { springDurationMs };
