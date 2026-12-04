<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'

const props = defineProps<{
  /** public/shots 下的文件名（不含扩展名） */
  name: string
  /** 图片下方真实说明，不要写「示意图」 */
  caption?: string
  alt?: string
  /** 可选：固定画幅（如 "16 / 10"），超出部分裁切，用来对齐网格 */
  ratio?: string
  /** 裁切时的对齐位置，默认 center */
  position?: string
  /** 竖屏手机截图：限制最大宽度，避免占满整页 */
  narrow?: boolean
}>()

const src = withBase(`/shots/${props.name}.webp`)
const alt = props.alt || props.caption || props.name
const style = computed(() =>
  props.ratio
    ? { aspectRatio: props.ratio, objectFit: 'cover' as const, objectPosition: props.position || 'center' }
    : undefined,
)
</script>

<template>
  <figure class="yw-figure" :class="{ 'yw-figure--narrow': narrow }">
    <img :src="src" :alt="alt" :style="style" decoding="async" />
    <figcaption v-if="caption">{{ caption }}</figcaption>
  </figure>
</template>
