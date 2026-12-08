# 能力清单

这一页逐个列 `perch:plugin:request` 可以调的 **25 个 capability**：参数、返回、需要的权限、风险档。所有取值来自 `apps/web/src/plugins/pluginManifest.ts` 与 `stores/pluginRuntimeBridge.ts`。

调用统一走信封：

```js
window.parent.postMessage({
  channel: 'perch-plugin-sdk',
  version: 1,
  type: 'perch:plugin:request',
  requestId: 'req-1',
  payload: { capability: 'ui.setDraft', params: { text: '你好', mode: 'append' } },
}, '*')
```

成功回 `perch:host:action:result`，`payload = { requestId, ok: true, result }`；失败 `ok: false, error: { code, message, detail? }`。宿主默认 **5 秒**超时（`llm.call` 60 秒、`db.query` 8 秒）。

## 界面

权限组：界面（低危，默认勾选）。

| capability | 权限 | 参数 | 返回 |
| --- | --- | --- | --- |
| `ui.updateStatus` | `ui.topbar.status` | `{ text }` | `true` |
| `ui.toast` | `ui.toast` | `{ text }` | `true` |
| `ui.openPanel` | `ui.openPanel` | `{ slotId? }` | `true` |
| `ui.setBadge` | `ui.setBadge` | `{ text }` | `true` |
| `commands.register` | `commands.register` | `{ id, title }` | `true` |
| `ui.getDraft` | `ui.getDraft` | `{}` | `{ text, hasAttachments, selection: { start, end, text } }` |
| `ui.setDraft` | `ui.setDraft` | `{ text, mode?: 'replace'\|'append' }` | `{ mode, chars }` |
| `ui.sendMessage` | `ui.sendMessage` | `{ text? }` | `{ sent, cancelled?, text? }` |
| `theme.patch` | `theme.patch` | `{ patch }` 或直接给 token 表 | `{ applied, rejected }` |
| `layout.patch` | `layout.patch` + 开发者模式 | `{ patches }` 或 `{ clear: true }` | `{ applied, rejected, undoSteps, safeMode }` |

要点：

- `ui.getDraft` 只读**当前会话**草稿；不读历史消息、不读附件内容。消息页未挂载时抛 `NOT_SUPPORTED`。
- `ui.setDraft` 单次 ≤ **20 000 字符**，超长返回 `BAD_ARGUMENT`（不静默截断）；控制字符写入前剔除；走原生编辑事务，用户 `Ctrl+Z` 能撤回。
- `ui.sendMessage` **每次都弹确认框**；用户取消返回 `{ sent:false, cancelled:true }`，草稿保留。
- `commands.register` 的 id 要唯一；执行时宿主发 `perch:host:command`。
- `ui.setBadge` 只作用于 `kind=icon` 的挂载点。

### theme.patch 白名单

只能改这些 token，值必须是单一 CSS 字面量（禁 `url()` / `var()` / `;` / `}` / `@` / 换行），单次最多 **12 个**：

| 类 | token |
| --- | --- |
| 颜色（15） | `--accent`、`--accent-hover`、`--accent-fg`、`--accent-soft`、`--accent-ink`、`--accent-edge`、`--bubble-peer-bg`、`--bubble-peer-fg`、`--bubble-self-bg`、`--bubble-self-fg`、`--fg-primary`、`--fg-secondary`、`--fg-muted`、`--border`、`--danger` |
| 圆角（4） | `--r-sheet`、`--r-card`、`--r-ctrl`、`--r-bubble` |
| 字号（1） | `--msg-font-size` |

停用 / 卸载时宿主逐个 `removeProperty` 撤回；`{ clear: true }` 可主动交还。

### layout.patch 白名单

| 锚点 | 支持操作 | width 范围 |
| --- | --- | --- |
| `rail` | hide / order / width | 48–160 px |
| `sidebar` | hide / order / width / collapse | 180–420 px |
| `stage` | order / width | 400–2000 px |
| `messages` | hide / width / collapse | 320–1200 px |
| `composer` | hide / order / width / collapse | 320–1200 px |

单次最多 **8 个锚点**，同一个锚点只能出现一次，`order` 取值 0–20。没有 CSS 入口。越界回 `LAYOUT_DENIED`；安全模式回 `SAFE_MODE`。

## 数据

权限组：数据（逐条勾选）。

| capability | 权限 | 参数 | 返回 |
| --- | --- | --- | --- |
| `storage.get` | `storage.local` | `{ key }` | 值或 `null` |
| `storage.set` | `storage.local` | `{ key, value }` | `true` |
| `messages.readCurrent` | `messages.read` | `{}` | `[{ id, text }]` |
| `channel.postCard` | `ui.message.action` | `{ text }` | `true` |
| `clipboard.writeText` | `clipboard.write` | `{ text }` | `true` |
| `clipboard.readText` | `clipboard.read` | `{}` | `string` |
| `fs.listDir` | `fs.read` | `{ relPath }` | `{ rootName, relPath, entries, truncated }` |
| `fs.readFile` | `fs.read` | `{ relPath, maxBytes? }` | `{ relPath, bytes, text }` |
| `fs.writeFile` | `fs.write`（系统组） | `{ relPath, text, maxBytes?, overwrite? }` | `{ relPath, bytes }` |
| `db.query` | `db.query` + 开发者模式 | `{ sql }` | `{ columns, rows, rowCount, truncated, elapsedMs, tables, maskedColumns }` |
| `db.tables` | `db.query` + 开发者模式 | `{}` | `[{ name, columns }]` |

### 存储

- 按插件 id 隔离，不同插件读不到彼此的 key。
- `storage.local` 的值会持久化（localStorage / vault），不随同步快照走。
- 没有「删除命名空间」的 API；卸载插件时宿主清理。

### 文件

读写根目录**由宿主从插件设置注入**，插件只能传 `relPath`。请求里带 `root` / `path` 会被丢弃。

| 约束 | 读 | 写 |
| --- | --- | --- |
| 默认上限 | 1 MiB | 8 MiB |
| 硬上限 | 4 MiB | 8 MiB |
| 目录 | 用户在权限卡确认的目录（`plugin-fs-roots.json`） | 独立白名单（`plugin-fs-writable.json`） |
| 越界 | `PATH_ESCAPE` | `PATH_ESCAPE` |
| 符号链接 | 不返回、不跟随 | 目标是符号链接直接拒 |
| 删除 / 改名 / 建目录 | — | **没有入口** |

读错误码：`ROOT_NOT_AUTHORIZED` / `NOT_ALLOWED_ROOT` / `PATH_ESCAPE` / `BAD_PATH` / `FILE_MISSING` / `NOT_A_DIRECTORY` / `NOT_A_FILE` / `FILE_TOO_LARGE` / `BINARY_NOT_SUPPORTED` / `FS_UNAVAILABLE`。

### db.query 的六条硬约束

1. 必须以 `SELECT` / `WITH` 开头；词法层拒写操作关键字；只允许单条语句。
2. 执行连接用 `SQLITE_OPEN_READONLY`。
3. 表白名单：`messages / conversations / characters / attachments / dm_threads / dm_messages / friends / moments / memories`；`secrets / settings / vault_snapshot / providers / events / sqlite_master` 永远读不到。
4. 列名命中 `key / token / secret / password / passwd / credential / private / cookie / apikey / salt / digest` 的值固定 `***`；BLOB 只回 `<blob:N bytes>`。
5. 强制 `LIMIT 501`（实际最多 500 行），结果 JSON ≤ 1 MiB。
6. 3 秒超时 → `DB_TIMEOUT`。

错误码：`DB_DENIED` / `DB_UNAVAILABLE` / `DB_TIMEOUT` / `DB_FAILED` / `DEVELOPER_MODE_REQUIRED`。

## 系统与模型

权限组：系统（默认全部不勾，需额外确认）。

| capability | 权限 | 参数 | 返回 |
| --- | --- | --- | --- |
| `llm.call` | `llm.call` + 开发者模式 | `{ prompt, systemPrompt?, maxTokens?, temperature? }` | `{ text, model, provider, tokens, latencyMs, maxTokens, remainingToday }` |
| `notify.send` | `notify.send` | `{ title?, body? }` | `{ mode: 'system'\|'toast', permission }` |
| `ai.exposeAction` | `ai.actions.expose` | 任意 | `true` |

### llm.call

| 项 | 值 |
| --- | --- |
| prompt 上限 | 6000 字（超出截断） |
| systemPrompt 上限 | 1200 字 |
| 单次 maxTokens | 默认 1024，且不得高于用户设置上限 |
| 每分钟 | 默认 10 次（滚动 60 秒） |
| 每日 | 默认 200 次（本地日期清零） |
| 超时 | 沙箱侧 60 秒，Rust 侧 15 秒先兜 |
| 首次调用 | 二次确认，列出插件名 + 服务商 + 模型 + 每日上限 + prompt 前 160 字；同插件同模型只问一次 |

Key 永远不进插件：宿主用 Rust `generate_companion_text` 代发，插件只拿到模型名。超限返回 `RATE_LIMITED`，`detail` 带 `{ resetAt, retryAfterMs, scope, limits }`；拒绝不吃额度，已发出的失败调用算一次。

### notify.send

- 桌面端没有 `tauri-plugin-notification`，走 WebView 的 `Notification` API。
- 不支持 / 用户拒绝 / 非用户手势时**降级为站内 toast**，返回值里带 `mode: 'toast'` 与 `permission`。
- 想「一定弹系统通知」的插件必须自己处理降级。

## 未开放的 capability

| capability | 现状 |
| --- | --- |
| `network.localRequest` | **会直接抛错**：`network.localRequest 需独立网络白名单实现，当前未开放` |
| `network.fetch` | **未实现**（开发中）：manifest `hosts` 声明、安装时列出域名、防 SSRF、限流 60/分与 500/天、响应 2 MiB 上限都还没做；插件现在拿不到任何出网能力 |
| `network.outbound` | 只有权限定义，没有对应 capability |
| `notes.read` | 只有权限定义，没有对应 capability |
| `media.screen.read` | 只有权限定义，没有对应 capability |

这些在 manifest 里声明不会导致安装失败，但调用不到任何东西。

## 错误码总表

| 错误码 | 场景 |
| --- | --- |
| `PERMISSION_DENIED` | 未授权，或用户取消了确认 |
| `CAPABILITY_UNKNOWN` | capability 不在白名单 |
| `BAD_ARGUMENT` | 参数缺失 / 超长 / 类型不对 |
| `NOT_SUPPORTED` | 当前环境没有这个能力（如输入框未挂载、无剪贴板 API） |
| `REQUEST_TIMEOUT` | 宿主超时未拿到结果 |
| `RATE_LIMITED` | llm.call 额度用尽 |
| `LLM_UNAVAILABLE` / `LLM_FAILED` | 模型没配 / 密钥失效 / 服务端报错 |
| `DEVELOPER_MODE_REQUIRED` | 高危能力但没开开发者模式 |
| `DB_*` / `LAYOUT_*` / `SAFE_MODE` | 见上文各节 |
| `WRITE_FAILED` / `ALREADY_EXISTS` / `THEME_TOKEN_DENIED` | 写文件与主题 patch |
