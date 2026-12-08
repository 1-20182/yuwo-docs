---
layout: home
title: 鱼窝文档
titleTemplate: false
hero:
  name: 鱼窝
  text: 一个可以自己养的 AI 伴侣
  tagline: 它会记得你说过的事，记得你们聊到哪儿；换手机、换电脑，还是同一个它。
  actions:
    - theme: brand
      text: 下载（Windows / Android）
      link: https://github.com/1-20182/fish-tank/releases/tag/v0.2.0
    - theme: alt
      text: 三步就能开始
      link: '#三步就能开始'
---

<div class="yw-version">当前版本：<strong>v0.2.0</strong>（2026-12-06）· <a href="https://github.com/1-20182/fish-tank/releases/tag/v0.2.0">下载安装包</a> ｜ 主干已合入 <strong>v0.3.0</strong> 群聊 / 鱼窝号 / 好友功能（正式包待发布）</div>

<Cards />

## 三步就能开始

<div class="yw-why">
  <div class="yw-why__item">
    <h3>1 · 装</h3>
    <p>Windows 双击安装包，安卓装 APK。不用注册，不用连账号体系，装完就能用。</p>
  </div>
  <div class="yw-why__item">
    <h3>2 · 填一个模型 Key</h3>
    <p>设置 → 模型，填你自己申请的密钥（OpenAI、DeepSeek、本地 Ollama 都行）。Key 只存在本机。</p>
  </div>
  <div class="yw-why__item">
    <h3>3 · 创建你的伙伴</h3>
    <p>起个名字、挑个人格，就能聊了。它会把你说过的事记下来，之后自己想起来。</p>
  </div>
</div>

## 它长什么样

下面都是真机 / 真桌面壳截图，不是效果图。桌面聊天里那条浅色横条，是 AI 刚写入一条记忆后的提示，带「撤销」。

<div class="yw-shots">
  <Shot name="desktop-chat" ratio="16 / 10" caption="桌面端聊天：AI 回复、记忆写入提示条、输入框工具栏。截自真实桌面端。" />
  <Shot name="mobile-chat" ratio="16 / 10" position="top" caption="安卓真机：从电脑同步过来的会话，手机上直接接着聊。截自安卓真机。" />
  <Shot name="memory-atlas" ratio="16 / 10" caption="记忆星图：8 条印象、2 段章节、5 条连线，按分类成星座分布。" />
</div>

## 为什么是鱼窝

<div class="yw-why">
  <div class="yw-why__item">
    <h3>它记得住</h3>
    <p>聊过的事会变成记忆存下来，过几天它自己会想起来，而不是每次都从零开始。记忆存在本机，你能看见、能删、能撤销。</p>
  </div>
  <div class="yw-why__item">
    <h3>手机电脑是同一个它</h3>
    <p>一个鱼窝号，手机和电脑就是同一个人：同一段历史、同一份记忆，在哪边说都接得上。群聊也有，拉人、踢人、机器人进群，像用 QQ 那样。</p>
  </div>
  <div class="yw-why__item">
    <h3>你的 Key 不会跑出去</h3>
    <p>模型 Key 存在本机、加密保存，不上传、不进同步快照。聊天记录多端同步，但 Key 只在你手上。</p>
  </div>
  <div class="yw-why__item">
    <h3>能扩展，但动不了你的东西</h3>
    <p>插件只能往外加东西、在特定时刻拦一下、调用经过你授权的功能，读不了你的记忆正文，也改不了界面代码；不放心可以一键恢复。</p>
  </div>
</div>

## 隐私说清楚

- **聊天正文**：只有你和对方能解开。中继手上是密文，看不到内容。
- **但不是全部都加密**：好友资料、群成员名单、动态这类数据靠同步快照在多端之间传，**快照本身没有端到端加密**，中继能读到内容。别把隐私内容写进动态或昵称。
- **模型 Key**：Rust 侧加密保存在本机，不进网页层、不进同步快照。

细节在 [多端同步](/guide/sync) 与 [服务器门户](/features/portal)。

<div class="yw-note">
  这些文档按主干最新代码核对：已发布 v0.2.0（tag v0.2.0），v0.3.0 功能已合入主干、正式包待发布。参数名、上限值、错误码都从真实实现里抄，尚未验证的地方会直接标「未验证」。整体完成度见 <a href="/yuwo-docs/reference/status">功能现状表</a>。
</div>
