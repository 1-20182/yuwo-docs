/**
 * 轻量粒子系统（Canvas 2D，零依赖）。
 *
 * 为什么不用 DOM 节点：
 * 一次点赞爆发 18 个光点，如果每个都是 span + WAAPI，
 * 会插入/销毁一片节点并各自持有合成层；Canvas 只有一个图层、一次绘制。
 *
 * 性能设计（都为了 60fps）：
 * 1. 单张全屏 canvas，DPR 上限 2，尺寸只在 resize 时改；
 * 2. 粒子存对象池，复用不重建；渲染用**预渲染精灵** drawImage，不逐帧画渐变；
 * 3. 空闲时整层 display:none + 停 rAF（共享心跳 ticker），不空转；
 * 4. 同屏粒子数有硬上限（桌面 360 / 移动 160 / 低档位 0），超出直接丢弃新爆发；
 * 5. 只用 source-over 与 alpha，避免每帧切换合成模式。
 *
 * 三种形态：
 * - burst：从一点向外炸开，带重力与阻力，尾速衰减；
 * - float：向上飘，横向用正弦摆动，像被气流带走；
 * - dissolve：原地慢慢散开并淡掉，用于"余韵"。
 */

import { decay } from './easing';
import { motionAllowed, motionTier, reportFrameRate, watchMotionTier } from './env';
import { addFrameTask } from './ticker';

export type ParticleKind = 'burst' | 'float' | 'dissolve';

export interface ParticleBurstOptions {
  /** 爆发原点（视口坐标，px） */
  x: number;
  y: number;
  kind?: ParticleKind;
  /** 粒子数量，默认 18 */
  count?: number;
  /** 调色板；默认取主题强调色 */
  colors?: string[];
  /** 初速度范围（px/s） */
  speed?: [number, number];
  /** 重力（px/s²），float 默认轻微上浮为负 */
  gravity?: number;
  /** 空气阻力（每秒衰减到原来的比例），0.9 起步更像烟 */
  drag?: number;
  /** 尺寸范围（CSS px，会被 DPR 缩放） */
  size?: [number, number];
  /** 寿命（秒），默认 0.7~1.2 */
  life?: [number, number];
  /** 爆发方向（弧度）与张角；不传则整圈 */
  angle?: number;
  spread?: number;
  /** 原点偏移（比如心形图标内部） */
  offsetX?: number;
  offsetY?: number;
  /**
   * 运动拖尾：粒子沿当前速度反方向拉出的尾巴长度系数（秒）。
   * 0（默认）= 关，行为与批 1 完全一致；0.03 在 400px/s 下约 12px 尾巴。
   * 只影响绘制（多一条 round-cap 细线），不改物理与预算。
   */
  streak?: number;
}

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  drag: number;
  size: number;
  grow: number;
  life: number;
  age: number;
  seed: number;
  sway: number;
  swaySpeed: number;
  color: string;
  sprite: CanvasImageSource | null;
  /** 拖尾系数（秒），0 = 不画尾巴 */
  streak: number;
  /** 当前拖尾长度（px），出生时按初速算出，之后缓慢衰减 */
  tail: number;
  kind: ParticleKind;
  alpha: number;
  fadeIn: number;
}

const MAX_DESKTOP = 360;
const MAX_MOBILE = 160;
const SPRITE_SIZE = 32;

/** 主题默认调色板：青瓷主色 + 暖金 + 留白，避免霓虹感 */
const DEFAULT_PALETTE = ['#3E8E76', '#7FB9A6', '#D9A441', '#F2E7D3'];

function readThemePalette(): string[] {
  if (typeof window === 'undefined' || !document.body) return DEFAULT_PALETTE;
  const styles = getComputedStyle(document.documentElement);
  const pick = (name: string) => styles.getPropertyValue(name).trim();
  const accent = pick('--accent-ink') || pick('--accent') || '';
  const amber = pick('--spark-lit-fg') || pick('--id-amber-fg') || '';
  const soft = pick('--accent-edge') || '';
  const palette = [accent, amber, soft, '#F2E7D3'].filter((color) => color.length > 0);
  return palette.length >= 2 ? palette : DEFAULT_PALETTE;
}

function maxParticles(): number {
  if (motionTier() === 'low') return 0;
  if (typeof window === 'undefined') return MAX_DESKTOP;
  return window.matchMedia('(max-width: 720px)').matches ? MAX_MOBILE : MAX_DESKTOP;
}

class ParticleLayer {
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private particles: Particle[] = [];
  private sprites = new Map<string, HTMLCanvasElement>();
  private palette: string[] = DEFAULT_PALETTE;
  private frameCount = 0;
  private frameWindow = 0;
  private fps = 60;
  private task = { wake: () => {}, stop: () => {} };
  private tierOff: (() => void) | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    this.task = addFrameTask(() => this.step());
    this.tierOff = watchMotionTier(() => {
      if (motionTier() === 'low') this.clear(true);
    });
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  private onResize = (): void => {
    if (!this.canvas) return;
    this.resize();
  };

  private ensureCanvas(): CanvasRenderingContext2D | null {
    if (this.context) return this.context;
    if (typeof document === 'undefined' || !document.body) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'motion-particle-layer';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: true, desynchronized: true });
    this.palette = readThemePalette();
    this.resize();
    return this.context;
  }

  private resize(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = Math.round(this.width * this.dpr);
    canvas.height = Math.round(this.height * this.dpr);
    canvas.style.width = `${this.width}px`;
    canvas.style.height = `${this.height}px`;
    const ctx = this.context;
    if (ctx) ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private sprite(color: string): HTMLCanvasElement {
    const cached = this.sprites.get(color);
    if (cached) return cached;
    const sprite = document.createElement('canvas');
    sprite.width = SPRITE_SIZE;
    sprite.height = SPRITE_SIZE;
    const ctx = sprite.getContext('2d');
    if (ctx) {
      const half = SPRITE_SIZE / 2;
      const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.55, color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(half, half, half, 0, Math.PI * 2);
      ctx.fill();
    }
    this.sprites.set(color, sprite);
    return sprite;
  }

  private acquire(): Particle {
    for (const particle of this.particles) {
      if (!particle.alive) return particle;
    }
    const created: Particle = {
      alive: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ax: 0,
      ay: 0,
      drag: 0.9,
      size: 3,
      grow: 0,
      life: 1,
      age: 0,
      seed: 0,
      sway: 0,
      swaySpeed: 0,
      color: '',
      sprite: null,
      streak: 0,
      tail: 0,
      kind: 'burst',
      alpha: 1,
      fadeIn: 0.08,
    };
    this.particles.push(created);
    return created;
  }

  emit(options: ParticleBurstOptions): void {
    if (!motionAllowed() || maxParticles() === 0) return;
    const ctx = this.ensureCanvas();
    if (!ctx) return;

    const kind = options.kind ?? 'burst';
    const count = options.count ?? 18;
    const colors = options.colors?.length ? options.colors : this.palette;
    const speed: [number, number] =
      options.speed ?? (kind === 'burst' ? [90, 240] : kind === 'float' ? [10, 34] : [4, 16]);
    const size: [number, number] = options.size ?? (kind === 'burst' ? [1.6, 3.6] : [1.4, 3]);
    const life: [number, number] = options.life ?? (kind === 'burst' ? [0.55, 0.95] : [1.1, 2.1]);
    const originX = options.x + (options.offsetX ?? 0);
    const originY = options.y + (options.offsetY ?? 0);

    const budget = maxParticles() - this.particles.filter((item) => item.alive).length;
    if (budget <= 0) return;
    const actual = Math.min(count, budget);

    for (let index = 0; index < actual; index += 1) {
      const particle = this.acquire();
      const angle =
        options.angle === undefined
          ? Math.random() * Math.PI * 2
          : options.angle + (Math.random() - 0.5) * (options.spread ?? Math.PI / 2);
      const velocity = speed[0] + Math.random() * (speed[1] - speed[0]);
      const color = colors[index % colors.length];
      particle.alive = true;
      particle.kind = kind;
      particle.color = color;
      particle.sprite = this.sprite(color);
      particle.streak = options.streak ?? 0;
      particle.tail = particle.streak > 0 ? Math.min(30, velocity * particle.streak) : 0;
      particle.x = originX + (Math.random() - 0.5) * 6;
      particle.y = originY + (Math.random() - 0.5) * 6;
      particle.vx = Math.cos(angle) * velocity * (kind === 'dissolve' ? 0.35 : 1);
      particle.vy =
        Math.sin(angle) * velocity * (kind === 'dissolve' ? 0.35 : 1) +
        (kind === 'float' ? -12 - Math.random() * 16 : 0);
      particle.ax = 0;
      particle.ay = options.gravity ?? (kind === 'float' ? -8 : 260);
      particle.drag = options.drag ?? (kind === 'burst' ? 0.86 : 0.94);
      particle.size = size[0] + Math.random() * (size[1] - size[0]);
      particle.grow = kind === 'dissolve' ? 0.9 : -0.35;
      particle.life = life[0] + Math.random() * (life[1] - life[0]);
      particle.age = 0;
      particle.seed = Math.random() * Math.PI * 2;
      particle.sway = kind === 'float' ? 6 + Math.random() * 12 : 0;
      particle.swaySpeed = 1.1 + Math.random() * 1.6;
      particle.alpha = 1;
      particle.fadeIn = 0.05 + Math.random() * 0.06;
    }

    if (this.canvas) this.canvas.style.display = 'block';
    this.task.wake();
  }

  clear(hideLayer = false): void {
    for (const particle of this.particles) particle.alive = false;
    const ctx = this.context;
    if (ctx) ctx.clearRect(0, 0, this.width, this.height);
    if (hideLayer && this.canvas) this.canvas.style.display = 'none';
  }

  private step(): boolean {
    const ctx = this.context;
    if (!ctx) return false;
    const now = performance.now();
    const delta = this.lastTimestamp ? Math.min((now - this.lastTimestamp) / 1000, 0.05) : 1 / 60;
    this.lastTimestamp = now;

    // 帧率采样：每 1s 结一次账，低于 50fps 直接让全站降档
    this.frameCount += 1;
    this.frameWindow += delta;
    if (this.frameWindow >= 1) {
      this.fps = this.frameCount / this.frameWindow;
      reportFrameRate(this.fps);
      this.frameCount = 0;
      this.frameWindow = 0;
    }

    ctx.clearRect(0, 0, this.width, this.height);
    ctx.lineCap = 'round';
    let alive = 0;

    for (const particle of this.particles) {
      if (!particle.alive) continue;
      particle.age += delta;
      if (particle.age >= particle.life) {
        particle.alive = false;
        continue;
      }
      alive += 1;

      const t = particle.age / particle.life;
      // 阻力按指数衰减，不做逐帧乘法（帧率无关）
      const damping = Math.pow(particle.drag, delta * 60);
      particle.vx = particle.vx * damping + particle.ax * delta;
      particle.vy = particle.vy * damping + particle.ay * delta;
      const swayX =
        particle.kind === 'float'
          ? Math.sin(particle.seed + particle.age * particle.swaySpeed) * particle.sway * delta
          : 0;
      particle.x += (particle.vx + swayX) * delta;
      particle.y += particle.vy * delta;

      const size = Math.max(0.4, particle.size + particle.grow * particle.age);
      const fadeOut = particle.kind === 'dissolve' ? 1 - t : decay(Math.max(0, t - 0.55), 0.18);
      const fadeIn = Math.min(1, particle.age / particle.fadeIn);
      const alpha = Math.max(0, Math.min(1, fadeOut * fadeIn));
      if (alpha <= 0.01) continue;

      ctx.globalAlpha = alpha * 0.92;

      // 拖尾：沿当前速度反方向补一段细线。长度在出生时按初速定好，
      // 之后每秒衰减到约 12%，所以减速时尾巴跟着收，不会一直拖一条长线。
      if (particle.tail > 1) {
        const speed = Math.hypot(particle.vx, particle.vy) || 1;
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = Math.max(1, size * 0.8);
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(
          particle.x - (particle.vx / speed) * particle.tail,
          particle.y - (particle.vy / speed) * particle.tail,
        );
        ctx.stroke();
        particle.tail *= Math.pow(0.965, delta * 60);
      }

      const sprite = particle.sprite;
      if (sprite) {
        const extent = size * 3.2;
        ctx.drawImage(sprite, particle.x - extent / 2, particle.y - extent / 2, extent, extent);
      }
    }

    ctx.globalAlpha = 1;
    if (alive === 0) {
      ctx.clearRect(0, 0, this.width, this.height);
      if (this.canvas) this.canvas.style.display = 'none';
      this.lastTimestamp = 0;
      return false;
    }
    return true;
  }

  private lastTimestamp = 0;

  stats(): { fps: number; active: number } {
    return { fps: this.fps, active: this.particles.filter((item) => item.alive).length };
  }

  refreshPalette(): void {
    this.palette = readThemePalette();
    this.sprites.clear();
  }

  dispose(): void {
    this.tierOff?.();
    this.task.stop();
    if (typeof window !== 'undefined') window.removeEventListener('resize', this.onResize);
    this.canvas?.remove();
    this.canvas = null;
    this.context = null;
    this.particles = [];
  }
}

let layer: ParticleLayer | null = null;

function shared(): ParticleLayer {
  if (!layer) layer = new ParticleLayer();
  return layer;
}

/** 在视口坐标处爆一组粒子 */
export function burstParticles(options: ParticleBurstOptions): void {
  shared().emit(options);
}

/**
 * 从某个元素的位置爆发（取元素中心，可加偏移）。
 * 点赞按钮用的就是这个：心形中心 → 向上散开。
 */
export function burstFromElement(
  element: HTMLElement | null | undefined,
  options: Omit<ParticleBurstOptions, 'x' | 'y'> & { anchorX?: number; anchorY?: number } = {},
): void {
  if (!element) return;
  const rect = element.getBoundingClientRect();
  if (!rect.width && !rect.height) return;
  const { anchorX, anchorY, ...rest } = options;
  shared().emit({
    ...rest,
    x: rect.left + (anchorX ?? rect.width / 2),
    y: rect.top + (anchorY ?? rect.height / 2),
  });
}

/** 预热：首次点赞前把 canvas 和精灵准备好，避免第一次点下去掉帧 */
export function preloadParticles(): void {
  if (!motionAllowed()) return;
  const instance = shared();
  instance.refreshPalette();
}

/** 只读运行数据：帧率、同屏粒子数（性能面板 / 验收用） */
export function particleStats(): { fps: number; active: number } {
  return layer ? layer.stats() : { fps: 0, active: 0 };
}

export function clearParticles(): void {
  layer?.clear(true);
}

/** 主题切换后刷新精灵缓存（颜色变了） */
export function refreshParticlePalette(): void {
  layer?.refreshPalette();
}
