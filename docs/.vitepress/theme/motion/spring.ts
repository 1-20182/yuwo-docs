/**
 * 弹簧内核（零依赖）。从登录页的 `identityMotion.ts` 提升为全站基础设施。
 *
 * 为什么用阻尼谐振子而不是 CSS cubic-bezier：
 * cubic-bezier 只能描述「起点 → 终点」的单调/单次越界曲线，表达不了「质量 / 阻尼 /
 * 超调回弹」的组合。这里对 m·x'' = -k(x-1) - c·x' 做数值积分，得到真实弹簧位移序列，
 * 再编译成原生 WAAPI 关键帧 —— 浏览器负责插值与合成，主线程不背每帧 JS 的开销。
 *
 * 所有导出的关键帧只写 transform / opacity（个别场景写 clip-path / filter），
 * 绝不写 top/left/width，避免引发布局抖动。
 */

import { clamp01 } from './easing';
import { motionAllowed } from './env';

export interface SpringSpec {
  /** 刚度：越大越"紧"，回到目标越快 */
  stiffness: number;
  /** 阻尼：越小回弹越明显 */
  damping: number;
  /** 质量：越大越"重"，起步越慢 */
  mass?: number;
}

/**
 * 全站弹簧预设。命名按「物理性格」而不是用途，方便复用：
 * settle 收得稳、enter 带一点活气、drift 慢半拍、pointer 跟手、glow 拖尾。
 */
export const SPRING = {
  /** 卡片本体：几乎不回弹，落地稳 */
  settle: { stiffness: 210, damping: 26, mass: 1 },
  /** 文案 / 字段 / 按钮交错入场：轻微超调，显得"活" */
  enter: { stiffness: 260, damping: 22, mass: 1 },
  /** 背景层：慢半拍、明显阻尼（背景比内容慢） */
  drift: { stiffness: 110, damping: 24, mass: 1 },
  /** 指针倾斜：跟手但不抖 */
  pointer: { stiffness: 170, damping: 18, mass: 1 },
  /** 光斑：更慢，形成拖尾和惯性 */
  glow: { stiffness: 85, damping: 15, mass: 1 },
  /** 指示条 / 胶囊滑移：带一点超调，读数上是"弹过去" */
  indicator: { stiffness: 300, damping: 27, mass: 1 },
  /** 弹窗入场：略重，撑开有分量 */
  modal: { stiffness: 230, damping: 25, mass: 1 },
  /**
   * 确认 / 危险操作：质量更大、零超调，起手慢 40ms。
   * 这类弹窗要「压得住」，不能弹得像贴纸；所以宁可少一点活气。
   * 实测：0 超调，50% 行程 150ms（modal 约 92ms），总落定 ~700ms。
   */
  solemn: { stiffness: 160, damping: 26, mass: 1.2 },
  /**
   * 退场：不做回弹（反向的弹簧观感会像「手滑」），只求收干净。
   * 与 EASE 搭配使用，见 overlays/overlayMotion.ts 的 exit 分支。
   */
  exit: { stiffness: 560, damping: 44, mass: 1 },
  /** 大区块（整页）位移：重且长 */
  page: { stiffness: 130, damping: 24, mass: 1 },
  /** 圆形遮罩半径：起手快、收尾稳（半径超调看不见，所以只求"撑开得利落"） */
  iris: { stiffness: 240, damping: 28, mass: 1 },
  /** 微交互按压：极短、几乎无回弹 */
  press: { stiffness: 520, damping: 34, mass: 1 },
} satisfies Record<string, SpringSpec>;

/** 登录页沿用的别名，保持既有引用可读 */
export const IDENTITY_SPRING = SPRING;

/** 数值积分步长：240Hz 足够稳定，不会因为 120Hz 屏而发散 */
const INTEGRATION_STEP = 1 / 240;
/** 关键帧采样率，与常见 60Hz 屏对齐 */
const FRAME_RATE = 60;

export interface SpringSamplesOptions {
  /** 最长积分时长，超过则强制截断并补 1 */
  maxSeconds?: number;
  /** 采样率，默认 60（屏幕帧率），粒子/装饰层可降到 30 省关键帧 */
  frameRate?: number;
}

/**
 * 把弹簧参数积分为一条归一化曲线：0 → 1，允许超过 1（超调）。
 * 返回按 frameRate 采样的位置序列，末尾一定精确落在 1 上。
 */
export function springSamples(spec: SpringSpec, options: SpringSamplesOptions | number = {}): number[] {
  const config = typeof options === 'number' ? { maxSeconds: options } : options;
  const maxSeconds = config.maxSeconds ?? 1.1;
  const rate = config.frameRate ?? FRAME_RATE;
  const mass = spec.mass ?? 1;
  const samples: number[] = [0];
  let value = 0;
  let velocity = 0;
  let elapsed = 0;
  let nextSampleAt = 1 / rate;
  while (elapsed < maxSeconds) {
    const acceleration = (-spec.stiffness * (value - 1) - spec.damping * velocity) / mass;
    velocity += acceleration * INTEGRATION_STEP;
    value += velocity * INTEGRATION_STEP;
    elapsed += INTEGRATION_STEP;
    if (elapsed + 1e-9 >= nextSampleAt) {
      samples.push(value);
      nextSampleAt += 1 / rate;
    }
    if (Math.abs(value - 1) < 0.0012 && Math.abs(velocity) < 0.012) break;
  }
  samples.push(1);
  return samples;
}

/** 弹簧落定所需的毫秒数（用于兜底定时器、交错节奏） */
export function springDurationMs(spec: SpringSpec, options?: SpringSamplesOptions): number {
  const samples = springSamples(spec, options);
  const rate = typeof options === 'number' ? FRAME_RATE : options?.frameRate ?? FRAME_RATE;
  return Math.round(((samples.length - 1) / rate) * 1000);
}

/** 把弹簧曲线编译成 WAAPI 关键帧；`build` 负责把进度映射成 transform / opacity */
export function springFrames(
  spec: SpringSpec,
  build: (progress: number) => Keyframe,
  options?: SpringSamplesOptions,
): Keyframe[] {
  const samples = springSamples(spec, options);
  const lastIndex = Math.max(1, samples.length - 1);
  return samples.map((value, index) => ({
    ...build(value),
    offset: index / lastIndex,
    easing: 'linear',
  }));
}

/** 降级用：一次短促淡入（reduce-motion 下唯一允许的动效） */
export function fadeFrames(prefix = 'translate3d(0, 0, 0)'): Keyframe[] {
  return [
    { opacity: '0', transform: prefix, offset: 0, easing: 'ease-out' },
    { opacity: '1', transform: prefix, offset: 1 },
  ];
}

/** 入场用：从下方轻微浮起 + 淡入 */
export function riseFrames(distance = 12, scaleFrom = 1): (progress: number) => Keyframe {
  return (progress) => {
    const eased = progress;
    const clamped = clamp01(eased);
    return {
      opacity: String(clamped),
      transform: `translate3d(0, ${(1 - eased) * distance}px, 0) scale(${scaleFrom + (1 - scaleFrom) * eased})`,
    };
  };
}

/** 缩放入场：弹窗、卡片撑开 */
export function popFrames(fromScale = 0.96, lift = 6): (progress: number) => Keyframe {
  return (progress) => {
    const clamped = clamp01(progress);
    return {
      opacity: String(clamped),
      transform: `translate3d(0, ${(1 - progress) * lift}px, 0) scale(${
        fromScale + (1 - fromScale) * progress
      })`,
    };
  };
}

/**
 * 横向滑移入场：整页/整块位移。`distance` 正为从右进入。
 */
export function slideFrames(distance = 34): (progress: number) => Keyframe {
  return (progress) => ({
    opacity: String(clamp01(progress)),
    transform: `translate3d(${(1 - progress) * distance}px, 0, 0)`,
  });
}

export interface SpringPlaybackOptions {
  spec: SpringSpec;
  build: (progress: number) => Keyframe;
  /** 交错延迟，单位毫秒 */
  delay?: number;
  /** 自定义总时长（毫秒）；默认由采样长度决定 */
  duration?: number;
  /** 降级时的关键帧，默认 fadeFrames() */
  fallback?: Keyframe[];
  /** 播放结束的回调 */
  onFinish?: () => void;
}

/**
 * 播放一段弹簧入场动效。
 * `fill: 'both'` 覆盖延迟期，播完立即 cancel —— 关键帧末帧与元素自然样式一致，
 * 所以撤销后不会跳动，也不会残留 will-change / transform 影响 hover。
 */
export function playSpring(element: HTMLElement | null | undefined, options: SpringPlaybackOptions): number {
  if (!element || typeof element.animate !== 'function') return 0;

  if (!motionAllowed()) {
    const fallback = options.fallback ?? fadeFrames();
    try {
      const fade = element.animate(fallback, {
        duration: 1,
        delay: 0,
        fill: 'both',
        easing: 'linear',
      });
      fade.addEventListener('finish', () => {
        try {
          fade.cancel();
        } catch {
          /* 忽略 */
        }
        options.onFinish?.();
      });
    } catch {
      /* 忽略 */
    }
    return 0;
  }

  const frames = springFrames(options.spec, options.build);
  const duration = options.duration ?? Math.max(1, ((frames.length - 1) / FRAME_RATE) * 1000);
  const animation = element.animate(frames, {
    duration,
    delay: Math.max(0, options.delay ?? 0),
    easing: 'linear',
    fill: 'both',
  });
  const settle = () => {
    try {
      animation.cancel();
    } catch {
      /* 元素被卸载时忽略 */
    }
    options.onFinish?.();
  };
  animation.addEventListener('finish', settle);
  animation.addEventListener('cancel', () => {
    element.style.removeProperty('will-change');
  });
  element.style.willChange = 'transform, opacity';
  return duration + (options.delay ?? 0);
}

export interface StaggerOptions extends Omit<SpringPlaybackOptions, 'build' | 'delay'> {
  /** 每项间隔毫秒 */
  step?: number;
  /** 起始延迟 */
  start?: number;
  /** 单个元素的关键帧构造，默认 riseFrames */
  build?: (progress: number) => Keyframe;
}

/**
 * 交错入场：一次排好所有元素的延迟，避免每项各自起定时器。
 * 返回已安排的动画总时长（含尾部），可用于兜底清理。
 */
export function staggerEnter(
  elements: Array<HTMLElement | null | undefined>,
  options: StaggerOptions,
): number {
  const step = options.step ?? 34;
  const start = options.start ?? 0;
  const build = options.build ?? riseFrames(10);
  let total = start;
  elements.forEach((element, index) => {
    if (!element) return;
    const delay = start + index * step;
    const duration = playSpring(element, {
      spec: options.spec,
      build,
      delay,
      fallback: options.fallback,
    });
    total = Math.max(total, delay + duration);
  });
  return total;
}

/** 一个持续积分的一维弹簧，用于需要"惯性"的连续量（倾斜角、光斑位置、滚动进度） */
export interface SpringValue {
  readonly value: number;
  target: number;
  /** 推进一步，返回是否还在动 */
  tick(deltaSeconds: number): boolean;
  snap(next: number): void;
}

export function createSpringValue(spec: SpringSpec, initial = 0): SpringValue {
  const mass = spec.mass ?? 1;
  let value = initial;
  let velocity = 0;
  let target = initial;
  return {
    get value() {
      return value;
    },
    get target() {
      return target;
    },
    set target(next: number) {
      target = next;
    },
    tick(deltaSeconds: number) {
      // 用固定子步长积分，避免低帧率时弹簧"炸开"
      let remaining = Math.min(deltaSeconds, 1 / 20);
      const step = INTEGRATION_STEP;
      while (remaining > 0) {
        const slice = Math.min(step, remaining);
        const acceleration = (-spec.stiffness * (value - target) - spec.damping * velocity) / mass;
        velocity += acceleration * slice;
        value += velocity * slice;
        remaining -= slice;
      }
      return Math.abs(value - target) > 0.0004 || Math.abs(velocity) > 0.004;
    },
    snap(next: number) {
      value = next;
      target = next;
      velocity = 0;
    },
  };
}

/** 强制一次样式提交，确保后续动画的起始值被浏览器读到 */
export function reflow(element: HTMLElement | null | undefined): void {
  if (element) void element.offsetHeight;
}
