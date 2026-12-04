> 本目录拷贝自 Perch 电脑端 `apps/web/src/motion/`（2026-12-04）。
> 文档站只 import 需要的子模块（spring / env / ticker / feedback / flip / gooey / directives），
> 粒子与 iris 遮罩保留源码但不进主包。
> 唯一改动：`directives.ts` 的清理逻辑改成按指令 key 分开存，允许同一元素叠 v-tilt + v-reveal。

# @perch/motion

全站动效的唯一入口。零运行时依赖：弹簧是数值积分 + 原生 WAAPI，粒子是 Canvas 2D。

## 一分钟上手

```ts
import { playSpring, riseFrames, SPRING, staggerEnter } from '@/motion';

// 单个元素：上浮 12px + 淡入，收尾稳
playSpring(el, { spec: SPRING.enter, build: riseFrames(12) });

// 列表：每一项晚 30ms，一次排好，不用起定时器
staggerEnter(items, { spec: SPRING.enter, step: 30, build: riseFrames(10) });
```

```vue
<!-- 指令：零 ref，模板里一行 -->
<button v-magnetic="{ maxOffset: 3 }">发送</button>
<article v-tilt="{ maxTilt: 5 }">…</article>
<div v-spotlight>…</div>
<li v-reveal="{ index: 3, step: 26 }">…</li>
```

```ts
// 粒子：从元素中心炸开（点赞）
burstFromElement(likeButton, { count: 18, kind: 'burst' });

// 点赞：三层粒子（8 颗带拖尾主粒子 + 20 颗细火星 + 8 颗余韵），说说/日志共用一套手感
likeBurst(likeButton, { intensity: 1 });
// 图标 1→1.34→1 的弹簧回弹 + 一次性径向光晕（宿主需 isolation: isolate）
heartPop(icon, 1.34);
playRadialGlow(likeButton, { color: 'rgba(224, 168, 74, 0.5)', duration: 210 });

// 微反馈
pressFeedback(button, 0.975);      // 按下沉一点再弹回
bouncePop(icon, 0.58);             // 图标从 58% 撑到 100%（带 5% 超调）
springBreath(dot, { period: 620 }); // 打字指示器：弹簧呼吸
springHeight(wrap, from, to);       // 评论展开：高度弹簧

// 列表→详情：让详情页的大元素从列表里那个小元素的位置长出来
playFlipFrom(heroAvatar, rectOfSelector('[data-pill-key="ct:xxx"] .avatar'));
```

## 两个踩过的坑（写新动效时先看）

1. **`element.animate(frames, {...})` 不传 `duration` 等于 0ms**，动效会“瞬间完成”：
   `springFrames` 返回的是带 offset 的关键帧，不带时间。统一用 `playSpring`，
   或在自建动画里显式传 `duration = (frames-1)/60*1000`。
2. **`particles.ts` 的默认 `drag: 0.86` 很黏**：按 `v0·dt/(1-drag)` 算总行程只有几十像素，
   粒子会全糊在按钮上。想要“撒出去”的手感要显式传 `drag: 0.94~0.96`（参见 `likeBurst`）。
   拖尾用 `streak`（秒，默认 0 = 关）：长度在出生时按初速定好，之后每秒衰减到约 12%，
   所以减速时尾巴会自然收掉，而不是一直拖一条长线。
3. **AppShell 换舞台时会 cancel 掉 host 下所有动画**（为了腾出唯一的遮罩位），
   所以“组件挂载即播”的动效要排在两个 `requestAnimationFrame` 之后（参见 `ContactDetailStage`）。

## 分层

| 文件 | 职责 |
|---|---|
| `env.ts` | 是否允许动效（reduce-motion）、性能档位（high/low）、帧率上报 |
| `easing.ts` | 毫秒刻度与 cubic-bezier 常量，和 `styles/tokens.css` 对齐 |
| `spring.ts` | 阻尼谐振子 → WAAPI 关键帧；预设弹簧；`SpringValue` 连续量 |
| `ticker.ts` | 唯一一条共享 rAF 心跳，所有逐帧弹簧都挂这里 |
| `pointer.ts` | 倾斜 / 光斑 / 磁力；`attach*` + `use*` 两层 |
| `scroll.ts` | 滚动进度（弹簧平滑）、视差、懒入场 |
| `clip.ts` | 圆形遮罩转场（iris） |
| `particles.ts` | Canvas 粒子：burst / float / dissolve |
| `gooey.ts` | SVG 液态融合滤镜（只给纯装饰层用） |
| `feedback.ts` | 按压 / 图标弹跳 / 环形波纹 / 弹簧呼吸 / 高度展开 / 点赞粒子 |
| `flip.ts` | 共享元素（FLIP）与面板撑开 |
| `directives.ts` | `v-magnetic` / `v-tilt` / `v-spotlight` / `v-reveal` |

## 弹簧预设（改这里就够）

| 预设 | 刚度/阻尼 | 落定 | 用在哪 |
|---|---|---|---|
| `press` | 520/34 | ~180ms | 按压、微反馈 |
| `enter` | 260/22 | ~660ms（带 5% 超调） | 列表/文案入场 |
| `settle` | 210/26 | ~530ms | 卡片、小半径遮罩 |
| `indicator` | 300/27 | ~530ms | 侧栏胶囊、标签下划线 |
| `iris` | 240/28 | ~500ms | 页面圆形遮罩半径 |
| `pointer` | 170/18 | ~600ms | 指针倾斜、磁力 |
| `glow` | 85/15 | 慢 | 光斑、滚动进度 |
| `drift` | 110/24 | 慢 | 视差层 |
| `page` | 130/24 | 长 | 大区块位移 |

## 性能预算（批 1 实测）

- 粒子：165Hz 屏幕上 355 粒同屏 → 165fps，1% low 161fps（`/motion-bench.html`）；
- 硬上限：桌面 360 粒 / 移动 160 粒 / 低档位 0；
- 帧率低于 50fps 自动降档：粒子层关闭、gooey 关滤镜、遮罩退化为淡入；
- 只动 `transform / opacity`（遮罩与 gooey 例外，均有降级路径）。

## 铁律

1. 不要引 framer-motion / GSAP / Lottie —— 这里的弹簧已经够用。
2. 不要在组件里自己起 `requestAnimationFrame`，用 `addFrameTask`。
3. `prefers-reduced-motion: reduce` 下所有新增动效必须只剩淡入或不播。
4. 装饰层才能套 gooey 滤镜：文字进去会被阈值化糊掉。
5. 指纹：`document.documentElement.dataset.motionTier` 为 `low` 时说明已降档，别再加重效果。
