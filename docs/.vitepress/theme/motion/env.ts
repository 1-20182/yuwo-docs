/**
 * 动效运行时环境：是否允许动效、性能档位、偏好变化广播。
 *
 * 全站动效都要问这里「能不能动」，而不是各自读 matchMedia：
 * 1. 系统「减少动态效果」时，所有 JS 弹簧直接退化成一次快速淡入；
 * 2. 性能档位（high/low）由首次测量的帧率决定，低档位自动关掉粒子与 clip 遮罩；
 * 3. 偏好变化只挂一个监听器，避免每个组件各自注册 media query。
 */

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

let cachedAllowed: boolean | null = null;
let mediaQuery: MediaQueryList | null = null;
const listeners = new Set<(allowed: boolean) => void>();

/** 性能档位：high 全量动效；low 只保留淡入与极短的 transform */
export type MotionTier = 'high' | 'low';
let tier: MotionTier = 'high';
const tierListeners = new Set<(next: MotionTier) => void>();

function query(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  if (!mediaQuery) mediaQuery = window.matchMedia(REDUCED_QUERY);
  return mediaQuery;
}

function readAllowed(): boolean {
  const mq = query();
  return mq ? !mq.matches : false;
}

/** 当场问一次是否允许动效（缓存后仅随媒体查询变化失效） */
export function motionAllowed(): boolean {
  if (cachedAllowed === null) cachedAllowed = readAllowed();
  return cachedAllowed;
}

/** 别名：语义更直白 */
export const prefersReducedMotion = (): boolean => !motionAllowed();

/** 订阅偏好变化，返回退订函数 */
export function watchMotionPreference(handler: (allowed: boolean) => void): () => void {
  const mq = query();
  listeners.add(handler);
  if (mq && listeners.size === 1) {
    const onChange = () => {
      cachedAllowed = readAllowed();
      for (const fn of listeners) fn(cachedAllowed);
    };
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
    else if (typeof (mq as MediaQueryList).addListener === 'function') {
      (mq as MediaQueryList).addListener(onChange);
    }
  }
  return () => {
    listeners.delete(handler);
  };
}

/** 当前性能档位 */
export function motionTier(): MotionTier {
  return tier;
}

/**
 * 上报一次实测帧率。低于 50fps 就整体降档（只降不升，避免抖动：
 * 一次卡顿可能是别的进程抢 CPU，反复升降会让用户觉得界面在抽风）。
 */
export function reportFrameRate(fps: number): void {
  if (tier === 'low' || !Number.isFinite(fps) || fps <= 0) return;
  if (fps >= 50) return;
  tier = 'low';
  document.documentElement.dataset.motionTier = 'low';
  for (const fn of tierListeners) fn(tier);
}

export function watchMotionTier(handler: (next: MotionTier) => void): () => void {
  tierListeners.add(handler);
  return () => {
    tierListeners.delete(handler);
  };
}
