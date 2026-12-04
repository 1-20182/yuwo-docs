# 安装

鱼窝现在没有公开的 Release 下载页。这一页写清楚：安装包长什么样、装在哪、需要什么环境，以及怎么从源码自己构建。

::: warning 安装包获取方式
当前仓库没有上传 exe 或 APK（体积与分发授权都还没定）。安装包请向窝主要，或按本页最后一节从源码构建。文档里不会放假的下载链接。
:::

## Windows

### 环境要求

| 项目 | 要求 | 说明 |
| --- | --- | --- |
| 系统 | Windows 10 / 11，x64 | 构建产物是 x86_64-pc-windows-msvc；ARM64 未验证，32 位与 Win7/8.1 不支持 |
| WebView2 Runtime | 必须 | Win11 一般自带；Win10 若缺失，需先装微软的 Evergreen Runtime。安装器**不联网下载**运行时，缺了会提示后退出 |
| 磁盘 | 程序本体约 30 MB | 另加数据目录（聊天库与附件，随使用增长） |
| 网络 | 可选 | 本地聊天与记忆不依赖网络；调模型才需要 |

### 安装器做了什么

当前桌面安装器是 **NSIS 3.11 Unicode 壳 + 本地网页 UI**：NSIS 负责释放文件，安装界面由安装包内的 WebView2 宿主渲染，全程 **0 外部网络请求**。

- 默认目录：`%LOCALAPPDATA%\Programs\鱼窝`（用户级安装，不需要管理员）
- 开始菜单项固定创建；桌面快捷方式是**可选**项，默认不勾
- 自带卸载器，只删除安装器写入的文件，**不递归删目录、不碰 `%APPDATA%` 下的用户数据**
- 系统没有 WebView2 运行时时，安装器提示后退出（退出码 3），不会偷偷下载

> Tauri 自身也能产出 NSIS 安装包（`target/release/bundle/nsis/Perch_0.1.0_x64-setup.exe`）。两条路线都能装，日常分发用鱼窝自己的安装器。

<Shot name="installer" caption="鱼窝安装器的语言选择页：鲸鱼插画与「请选择安装语言」。安装界面同样由 WebView2 渲染。" />

### 首次启动

1. 双击图标，出现无边框主窗（默认 1000×640，最小 840×540）。
2. 第一次会进入 6 步新手引导：起昵称、挑身份、随机或手写一位伙伴、配模型、发出第一句。
3. 引导可以跳过；之后从「设置 → 账号与同行者 → 配置模型服务商 API」补配置，见 [第一次聊天](/guide/first-chat)。

<Shot name="desktop-shell" caption="装好后的桌面首屏：左侧图标栏（消息 / 好友 / 圈子 / 动态 / 星图）与会话侧栏，右侧是空状态。" />

### 数据放在哪

| 内容 | 位置 |
| --- | --- |
| 账号库 | `%APPDATA%\app.perch.desktop\profiles\<id>\perch.db` |
| 模型密钥 | Rust 侧加密密钥库（`identity.key` 一类），不写入 WebView 的 localStorage |
| 安装包本体 | 程序目录，卸载即删 |
| 备份文件 | 由你选择导出位置，不走同步 |

## Android

### 要求

- Android 7.0（API 24）及以上，arm64 设备
- 与电脑在**同一个局域网**才能配对（异地需要额外方案，见 [多端配对](/guide/pairing)）
- Android 13+ 首次连接会弹「附近的设备 / 本地网络」权限，必须允许

### 安装

APK 为 `arm64-v8a` 单架构，体积约 36 MB。侧载安装需要在系统里允许「安装未知来源应用」。

> APK 的前端资源会**编译进 `libperch_desktop_lib.so`**。只替换 APK 里的 `assets/` 不会生效，必须整体重装。

<Shot name="mobile-tabs" narrow caption="安卓真机首屏：底部五个主 tab（消息 / 好友 / 圈子 / 动态 / 我），会话列表来自与电脑的同步。" />

## 从源码构建

完整的依赖、脚本与常见坑在 [从源码构建](/dev/build)。这里只给最短路径：

```bash
# 前端依赖
pnpm --dir apps/web install

# 桌面开发（Tauri 热重载）
pnpm dev

# 桌面打包
pnpm build
```

需要 **Rust stable**、**Windows SDK**、**WebView2 Runtime**。

Android：

```bash
# 首次准备本地网络权限（gen/android 不入库，重新 init 后必须跑）
node scripts/android-local-network-permission.mjs

pnpm tauri android build --apk --target aarch64
```

::: danger 别用裸 cargo build
`cargo build` 会把 `devUrl`（`http://localhost:5173`）编进 exe，启动就是白屏。桌面打包必须走 `pnpm build`（即 `tauri build`）。
:::

## 下一步

- 还没配模型 → [第一次聊天](/guide/first-chat)
- 想连手机 → [多端配对](/guide/pairing)
- 想确认哪些功能真的能用 → [功能现状表](/reference/status)
