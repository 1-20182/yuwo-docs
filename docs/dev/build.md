# 从源码构建

只写能跑通的路径。所有命令都在仓库根目录执行。

## 依赖

| 依赖 | 版本 / 说明 |
| --- | --- |
| Node.js | 20 以上（开发机用 24） |
| pnpm | 仓库用 pnpm workspace |
| Rust | stable，`rust-toolchain.toml` 固定了工具链 |
| Windows SDK | 桌面端 MSVC 构建需要 |
| WebView2 Runtime | 运行与调试需要 |
| JDK + Android SDK | 只有构建安卓时需要 |

## 桌面端

```bash
# 1. 前端依赖
pnpm --dir apps/web install

# 2. 开发（Vite + Tauri 热重载）
pnpm dev

# 3. 只编前端（产物 apps/web/dist）
pnpm web:build

# 4. 桌面打包（必须用这条）
pnpm build
```

`pnpm build` 实际执行 `tauri build`，会先跑 `beforeBuildCommand`，其中包含 `scripts/build-builtin-plugins.mjs`——把 `examples/plugins/` 打成内置插件包放进 `apps/web/public/plugins/`。跳过这一步，插件市场里的内置插件就是空的。

### 产物

| 产物 | 路径 | 实测 |
| --- | --- | --- |
| 可执行文件 | `target/release/perch-desktop.exe` | 28,616,192 字节（2026-12-02 构建） |
| NSIS 安装包 | `target/release/bundle/nsis/Perch_0.1.0_x64-setup.exe` | 31.48 MiB |
| 前端静态文件 | `apps/web/dist/` | 用于排查白屏 |

::: danger 裸 cargo build 会白屏
`cargo build` 不会替换 `tauri.conf.json` 里的 `devUrl`，会把 `http://localhost:5173` 编进二进制，启动后一片白。桌面打包只认 `pnpm build` / `pnpm tauri build`。
:::

### 常用检查

```bash
pnpm typecheck                     # vue-tsc
pnpm verify                        # IPC + 同步载荷 + 明文泄漏 + 稳定性四件套
node scripts/verify-ipc-contract.mjs
node scripts/color-audit.mjs
cargo check --workspace
cargo test -p perch-desktop --lib
cargo test --test mock_llm         # 网关集成测试，8 项
```

`verify` 四件套分别是：

| 脚本 | 检查什么 |
| --- | --- |
| `verify-ipc-contract.mjs` | 前端调用点与 Rust 命令参数名对齐 |
| `verify-sync-payload.mjs` | 同步载荷脱敏与结构 |
| `verify-vault-plaintext.mjs` | 本地库明文泄漏 |
| `verify-stability-hygiene.mjs` | 稳定性卫生项 |

## 安卓端

首次构建前必须准备本地网络权限——`gen/android` 不入库，重新 init 后这一步会丢：

```bash
node scripts/android-local-network-permission.mjs
```

然后：

```bash
pnpm tauri android build --apk --target aarch64
```

产物是 `arm64-v8a` 单架构 APK，约 36 MB，`minSdk 24` / `targetSdk 37`。

::: warning 前端资源编译进 so
安卓端的前端产物会**编译进 `libperch_desktop_lib.so`**。只替换 APK 里的 `assets/` 不会生效，必须整体重编 Rust 库再打包。改完前端后务必重新 `pnpm web:build` 再走安卓构建。
:::

## 中继

中继是独立脚本，不需要编译：

```bash
pnpm relay
# 等价于 node resources/relay/perch-relay.mjs
```

桌面端会在需要时自己拉起（`relay_ensure_started`），端口固定为 17888（可传 `port`，但不接受任意参数）。

## 常见问题

| 症状 | 原因 | 处理 |
| --- | --- | --- |
| 启动白屏 | 用了 `cargo build`，或 `dist` 不存在 | 用 `pnpm build`；先 `pnpm web:build` |
| 插件市场空的 | 没跑内置插件打包 | `node scripts/build-builtin-plugins.mjs` 或完整 `pnpm build` |
| 安卓连不上局域网 | 没跑本地网络权限脚本，或系统没授权 | 重跑脚本，Android 13+ 允许「附近的设备」 |
| 安卓改了前端没变化 | 只换了 assets | 重新编 `.so` 并整体打包 |
| `verify:ipc` 报 A 类 | 前端调用的命令名 / 参数与 Rust 不一致 | 对照 `apps/web/src-tauri/src/lib.rs` 的 `invoke_handler` |
| 打包后记忆标记还在正文里 | 旧数据 | `node scripts/clean-memory-markers.mjs`（默认 dry-run） |

## 目录速查

```text
apps/web/src/            Vue 前端
  features/              界面模块（shell / chat / sidebar / overlays / memory-atlas / mobile）
  stores/                状态（accounts / memoryEngine / extensionsStore / pluginRuntimeBridge）
  plugins/               插件契约、运行时、沙箱、包校验
  data/                  IPC 适配与真实数据链路
apps/web/src-tauri/src/  Rust：命令、网关、relay IPC、插件 fs/db 沙箱
crates/                  perch-gateway / perch-store / perch-proto / perch-net / perch-asr …
resources/relay/         中继脚本
resources/prompts/       第四面墙与首次见面提示词
resources/personas/      70 条性格原型
examples/plugins/        示例插件源码
scripts/                 验证与构建脚本
```
