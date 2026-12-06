<script setup lang="ts">
import { pressFeedback } from '../motion/feedback'

const cards = [
  {
    title: 'AI 伙伴与人设',
    desc: '不是聊天窗口里的一个头像：性格原型、边界、说话方式、第一次见面，都能自己捏。',
    link: '/features/companion',
    label: '了解伙伴系统',
    icon: 'companion',
  },
  {
    title: '记忆与记忆星图',
    desc: '核心事实带历史版本，情节记忆来自真实聊天；记忆预算按 token 水位控制，不会把上下文塞爆。',
    link: '/features/memory',
    label: '看记忆怎么工作',
    icon: 'memory',
  },
  {
    title: '插件系统',
    desc: '17 个界面挂载点、8 个流程钩子、25 项受控能力。改界面、改流程，只能通过插件。',
    link: '/features/plugins',
    label: '插件能力模型',
    icon: 'plugin',
  },
  {
    title: '模型接入',
    desc: 'OpenAI 兼容 / Gemini / Anthropic 三类协议，文本、记忆、视觉、语音四个槽位分开绑。',
    link: '/features/models',
    label: '配置自己的模型',
    icon: 'model',
  },
  {
    title: '多端配对与同步',
    desc: '六位数字配对码，两端一个 serverUrl。服务端消息真相、只存密文、离线补齐、断线自愈。',
    link: '/guide/pairing',
    label: '开始配对',
    icon: 'devices',
  },
  {
    title: '好友与圈子',
    desc: '好友分组、动态、个人空间、圈子频道与语音房都在本地可用；跨设备靠同步快照。',
    link: '/features/circles',
    label: '看看现状',
    icon: 'circle',
  },
]

function onPress(event: PointerEvent): void {
  pressFeedback(event.currentTarget as HTMLElement | null, 0.985)
}
</script>

<template>
  <div class="yw-cards">
    <a
      v-for="(card, index) in cards"
      :key="card.title"
      class="yw-card"
      :href="card.link"
      v-tilt="{ maxTilt: 4 }"
      v-reveal="{ index, step: 60, distance: 12 }"
      @pointerdown="onPress"
    >
      <span class="yw-card__icon" aria-hidden="true">
        <svg v-if="card.icon === 'companion'" viewBox="0 0 24 24">
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3.5 19.5c0-3 2.5-5.4 5.5-5.4s5.5 2.4 5.5 5.4" />
          <path d="M16.5 6.8c1.6.5 2.7 2 2.7 3.8 0 1.3-.6 2.4-1.6 3.1" />
          <path d="M17.8 16.2c1.7.6 2.9 2.1 2.9 3.9" />
        </svg>
        <svg v-else-if="card.icon === 'memory'" viewBox="0 0 24 24">
          <circle cx="6" cy="16" r="1.6" />
          <circle cx="12" cy="7" r="1.6" />
          <circle cx="18.5" cy="14" r="1.6" />
          <circle cx="15.5" cy="19" r="1.3" />
          <path d="M7.1 14.7l3.6-6.1M13.2 8.1l4 4.6M17.6 15.2l-1.4 2.4" />
        </svg>
        <svg v-else-if="card.icon === 'plugin'" viewBox="0 0 24 24">
          <path d="M4 5.5h5.5v2.6a1.9 1.9 0 1 0 3.8 0V5.5H19v5.4h-2.6a1.9 1.9 0 1 0 0 3.8H19v4.8h-5.4v-2.6a1.9 1.9 0 1 0-3.8 0v2.6H4v-4.8h2.6a1.9 1.9 0 1 0 0-3.8H4z" />
        </svg>
        <svg v-else-if="card.icon === 'model'" viewBox="0 0 24 24">
          <rect x="6.5" y="6.5" width="11" height="11" rx="2" />
          <path d="M10 3v3M14 3v3M10 18v3M14 18v3M3 10h3M3 14h3M18 10h3M18 14h3" />
          <circle cx="12" cy="12" r="2.2" />
        </svg>
        <svg v-else-if="card.icon === 'devices'" viewBox="0 0 24 24">
          <rect x="2.8" y="4.5" width="12.4" height="8.6" rx="1.6" />
          <path d="M6.8 17.5h5.4M9.4 13.1v4.4" />
          <rect x="16.4" y="9.5" width="4.8" height="9.6" rx="1.3" />
          <path d="M18.2 17.2h1.2" />
        </svg>
        <svg v-else viewBox="0 0 24 24">
          <circle cx="8.5" cy="8" r="2.6" />
          <circle cx="16.5" cy="9.5" r="2.1" />
          <path d="M3.5 18.5c0-2.6 2.2-4.7 5-4.7s5 2.1 5 4.7" />
          <path d="M15 14.2c2.6-.3 5 1.4 5.5 4.3" />
        </svg>
      </span>
      <h3 class="yw-card__title">{{ card.title }}</h3>
      <p class="yw-card__desc">{{ card.desc }}</p>
      <span class="yw-card__link">{{ card.label }}</span>
    </a>
  </div>
</template>
