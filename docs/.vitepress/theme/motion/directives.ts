/**
 * 全局动效指令：把常用指针/滚动动效降成模板里的一行。
 *
 *   <button v-magnetic>…</button>
 *   <article v-tilt="{ maxTilt: 5 }">…</article>
 *   <div v-spotlight>…</div>
 *   <li v-reveal="{ step: 30 }">…</li>
 *
 * 用指令而不是组合式函数，是为了在批 2~4 铺开时不必给每个组件加一堆 ref。
 * 指令内部只做「挂载 → attach，卸载 → dispose」，不持有额外状态。
 */

import type { ObjectDirective } from 'vue';
import {
  attachMagnetic,
  attachPointerTilt,
  attachSpotlight,
  type MagneticOptions,
  type PointerTiltOptions,
  type SpotlightOptions,
} from './pointer';
import { playSpring, riseFrames, SPRING } from './spring';
import { motionAllowed } from './env';

type Disposable = () => void;

interface DirectiveHost extends HTMLElement {
  /** 文档站改：同一元素可能叠多个指令，按 key 分开存，避免互相清理 */
  __motionDispose?: Record<string, Disposable> | null;
  __motionBound?: Record<string, string>;
}

function normalize<T>(value: T | '' | undefined): T {
  return (value === '' || value === undefined ? {} : value) as T;
}

function rebind<T extends Disposable>(
  el: DirectiveHost,
  key: string,
  create: () => T,
  value: unknown,
): void {
  // 参数变化（比如父组件改了 maxTilt）才重建，否则每次 patch 都重建会打断弹簧
  const signature = `${key}:${JSON.stringify(value ?? null)}`;
  if (!el.__motionBound) el.__motionBound = {};
  if (!el.__motionDispose) el.__motionDispose = {};
  if (el.__motionBound[key] === signature) return;
  el.__motionDispose[key]?.();
  el.__motionDispose[key] = create();
  el.__motionBound[key] = signature;
}

function disposeKey(el: DirectiveHost, key: string): void {
  el.__motionDispose?.[key]?.();
  if (el.__motionDispose) delete el.__motionDispose[key];
  if (el.__motionBound) delete el.__motionBound[key];
}

export const vMagnetic: ObjectDirective<DirectiveHost, MagneticOptions | ''> = {
  mounted(el, binding) {
    rebind(el, 'magnetic', () => attachMagnetic(el, normalize(binding.value)), binding.value);
  },
  updated(el, binding) {
    rebind(el, 'magnetic', () => attachMagnetic(el, normalize(binding.value)), binding.value);
  },
  unmounted(el) {
    disposeKey(el, 'magnetic');
  },
};

export const vTilt: ObjectDirective<DirectiveHost, PointerTiltOptions | ''> = {
  mounted(el, binding) {
    rebind(el, 'tilt', () => attachPointerTilt(el, normalize(binding.value)), binding.value);
  },
  updated(el, binding) {
    rebind(el, 'tilt', () => attachPointerTilt(el, normalize(binding.value)), binding.value);
  },
  unmounted(el) {
    disposeKey(el, 'tilt');
  },
};

export const vSpotlight: ObjectDirective<DirectiveHost, SpotlightOptions | ''> = {
  mounted(el, binding) {
    rebind(el, 'spotlight', () => attachSpotlight(el, normalize(binding.value)), binding.value);
  },
  updated(el, binding) {
    rebind(el, 'spotlight', () => attachSpotlight(el, normalize(binding.value)), binding.value);
  },
  unmounted(el) {
    disposeKey(el, 'spotlight');
  },
};

export interface RevealDirectiveOptions {
  /** 上浮距离 px，默认 10 */
  distance?: number;
  /** 交错索引（同一个列表里递增） */
  index?: number;
  /** 每级间隔毫秒，默认 26 */
  step?: number;
}

export const vReveal: ObjectDirective<DirectiveHost, RevealDirectiveOptions | ''> = {
  mounted(el, binding) {
    const options = normalize(binding.value);
    if (!motionAllowed() || typeof IntersectionObserver === 'undefined') return;
    const delay = Math.min(260, (options.index ?? 0) * (options.step ?? 26));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          playSpring(el, {
            spec: SPRING.enter,
            build: riseFrames(options.distance ?? 10),
            delay,
          });
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.01 },
    );
    observer.observe(el);
    if (!el.__motionDispose) el.__motionDispose = {};
    el.__motionDispose.reveal = () => observer.disconnect();
  },
  unmounted(el) {
    disposeKey(el, 'reveal');
  },
};
