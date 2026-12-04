# 界面挂载与渲染

插件能碰到的界面只有 **17 个挂载点**。每个挂载点在宿主里都有明确的宿主文件与渲染方式，插件只能声明「我放什么」，放不下就渲染不出来。

## 17 个挂载点

| 挂载点 | 位置 | 宿主文件 | 默认 kind | 需要的权限 |
| --- | --- | --- | --- | --- |
| `rail.top` | 左侧图标栏（消息 / 好友 / 圈子 / 动态 下方） | `features/shell/IconRail.vue` | `icon` | `ui.slots` |
| `rail.bottom` | 图标栏底部，头像上方 | `features/shell/IconRail.vue` | `icon` | `ui.slots` |
| `topbar.left` | 顶栏左侧，标题旁 | `features/stage-header/StageHeader.vue` | `button` | `ui.slots` |
| `topbar.right` | 顶栏右侧，工具按钮旁 | `features/stage-header/StageHeader.vue` | `button` | `ui.slots` |
| `topbar.status` | 顶栏状态条 | `features/plugins/PluginSlots.vue` | `status` | `ui.topbar.status` |
| `sidebar.header` | 会话侧栏顶部，搜索框旁 | `features/sidebar/AirySidebar.vue` | `icon` | `ui.slots` |
| `sidebar.footer` | 侧栏底部 | `features/sidebar/AirySidebar.vue` | `button` | `ui.slots` |
| `chat.header` | 聊天区顶部工具栏 | `features/chat/ChatStage.vue` | `button` | `ui.slots` |
| `chat.composer.toolbar` | 输入框工具栏（表情 / 截图 / 文件 / 语音旁） | `features/chat/ChatComposer.vue` | `icon` | `ui.slots` |
| `chat.composer.sendArea` | 发送按钮旁 | `features/chat/ChatComposer.vue` | `button` | `ui.slots` |
| `chat.message.action` | 消息悬浮操作菜单 | `features/chat/MessageRow.vue` | `menu-item` | `ui.message.action` |
| `chat.message.badge` | 消息行徽标 | `features/chat/MessageRow.vue` | `badge` | `ui.slots` |
| `drawer.panel` | 右侧抽屉整页 | `features/chat/RightDetailDrawer.vue` | `panel` | `ui.drawer.panel` |
| `settings.page` | 设置里新增一整页 | `features/overlays/SettingsDrawer.vue` | `page` | `ui.slots` |
| `settings.section` | 设置某页里插一段 | `features/overlays/SettingsDrawer.vue` | `button` | `ui.slots` |
| `command.palette` | 命令面板（⌘K / Ctrl+K）条目 | `features/overlays/SearchPalette.vue` | `menu-item` | `ui.slots` |
| `contextmenu.item` | 右键菜单 | 消息 / 联系人 / 会话 / 圈子 / 频道 / 输入框 | `menu-item` | `ui.message.action` |

### 挂载点声明

```json
{
  "slots": [
    {
      "id": "my-toolbar",
      "at": "chat.composer.toolbar",
      "kind": "icon",
      "icon": "text",
      "label": "模板",
      "title": "把模板写进草稿",
      "opens": "panel",
      "visibleWhen": "chat"
    }
  ]
}
```

| 字段 | 说明 |
| --- | --- |
| `id` | 插件内唯一；旧版清单直接用位置名当 id 也能迁移 |
| `at` | 17 个之一；未知值只告警不阻断 |
| `kind` | `icon` / `button` / `status` / `menu-item` / `badge` / `panel` / `page`；缺省按挂载点推断 |
| `icon` | 内置图标名或包内 SVG 路径 |
| `label` / `title` | 显示文字 / 悬浮提示 |
| `opens` | `panel`（打开抽屉面板）或 `route`（跳内置页） |
| `route` | 仅 `opens: 'route'` 时生效，见下 |
| `page` | 仅 `settings.section`，定向到某一设置页 |
| `visibleWhen` | 条件显示标识 |

## 受控路由

`opens: 'route'` 只能跳这几页，写别的会被丢弃并进 `warnings`：

```
dms / contacts / moments / spaces / settings
settings/appearance / settings/privacy / settings/companions / settings/favorites / settings/plugins
```

归一化后只允许小写字母、数字与单斜杠；外链、`javascript:`、`..`、带 `?` `#` 一律拒绝，不回退成任意跳转。

## 设置页定向

`settings.section` 的 `page` 只能是：

```
appearance / privacy / companions / favorites / plugins
```

不写 `page` 时插在「插件自定义设置页 + 市场页」底部；写了就只插那一页。未知页面告警并**不插入**（不会退回全页插入）。

## 右键菜单的六个落点

`contextmenu.item` 已经接到：

1. 消息行（带 `message` 上下文）
2. 联系人
3. 会话
4. 圈子
5. 圈子频道
6. 输入框（剪切 / 复制 / 粘贴 / 全选 + 插件条目；没有插件条目不接管原生菜单）

不同落点用 `surface` 字段区分。插件拿不到宿主菜单对象的引用。

## 消息装饰：硬红线

`hook.onMessageRender` 只能**追加**，不能替换原文。唯一入口 `validateMessageRenderResult()`：

| 规则 | 行为 |
| --- | --- |
| 返回里出现 `text` / `content` / `html` / `body` / `replace` / `replacement` / `message` / `markdown` / `draft` 任一字段 | **整包作废**，连 `append` 也不采纳，并写一条告警 |
| `append` 内容 | 先整体 HTML 转义，只还原 `b` / `strong` / `i` / `em` / `code` / `br` 六个**无属性**标签 |
| 脚本 / 事件 / 样式 | `<script>`、`onerror=`、`style=` 一律变成可见文本 |
| 长度 | 最多 **400 字**，截断后去掉不完整标签 |
| 落点 | 气泡**下方一行**（`[data-plugin-decoration]`），不是气泡内容本身 |

返回值还可以带 `{ label?, tone? }` 用于装饰行的样式语义，同样是宿主渲染。

## 面板与安全

- `drawer.panel` 与 `ui.openPanel` 打开的是**同一个** `PluginPanelHost` 里的唯一 iframe，不会双挂载。
- iframe 是 `sandbox="allow-scripts"`，**没有** `allow-same-origin`；插件页面在独立 opaque origin。
- 面板在独立 opaque origin，访问不到宿主页面的 DOM / storage；插件自己的键值存储只能通过 `storage.*` 能力拿。
- 单个请求 5 秒超时会被拒；iframe 隔离保证面板报错不会拖垮主客户端。代码里没有额外的「崩溃看门狗」实现，`SANDBOX_CRASH` 目前只是错误码定义。
- `theme.patch` 与 `layout.patch` 的白名单见 [能力清单](/dev/plugin-api)。

## 安全红线（不是建议）

1. 不能写 CSS、不能注入选择器；只能通过 `layout.patch` 的 5 个锚点改布局。
2. 不能替换消息正文；装饰只能是气泡下一行。
3. 不能读其他插件的存储、不能卸载 / 篡改其他插件。
4. 不能读 API Key、`identity.key`、通行证凭据。
5. 不能执行任意系统命令（没有 `shell.exec`），不能任意域名外发。
6. 不能伪装成宿主 UI 诱导用户交出密钥，不能伪造官方插件 id。

违反者会被本地标记为不可加载。

## 已知边界

- `settings.section` 在**插件自己的设置页**会显示它的所有 section（包括定向到别的页的），因为那一页本来就是「这个插件的设置」；宿主内置页才严格按 `page` 过滤。
- 消息装饰按 `messageId` 缓存，消息编辑后需要宿主失效缓存；目前只在停用 / 卸载时统一清空。
- `command.palette` 的条目暂不支持自定义快捷键与分组。
- 没有「插件自定义主路由页面」这种能力；能整页展示的只有 `drawer.panel` 与 `settings.page`。
