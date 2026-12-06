# 更新日志

按 `Perch-Source` 仓库的真实提交与验收记录整理。日期为提交日期，不是文档编写日期。

## 2026-12-06 · v0.2.0 发布

| 变更 | 内容 |
| --- | --- |
| 服务端消息真相 | 消息以服务端 `server_seq` 定序；服务端 SQLite 只存密文（`ct` / `iv`），没有明文列；明文 POST 返回 400 `ciphertext_required` |
| 跨端同步重建 | 单一 `serverUrl`（默认官方 `wss://perch.fantasy-misskey.top`，可改自建）；局域网直连与明文 `sync-chat` 转发下线 |
| 离线与自愈 | 离线先记本机，联网按 `since` 补齐；>500 条 `before_seq` 向上分页；断中继 28 秒 → 3 秒补发 |
| 真机验证 | 手机发→桌面库 1579 ms；电脑 AI 回→手机 26 ms；`message_truth` 测试 7/7；138 条气泡零高归零 |
| 版本 | 0.1.0 → 0.2.0（minor，架构级变更）；两端必须一起升级 |
| 发布物 | 源码 `yvwo` tag v0.2.0；安装包 `fish-tank` Release v0.2.0（exe / apk / resources.zip） |

## 2026-12-04

| 提交 | 内容 |
| --- | --- |
| `f14a76b` | 图片进草稿先压缩；文字与图片合并成一条；视频 / 文件不再落 `blob:` |
| `4864871` | 图片不再静默消失；消息里的链接可识别 |
| `8f6a0b2` | 模型看不到图时明确告诉用户，不再静默降级 |
| `fbab23e` | 同步消息改用稳定 `clientMsgId` + `seq` 定序；删除改墓碑，不再被快照补回 |
| `d237f9c` | 语音输入前端闭环：16k PCM、450ms 预卷、arming/recording 两段状态、光标插入、模型卡 |
| `8ffea0b` | 中继扫描网段按网卡优先级选，不再按枚举顺序截两个 |
| `561302b` | ASR 增加 raw-bytes 转写通道（`asr_transcribe_pcm`），`asr_status` 返回 `modelSizeBytes` |
| `bc57816` | 本地语音转文字 Rust 侧落地：sherpa-onnx + Paraformer-zh-small |

## 2026-12-03

- 安卓 APK 构建：`arm64-v8a`，约 36 MB，`minSdk 24` / `targetSdk 37`。
- 真机走通配对、双向消息、快照同步（截图在 `_qa/mobile-sync-full/`）。

## 2026-12-02

- **插件能力模型 v2 · T1/T2 落地**：17 个挂载点、8 个钩子全部真分发、权限卡三组、SDK 新增 `hook` / `slot` / `command` 三类信封。
- **T5 收尾**：`db.query` 只读本地库（限表 / 脱敏 / 500 行 / 3 秒）、`layout.patch` 白名单锚点 + 一键恢复 + 安全模式。
- 桌面安装器与桌面壳截图产出（`_qa/release-2026-12-02/`）。
- 记忆星图回归 17 项全绿：空态、增删改、钉住、导入导出、200 条性能。

## 2026-12-01

- 主人拍板：插件 v2 全量 P1 + P2 + P3 一次做透；上架先只放官方内置；`db.query` 与布局改写保留但收进开发者模式。
- 示范插件「翻译按钮」「会话存档」纳入验收。

## 2026-11-30

- 多端同步三条路线写入 `docs/sync-roadmap.md`：局域网 / 官方中转 / 用户自建服务器。
- 局域网中继最小闭环：`verify-lan-relay-loop.mjs` 19/19 通过（真实 relay + 三方 WebSocket）。

## 2026-11-29

- 建立 `CORE-FEATURES-DO-NOT-BREAK.md`：AI 对话网关、IPC 命令、人格资源、聊天前端八个文件列为不可破坏项。

## 2026-11-28

- 仓库当前 git 历史的起点。此前的 KaDa 版本不在本仓库内。

---

## 关于本站

- 站点内容按 v0.2.0（源码 tag `v0.2.0`，2026-12-06）核对。
- 文档站本身独立于客户端仓库，源码在 [1-20182/yuwo-docs](https://github.com/1-20182/yuwo-docs)。
- 「未验证」标记的含义见 [功能现状表](/reference/status)。
