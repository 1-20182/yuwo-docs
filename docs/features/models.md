# 模型接入

鱼窝不自带模型额度，也不替你做中转。你接自己的服务商，Key 只存在本机。

## 四类协议

| 协议 id | 说明 | 典型服务商 |
| --- | --- | --- |
| `openai-completions` | OpenAI 的 `/chat/completions` 与 `/models`；流式 SSE | OpenAI、DeepSeek、OpenRouter、硅基流动、Moonshot、GLM、Groq、xAI、Ollama、LM Studio |
| `google-gemini` | Gemini 原生 `generateContent` / 流式 | Google Gemini |
| `anthropic-messages` | Anthropic Messages API 与 `tool_use` | Claude |
| `perch-local` | 本机回环免密网关 | 自己搭的本地网关 |

预置了 **12 个服务商模板**（可在设置里改 Base URL / 模型，也可以新增自定义）。协议只是传输格式，模型名由你填。

## 四个槽位

`ModelRoutingConfig` 把四件事分开绑定，互不牵连：

| 槽位 | 用途 | 不配会怎样 |
| --- | --- | --- |
| `text` | 聊天主模型 | 发消息会报「没有可用模型」 |
| `memory` | 记忆提取 / 整理 | 退回文本槽 |
| `vision` | 识图 | 主模型能看图就用主模型；不能则提示去配视觉槽 |
| `voice` | 语音合成 / 播报 | 退回浏览器 `speechSynthesis` |

每个槽位绑 `{ providerId, modelName, voiceId? }`。伙伴也可以单独指定自己的文本模型，不填就跟随全局。

<Shot name="vision" caption="视觉槽位的作用：本地网关 + 混元 4 作为视觉模型，读出了测试图里的中英文字。" />

## Key 怎么存

这是安全模型里最实的一块：

1. 主密钥 32 字节随机数，存 `<profile_dir>/secret.key`。Windows 上用 **DPAPI**（当前用户作用域）包裹，格式 `dpapi:v1:<base64>`。
2. DPAPI 不可用时回退口令加密：`pass:v1:<salt>:<nonce>:<ciphertext>`，口令优先取 `PERCH_SECRETBOX_PASSPHRASE`，否则用本机生成的 `secret.pass`（0600）。
3. 业务密文用 **XChaCha20-Poly1305**，AAD 绑定密钥名（把 A 的密文塞给 B 会解不开），格式 `enc:v1:<base64(nonce||ciphertext||tag)>`。
4. 旧版明文列保留一个版本做迁移：读到明文就加密回写并清空明文列。

Key 从不进 WebView 的 localStorage、不进导出快照、不进同步快照。设置页只显示「已配置」。

## 请求链路

```
前端 → Tauri 命令 → perch-gateway (Rust) → 服务商
                              ↓
                        流式增量 → 前端气泡
```

网关里已经处理掉的事：

- **流式解析**：OpenAI 的 SSE 增量、Gemini 的 `candidates[].content.parts[]`、Anthropic 的 `content[]`。
- **UTF-8 跨 TCP chunk**：中文流式不会在半个字上切坏。
- **角色交替**：`normalize_messages_enforces_user_first_and_alternating_roles`，历史里连续同角色会合并，保证 user / assistant 交替。
- **取消**：`cancel_stream` 用取消标志，亚秒级停下，不等服务端。
- **错误分类**：认证失败、限流、模型不存在分开报，不统一糊成「请求失败」。
- **免密内网**：Base URL 是回环或私网地址（`127.0.0.1`、`localhost`、`10.x`、`172.16–31.x`、`192.168.x`、`169.254.x`、`.local` / `.lan` / `.internal`）时允许不带 Key，给本地 Ollama / LM Studio 和局域网自建网关用。判定必须是严格的 IPv4 字面量，`192.168.0.1.evil.example.com` 这类「私网段开头 + 公网域名」不会被误放行。
- **工具调用**：记忆的 function calling 在三个通道里各有适配（见 [记忆](/features/memory)）。

## 官方云和自建服务都能用

服务商可能是官方云（OpenAI / Anthropic / Gemini / DeepSeek），也可能是**你自己搭的**：局域网里的 Ollama、vLLM、LiteLLM、公司内网网关、自己写的反向代理。两种情况都支持，不需要额外配置。

自建服务最容易踩的坑是**请求根本没发出去**：浏览器的同源策略会在 CORS 预检（OPTIONS）阶段拦下请求，而预检按规范不带 `Authorization` 头——网关若要求预检也鉴权，就会回 401，浏览器随后判同源失败。表现是「AI 不回话 / 回复空白 / 提示没有可用的模型」，**没有任何可读的错误**。

所以模型请求一律走**原生通道**（`model_http_request`），由 Rust 侧发出：

- 不经过 WebView 的同源策略，官方云和自建服务都能通；
- 不做 host 白名单——地址来自你自己填的服务商，属于你自己的网络出口；
- 支持自定义请求头（`Authorization` / `x-api-key` / `x-goog-api-key` 等）；
- 默认超时 120 秒（本地模型冷启动、长上下文推理常常超过 10 秒）；
- 二进制响应（TTS 音频、图片）转 base64 回传，前端自己拼 Blob。

::: tip 只回普通 JSON 的服务也能用
很多自建服务会忽略 `stream: true`、直接回一个普通 JSON。这种情况会自动**退回非流式**再请求一次，不会因为「没有 SSE 帧」就判成模型没回复。
:::

::: warning 手机上填 `127.0.0.1` 指的是手机自己
如果模型服务跑在电脑上，手机上要填电脑的**局域网地址**（如 `http://192.168.1.5:11434/v1`），不能填 `127.0.0.1`——那会连到手机自身，然后报连接失败。
:::

## 服务商配置

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| 名称 | ✅ | 展示名，可重名 |
| 协议 | ✅ | 四选一 |
| Base URL | ✅ | 到 API 根为止；不要带 `/chat/completions` |
| API Key | 视服务商 | 回环 / 私网地址可空；官方云必填 |
| 模型列表 | ❌ | 可拉取，也可手填 |
| 默认模型 | ✅ | 新伙伴默认用它 |

「测试连通性」会拉一次模型列表并记下耗时与结果（`lastTestMs` / `lastTestOk`），只存本机。

## 语音合成

语音槽位在协议为 `openai-completions` 时，请求 `POST {baseUrl}/audio/speech`：

- 12 秒超时；
- 失败或协议不匹配时退回浏览器 `speechSynthesis`；
- 音色 ID 由服务商提供，填在槽位的 `voiceId`。

::: warning 未验证
远端 TTS 只用代码路径与 OpenAI 兼容格式核对过，**没有对多个真实第三方端点逐个验证**。浏览器朗读依赖系统语音包，不同机器效果差异很大。
:::

## 已知限制

- 没有内置模型代理，也不做额度统计；用量以服务商账单为准。
- `vision` 槽位只在「主模型不被判定为能看图」或显式走视觉槽时生效，具体判定见 [图片 / 文件 / 链接](/guide/media)。
- 模型列表拉取失败的网关需要手填模型 ID；拉取失败不影响保存配置。
- 四个槽位可以指向同一个服务商；没有「一键复制槽位」。
- `perch-local` 只是免密内网的标记，不提供额外能力。
- 自建服务的地址形态很自由，但**必须能从这台设备访问到**：跨设备填局域网 IP，跨网络要自己做端口映射或内网穿透。
