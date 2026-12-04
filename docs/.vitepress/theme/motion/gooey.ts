/**
 * Gooey（液态融合）：一组形状靠近时像黏液一样连成一体的效果。
 *
 * 做法是经典的 SVG 滤镜三件套：
 *   feGaussianBlur 把形状糊开 → feColorMatrix 把 alpha 拉成硬边（阈值化）
 *   → feBlend 把原始图形叠回来（保住清晰边缘）。
 *
 * 注意：滤镜会作用在整棵子树，文字一起糊掉，所以只允许套在**纯装饰层**
 * （不含文字的气泡/指示块）上。这里只负责注入与管理一个可复用的
 * `<filter>` 定义，具体容器由调用方保证。
 */

const DEFS_ID = 'perch-motion-defs';

export interface GooeyOptions {
  /** 模糊半径：越大融合越"黏"，默认 7 */
  blur?: number;
  /** 阈值化强度（feColorMatrix 的 alpha 乘数），默认 22 */
  contrast?: number;
}

function ensureDefsHost(): SVGElement {
  let host = document.getElementById(DEFS_ID) as unknown as SVGElement | null;
  if (host) return host;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('id', DEFS_ID);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.style.width = '0';
  svg.style.height = '0';
  svg.style.overflow = 'hidden';
  svg.style.pointerEvents = 'none';
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  svg.appendChild(defs);
  document.body.appendChild(svg);
  return svg;
}

/**
 * 创建（或复用）一个 gooey 滤镜，返回 CSS `filter` 值，如 `url(#perch-gooey)`。
 * 同一个 id 重复调用是幂等的，方便组件反复挂载。
 */
export function ensureGooeyFilter(id = 'perch-gooey', options: GooeyOptions = {}): string {
  if (typeof document === 'undefined' || !document.body) return 'none';
  const blur = options.blur ?? 7;
  const contrast = options.contrast ?? 22;
  const existing = document.getElementById(id);
  if (existing) {
    // 参数变了就整块替换，避免多个 filter 叠在同一个 id 上
    if (
      existing.getAttribute('data-blur') === String(blur) &&
      existing.getAttribute('data-contrast') === String(contrast)
    ) {
      return `url(#${id})`;
    }
    existing.remove();
  }

  const svg = ensureDefsHost();
  const defs = svg.querySelector('defs') ?? svg;
  const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
  filter.setAttribute('id', id);
  filter.setAttribute('data-blur', String(blur));
  filter.setAttribute('data-contrast', String(contrast));
  filter.setAttribute('x', '-30%');
  filter.setAttribute('y', '-30%');
  filter.setAttribute('width', '160%');
  filter.setAttribute('height', '160%');
  filter.setAttribute('color-interpolation-filters', 'sRGB');

  const blurNode = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur');
  blurNode.setAttribute('in', 'SourceGraphic');
  blurNode.setAttribute('stdDeviation', String(blur));
  blurNode.setAttribute('result', 'blur');

  const matrix = document.createElementNS('http://www.w3.org/2000/svg', 'feColorMatrix');
  matrix.setAttribute('in', 'blur');
  matrix.setAttribute('mode', 'matrix');
  matrix.setAttribute(
    'values',
    `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${contrast} ${-contrast * 0.42}`,
  );
  matrix.setAttribute('result', 'goo');

  const blend = document.createElementNS('http://www.w3.org/2000/svg', 'feBlend');
  blend.setAttribute('in', 'SourceGraphic');
  blend.setAttribute('in2', 'goo');
  blend.setAttribute('mode', 'normal');

  filter.append(blurNode, matrix, blend);
  defs.appendChild(filter);
  return `url(#${id})`;
}

/** 移除滤镜（组件卸载且无人再用时调用） */
export function removeGooeyFilter(id = 'perch-gooey'): void {
  document.getElementById(id)?.remove();
}

/** 把滤镜挂到容器上，返回清理函数 */
export function applyGooey(target: HTMLElement | null, id = 'perch-gooey', options?: GooeyOptions): () => void {
  if (!target) return () => {};
  const value = ensureGooeyFilter(id, options);
  target.style.filter = value;
  return () => {
    target.style.removeProperty('filter');
  };
}
