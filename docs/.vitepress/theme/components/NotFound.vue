<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ensureGooeyFilter } from '../motion/gooey'
import { motionTier } from '../motion/env'
import Mascot from './Mascot.vue'

const gooey = ref('none')

onMounted(() => {
  if (motionTier() === 'low') return
  gooey.value = ensureGooeyFilter('yw-gooey', { blur: 6, contrast: 18 })
})
</script>

<template>
  <section class="yw-404">
    <div class="yw-404__art" aria-hidden="true">
      <svg class="yw-fish" viewBox="0 0 260 190" role="presentation">
        <g :style="{ filter: gooey }">
          <path class="yw-fish__tail" d="M74 96 L34 66 Q48 96 34 126 Z" fill="var(--celadon-500)" />
          <circle cx="96" cy="96" r="34" fill="var(--celadon-400)" />
          <circle cx="134" cy="90" r="27" fill="var(--celadon-300)" />
          <circle cx="162" cy="94" r="19" fill="var(--celadon-400)" />
          <path class="yw-fish__fin" d="M112 70 Q132 58 140 72 Q124 76 116 86 Z" fill="var(--celadon-500)" />
        </g>
        <circle cx="168" cy="87" r="3.4" fill="var(--celadon-900)" />
        <circle cx="169.2" cy="86" r="1.1" fill="#fbfcfb" />
        <circle class="yw-bubble yw-bubble--1" cx="196" cy="66" r="4" fill="none" stroke="var(--celadon-400)" />
        <circle class="yw-bubble yw-bubble--2" cx="208" cy="50" r="2.6" fill="none" stroke="var(--celadon-300)" />
        <circle class="yw-bubble yw-bubble--3" cx="186" cy="44" r="2" fill="none" stroke="var(--celadon-400)" />
      </svg>
      <Mascot :size="96" />
    </div>
    <p class="yw-404__code">404</p>
    <h1 class="yw-404__title">这条水路没有鱼</h1>
    <p class="yw-404__desc">页面可能被挪走了，或者链接里多了一个字。</p>
    <div class="yw-404__actions">
      <a class="yw-404__btn" href="/yuwo-docs/">回到首页</a>
      <a class="yw-404__btn yw-404__btn--ghost" href="/yuwo-docs/reference/faq">看看常见问题</a>
    </div>
  </section>
</template>

<style scoped>
.yw-404 {
  max-width: 640px;
  margin: 0 auto;
  padding: 56px 24px 96px;
  text-align: center;
}

.yw-404__art {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 4px;
  margin-bottom: 8px;
}

.yw-fish {
  width: 210px;
  height: auto;
}

.yw-fish__tail {
  transform-box: fill-box;
  transform-origin: right center;
  animation: yw-tail 2.6s ease-in-out infinite;
}

.yw-fish__fin {
  transform-box: fill-box;
  transform-origin: left bottom;
  animation: yw-fin 2.6s ease-in-out infinite;
}

.yw-bubble {
  opacity: 0;
  animation: yw-bubble 3.6s ease-in-out infinite;
}

.yw-bubble--2 {
  animation-delay: 0.7s;
}

.yw-bubble--3 {
  animation-delay: 1.4s;
}

.yw-404__code {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.32em;
  color: var(--vp-c-brand-1);
}

.yw-404__title {
  margin: 8px 0 0;
  font-size: 30px;
  line-height: 1.3;
  color: var(--vp-c-text-1);
}

.yw-404__desc {
  margin: 10px 0 0;
  color: var(--vp-c-text-2);
  font-size: 15px;
}

.yw-404__actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 28px;
  flex-wrap: wrap;
}

.yw-404__btn {
  display: inline-flex;
  align-items: center;
  height: 40px;
  padding: 0 20px;
  border-radius: 8px;
  background: var(--vp-c-brand-1);
  color: #fbfcfb;
  font-size: 14.5px;
  font-weight: 500;
  text-decoration: none;
}

.yw-404__btn--ghost {
  background: transparent;
  color: var(--vp-c-brand-1);
  border: 1px solid var(--vp-c-border);
}

@keyframes yw-tail {
  0%,
  100% {
    transform: rotate(-7deg);
  }
  50% {
    transform: rotate(8deg);
  }
}

@keyframes yw-fin {
  0%,
  100% {
    transform: rotate(0deg);
  }
  50% {
    transform: rotate(8deg);
  }
}

@keyframes yw-bubble {
  0% {
    opacity: 0;
    transform: translateY(6px);
  }
  20% {
    opacity: 0.7;
  }
  75% {
    opacity: 0.35;
  }
  100% {
    opacity: 0;
    transform: translateY(-16px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .yw-fish__tail,
  .yw-fish__fin,
  .yw-bubble {
    animation: none;
  }

  .yw-bubble {
    opacity: 0.5;
  }
}
</style>
