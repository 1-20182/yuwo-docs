# 插件快速上手

一个可加载的插件 = 一个 ZIP 包（扩展名 `.perch-plugin`）+ 根目录的 `manifest.json`。纯声明式插件只有清单；需要调能力（写草稿、读文件、调模型）时必须用沙箱代码插件。

## 从零走一遍：5 分钟做出第一个插件

想直接上手，按这个顺序做一遍；细节在后面各节。目标是一个「点一下把问候写进草稿」的插件。

**第 1 步 · 建目录。** 新建 `quick-template/`，里面放 `manifest.json` 和 `panel/`（含 `index.html`、`main.js`）。完整可复制的示例在本站 `examples/quick-template/`：[manifest.json](/examples/quick-template/manifest.json)、[index.html](/examples/quick-template/panel/index.html)、[main.js](/examples/quick-template/panel/main.js)。

**第 2 步 · 写清单。** `manifest.json` 声明 `runtime: "sandboxed-webview"`、`entry: "panel/index.html"`、`hostCompatibility: ">=0.3.0 <1.0.0"`，并为要用的能力申请权限（`ui.slots`、`ui.setDraft`），在 `slots` 里挂到 `chat.composer.toolbar`。字段规则见 [最小可加载插件](#最小可加载插件)。

**第 3 步 · 写面板逻辑。** `panel/main.js` 走固定四步：收到 `perch:host:ready` → 回 `perch:plugin:ready` 握手；收到 `perch:host:slot` → 发 `perch:plugin:request`（`capability: 'ui.setDraft'`，带 `requestId`）；收到 `perch:host:action:result` → 显示结果。示例文件里的 `main.js` 可直接复制改。信封字段不能少 `channel`/`version`/`type`。

**第 4 步 · 打包。** 在目录里执行 `zip -r ../quick-template.perch-plugin .`，得到 `.perch-plugin`（本质是 ZIP，根目录必须有 `manifest.json`）。约束见 [打包](#打包)。

**第 5 步 · 安装。** 设置 → 插件市场 →「安装包 (.perch-plugin)」，选中刚才的包；安装时会弹权限卡，逐条勾选 `ui.slots` 与 `ui.setDraft` 后确认。进任意聊天，输入框工具栏出现「问候」按钮，点一下草稿末尾追加「你好，鱼窝 👋」。想边改边试，用插件市场的「开发调试」页签直接加载未打包目录。

**第 6 步 · 排错。** 没出现按钮 → 检查挂载点与 `ui.slots` 权限；点了没反应 → 看 `action:result` 的 `error`（对照 [错误码](#常见错误)）；5 秒超时 → 确认 `requestId` 在 `perch:host:action:result` 里原样回传。

> 声明式插件（`runtime: "declarative"`）更简单——不用写代码，只用 `slots` + 宿主内置动作，但**不能调 `ui.setDraft` 这类需要代码的 capability**。要写草稿、读文件、调模型，就必须走沙箱代码插件。

## 最小可加载插件

目录结构：

```text
my-plugin/
├── manifest.json
├── icons/icon.svg        # 可选
└── panel/                # sandboxed-webview 必需
    ├── index.html
    └── main.js
```

`manifest.json`：

```json
{
  "schemaVersion": 2,
  "id": "plg-my-first",
  "name": "我的第一个插件",
  "version": "0.1.0",
  "author": "你的名字",
  "category": "tool",
  "description": "在输入框工具栏放一个按钮，点一下把固定文本写进草稿。",
  "runtime": "sandboxed-webview",
  "entry": "panel/index.html",
  "hostCompatibility": ">=0.3.0 <1.0.0",
  "permissions": [
    { "id": "ui.slots", "reason": "在输入框工具栏渲染一个按钮" },
    { "id": "ui.setDraft", "reason": "把模板文本写进当前草稿" }
  ],
  "slots": [
    { "id": "tpl", "at": "chat.composer.toolbar", "kind": "icon", "icon": "text", "label": "模板" }
  ]
}
```

> 想要「不写代码」的插件：把 `runtime` 改成 `declarative`，去掉 `entry`，用 `slots` + `messageActions`（宿主执行的内置动作，如 `clipboard.write`）。声明式插件**不能调 `ui.setDraft` 这类能力**——它没有代码可以发请求。

校验规则（`parsePluginManifest()`）：

| 字段 | 规则 |
| --- | --- |
| `schemaVersion` | `1` 或 `2`；`1` 会自动迁移到 2 |
| `id` | `^plg-[a-z0-9-]{2,64}$` |
| `name` | 1–40 字符 |
| `description` | ≤ 200 字符 |
| `version` | SemVer，如 `1.2.0`、`0.1.0-beta.1` |
| `category` | `chat` / `ai` / `tool` / `space` |
| `runtime` | `declarative` / `sandboxed-webview` |
| `hostCompatibility` | 当前宿主版本 **0.3.0**，写 `>=0.3.0 <1.0.0` |
| `permissions` | 数组，可空；每项必须有 `id` 与 `reason`；id 必须在 35 个已定义权限里 |

`slots[].at` 必须是 17 个挂载点之一；未知挂载点不会阻断安装，只会进 `warnings` 并在权限卡上提示。

## 带界面的插件

`runtime: "sandboxed-webview"`，并声明 `entry`（例如 `panel/index.html`）。面板跑在 `sandbox="allow-scripts"` 的 iframe 里，只能通过 postMessage 说话。
`panel/main.js`：

```js
const CHANNEL = 'perch-plugin-sdk'
const VERSION = 1

function toHost(type, payload, withReply = false) {
  const msg = { channel: CHANNEL, version: VERSION, type, payload }
  if (withReply) msg.requestId = `req-${Date.now()}`
  window.parent.postMessage(msg, '*')
  return msg.requestId
}

window.addEventListener('message', (event) => {
  const msg = event.data
  if (!msg || msg.channel !== CHANNEL || msg.version !== VERSION) return

  if (msg.type === 'perch:host:ready') {
    // 宿主就绪后必须回一条 ready，否则 onStartup 不会发
    toHost('perch:plugin:ready', { version: '0.1.0' })
  }

  if (msg.type === 'perch:host:slot') {
    // 用户点了你的挂载点
    toHost(
      'perch:plugin:request',
      { capability: 'ui.setDraft', params: { text: '模板内容', mode: 'append' } },
      true,
    )
  }

  if (msg.type === 'perch:host:action:result') {
    // msg.payload = { requestId, ok, result?, error? }
    console.log(msg.payload)
  }
})
```

信封规则：

| 字段 | 要求 |
| --- | --- |
| `channel` | 固定 `perch-plugin-sdk` |
| `version` | 固定 `1` |
| `type` | 必须在收发白名单里 |
| `requestId` | 需要应答时带；宿主 5 秒超时 |
| 来源 | 插件 → 宿主用 `'*'`，宿主按来源 frame 校验；宿主 → 插件指定精确 target |

宿主消息类型：`perch:host:ready` / `context` / `config` / `permission:changed` / `action:result` / `shutdown` / `hook` / `slot` / `command`。

插件消息类型：`perch:plugin:ready` / `request` / `inspect` / `ui:sync` / `log` / `error` / `hook:result`。

## 钩子

声明钩子（数组里写不带 `hook.` 前缀的 id），并申请同名权限：

```json
{
  "permissions": [
    { "id": "hook.beforeSend", "reason": "发送前把模板变量替换掉" }
  ],
  "hooks": ["beforeSend"]
}
```

宿主会发 `perch:host:hook`，payload 里带 `{ hook, payload, requestId }`，插件要在 **5 秒**内回 `perch:plugin:hook:result`：

```js
toHost('perch:plugin:hook:result', {
  requestId: msg.payload.requestId,
  result: { draft: msg.payload.payload.draft.replace('{{date}}', new Date().toLocaleDateString()) },
})
```

`beforeSend` 的返回只认 `{ draft?, cancel?, reason? }`；`cancel === true` 才拦下发送，其它情况按原文发送。

## 打包

```bash
# 目录 → .perch-plugin（本质是 ZIP）
cd my-plugin && zip -r ../my-plugin.perch-plugin .
```

| 约束 | 值 |
| --- | --- |
| 解压后总大小 | ≤ **10 MiB** |
| 路径 | 禁止 `../`、绝对路径、符号链接 |
| 入口 | `manifest.json` 在根；`entry` / `icon` 指向的文件必须存在 |
| 双入口 | 兼容 `plugin.json`，优先 `manifest.json` |

## 安装与调试

| 方式 | 路径 |
| --- | --- |
| 装包 | 设置 → 插件市场 →「安装包 (.perch-plugin)」 |
| 装清单 | 设置 → 插件市场 →「导入清单 (.json)」，仅声明式 |
| 加载未打包目录 | 插件市场 →「开发调试」页签 |
| 内置示例 | 插件市场里的「内置官方插件」，源码在 `examples/plugins/` |

安装一定会弹权限卡，逐条列出能力与理由；**内置插件也不例外**。

## 自检

仓库里的脚本可以直接跑：

```bash
node scripts/verify-plugin-manifest.mjs   # 清单 / ZIP 安全（15 项）
node scripts/verify-plugin-sdk.mjs        # SDK 往返与权限门控（7 项）
node scripts/verify-plugin-fs.mjs         # 文件沙箱（32 项）
cargo test -p perch-desktop plugins:: --lib
```

## 常见错误

| 错误码 | 含义 | 处理 |
| --- | --- | --- |
| `BAD_MANIFEST` | JSON 解析失败或必填字段缺失 / 格式不对 | 对照上面的规则逐项检查 |
| `SCHEMA_UNSUPPORTED` | `schemaVersion` 不是 1 / 2 | 改成 2 |
| `HOST_INCOMPATIBLE` | 宿主版本不满足 `hostCompatibility` | 当前宿主是 0.3.0 |
| `INVALID_ID` | id 不匹配 `^plg-[a-z0-9-]{2,64}$` | 加 `plg-` 前缀，只用小写 |
| `DUPLICATE_ID` | 已装同 id 插件 | 换 id，或先卸载 |
| `PERMISSION_UNKNOWN` | 申请了未定义的权限 id | 对照 [能力清单](/dev/plugin-api) |
| `PATH_ESCAPE` / `FILE_MISSING` | 包内路径越界 / 文件缺失 | 重新打包，确认根目录结构 |
| `PERMISSION_DENIED` | 运行时未获授权 | 在设置里重新授权，或优雅降级 |
| `CAPABILITY_UNKNOWN` | request 的 capability 不在白名单 | 对照能力清单 |
| `REQUEST_TIMEOUT` | 5 秒内没应答 | 检查 `requestId` 是否回传 |

## 下一步

- 每个能力的参数 / 返回 / 权限 → [能力清单](/dev/plugin-api)
- 17 个挂载点放在哪、消息装饰的红线 → [界面挂载与渲染](/dev/plugin-ui)
