/**
 * 曲线与刻度常量：JS 动效和 CSS 变量必须说同一套话。
 *
 * 这里的数值与 `styles/tokens.css` 的 `--motion-* / --spring-*` 一一对应：
 * 改一处就要改另一处，所以两边都写清楚来源，避免以后分叉。
 */

/** 毫秒：与 tokens.css 的 --motion-* 对齐 */
export const DURATION = {
  /** 按压、微反馈 */
  quick: 120,
  /** 气泡、浮层进退场 */
  fast: 160,
  /** 同容器内容切换 */
  base: 190,
  /** 主舞台跨视图切换 */
  page: 220,
  /** 侧栏/抽屉宽度推拉 */
  layout: 240,
  /** 移动端整页推入 */
  slow: 320,
} as const;

/** CSS cubic-bezier 常量（字符串可直接丢给 WAAPI 的 easing） */
export const EASE = {
  /** 收得干净、尾部极缓 —— 默认收尾曲线 */
  snappy: 'cubic-bezier(0.22, 1, 0.36, 1)',
  /** 允许轻微越界（CSS 里表现为超调观感） */
  bouncy: 'cubic-bezier(0.18, 1.14, 0.32, 1)',
  /** 最长尾，适合大块面移动 */
  gentle: 'cubic-bezier(0.16, 1, 0.3, 1)',
  /** 页面级横向滑移：起步更缓 */
  page: 'cubic-bezier(0.32, 0.72, 0, 1)',
  linear: 'linear',
} as const;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function lerp(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}

/** 把 v 从 [a,b] 线性映射到 [0,1] 并夹取 */
export function normalize(value: number, from: number, to: number): number {
  if (to === from) return 0;
  return clamp01((value - from) / (to - from));
}

export function easeOutCubic(t: number): number {
  const p = 1 - clamp01(t);
  return 1 - p * p * p;
}

export function easeOutQuint(t: number): number {
  const p = 1 - clamp01(t);
  return 1 - p * p * p * p * p;
}

/** 阻尼衰减：粒子尾速、光斑余晖用 */
export function decay(t: number, halfLife: number): number {
  if (halfLife <= 0) return 0;
  return Math.pow(0.5, t / halfLife);
}

/** 0 → 1 → 0 的呼吸包络，`p` 在 [0,1] */
export function breathe(p: number): number {
  return Math.sin(clamp01(p) * Math.PI);
}
