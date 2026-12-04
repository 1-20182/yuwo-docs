# 同步与中继协议

中继是一个单文件 Node 脚本：`resources/relay/perch-relay.mjs`。默认监听 `0.0.0.0:17888`，桌面端按需拉起（`relay_ensure_started`），也可以单独跑：

```bash
node resources/relay/perch-relay.mjs
# 换端口
PERCH_RELAY_PORT=18000 node resources/relay/perch-relay.mjs
```

::: danger 明文
中继不做加密、不做用户认证，只做「凭邀请分组 + 转发」。默认只适合本机 / 内网。放到公网必须自己加 TLS/WSS 与访问控制。
:::

## HTTP 面

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `GET` | `/` | 一张警告页，说明这是明文中继 |
| `GET` | `/health` | 健康检查，返回端口、在线数、`lanIps` |
| `POST` | `/invite` | 新建邀请，body `{ ttlMs?, maxUses? }` |
| `POST` | `/invite/revoke` | 撤销，body `{ token }` 或 `{ code }` |
| `GET` | `/invite/by-code?code=482913` | 用六位码换 token（按 IP 限流） |
| `GET` | `/invite/<token>` | 查凭证状态 |

`/health` 返回：

```json
{
  "ok": true,
  "service": "perch-relay",
  "version": "2.1.0",
  "port": 17888,
  "uptimeMs": 123456,
  "clients": 2,
  "rooms": 0,
  "vaults": 1,
  "invites": 1,
  "pairCodes": 1,
  "lanIps": ["192.168.0.164"]
}
```

手机端「自动查找」就是扫本网段的 `/health`，读 `lanIps` 与 `port`。

## 邀请与配对码

```text
POST /invite
→ { code: "482913", codeFormatted: "482 913", token: "<32 hex>",
    expiresAt, ttlMs: 900000, maxUses: 16, warning: "…明文…" }
```

| 项 | 默认 | 说明 |
| --- | --- | --- |
| TTL | 15 分钟 | `ttlMs` 可覆盖，`0` 表示立即过期 |
| maxUses | 16 | 上限被夹到 64 |
| 重连宽限 | 30 天 | 已入组设备在凭证过期后仍可重连 |
| 限流 | 5 次 / 60 秒 / IP | 超了返回 429 与 `retryAfterMs` |

配对码是**入口**，不是凭证本身：`resolvePairCode()` 用码换 token，后续分段与校验都用 token 派生。

## WebSocket 面

### 入组

```json
{ "type": "sync-join", "peerId": "phone-e2e-2142", "pairCode": "482913", "displayName": "鱼窝手机" }
```

也接受 `inviteToken` 直连；旧版 `vaultKey` 仍兼容但标记 `legacy: true`。

成功：

```json
{
  "type": "sync-joined",
  "vaultId": "tok-5f3c…",
  "pairCode": "482913",
  "peerCount": 2,
  "selfPeerId": "phone-e2e-2142",
  "peerProfiles": [{ "peerId": "desktop-a", "displayName": "鱼窝电脑" }],
  "legacy": false
}
```

失败：`{ "type": "sync-error", "code": "...", "message": "..." }`。

| 错误码 | 含义 |
| --- | --- |
| `invite-required` | 既没给 token 也没给配对码 |
| `invite-unknown` | 凭证不存在或已被清理 |
| `invite-expired` | 过了 TTL |
| `invite-revoked` | 被撤销 |
| `invite-used-up` | 名额用尽（老设备重连除外） |
| `pair-code-invalid` | 不是 6 位数字 |
| `pair-code-unknown` | 码不存在 |
| `pair-code-rate-limited` | 60 秒内失败 5 次 |
| `chat-segment-mismatch` | 聊天分段校验失败 |

### 分组与隔离

- `bucketForInvite(token)` = `tok-` + `sha256(token)` 前 16 位。同一 token 的设备落进同一组。
- 聊天另行派生 `chatSegment = sha256('perch-sync-chat:' + token)` 前 16 位；`sync-chat` 必须带对，否则回 `chat-segment-mismatch`。
- 中继缓存每组**最后一份快照**；新设备入组或 `sync-pull` 且无其他在线设备时，直接回 `sync-incoming`。

### 消息类型

| type | 方向 | 作用 |
| --- | --- | --- |
| `ping` / `pong` | 双向 | 心跳 |
| `sync-join` | 客户端 → 中继 | 入组 |
| `sync-joined` | 中继 → 客户端 | 入组成功与成员列表 |
| `sync-peer-count` | 中继 → 其他设备 | 在线数变化 |
| `sync-peer-presence` | 中继 → 其他设备 | 新设备上线 |
| `sync-push` | 客户端 → 中继 | 推一份完整快照 |
| `sync-incoming` | 中继 → 客户端 | 收到快照（含 `fromPeer: 'relay-cache'`） |
| `sync-pull` | 客户端 → 中继 | 请求快照 |
| `sync-pull-request` | 中继 → 其他设备 | 让在线设备回推 |
| `sync-chat` | 客户端 → 中继 | 发一条明文聊天（文本截断到 4000 字） |
| `sync-chat-incoming` | 中继 → 其他设备 | 转发聊天 |
| `invite-revoke` / `invite-revoked-ack` | 双向 | 撤销凭证 |
| `room-join` / `room-joined` | 双向 | 进房间 |
| `room-member-joined` / `room-member-left` | 中继 → 房间成员 | 成员变化 |
| `room-chat` / `room-friend-card` / `webrtc-signal` | 房间广播 | 原样转发给同房间其他成员 |

::: warning webrtc-signal 只是转发
中继会转发 `webrtc-signal`，但**前端没有接 `RTCPeerConnection`**；这条通道目前没有消费者，语音房没有真实音频。
:::

### 帧上限

单帧 **16 MiB**（`MAX_FRAME_BYTES`），超过直接断开。附件在客户端先压到 `MAX_DATA_URL_CHARS`（16 MiB − 2 MiB）以内。

## 一次同步的完整时序

```text
手机                                   中继                            电脑
  │  GET /health (扫描)                   │                              │
  │──────────────────────────────────────>│                              │
  │  ws 连接 + sync-join {pairCode}       │                              │
  │──────────────────────────────────────>│  校验码 / 限流 / 名额          │
  │<─────────────── sync-joined ──────────│──────── sync-peer-presence ─>│
  │                                       │                              │
  │                                       │<────── sync-push {snapshot} ─│
  │<────────── sync-incoming ─────────────│                              │
  │                                       │                              │
  │────── sync-chat {text, segment} ─────>│──── sync-chat-incoming ─────>│
  │<───── sync-chat-incoming ─────────────│<───── sync-chat ─────────────│
```

## 自检

```bash
node scripts/verify-lan-relay-loop.mjs   # 真实 relay + 三方 WebSocket，19 项
node scripts/verify-pair-code.mjs        # 6 位码：碰撞 / 限流 / 免名额重连
node scripts/verify-sync-payload.mjs     # 快照脱敏与载荷
```

## 未实现的部分

- 公网中转服务（官方或自建）只有规划：`docs/sync-roadmap.md`。
- 没有 TLS 终止、没有鉴权中间件、没有速率限制之外的防滥用。
- 没有分片传输：大快照是一次性帧，超限就失败。
- 没有消息持久化：中继只缓存最后一份快照，进程重启即丢。
