# 插件系统

鱼窝的扩展模型只有三句话：**往挂载点放东西、在钩子上拦一下、调被授权的能力**。没有第四种。插件不能直接改代码，也不能写 CSS 改界面。

> 这一页是总览。要写插件，看 [插件快速上手](/dev/plugin-quickstart)；要查每个能力的参数与错误码，看 [能力清单](/dev/plugin-api)。

## 三层模型

| 层 | 名字 | 本质 | 例子 |
| --- | --- | --- | --- |
| L·挂 | 挂载点 Slot | 往界面固定位置放东西 | 输入框工具栏加一个「翻译」按钮 |
| L·改 | 钩子 Hook | 在流程某个时刻拦一下 | 发送前自动加签名 |
| L·调 | 能力 Capability | 调宿主的某项功能 | 读草稿、写文件、调模型 |

规模（来自 `apps/web/src/plugins/pluginManifest.ts`）：

| 项 | 数量 |
| --- | --- |
| 挂载点 | **17** |
| 钩子 | **8**（全部真正分发） |
| 能力 | **25** |
| 权限 id | **35**（能力、钩子、挂载点各有对应授权位） |
| 内置官方插件 | **8** |
| 仓库内示例插件 | **9** |

## 17 个挂载点

`rail.top` / `rail.bottom` / `topbar.left` / `topbar.right` / `topbar.status` / `sidebar.header` / `sidebar.footer` / `chat.header` / `chat.composer.toolbar` / `chat.composer.sendArea` / `chat.message.action` / `chat.message.badge` / `drawer.panel` / `settings.page` / `settings.section` / `command.palette` / `contextmenu.item`

完整位置与宿主文件见 [界面挂载与渲染](/dev/plugin-ui)。

## 8 个钩子

`beforeSend`、`afterSend`、`onReceive`、`onMessageRender`、`onFileDrop`、`onSessionSwitch`、`onStartup`、`onShutdown`。

共同约束：

- 逐插件串行调用，单次上限 **5000 ms**，超时或抛错一律记日志并跳过；
- 插件崩了不能卡住主流程：`beforeSend` 返回垃圾时按原文照常发送；
- `onMessageRender` 只能追加装饰，**不能替换消息正文**（硬限制，见开发页）。

## 权限：三组、默认拒绝

| 组 | 包含 | 展示方式 |
| --- | --- | --- |
| 界面 | 挂载点、`ui.*` | 默认展开，低危可一键全选 |
| 数据 | `fs.*`、`clipboard.*`、`messages.read`、`notes.*`、`theme.patch` | 逐条勾选，写明范围 |
| 系统 | `fs.write`、`llm.call`、`db.query`、`layout.patch`、`notify.send` | **默认全部不勾**，需要额外确认 |

没有授权就不渲染、不分发、不执行。少勾一个权限的表现是「界面上没有这个按钮」，不是运行时报错。

## 开发者模式：高危能力总闸

`db.query`（读本地库）、`layout.patch`（改布局）、`llm.call`（调模型）三项，**没开开发者模式时安装直接被拒**（`DEVELOPER_MODE_REQUIRED`），不是装上后默默失效。

- 开关默认关闭，只存本机 localStorage，不进快照、不同步到手机。
- 开启要逐字键入「开发者模式」四个字。
- 装好之后关掉开发者模式，运行时也会当场拒绝。
- `llm.call` 有每分钟 10 次 / 每日 200 次 / 单次 maxTokens 1024 三道阀，账本按插件分桶，每次调用留痕。

## 沙箱

- 代码插件跑在 `sandbox="allow-scripts"` 的 iframe 里（**不给** `allow-same-origin`），独立 opaque origin。
- 只能通过 `postMessage` 的 `perch-plugin-sdk` 通道与宿主说话，信封带 `channel` / `version` / `type` / `requestId`。
- 宿主校验来源 frame，能力逐条按权限门控。
- 插件碰不到宿主 DOM，也拿不到 `invoke`；输入框读写只能走宿主注册的草稿桥。

## 内置的 8 个官方插件

随客户端分发，但**不走特权通道**：和手动导入走同一条安装链路，仍然解包校验、仍然弹权限卡。

| 插件 | 干什么 |
| --- | --- |
| 本地文件 | 只读浏览你授权的一个目录，目录列表 + 文本预览 |
| 你好，鱼窝 | 最小沙箱插件骨架，顶栏状态条演示 SDK 往返 |
| 快捷模板 | 把模板写进输入框草稿 |
| 会话存档 | 把回复落盘成 Markdown |
| 主题皮肤 | 通过 `theme.patch` 改白名单颜色 / 圆角 / 字号 |
| 翻译 | 草稿 → 模型翻译 → 写回，支持只译选中 |
| 数据面板 | `db.query` 统计会话数、消息数、角色分布 |
| 布局实验 | `layout.patch` 隐藏侧栏 / 图标栏、收窄消息列 |

<Shot name="plugins" caption="插件市场里的内置官方插件卡片：权限数、体积、文件数都写在卡片上，安装仍要过权限卡。截自插件落地验收。" />

## 分发现状

| 渠道 | 状态 |
| --- | --- |
| 内置官方插件 | ✅ 可用，离线随包 |
| 导入清单 `.json` | ✅ 可用，仅声明式插件 |
| 导入 `.perch-plugin` 包 | ✅ 可用，支持两级 |
| 官方精选索引 / 第三方源 | ✅ 网页版已上线：<https://perch.fantasy-misskey.top/plugins>（服务端代拉 GitHub 清单，10 分钟缓存）；上传走仓库 PR / Issue |
| GitHub Release 直装 | ⬜ 目标态 |
| 签名与哈希校验 | ⬜ 字段保留，未实现 |
| WASM 插件 | ⬜ 未做 |

## 已知限制

- 插件设置页会显示它自己的所有 `settings.section`（包括定向到别的页的条目）；宿主内置页才严格按页过滤。
- `notify.send` 在桌面端走 WebView 的 Notification API，多数环境需要用户手势才授权，**降级成站内 toast 是常态**；没有引入 `tauri-plugin-notification`。
- 消息装饰按 `messageId` 缓存，消息编辑后需要宿主失效缓存；目前只在停用 / 卸载插件时统一清空。
- 市场分两层：**网页门户可以浏览和下载**（见 [服务器门户](/features/portal)），但桌面端没有内嵌市场入口，下载的 `.perch-plugin` 仍需手动导入；不要期待应用内「一键安装」。
