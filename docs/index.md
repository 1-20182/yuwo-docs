---
layout: home
title: 鱼窝文档
titleTemplate: false
hero:
  name: 鱼窝 · PERCH
  text: 一个可以自己养的 AI 伴侣
  tagline: QQ 式群聊、鱼窝号加好友、唯一身份打通多端。服务端消息真相、只存密文、离线补齐、断线自愈。
  actions:
    - theme: brand
      text: 下载 v0.2.0
      link: /guide/install
    - theme: alt
      text: 功能总览
      link: /features/companion
---

<div class="yw-version">已发布：<strong>v0.2.0</strong>（2026-12-06）· <a href="https://github.com/1-20182/fish-tank/releases/tag/v0.2.0">下载安装包</a> ｜ 主干已合入 <strong>v0.3.0</strong> 群聊 / 鱼窝号 / 好友功能（正式包待发布）</div>

<Cards />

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
    <h3>消息真相在服务端，Key 只在自己手里</h3>
    <p>v0.2.0 起，聊天以服务端 `server_seq` 为唯一真相，中继只存密文；模型 Key 由 Rust 侧加密保存，不进 WebView、不进同步快照。离线照常收发，联网自动补齐；断线会自愈重连。v0.3.0 的 QQ 式群聊同样只存密文、多端一致。</p>
  </div>
  <div class="yw-why__item">
    <h3>QQ 式群聊 + 鱼窝号</h3>
    <p>建群、拉人、踢人换钥、群消息落服务端，手机电脑看同一段历史；机器人像真人一样被邀请进群，回话方式由群主配置。鱼窝号是 QQ 式数字账号，全服唯一，加好友走服务端申请链路、签名鉴权。</p>
  </div>
  <div class="yw-why__item">
    <h3>扩展有边界</h3>
    <p>插件只能「往挂载点放东西、在钩子上拦一下、调被授权的能力」，没有第四种方式。高危能力收在开发者模式后面，调用留痕，布局改动可一键恢复。</p>
  </div>
  <div class="yw-why__item">
    <h3>一个 serverUrl，官方或自建</h3>
    <p>手机和电脑只填同一个 `serverUrl`，指向官方中继或你自己的服务器。旧版「同一 WiFi 局域网直连」已下线，v0.2.0 不再支持；配对仍只用六位数字，不出现长串 token。</p>
  </div>
</div>

<div class="yw-note">
  这些文档按主干最新代码核对：已发布 v0.2.0（tag v0.2.0），v0.3.0 功能已合入主干、正式包待发布。参数名、上限值、错误码都从真实实现里抄，尚未验证的地方会直接标「未验证」。整体完成度见 <a href="/yuwo-docs/reference/status">功能现状表</a>。
</div>
