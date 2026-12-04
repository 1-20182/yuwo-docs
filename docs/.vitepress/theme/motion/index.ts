/**
 * @perch/motion —— 全站动效的唯一入口。
 *
 * 分层：
 *   env       是否允许动效 / 性能档位
 *   easing    刻度与曲线常量（与 tokens.css 对齐）
 *   spring    弹簧内核（阻尼谐振子 → WAAPI 关键帧）
 *   ticker    共享 rAF 心跳
 *   pointer   指针动效（倾斜 / 光斑 / 磁力）
 *   scroll    滚动驱动（进度 / 视差 / 懒入场）
 *   clip      圆形遮罩转场
 *   particles 轻量粒子（Canvas）
 *   gooey     SVG 液态融合滤镜
 *   feedback  按压 / 弹跳 / 心形回弹 / 光晕 / 波纹 / 呼吸 / 高度展开等微交互
 *   flip      共享元素（FLIP）与详情面板撑开
 *
 * 约定：任何组件都不直接 import 子文件之外的东西，一律从这里取，
 * 这样将来换实现只需改这层。
 */

export {
  motionAllowed,
  prefersReducedMotion,
  watchMotionPreference,
  motionTier,
  watchMotionTier,
  reportFrameRate,
} from './env';

export {
  DURATION,
  EASE,
  clamp,
  clamp01,
  lerp,
  normalize,
  easeOutCubic,
  easeOutQuint,
  decay,
  breathe,
} from './easing';

export {
  SPRING,
  IDENTITY_SPRING,
  springSamples,
  springFrames,
  springDurationMs,
  playSpring,
  staggerEnter,
  fadeFrames,
  riseFrames,
  popFrames,
  slideFrames,
  createSpringValue,
  reflow,
  type SpringSpec,
  type SpringValue,
  type SpringSamplesOptions,
  type SpringPlaybackOptions,
  type StaggerOptions,
} from './spring';

export { addFrameTask, frameTaskCount } from './ticker';

export {
  usePointerTilt,
  useMagnetic,
  useSpotlight,
  attachPointerTilt,
  attachMagnetic,
  attachSpotlight,
  type PointerTiltOptions,
  type MagneticOptions,
  type SpotlightOptions,
} from './pointer';

export { vMagnetic, vTilt, vSpotlight, vReveal, type RevealDirectiveOptions } from './directives';

export {
  observeContainerScroll,
  useContainerScrollProgress,
  useParallax,
  useReveal,
  revealChildren,
  type ScrollMetrics,
  type ParallaxOptions,
  type RevealOptions,
  type ScrollSpringReturn,
} from './scroll';

export {
  originOfElement,
  originOfPointer,
  coverRadius,
  playCircleReveal,
  playCircleCollapse,
  type CircleOrigin,
  type CircleRevealOptions,
} from './clip';

export {
  burstParticles,
  burstFromElement,
  preloadParticles,
  particleStats,
  clearParticles,
  refreshParticlePalette,
  type ParticleKind,
  type ParticleBurstOptions,
} from './particles';

export { ensureGooeyFilter, removeGooeyFilter, applyGooey, type GooeyOptions } from './gooey';

export {
  pressFeedback,
  bouncePop,
  heartPop,
  playRadialGlow,
  keyframesOf,
  playRipple,
  springBreath,
  springHeight,
  themeBurstColors,
  likeBurstColors,
  likeBurst,
  type RippleOptions,
  type BreathOptions,
  type GlowOptions,
  type LikeBurstOptions,
} from './feedback';

export { playFlipFrom, rectOf, rectOfSelector, type FlipOptions } from './flip';
