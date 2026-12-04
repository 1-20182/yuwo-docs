<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'

const props = defineProps<{ size?: number }>()

const root = ref<HTMLElement | null>(null)
const playing = ref(false)
const animated = withBase('/anim/loading.webp')
const poster = withBase('/anim/loading-poster.webp')
let observer: IntersectionObserver | null = null
let stopReduced: (() => void) | null = null

onMounted(() => {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  const applyReduced = () => {
    if (mq.matches) playing.value = false
  }
  mq.addEventListener?.('change', applyReduced)
  stopReduced = () => mq.removeEventListener?.('change', applyReduced)
  if (mq.matches) return

  if (!root.value || typeof IntersectionObserver === 'undefined') {
    playing.value = true
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.some((entry) => entry.isIntersecting)
      playing.value = visible
    },
    { threshold: 0.12 },
  )
  observer.observe(root.value)
  // 首屏：等布局稳定后判断一次，避免等滚动才启动
  const checkVisible = () => {
    const rect = root.value?.getBoundingClientRect()
    if (rect && rect.width > 0 && rect.top < window.innerHeight && rect.bottom > 0) {
      playing.value = true
    }
  }
  requestAnimationFrame(() => requestAnimationFrame(checkVisible))
  window.setTimeout(checkVisible, 350)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  stopReduced?.()
  stopReduced = null
})
</script>

<template>
  <span
    ref="root"
    class="yw-mascot"
    :style="props.size ? { width: `${props.size}px` } : undefined"
    aria-hidden="true"
  >
    <img :src="playing ? animated : poster" alt="" decoding="async" />
  </span>
</template>
