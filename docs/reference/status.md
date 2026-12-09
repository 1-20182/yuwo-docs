# 功能现状表

三档：<span class="yw-badge yw-badge--ok">✅ 已验证</span> 有真机 / 真库 / 可复跑脚本证据；<span class="yw-badge yw-badge--warn">⚠️ 有限制</span> 能用但缺一块；<span class="yw-badge yw-badge--none">⬜ 未做</span> 代码里没有或只有声明。

「依据」列写的是仓库里的位置，不是口头承诺。

## 桌面端

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| Windows 安装与启动 | ✅ | Inno Setup 6 安装器；真桌面壳截图 | `_qa/release-2026-12-02/installer-window.png`、`02-exe-shell.png` |
| 无边框窗口 / 托盘 / 最小尺寸 | ✅ | 1000×640 默认，840×540 最小 | `apps/web/src-tauri/tauri.conf.json` |
| 多账号隔离 | ✅ | 每账号一份 `perch.db`，切换热刷新 | `src-tauri/src/profiles.rs`、`stores/accounts*` |
| 流式回复 | ✅ | SSE 增量解析，中文跨 TCP chunk 安全 | `cargo test --test mock_llm` 8 项 |
| 取消生成 | ✅ | 亚秒级，不等服务端 | `cancel_flag_stops_stream_and_hanging_send_subsecond` |
| 认证错误分类 | ✅ | 401 / 限流 / 模型不存在分开报 | 同上测试 |
| 引用回复 | ✅ | 输入框上方引用条，可取消 | `features/chat/ChatComposer.vue` |
| 已读回执 | ⬜ | 只有视觉标记，没有对端回执协议 | `features/chat/MessageStream.vue` 注释 |
| 附件落库与重载 | ✅ | data URL 存 `meta_json`，重启可见 | `features/chat/mediaAttachment.ts`、`_qa/media-send/85-real-reload.png` |
| 系统原生通知 | ⬜ | 只有 WebView Notification / 站内 toast | `stores/pluginRuntimeBridge.ts`，无 `tauri-plugin-notification` |

## 模型

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| OpenAI 兼容协议 | ✅ | 流式、工具调用、模型列表 | `crates/perch-gateway`、`mock_llm` |
| Gemini 协议 | ⚠️ | 文本链路有实现；**图片能力只做过抓包断言，未对真实端点验证** | `crates/perch-gateway/src` |
| Anthropic 协议 | ⚠️ | 同上；工具轮非流式 | 同上 |
| 本地免密回环网关 | ✅ | `127.0.0.1` 可无 Key | `recognizes_keyless_loopback_endpoints` |
| 视觉槽位 | ✅ | OpenAI 兼容通道真机验证（混元 4） | `_qa/chat-vision/evidence.png` |
| 语音合成槽位 | ⚠️ | 远端 `/audio/speech` 未对真实第三方端点验证；浏览器朗读兜底 | `stores/kernelAdapter.ts` |
| 记忆槽位 | ⚠️ | 可绑定；抽取质量依赖模型 | `stores/types.ts` |
| Key 加密存储 | ✅ | DPAPI + XChaCha20-Poly1305 | `src-tauri/src/secretbox.rs` |

## 记忆

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| 核心事实五分类 | ✅ | preference / identity / relationship / promise / boundary | `stores/memoryEngine.ts` |
| 历史版本与回滚 | ✅ | 最多 5 条 | 同上 |
| 钉住 / 槽位覆写 | ✅ | 钉住不被提炼覆盖 | 同上 |
| 记忆预算 | ✅ | 600 / 240 / 300，总 1140 tokens | `MEMORY_BUDGET` |
| 记忆星图 3D | ✅ | 增删改查、筛选、导出导入、200 条 36fps | `_qa/memory-atlas/` 17 张截图 |
| AI 自动记忆（function calling） | ✅ | 三通道适配，最多 3 轮、3 个动作 | `features/memory-atlas/memoryRuntime.ts` |
| 标记协议降级 | ✅ | 流式隐藏标记，落库前剥离 | `memory_markers.rs`、`_qa/memory-ai-tools/` |
| 撤销 / 操作日志 | ✅ | 24 小时撤销，200 条日志，localStorage 持久 | `features/memory-atlas/memoryTools.ts` |
| 删手写记忆需确认 | ✅ | `NEEDS_CONFIRM` | 同上 |
| 跨轮语义去重 | ⬜ | 只能靠槽位覆写 | 文档 §已知取舍 |

## 多端

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| 六位配对码 | ✅ | 真机配对成功；限流 / TTL / 名额 | `_qa/mobile-sync-full/device/07-paired.png` |
| 局域网直连配对 | ⛔ 已下线 | 0.1.x 的「同一 WiFi 扫 `/24` 找电脑」不再支持，改用单一 `serverUrl` | `guide/pairing.md` |
| 服务端消息真相 | ✅ | 服务端 `server_seq` 定序，多端一致；旧客户端明文帧不落库 | `resources/relay/server-store.mjs`、`message_truth` 测试 7/7 |
| 只存密文 | ✅ | 服务端 messages 表无明文列；明文 POST → 400 `ciphertext_required` | `server-store.mjs` `looksLikeSealedBox()` |
| 消息双向同步 | ✅ | 真机双向；手机发→桌面库 1579ms，AI 回→手机 26ms | `_qa/server-handoff/` |
| 删除同步（墓碑） | ✅ | 单条删除 / 清空会话写 `dmTombstones`，对端不再复活 | `stores/stateVault.ts`、`messagesStore.ts` |
| 离线补齐 | ✅ | 按 `since=last_pulled_seq` 拉增量；>500 条 `before_seq` 向上分页 | `perch-relay.mjs` `/api/messages`、`message_truth` 测试 |
| 断线自愈 | ✅ | 断中继 28 秒 → 恢复后 3 秒补发；断网发送不丢 | `_qa/server-handoff/selfheal.sh` |
| 快照同步 | ✅ | 脱敏后推整个快照（消息以外的状态） | `scripts/verify-sync-payload.mjs` |
| 单一 serverUrl（官方 + 自建） | ✅ | 两端一个地址，默认官方、可改自建 WSS | `utils/relayStrategy.ts`、`utils/relayUrl.ts` |
| 重连不占名额 | ✅ | 30 天宽限 | `scripts/verify-pair-code.mjs` |
| 手机由电脑回复 | ⚠️ | 消息先落服务端，电脑在线时生成回复；手机断网能存不能答（AI 在电脑上） | `data/real.ts` `decideReplyRoute`；`_qa/SOLO-MODE-VERDICT.md` |
| QQ 式群聊 | ✅ | 建群 / 邀请 / 退群 / 踢人换钥 / 成员管理 / 群消息落服务端；手机与电脑都有群聊页，两端同一段历史；真机 1–6 条验收通过 | `a9b7f1a`/`881ce02`/`ec762ba`；`features/groups.md` |
| 电脑端群聊 | ✅ | 侧栏「群聊」分组 + 三段式群聊页；数据层与手机共用；真机电脑发消息 → 手机收到 → 机器人回复 | `9621ace`；`features/groups.md` |
| 畅聊火花 | ✅ | 按自然日真实推进（双方都发过 +1 / 单方快断 / 过期归零）；服务端校时两端同数；只算私聊 | `77a287f`；`features/spark.md` |
| 自建模型放行 | ✅ | 原生通道发模型请求，不被 CORS 拦；私网段免密；流式无帧回退非流式 | `951e008`；`features/models.md` |
| 群聊机器人三档配置 | ✅ | 只 @ 才回 / 偶尔插话 / 始终回，群主可改；isBot 进群后仍正确判身份，真机 6/6 绿 | `89c2ae6`/`881ce02`；`group-bot-in-group.test.mjs` |
| 唯一身份打通多端 | ✅ | 鱼窝号全服唯一，换设备用恢复码恢复同一身份，好友 / 群关系跟随人而非设备 | `266ddda`；`features/circles.md` |
| 茶座 / 语音房 / 6 位房间码 | ⛔ 已下线 | 入口已移除，老 `room.chat` 历史保留；设备配对码 / 同步码保留 | `a9b7f1a`；`features/circles.md` |
| 官方服务器健康页 | ✅ | `https://perch.fantasy-misskey.top/status`，人能看懂的中文健康页，10 秒自动刷新 | `resources/relay/status-page.html`、`perch-relay.mjs` `/status` |
| 实时音频（语音房 / 通话） | ⬜ | 中继转发 `webrtc-signal`，前端未接 WebRTC | `resources/relay/perch-relay.mjs` |

## 插件

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| 17 个挂载点 | ✅ | 宿主逐个渲染 | `apps/web/src/plugins/pluginManifest.ts`、`_qa/plugin-v2-t1/` |
| 8 个钩子 | ✅ | 全部真分发，5s 超时降级 | `PLUGIN_HOOKS_IMPLEMENTED` |
| 25 个能力 | ✅ | 权限门控；`network.localRequest` 未开放 | `PLUGIN_CAPABILITIES` |
| 权限卡三组 | ✅ | 界面 / 数据 / 系统 | `features/plugins/PluginConsentDialog.vue` |
| 沙箱 iframe + SDK | ✅ | 无 `allow-same-origin`，信封校验 | `plugins/pluginSandbox.ts` |
| 开发者模式总闸 | ✅ | 安装拒 + 运行时拒 | `_qa/plugin-v2-t4/02-reject-need-devmode.png` |
| `db.query` | ✅ | 只读、限表、脱敏、500 行、3s | `_qa/plugin-v2-t5/10-stats-panel.png` |
| `layout.patch` | ✅ | 5 锚点、一键恢复、安全模式 | `_qa/plugin-v2-t5/22-workspace-sidebar-hidden.png` |
| `llm.call` | ✅ | 三道额度阀 + 二次确认 + 留痕 | `_qa/plugin-v2-t4/` |
| 内置 8 个官方插件 | ✅ | 与手动导入同链路 | `apps/web/public/plugins/catalog.json` |
| 门户插件市场 | ✅ | <https://perch.fantasy-misskey.top/plugins>；服务端代拉 GitHub 清单，10 分钟缓存 + 单飞，raw → jsd 镜像 → gh 代理依次重试 | `/api/portal/plugins`、`resources/relay/plugins-page.html` |
| 宿主内一键安装（市场直装） | ⬜ | 桌面端还没有市场入口，下载 `.perch-plugin` 后手动导入 | `apps/web/src/features/plugins/` |
| 插件出网 `network.fetch` | ⬜ | **未交付**：manifest `hosts`、安装时列域名、防 SSRF、限流 60/分与 500/天、2 MiB 上限都还没有 | `pluginManifest.ts` 无对应 capability；`plugin-api.md` §未开放 |
| 插件签名 | ⬜ | 字段保留，未实现 | 同上 |
| 自定义消息渲染 | ✅ | 只能 append，硬红线 | `validateMessageRenderResult()` |

## 门户与市场

官方中继自带网页门户 <https://perch.fantasy-misskey.top/>。三个页面都已上线（2026-12-08 真访问核对），页面自包含、不依赖 CDN。

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| 门户首页 `/` | ✅ | 五个健康数字 + 三个入口卡，10 秒刷新；明文警告收进底部折叠区 | 线上访问 + `/health` |
| 健康度页 `/status` | ✅ | 运行时长 / 内存 / 磁盘 / 进程时间 / 设备电量 / 节点详情；读不到的指标显示「不可读」+ 原因 | `resources/relay/status-page.html` |
| 插件市场 `/plugins` | ✅ | 分类 / 搜索 / 权限 / 体积；三条下载线路可切；上传走 GitHub PR 或 Issue | `plugins-page.html`、`/api/portal/plugins` |
| 人格卡市场 `/personas` | ✅ | 标签筛选 / 看人设 / 下载 `.json` / 表单或导入上传；已有一张真实卡片 | `personas-page.html`、`personas-store.mjs` |
| 人格卡限流与字段硬限 | ✅ | 单卡 ≤64KB；同 IP 1 分钟 3 次、每日 50 次；IP 只存 sha256 前 32 位；字段逐个硬限 | `PERSONA_LIMITS` / `PERSONA_RATE` |
| 门户三页已合主干 | ✅ | commit `9408ce0`（relay 测试 68/68 绿）；主干现在有 `/`、`/status`、`/plugins`、`/personas`、`/warning` | `git log master`、`resources/relay/portal-page.html` |
| 桌面端内嵌门户入口 | ⬜ | 应用内没有门户链接，插件与人格卡要在浏览器里逛 | 前端无该 URL |
| 角色卡一键导入 | ⬜ | 下载的 `.json` 字段与人设工作室同名，但没做导入按钮 | `Companion` 字段 vs 卡面字段 |

## 语音与媒体

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| 语音消息 | ✅ | 60s / 3MiB / opus 32kbps | `_qa/chat-media/01-recording.png`、`02-voice-bubble.png` |
| 图片压缩与发送 | ✅ | 长边 1600、JPEG 0.85、8MiB 上限 | `features/chat/mediaAttachment.ts` |
| 视频 / 文件消息 | ✅ | 10MiB / 8MiB，data URL | 同上 |
| 链接识别 | ✅ | `http(s)` 可点击 | `_qa/chat-media/11-link-message.png` |
| 识图（OpenAI 兼容） | ✅ | 本地网关真实验证 | `_qa/chat-vision/evidence.png` |
| 识图（Gemini / Anthropic） | ⚠️ | **只有抓包断言，未对真实端点验证** | 任务说明 + 网关代码 |
| 语音转文字（Rust 侧） | ✅ | 模型 + 下载器 + 5 个命令，raw-bytes 通道 | `crates/perch-asr/`、`asr_cmd.rs` |
| 语音转文字（界面入口） | ⚠️ | 输入框「语音输入」与设置模型卡已接线；端到端验收截图尚缺 | `features/voice/`、`ChatComposer.vue` |

## 好友与圈子

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| 鱼窝号（QQ 式数字账号） | ✅ | 全服唯一数字号；按号找人，昵称只用于展示 | `bf0db2d`/`266ddda`；`/api/users/lookup` |
| 真人好友申请 | ✅ | 走服务端申请链路，Ed25519 签名鉴权；接受才成好友，服务端 schema 4→5 | `bf0db2d`/`2ec1b08`；`/api/friends/request|list|respond` |
| 好友 / 分组 | ✅ | 本地数据 + 同步合并 | `stores/stateVault.ts` |
| 动态 / 手记 / 相册 / 留言 | ✅ | 本地可用，随快照同步 | `buildFullBackupObject()` |
| 圈子 / 频道 / 公告 | ✅ | 本地增删改 | `stores/spacesStore.ts` |
| 圈子联邦 / 服务端 | ⬜ | **没有接真实联邦数据，现在是本地状态**（联邦仍在设计与 F0 地基阶段） | 无相关字段与接口；`docs/federation-design.md` |
| 口令加入圈子 | ⚠️ | 只校验本机已有房间 code（茶座入口已下线） | `enterRoomByCode()` |
| 真人语音房 | ⬜ | 界面在，音频通道未接 | 无 `RTCPeerConnection` |

## 平台与分发

| 功能 | 状态 | 说明 | 依据 |
| --- | --- | --- | --- |
| Windows 桌面 | ✅ | 可构建、可安装、可运行 | 构建日志与截图 |
| Android | ✅ | 真机配对、同步、聊天 | `_qa/mobile-sync-full/` |
| iOS | ⬜ | **没有** | 无工程目录 |
| macOS / Linux | ⬜ | 未打包、未验证 | 无产物 |
| 自动更新 | ⬜ | 没有 `tauri-plugin-updater` | `src-tauri/Cargo.toml` |
| 公开下载页 / Release | ✅ | v0.2.0 三件套已上传，带 sha256 | `1-20182/fish-tank` Release v0.2.0 |
| 服务端 schema | ✅ | 当前 **v11**（v5 鱼窝号/好友申请 → v10 人-人 `to_user_id` → v11 `user_inbox` 收件箱），启动自动迁移、数据零丢 | `server-store.mjs` `STORE_SCHEMA_VERSION=11` |

## 文档口径

- 「已验证」= 仓库内有对应脚本输出、真机截图或真库数据，且本页能指到路径。
- 「有限制」= 主路径可用，但有明确的边界（平台、网络、端点、UI 入口）。
- 「未做」= 没有实现，或只有权限 / 类型定义没有执行路径。
- 本表按主干最新代码核对：v0.2.0 为已发布 tag；v0.3.0 的群聊 / 鱼窝号 / 好友申请 / 唯一身份等功能已合入 `master`，**正式安装包与 Release 待发布**。
- 门户（`/`、`/plugins`、`/personas`）**已部署到线上并核对过访问**，代码也已合入 `master`（`9408ce0`）。
- ⛔ 表示「曾经有、现在明确下线」，不是未实现。
