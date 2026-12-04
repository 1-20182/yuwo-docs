/**
 * 文档站动效编排。
 *
 * 只做四类事：
 *  1. 首页 hero 逐行入场 + 极淡视差
 *  2. 侧栏当前项的共享滑块 / 阅读进度 / 顶栏描边
 *  3. 页面切换的 8px 淡入上移（240ms）
 *  4. 图片灯箱的 FLIP 共享元素、搜索框弹簧、复制按钮微反馈
 *
 * 阅读页禁止视差、倾斜、粒子、遮罩转场；这里也没有。
 * 所有弹簧来自 ./motion（从 Perch 电脑端原样拷贝）。
 */

import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vitepress'
import {
  SPRING,
  createSpringValue,
  playSpring,
  riseFrames,
} from './motion/spring'
import {
  motionAllowed,
  motionTier,
  reportFrameRate,
  watchMotionTier,
} from './motion/env'
import { addFrameTask } from './motion/ticker'
import { bouncePop, playRadialGlow } from './motion/feedback'
import { playFlipFrom } from './motion/flip'

const HERO_STAGGER_SPEC = { stiffness: 180, damping: 22, mass: 1 }
const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v)

let cachedMotionAllowed = true

function schedule(fn: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(fn))
}

function animatePageIn(): void {
  const content = document.querySelector<HTMLElement>('.VPDoc .vp-doc')
  if (!content || typeof content.animate !== 'function') return
  if (!motionAllowed()) {
    content.animate([{ opacity: '0' }, { opacity: '1' }], { duration: 1, fill: 'both' })
    return
  }
  const animation = content.animate(
    [
      { opacity: '0', transform: 'translate3d(0, 8px, 0)' },
      { opacity: '1', transform: 'translate3d(0, 0, 0)' },
    ],
    { duration: 240, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' },
  )
  const cleanup = () => {
    try {
      animation.cancel()
    } catch {
      /* 页面已卸载 */
    }
  }
  animation.addEventListener('finish', cleanup)
}

function animateHero(): void {
  const hero = document.querySelector<HTMLElement>('.VPHero')
  if (!hero) return
  const lines = [
    hero.querySelector<HTMLElement>('.name'),
    hero.querySelector<HTMLElement>('.text'),
    hero.querySelector<HTMLElement>('.tagline'),
    hero.querySelector<HTMLElement>('.actions'),
  ].filter(Boolean) as HTMLElement[]
  lines.forEach((line, index) => {
    playSpring(line, {
      spec: HERO_STAGGER_SPEC,
      build: riseFrames(14),
      delay: index * 55,
    })
  })
}

function measureFrameRate(): void {
  if (!motionAllowed() || typeof requestAnimationFrame !== 'function') return
  // 等首屏资源与入场动画落定再测，否则会把“加载中”误判成弱机器
  window.setTimeout(() => {
    if (document.visibilityState !== 'visible') return
    const started = performance.now()
    let frames = 0
    const tick = (now: number) => {
      frames += 1
      if (now - started >= 1000) {
        reportFrameRate((frames * 1000) / (now - started))
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, 1400)
}

export function useCine(): void {
  const route = useRoute()
  const cleanups: Array<() => void> = []
  let pageCleanup: (() => void) | null = null
  let lightboxClose: (() => void) | null = null
  let measureSlider: (() => void) | null = null

  onMounted(() => {
    cachedMotionAllowed = motionAllowed()
    cleanups.push(watchMotionPreference())
    setUpScrollChrome(cleanups)
    const slider = createSidebarSlider()
    measureSlider = slider.measure
    cleanups.push(slider.cleanup)
    setUpCopies(cleanups)
    setUpSearchSpring(cleanups)
    setUpLightbox(cleanups, () => lightboxClose, (fn) => (lightboxClose = fn))
    const stopTier = watchMotionTier((tier) => {
      document.documentElement.classList.toggle('motion-low', tier === 'low')
    })
    cleanups.push(stopTier)
    if (motionTier() === 'low') document.documentElement.classList.add('motion-low')

    const run = () => {
      pageCleanup?.()
      pageCleanup = setUpPage()
      measureSlider?.()
      ;(window as unknown as { __ywRemeasure?: () => void }).__ywRemeasure?.()
    }
    schedule(run)
    const stopRoute = watch(() => route.path, () => schedule(run))
    cleanups.push(stopRoute)
    cleanups.push(() => pageCleanup?.())
    cleanups.push(() => lightboxClose?.())
    measureFrameRate()
  })

  onBeforeUnmount(() => {
    for (const fn of cleanups) {
      try {
        fn()
      } catch {
        /* 忽略 */
      }
    }
    cleanups.length = 0
  })
}

function watchMotionPreference(): () => void {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  const onChange = () => {
    cachedMotionAllowed = !mq.matches
  }
  mq.addEventListener?.('change', onChange)
  cachedMotionAllowed = !mq.matches
  return () => mq.removeEventListener?.('change', onChange)
}

/* -------------------------------------------------------------------------
 * 滚动相关：阅读进度、顶栏描边、hero 视差
 * ------------------------------------------------------------------------- */
function setUpScrollChrome(cleanups: Array<() => void>): void {
  const progress = document.createElement('div')
  progress.className = 'yw-progress'
  progress.setAttribute('aria-hidden', 'true')
  document.body.appendChild(progress)
  cleanups.push(() => progress.remove())

  const topbar = document.querySelector<HTMLElement>('.VPNavBar')
  let docTop = 0
  let docHeight = 1
  let hasDoc = false

  const measureDoc = () => {
    const doc = document.querySelector<HTMLElement>('.VPDoc .content-container')
    hasDoc = Boolean(doc)
    if (!doc) {
      docTop = 0
      docHeight = 1
      return
    }
    const rect = doc.getBoundingClientRect()
    docTop = rect.top + window.scrollY
    docHeight = Math.max(1, doc.scrollHeight)
  }

  let ticking = false

  const frame = () => {
    ticking = false
    const y = window.scrollY
    if (hasDoc) {
      const viewport = window.innerHeight
      const denom = Math.max(1, docHeight - viewport * 0.55)
      const value = clamp((y - docTop + viewport * 0.15) / denom, 0, 1)
      progress.style.transform = `scaleX(${value.toFixed(4)})`
      progress.classList.add('is-on')
    } else {
      progress.classList.remove('is-on')
    }
    topbar?.classList.toggle('is-scrolled', y > 56)
  }

  const onScroll = () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(frame)
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  const onResize = () => {
    measureDoc()
    onScroll()
  }
  window.addEventListener('resize', onResize, { passive: true })
  measureDoc()
  onScroll()

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measureDoc()) : null
  const docEl = document.querySelector('.VPDoc')
  if (ro && docEl) ro.observe(docEl)

  cleanups.push(() => {
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    ro?.disconnect()
  })

  ;(window as unknown as { __ywRemeasure?: () => void }).__ywRemeasure = () => {
    measureDoc()
    onScroll()
  }
}

/* -------------------------------------------------------------------------
 * 侧栏滑块 + 页面切换
 * ------------------------------------------------------------------------- */
function setUpPage(): () => void {
  const extra: Array<() => void> = []
  animatePageIn()
  if (routeIsHome()) {
    animateHero()
    extra.push(setUpHeroParallax())
  }
  return () => {
    for (const fn of extra) {
      try {
        fn()
      } catch {
        /* 忽略 */
      }
    }
  }
}

function routeIsHome(): boolean {
  const path = window.location.pathname
  return path.endsWith('/yuwo-docs/') || path.endsWith('/yuwo-docs/index.html') || path === '/'
}

function createSidebarSlider(): { cleanup: () => void; measure: () => void } {
  let disposed = false
  let slider: HTMLElement | null = null
  let nav: HTMLElement | null = null
  let task: { wake: () => void; stop: () => void } | null = null
  let removeListeners: (() => void) | null = null
  let measureFn: (() => void) | null = null
  let observer: MutationObserver | null = null

  const boot = () => {
    if (disposed) return
    nav = document.querySelector<HTMLElement>('#VPSidebarNav')
    if (!nav) {
      requestAnimationFrame(boot)
      return
    }
    observer?.disconnect()
    observer = null
    slider = nav.querySelector<HTMLElement>('.yw-side-slider')
    if (!slider) {
      slider = document.createElement('div')
      slider.className = 'yw-side-slider'
      slider.setAttribute('aria-hidden', 'true')
      nav.appendChild(slider)
    }
    const spring = createSpringValue(SPRING.indicator)
    let hasActive = false

    const paint = () => {
      if (!slider) return
      slider.style.transform = `translate3d(0, ${spring.value.toFixed(2)}px, 0)`
      slider.classList.toggle('is-on', hasActive && motionAllowed())
    }

    task = addFrameTask(() => {
      const moving = spring.tick(1 / 60)
      paint()
      return moving
    })

    const measure = () => {
      if (!slider || !nav) return
      const active = nav.querySelector<HTMLElement>(
        '.VPSidebarItem.is-active > .item > .link, .VPSidebarItem.is-active .link',
      )
      const navRect = nav.getBoundingClientRect()
      if (!active) {
        hasActive = false
        slider.classList.remove('is-on')
        return
      }
      const rect = active.getBoundingClientRect()
      const height = Math.max(24, rect.height)
      slider.style.height = `${height.toFixed(1)}px`
      spring.target = rect.top - navRect.top
      hasActive = true
      task?.wake()
    }

    measureFn = measure

    const onResize = () => measure()
    window.addEventListener('resize', onResize, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null
    ro?.observe(nav)
    measure()
    // 首屏时 VitePress 可能还没标 is-active，补两次
    requestAnimationFrame(measure)
    window.setTimeout(measure, 300)
    window.setTimeout(measure, 1200)
    window.setTimeout(measure, 2000)
    removeListeners = () => {
      window.removeEventListener('resize', onResize)
      ro?.disconnect()
    }
  }

  observer = new MutationObserver(() => boot())
  observer.observe(document.body, { childList: true, subtree: true })
  requestAnimationFrame(boot)

  return {
    measure: () => measureFn?.(),
    cleanup: () => {
      disposed = true
      observer?.disconnect()
      task?.stop()
      removeListeners?.()
      slider?.remove()
    },
  }
}

/* -------------------------------------------------------------------------
 * Hero 视差：滚动 0.12× + 鼠标微偏移，位移限幅 ±24px，只写 transform
 * ------------------------------------------------------------------------- */
function setUpHeroParallax(): () => void {
  if (!motionAllowed() || motionTier() === 'low') return () => {}
  const layer = document.querySelector<HTMLElement>('.yw-hero-ripple')
  if (!layer) return () => {}

  const x = createSpringValue(SPRING.drift)
  const y = createSpringValue(SPRING.drift)
  let pointerX = 0
  let pointerY = 0
  let scrollY = 0
  let pointerInside = false

  const paint = () => {
    const px = clamp(x.value, -24, 24)
    const py = clamp(y.value, -24, 24)
    layer.style.setProperty('--hero-x', `${px.toFixed(2)}px`)
    layer.style.setProperty('--hero-y', `${py.toFixed(2)}px`)
  }

  const task = addFrameTask(() => {
    const moving = [x.tick(1 / 60), y.tick(1 / 60)]
    paint()
    return moving.includes(true)
  })

  const apply = () => {
    x.target = pointerInside ? pointerX : 0
    y.target = clamp(scrollY * 0.12, -24, 24) + (pointerInside ? pointerY : 0)
    task.wake()
  }

  const onScroll = () => {
    scrollY = window.scrollY
    apply()
  }

  const hero = layer.parentElement ?? document.body
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    const rect = hero.getBoundingClientRect()
    pointerInside = true
    pointerX = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2 * 8
    pointerY = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2 * 8
    apply()
  }
  const onLeave = () => {
    pointerInside = false
    pointerX = 0
    pointerY = 0
    apply()
  }

  const stopTier = watchMotionTier((tier) => {
    if (tier !== 'low') return
    task.stop()
    layer.style.removeProperty('--hero-x')
    layer.style.removeProperty('--hero-y')
    window.removeEventListener('scroll', onScroll)
    hero.removeEventListener('pointermove', onMove)
    hero.removeEventListener('pointerleave', onLeave)
  })

  window.addEventListener('scroll', onScroll, { passive: true })
  hero.addEventListener('pointermove', onMove, { passive: true })
  hero.addEventListener('pointerleave', onLeave)
  onScroll()

  return () => {
    stopTier()
    task.stop()
    window.removeEventListener('scroll', onScroll)
    hero.removeEventListener('pointermove', onMove)
    hero.removeEventListener('pointerleave', onLeave)
    layer.style.removeProperty('--hero-x')
    layer.style.removeProperty('--hero-y')
  }
}

/* -------------------------------------------------------------------------
 * 复制按钮：点击 → 对勾弹跳 + 极淡天青光环
 * ------------------------------------------------------------------------- */
function setUpCopies(cleanups: Array<() => void>): void {
  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null
    const button = target?.closest<HTMLElement>('[class*="language-"] > button.copy')
    if (!button) return
    window.setTimeout(() => {
      bouncePop(button, 0.82)
      playRadialGlow(button, { color: 'rgba(123, 196, 196, 0.55)', duration: 220 })
    }, 30)
  }
  document.addEventListener('click', onClick, true)
  cleanups.push(() => document.removeEventListener('click', onClick, true))
}

/* -------------------------------------------------------------------------
 * 搜索框展开：弹簧 0.96 → 1
 * ------------------------------------------------------------------------- */
function setUpSearchSpring(cleanups: Array<() => void>): void {
  let pending = 0
  const pop = () => {
    window.clearTimeout(pending)
    let tries = 0
    const run = () => {
      const shell = document.querySelector<HTMLElement>('.VPLocalSearchBox .shell')
      if (!shell && tries < 24) {
        tries += 1
        pending = window.setTimeout(run, 20)
        return
      }
      if (!shell) return
      playSpring(shell, {
        spec: { stiffness: 260, damping: 26, mass: 1 },
        build: (progress) => ({
          opacity: String(Math.min(1, progress * 1.6)),
          transform: `scale(${(0.96 + 0.04 * progress).toFixed(4)})`,
        }),
      })
    }
    pending = window.setTimeout(run, 40)
  }
  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null
    if (target?.closest('.VPNavBarSearch')) pop()
  }
  const onKey = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') pop()
  }
  document.addEventListener('click', onClick, true)
  document.addEventListener('keydown', onKey)
  cleanups.push(() => {
    window.clearTimeout(pending)
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('keydown', onKey)
  })
}

/* -------------------------------------------------------------------------
 * 图片灯箱：从缩略图位置 FLIP 长到居中
 * ------------------------------------------------------------------------- */
function setUpLightbox(
  cleanups: Array<() => void>,
  getClose: () => (() => void) | null,
  setClose: (fn: (() => void) | null) => void,
): void {
  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null
    if (!target || target.tagName !== 'IMG') return
    if (!target.closest('.yw-figure') || target.closest('.yw-lightbox')) return
    if (getClose()) return
    event.preventDefault()
    const thumb = target as HTMLImageElement
    const src = thumb.currentSrc || thumb.src
    const from = thumb.getBoundingClientRect()
    const naturalW = thumb.naturalWidth || 1200
    const naturalH = thumb.naturalHeight || 800
    const maxW = window.innerWidth * 0.92
    const maxH = window.innerHeight * 0.92
    const scale = Math.min(maxW / naturalW, maxH / naturalH, 1)
    const width = Math.max(120, naturalW * scale)
    const height = Math.max(80, naturalH * scale)

    const overlay = document.createElement('div')
    overlay.className = 'yw-lightbox'
    overlay.setAttribute('role', 'dialog')
    overlay.setAttribute('aria-modal', 'true')
    overlay.setAttribute('aria-label', '图片预览')
    const img = document.createElement('img')
    img.src = src
    img.alt = thumb.alt || ''
    img.style.width = `${width.toFixed(1)}px`
    img.style.height = `${height.toFixed(1)}px`
    overlay.appendChild(img)
    const closeBtn = document.createElement('button')
    closeBtn.className = 'yw-lightbox__close'
    closeBtn.type = 'button'
    closeBtn.setAttribute('aria-label', '关闭预览')
    closeBtn.textContent = '×'
    overlay.appendChild(closeBtn)
    document.body.appendChild(overlay)
    document.documentElement.style.overflow = 'hidden'

    const scrim = overlay.animate([{ opacity: '0' }, { opacity: '1' }], {
      duration: motionAllowed() ? 200 : 1,
      easing: 'ease-out',
      fill: 'both',
    })
    playFlipFrom(img, from, { spec: SPRING.settle, fromOpacity: 0.6 })
    img.focus?.()

    let closed = false
    const close = () => {
      if (closed) return
      closed = true
      scrim.cancel()
      overlay.style.background = 'rgba(10,18,20,0.72)'
      const current = img.getBoundingClientRect()
      const dx = from.left + from.width / 2 - (current.left + current.width / 2)
      const dy = from.top + from.height / 2 - (current.top + current.height / 2)
      const targetScale = Math.max(0.1, from.width / Math.max(1, current.width))
      const fade = overlay.animate([{ opacity: '1' }, { opacity: '0' }], {
        duration: motionAllowed() ? 180 : 1,
        easing: 'ease-out',
        fill: 'both',
      })
      if (motionAllowed()) {
        img.animate(
          [
            { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
            {
              transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${targetScale.toFixed(4)})`,
              opacity: 0.35,
            },
          ],
          { duration: 180, easing: 'cubic-bezier(0.4,0,0.2,1)', fill: 'both' },
        )
      }
      window.setTimeout(() => {
        overlay.remove()
        document.documentElement.style.overflow = ''
      }, motionAllowed() ? 190 : 1)
      document.removeEventListener('keydown', onKey)
      setClose(null)
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay || event.target === closeBtn) close()
    })
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation()
      close()
    })
    setClose(close)
  }

  document.addEventListener('click', onClick)
  cleanups.push(() => {
    document.removeEventListener('click', onClick)
    getClose()?.()
  })
}
