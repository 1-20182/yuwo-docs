# 鱼窝文档

鱼窝（Perch）官方文档站，基于 [VitePress](https://vitepress.dev)，部署在 GitHub Pages。

- 线上地址：<https://1-20182.github.io/yuwo-docs/>
- 文档内容按 `Perch-Source` 仓库的真实代码与验收记录编写，未验证的地方会明确标注

## 本地开发

```bash
npm install
npm run docs:dev        # http://localhost:5173/yuwo-docs/
npm run docs:build      # 产物在 docs/.vitepress/dist
npm run docs:preview    # 预览构建产物
npm run docs:check-links # 死链自检
```

## 目录

```text
docs/
  index.md                首页
  guide/                  安装、第一次聊天、配对、同步、语音、媒体
  features/               伙伴、记忆、插件、模型、圈子
  dev/                    插件开发、能力清单、UI 挂载、协议、构建
  reference/              FAQ、功能现状表、更新日志
  public/shots/           真实截图（WebP，宽 ≤1200，单张 ≤300KB）
  .vitepress/             站点配置与主题
.github/workflows/deploy.yml
scripts/check-links.mjs
```

## 设计与动效

- 天青色板：纸底 `#FBFCFB`、墨色 `#16232B`、主色 `#2E7C86`（白字 4.83:1）、天青装饰 `#7BC4C4`；深色单独调，不反相。
- 动效内核拷贝自电脑端 `apps/web/src/motion/`，放在 `docs/.vitepress/theme/motion/`；只用 spring / env / ticker / feedback / flip / gooey / directives。
- 首页：hero 逐行入场、0.12× 视差、卡片交错 + 3D 倾斜；阅读页不做视差/倾斜/粒子/遮罩。
- `prefers-reduced-motion: reduce` 全量降级；低性能档位自动关视差。图片灯箱用 FLIP 共享元素，404 用 gooey 金鱼。

## 内容口径

- 参数名、上限值、错误码以代码为准；文档不写「大概」「通常」这类无法核对的数字。
- 截图必须来自真实运行，caption 写清楚截的是什么。
- 未实现 / 有限制的功能写进 [功能现状表](docs/reference/status.md)，不美化。

## 部署

推送到 `main` 后，GitHub Actions 自动构建并发布到 Pages。首次需要在仓库 Settings → Pages 里把 Source 设为 **GitHub Actions**。
