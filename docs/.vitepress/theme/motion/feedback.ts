/**
 * 微型交互反馈：按压回弹、图标弹跳、环形波纹、弹簧呼吸、高度展开。
 *
 * 为什么单独一层：批 2 的四个模块里，同一组反馈要重复十几次
 * （点赞、发送、展开评论、打字指示器……）。放在这里，组件里只留一行调用，
 * 弹簧参数和 reduced-motion 判断只有一份，改手感时不用全局搜。
 *
 * 依然只写 transform / opacity（`springHeight` 例外：评论展开需要真实高度，
 * 且只在一个几十像素高的盒子上用一次，不影响滚动流）。
 */

import { EASE } from './easing';
import { motionAllowed, motionTier } from './env';
import { burstFromElement } from './particles';
import {
  SPRING,
  playSpring,
  springFrames,
  springSamples,
  type SpringSpec,
} from './spring';

/**
 * 读一条动画的关键帧。TS 的 `AnimationEffect` 上没有 `getKeyframes`
 * （只有 `KeyframeEffect` 有），所以统一在这里窄化一次，别在组件里各写一份断言。
 */
export function keyframesOf(animation: Animation): Keyframe[] {
  const effect = animation.effect as KeyframeEffect | null;
  if (!effect || typeof effect.getKeyframes !== 'function') return [];
  return effect.getKeyframes();
}

/** 只保留 transform 动画：撤掉元素上正在跑的 transform 动画，避免两条抢同一属性 */
function cancelTransformAnimations(element: HTMLElement): void {
  if (typeof element.getAnimations !== 'function') return;
  for (const animation of element.getAnimations()) {
    if (keyframesOf(animation).some((frame) => 'transform' in frame)) {
      try {
        animation.cancel();
      } catch {
        /* 元素已卸载 */
      }
    }
  }
}

/**
 * 按压：下去一点点，然后由弹簧带回来（末帧略超 1，读数上是"回弹"）。
 * 给 0.97~0.98 这种极小的幅度，比 scale(0.9) 更像真按钮。
 */
export function pressFeedback(
  element: HTMLElement | null | undefined,
  scale = 0.975,
  spec: SpringSpec = SPRING.press,
): void {
  if (!element || !motionAllowed()) return;
  cancelTransformAnimations(element);
  playSpring(element, {
    spec,
    build: (progress) => ({
      transform: `scale(${(1 - (1 - scale) * (1 - progress)).toFixed(4)})`,
    }),
  });
}

/**
 * 弹跳：从 `from` 撑到 1，借用 enter 的 5% 超调。
 * 点赞的心形/拇指图标用这个，点下去有"被捏了一下"的错觉。
 */
export function bouncePop(
  element: HTMLElement | null | undefined,
  from = 0.62,
  spec: SpringSpec = SPRING.enter,
): void {
  if (!element || !motionAllowed()) return;
  cancelTransformAnimations(element);
  playSpring(element, {
    spec,
    build: (progress) => ({
      transform: `scale(${(from + (1 - from) * progress).toFixed(4)})`,
    }),
  });
}

/** 心形回弹用的弹簧：快、带回弹（ζ≈0.56，过冲约 12%） */
const HEART_SPEC: SpringSpec = { stiffness: 460, damping: 24, mass: 1 };

/**
 * 心形回弹：1 → peak → 1（回落段走弹簧采样，所以会略微缩到 1 以下再定住）。
 * 点赞的主视觉冲击来自这个动作，而不是粒子数量 —— 粒子是"火花"，图标才是"点火"。
 */
export function heartPop(
  element: HTMLElement | null | undefined,
  peak = 1.34,
  duration = 420,
): void {
  if (!element || !motionAllowed() || typeof element.animate !== 'function') return;
  cancelTransformAnimations(element);

  const RISE = 0.28;
  const samples = springSamples(HEART_SPEC, { frameRate: 60, maxSeconds: 0.45 });
  const lastIndex = Math.max(1, samples.length - 1);
  const frames: Keyframe[] = [
    // 起手 20% 的时间里冲到峰值（cubic-bezier 的 y 允许 >1，带一点抢跑）
    { transform: 'scale(1)', offset: 0, easing: 'cubic-bezier(.3, 1.3, .55, 1)' },
    { transform: `scale(${peak.toFixed(3)})`, offset: RISE, easing: 'linear' },
    ...samples.map((value, index) => ({
      transform: `scale(${(peak - (peak - 1) * value).toFixed(4)})`,
      offset: RISE + (1 - RISE) * (index / lastIndex),
      easing: 'linear',
    })),
  ];

  element.style.willChange = 'transform';
  const animation = element.animate(frames, { duration, easing: 'linear', fill: 'both' });
  const cleanup = () => {
    try {
      animation.cancel();
    } catch {
      /* 元素已卸载 */
    }
    element.style.removeProperty('will-change');
  };
  animation.addEventListener('finish', cleanup);
}

/** 把 rgba()/rgb() 的 alpha 换掉；解析不了就原样返回（gradient 仍可用） */
function withAlpha(color: string, alpha: number): string {
  const match = color.match(/rgba?\(([^)]+)\)/);
  if (!match) return color;
  const parts = match[1].split(',').map((value) => value.trim());
  if (parts.length < 3) return color;
  return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
}

export interface GlowOptions {
  /** 光晕颜色（带 alpha 的 rgba 更稳） */
  color?: string;
  /** 直径 px；默认按宿主尺寸 ×1.9 */
  size?: number;
  /** 淡出时长，默认 200ms */
  duration?: number;
}

/**
 * 一次性径向光晕：挂在宿主内部、`z-index:-1`，所以不会盖住图标与数字。
 * 宿主需要 `isolation: isolate`（已在说说卡片的 CSS 里给点赞按钮加上），
 * 这样负 z-index 的子层会画在按钮背景之上、内容之下。
 */
export function playRadialGlow(
  host: HTMLElement | null | undefined,
  options: GlowOptions = {},
): void {
  if (!host || typeof document === 'undefined') return;
  if (!motionAllowed() || motionTier() === 'low') return;
  const rect = host.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

  const size = options.size ?? Math.max(rect.width, rect.height) * 2.2;
  const color = options.color ?? 'rgba(217, 164, 65, 0.55)';
  const glow = document.createElement('span');
  glow.className = 'motion-glow';
  glow.setAttribute('aria-hidden', 'true');
  glow.style.cssText = [
    'position:absolute',
    'left:50%',
    'top:50%',
    `width:${size.toFixed(1)}px`,
    `height:${size.toFixed(1)}px`,
    `margin-left:${(-size / 2).toFixed(1)}px`,
    `margin-top:${(-size / 2).toFixed(1)}px`,
    'border-radius:50%',
    'pointer-events:none',
    'z-index:-1',
    // 两段式：内芯亮一点负责"闪"，外圈软一点负责"晕"
    `background:radial-gradient(circle, ${withAlpha(color, 0.95)} 0%, ${withAlpha(color, 0.42)} 38%, transparent 70%)`,
  ].join(';');
  host.appendChild(glow);

  const duration = options.duration ?? 200;
  const animation = glow.animate(
    [
      { opacity: 0, transform: 'scale(.6)' },
      { opacity: 0.95, transform: 'scale(1)', offset: 0.3 },
      { opacity: 0, transform: 'scale(1.22)', offset: 1 },
    ],
    { duration, easing: EASE.snappy, fill: 'both' },
  );
  const remove = () => glow.remove();
  animation.addEventListener('finish', remove);
  animation.addEventListener('cancel', remove);
}

export interface RippleOptions {
  /** 波纹描边颜色；默认取元素 currentColor */
  color?: string;
  /** 最大扩散倍数（相对元素尺寸） */
  maxScale?: number;
  /** 起点（相对元素的 px），默认中心 */
  originX?: number;
  originY?: number;
}

/**
 * 环形波纹：成功反馈用（发送消息、加入房间）。
 * 用一次性 span + WAAPI，播完就删，不进对象池也不留节点。
 */
export function playRipple(
  host: HTMLElement | null | undefined,
  options: RippleOptions = {},
): void {
  if (!host || typeof document === 'undefined') return;
  if (!motionAllowed() || motionTier() === 'low') return;
  const rect = host.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return;

  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const size = Math.max(rect.width, rect.height);
  const cx = options.originX ?? rect.width / 2;
  const cy = options.originY ?? rect.height / 2;

  const ring = document.createElement('span');
  ring.className = 'motion-ripple';
  ring.setAttribute('aria-hidden', 'true');
  ring.style.cssText = [
    'position:absolute',
    'pointer-events:none',
    'border-radius:50%',
    `left:${cx - size / 2}px`,
    `top:${cy - size / 2}px`,
    `width:${size}px`,
    `height:${size}px`,
    `border:1.5px solid ${options.color ?? 'currentColor'}`,
    'opacity:0',
    'transform:scale(.35)',
  ].join(';');
  host.appendChild(ring);

  const maxScale = options.maxScale ?? 1.9;
  const frames = springFrames(
    SPRING.settle,
    (progress) => {
      const clamped = Math.min(1, Math.max(0, progress));
      return {
        transform: `scale(${(0.35 + (maxScale - 0.35) * progress).toFixed(3)})`,
        opacity: String(Math.max(0, 0.42 * (1 - clamped * clamped))),
      };
    },
    { frameRate: 30, maxSeconds: 0.5 },
  );

  const duration = Math.max(1, Math.round(((frames.length - 1) / 30) * 1000));
  const animation = ring.animate(frames, { duration, easing: EASE.linear, fill: 'both' });
  const remove = () => ring.remove();
  animation.addEventListener('finish', remove);
  animation.addEventListener('cancel', remove);
}

export interface BreathOptions {
  /** 竖直振幅 px，默认 2.4 */
  amplitude?: number;
  /** 缩放起点，默认 0.82 */
  fromScale?: number;
  /** 不透明度区间，默认 [0.42, 1] */
  opacity?: [number, number];
  /** 单个呼吸周期毫秒数，默认由 glow 弹簧决定 */
  period?: number;
  /** 播几轮，默认无限 */
  iterations?: number;
}

/**
 * 弹簧呼吸：把 glow 弹簧采样成关键帧，再 alternate 无限循环。
 * 和 CSS `ease-in-out` 的区别是曲线不是对称余弦 —— 起手快、收尾拖，
 * 读数上更像"在等你说话"，而不是机械闪烁（打字指示器用这个）。
 * 返回 Animation 便于调用方在指示器消失时取消；不允许动效时返回 null。
 */
export function springBreath(
  element: HTMLElement | null | undefined,
  options: BreathOptions = {},
): Animation | null {
  if (!element || !motionAllowed() || typeof element.animate !== 'function') return null;
  const amplitude = options.amplitude ?? 2.4;
  const fromScale = options.fromScale ?? 0.82;
  const [minOpacity, maxOpacity] = options.opacity ?? [0.42, 1];
  const samples = springSamples(SPRING.glow, { frameRate: 30, maxSeconds: 0.9 });
  const lastIndex = Math.max(1, samples.length - 1);
  const frames: Keyframe[] = samples.map((progress, index) => {
    const clamped = Math.min(1, Math.max(0, progress));
    return {
      transform: `translate3d(0, ${(-amplitude * clamped).toFixed(2)}px, 0) scale(${(
        fromScale + (1 - fromScale) * clamped
      ).toFixed(3)})`,
      opacity: String(minOpacity + (maxOpacity - minOpacity) * clamped),
      offset: index / lastIndex,
      easing: 'linear',
    };
  });
  const period = options.period ?? Math.max(520, Math.round((lastIndex / 30) * 1000));
  const animation = element.animate(frames, {
    duration: period,
    iterations: options.iterations ?? Infinity,
    direction: 'alternate',
    easing: 'linear',
  });
  element.style.willChange = 'transform, opacity';
  animation.addEventListener('cancel', () => element.style.removeProperty('will-change'));
  return animation;
}

/**
 * 高度弹簧：从 `fromHeight` 到 `toHeight`（px），播完把内联高度清掉，
 * 交还给内容自身的 auto 高度（评论展开/收起、折叠面板）。
 * 返回是否真的播了动画（降级时同步收尾，返回 false）。
 */
export function springHeight(
  element: HTMLElement | null | undefined,
  fromHeight: number,
  toHeight: number,
  options: { spec?: SpringSpec; onFinish?: () => void } = {},
): boolean {
  if (!element) return false;
  if (!motionAllowed() || motionTier() === 'low') {
    options.onFinish?.();
    return false;
  }
  const distance = Math.abs(toHeight - fromHeight);
  element.style.overflow = 'hidden';
  element.style.height = `${fromHeight}px`;
  const frames = springFrames(
    options.spec ?? SPRING.settle,
    (progress) => ({
      height: `${Math.max(0, fromHeight + (toHeight - fromHeight) * progress).toFixed(2)}px`,
    }),
    { frameRate: 30 },
  );
  const duration = Math.min(620, Math.max(180, Math.round(distance * 1.6)));
  const animation = element.animate(frames, { duration, easing: EASE.linear, fill: 'both' });
  const cleanup = () => {
    try {
      animation.cancel();
    } catch {
      /* 元素已卸载 */
    }
    element.style.removeProperty('height');
    element.style.removeProperty('overflow');
    options.onFinish?.();
  };
  animation.addEventListener('finish', cleanup);
  return true;
}

/** 主题粒子色板：跟随当前主题的强调色 + 暖金 + 米白，暗色下也不发灰 */
const FALLBACK_BURST_COLORS = ['#246A56', '#7FB9A6', '#D9A441', '#F2E7D3'];

export function themeBurstColors(): string[] {
  if (typeof window === 'undefined' || !document.body) return FALLBACK_BURST_COLORS;
  const styles = getComputedStyle(document.documentElement);
  const pick = (name: string) => styles.getPropertyValue(name).trim();
  const list = [
    pick('--accent-ink'),
    pick('--spark-lit-fg'),
    pick('--accent'),
    '#D9A441',
    '#F2E7D3',
  ].filter((color) => color.length > 0);
  return list.length >= 3 ? list : FALLBACK_BURST_COLORS;
}

/** 点赞专用暖色板：金 + 橙 + 米白 + 一点主题绿，避免小颗粒在浅底上发灰 */
const FALLBACK_LIKE_COLORS = ['#D9A441', '#E8A94A', '#F4E3C4', '#3E8E76'];

export function likeBurstColors(): string[] {
  if (typeof window === 'undefined' || !document.body) return FALLBACK_LIKE_COLORS;
  const styles = getComputedStyle(document.documentElement);
  const pick = (name: string) => styles.getPropertyValue(name).trim();
  const accent = pick('--accent-ink');
  const spark = pick('--spark-lit-fg');
  // 金 / 琥珀 / 米白 / 主题绿 / 深橙：浅色底靠深橙和绿提对比，暗色底靠米白提亮
  const list = ['#D9A441', '#E8A94A', '#F4E3C4', accent || '#3E8E76', spark || '#C85A23'];
  return list;
}

export interface LikeBurstOptions {
  /** 规模系数：1 = 标准；列表里重复点赞可传 0.8 收一点 */
  intensity?: number;
  colors?: string[];
}

/**
 * 点赞粒子（说说 / 日志 / 任何"赞"共用）：
 * 三层账 —— 7 颗带拖尾的主粒子（视觉主角）、一把细火星（铺开面积）、
 * 一小撮慢慢上浮的余韵（留住"暖"）。总数约 35，不铺满屏幕。
 */
export function likeBurst(
  element: HTMLElement | null | undefined,
  options: LikeBurstOptions = {},
): void {
  if (!element) return;
  const intensity = Math.max(0.5, Math.min(1.6, options.intensity ?? 1));
  const colors = options.colors?.length ? options.colors : likeBurstColors();
  // 主粒子用米白/琥珀（像亮起来的火星头），和细火星的青绿形成层次，避免"一锅杂色"
  const emberColors = [colors[2] ?? '#F4E3C4', colors[0], colors[1]];

  // 第一层：主粒子（7 颗，头部小、尾巴长）—— 决定"爆发感"
  // 头别太大，否则会像"金币"；尾巴靠 streak 拉长（260~460px/s × 0.055 ≈ 14~25px）
  burstFromElement(element, {
    count: Math.round(8 * intensity),
    kind: 'burst',
    colors: emberColors,
    speed: [280, 560],
    angle: -Math.PI / 2,
    spread: Math.PI / 1.65,
    gravity: 520,
    drag: 0.958,
    size: [2.4, 3.4],
    life: [0.55, 0.9],
    streak: 0.05,
  });

  // 第二层：细火星（20 颗）—— 决定"面积"，让爆发不集中在一点
  burstFromElement(element, {
    count: Math.round(20 * intensity),
    kind: 'burst',
    colors,
    speed: [190, 470],
    angle: -Math.PI / 2,
    spread: Math.PI / 1.35,
    gravity: 460,
    drag: 0.95,
    size: [1.1, 2.1],
    life: [0.4, 0.7],
    streak: 0.026,
  });

  // 第三层：余韵（慢、向上飘、横向摆动）
  burstFromElement(element, {
    count: Math.round(8 * intensity),
    kind: 'float',
    colors,
    speed: [80, 165],
    angle: -Math.PI / 2,
    spread: Math.PI / 2.4,
    gravity: -30,
    drag: 0.978,
    size: [1, 2],
    life: [1, 1.7],
    streak: 0.03,
  });
}
