---
layout: home
title: 鱼窝文档
titleTemplate: false
hero:
  name: 鱼窝 · PERCH
  text: 一个可以自己养的 AI 伴侣
  tagline: 本地优先、离线可用、插件可扩展。手机和电脑用六位数字配对，消息与记忆双向同步。
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/install
    - theme: alt
      text: 功能总览
      link: /features/companion
---

<Cards />

## 它长什么样

下面都是真机 / 真桌面壳截图，不是效果图。桌面聊天里那条浅色横条，是 AI 刚写入一条记忆后的提示，带「撤销」。

<div class="yw-shots">
  <Shot name="desktop-chat" ratio="16 / 10" caption="桌面端聊天：AI 回复、记忆写入提示条、输入框工具栏。截自 2026-12-04 的桌面壳。" />
  <Shot name="mobile-chat" ratio="16 / 10" position="top" caption="安卓真机：从电脑同步过来的会话，手机上直接接着聊。截自 Android 16 真机。" />
  <Shot name="memory-atlas" ratio="16 / 10" caption="记忆星图：8 条印象、2 段章节、5 条连线，按分类成星座分布。" />
</div>

## 为什么是鱼窝

<div class="yw-why">
  <div class="yw-why__item">
    <h3>数据在自己手里</h3>
    <p>聊天、记忆、插件状态都落在本机的 SQLite 与本地存储里。模型 Key 由 Rust 侧加密保存，不进 WebView、不进同步快照。断网也能打开、能翻历史、能改记忆。</p>
  </div>
  <div class="yw-why__item">
    <h3>扩展有边界</h3>
    <p>插件只能「往挂载点放东西、在钩子上拦一下、调被授权的能力」，没有第四种方式。高危能力收在开发者模式后面，调用留痕，布局改动可一键恢复。</p>
  </div>
  <div class="yw-why__item">
    <h3>同步不假装是云</h3>
    <p>同一 WiFi 走本机中继，六位数字配对，不出现长串 token。中继在你自己的电脑上，异地使用需要额外方案——文档里如实写明，不把它包装成云服务。</p>
  </div>
</div>

<div class="yw-note">
  这些文档跟着代码走：参数名、上限值、错误码都从仓库里的真实实现里抄，尚未验证的地方会直接标「未验证」。整体完成度见 <a href="/yuwo-docs/reference/status">功能现状表</a>。
</div>
