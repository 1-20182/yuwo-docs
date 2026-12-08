# 同步与中继协议

中继是一个单文件 Node 脚本：`resources/relay/perch-relay.mjs`，配一个落库模块 `resources/relay/server-store.mjs`。默认监听 `0.0.0.0:17888`，也常部署成 `wss://…`。客户端只填一个 `serverUrl`。

::: warning 0.2.0 协议变化
旧版「同一 WiFi 扫局域网 / 明文 `sync-chat` 转发」已经下线。现在消息先加密、POST 到服务端落库（`server_seq` 定序），WS 只做在线加速。明文 POST 会被拒绝。
:::

## 消息真相的 HTTP 接口

**先说范围**：`/api/messages` 只服务群聊与同一个同步组里的设备；**人-人私聊不走这条**，它只走 `/api/inbox/*`（下一节）。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `POST` | `/api/messages` | 发一条密文消息；服务端分配 `server_seq` 并落库 |
| `GET` | `/api/messages?since=<seq>` | 按 `server_seq` 拉增量，离线补齐就靠它 |
| `GET` | `/api/conversations` | 会话列表（成员 + 每会话最新 seq） |

`POST /api/messages` 的请求里必须有 `ct`（base64 密文，至少 16 字节）和 `iv`（12 字节 base64）。服务端**不解密**，但会检查信封格式；明文塞进 `ct` 会被拒：

| 错误 | 含义 |
| --- | --- |
| `ciphertext_required` | 没有 `ct` / `iv`，明文 POST |
| `ciphertext_too_large` | `ct` 超过 2 MiB |
| `iv_too_large` | `iv` 超过 128 字节 |
| `ciphertext_malformed` | `ct` 不是 sealed box 形态（不是合法 base64 / 太短 / iv 长度不对） |

## 人-人私聊：收件箱（schema 11）

好友之间发消息走的是一个**没有会话概念**的收件箱。服务端只做两件事：确认两人是好友、把密文存下来并给一个单调序号。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `POST` | `/api/inbox/send` | 发一条人-人密文信；**只校验好友关系**，不做会话/路由判断 |
| `GET` | `/api/inbox?userId=<鱼窝号>&since=<seq>&limit=200` | 拉「与我有关」的信：我收到的 + 我发出的，按 `serverSeq` 升序 |

请求字段：`fromUserId`、`toUserId`、`clientMsgId`、`ct`、`iv`、`alg`、`kdf`、`ts`。响应里 `id` 就是 `serverSeq`（`user_inbox.id` 自增，全局单调）。

| 行为 | 真相 |
| --- | --- |
| 幂等 | 唯一键 `(from_user, to_user, client_msg_id)`；同一 `clientMsgId` 重试返回 `deduped: true` 和**原来那一行**，不产生第二条 |
| `clientMsgId` | 最多 128 字符；不传由服务端生成 `srv-xxxx` |
| 只收密文 | `ct` / `iv` 缺一不可，否则 `ciphertext_required`；`ct` 超过 2 MiB 是 `ciphertext_too_large`；请求体上限 2 MiB |
| 好友校验 | 非好友或自己发自己：`not_friend`（HTTP 403）；鱼窝号不存在：`user_unknown` |
| 在线加速 | WS 推 `inbox-item`，只给「与我有关」的在线身份：收件人 + 发送者的其它设备 |
| 会话 | 服务端**没有**会话表、没有会话游标；会话视图由客户端按 `from`/`to` 分组自己派生 |

落库表 `user_inbox`：`from_user`、`to_user`、`client_msg_id`、`ct`、`iv`、`alg`、`kdf`、`t_client`、`created_at`。没有正文字段，没有会话外键。

## 落库结构

SQLite 文件默认 `~/.perch/relay-messages-<port>.sqlite`（`relay-messages-17888.sqlite` 是默认端口的库）。

- `messages` 表只有 `ct` / `iv` / `alg` / `kdf`，**没有明文 body 列**。
- `user_inbox` 表（schema 11）存人-人密文信，同样只有 `ct` / `iv` / `alg` / `kdf` 与双方鱼窝号。
- `server_seq` 全局单调递增；`(conversation_id, server_seq)` 有唯一约束。
- `delivery` 表记每个账号的 `last_pulled_seq` / `last_read_seq`，作为补齐水位。
- 服务端不保存 Key，不解密；密钥只在客户端手里。

## `/health`

```bash
curl https://perch.fantasy-misskey.top/health
```

返回里除了在线数，还有给验收看的 `messageStore`（`server_seq`、消息行数等）、`dbFile`、`vaultList`：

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
  "messageStore": { "conversations": 3, "messages": 79, "serverSeq": 79 },
  "dbFile": "/root/.perch/relay-messages-17888.sqlite"
}
```

::: tip Windows 侧看门狗
官方中继跑在一台平板上。Windows 有 `PerchRelayWatchdog` 每 2 分钟检查 WiFi，掉了自动切，保证 `/health` 持续 200。
:::

## 邀请与配对码

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `POST` | `/invite` | 新建邀请，body `{ ttlMs?, maxUses? }` |
| `POST` | `/invite/revoke` | 撤销，body `{ token }` 或 `{ code }` |
| `GET` | `/invite/by-code?code=482913` | 用六位码换 token（按 IP 限流） |
| `GET` | `/invite/<token>` | 查凭证状态 |

| 项 | 默认 | 说明 |
| --- | --- | --- |
| TTL | 15 分钟 | `ttlMs` 可覆盖，`0` 表示立即过期 |
| maxUses | 16 | 上限被夹到 64 |
| 重连宽限 | 30 天 | 已入组设备在凭证过期后仍可重连 |
| 限流 | 5 次 / 60 秒 / IP | 超了返回 429 与 `retryAfterMs` |

配对码是入口，不是凭证本身：`resolvePairCode()` 用码换 token，后续分组与校验都用 token 派生。

## WebSocket 面（在线加速）

WS 在消息已落库的前提下做在线推送；**不在在线时也能收发**，这是 0.2.0 与旧版最大的区别。

### 入组

```json
{ "type": "sync-join", "peerId": "phone-e2e-2142", "pairCode": "482913", "displayName": "鱼窝手机" }
```

成功返回 `sync-joined`（含 `vaultId`、`pairCode`、`peerCount`、`selfPeerId`、`peerProfiles`）；失败返回 `{ "type": "sync-error", "code": "...", "message": "..." }`。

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
- 聊天另行派生 `chatSegment = sha256('perch-sync-chat:' + token)` 前 16 位；WS 消息必须带对，否则回 `chat-segment-mismatch`。
- 中继缓存每组**最后一份快照**；新设备入组或 `sync-pull` 且无其他在线设备时，直接回 `sync-incoming`。

### 消息类型

| type | 方向 | 作用 |
| --- | --- | --- |
| `ping` / `pong` | 双向 | 心跳 |
| `sync-join` / `sync-joined` | 客户端 ↔ 中继 | 入组与成员列表 |
| `sync-peer-count` / `sync-peer-presence` | 中继 → 其他设备 | 在线数变化 |
| `sync-push` / `sync-incoming` | 客户端 → 中继 / 中继 → 客户端 | 快照推送与接收 |
| `sync-pull` / `sync-pull-request` | 双向 | 请求快照 |
| `sync-chat` / `sync-chat-ack` / `sync-chat-incoming` | 客户端 ↔ 中继 | 同一个同步组内的设备转发（带 `chatSegment` 校验）；**人-人私聊不走这里** |
| `inbox-item` | 中继 → 客户端 | 人-人收件箱的在线加速包，内容与 `GET /api/inbox` 拉到的一致 |
| `room-join` / `room-joined` | 双向 | 进房间 |
| `room-chat` / `room-friend-card` / `webrtc-signal` | 房间广播 | 原样转发给同房间其他成员 |

::: warning webrtc-signal 只是转发
中继会转发 `webrtc-signal`，但**前端没有接 `RTCPeerConnection`**；这条通道目前没有消费者，语音房没有真实音频。
:::

### 帧上限

单帧 **16 MiB**（`MAX_FRAME_BYTES`），超过直接断开。密文信封另有一个 2 MiB 的 `MAX_CT_BYTES`。

## 一次跨端收发的完整时序

```text
手机（离线）  本机草稿箱
   ↓ 联网
手机 ──POST /api/messages {ct,iv}──> 中继 ──落库 server_seq=80──> sqlite
                                        │
电脑 ──GET /api/messages?since=79────────┘
   ← 第 80 条密文，本机解密上屏

如果两端同时在线，WS 再推一条加速包；结果和 HTTP 拉的一致。
```

## 自检

```bash
node resources/relay/perch-relay.mjs                # 本机起中继
curl http://127.0.0.1:17888/health                   # 看 messageStore.serverSeq
node scripts/verify-lan-relay-loop.mjs              # 旧版 LAN 闭环（历史脚本，仅开发用）
node scripts/verify-pair-code.mjs                   # 6 位码：碰撞 / 限流 / 免名额重连
node scripts/verify-sync-payload.mjs                # 快照脱敏与载荷
```

## 未实现 / 已下线

- **局域网直连（已下线）**：0.1.x 的「同一 WiFi 扫 `/24` 找电脑」不再支持；不要再按旧教程配 `ws://192.168.x.x:17888`。
- **明文 `sync-chat` 转发（已下线）**：官方中继只认密文落库；旧客户端的明文帧只转发不落库，会出现「发了但对面看不到」。现在的 `sync-chat` 只负责**同一个同步组内**的设备转发（仍要 `chatSegment` 校验），人-人消息改走 `/api/inbox/*`。
- 没有分片传输：大快照一次性帧，超限就失败。
- 服务端不解密，因此不做正文检索；搜索在本机解密后做。
