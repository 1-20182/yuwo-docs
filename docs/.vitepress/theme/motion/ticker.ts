/**
 * 全站共享的 rAF 心跳。
 *
 * 为什么不让每个组件自己 requestAnimationFrame：
 * 侧栏 4 个按钮磁力跟随 + 顶栏滚动渐变 + 粒子层，如果各自起循环，
 * 一屏上就会有十几个独立回调，互相把帧预算切碎，还会在元素隐藏后空转。
 * 这里只保留一条循环：只要有任务返回 true 就继续推进，全部落定立即停止。
 */

type FrameTask = (delta: number, now: number) => boolean | void;

interface Entry {
  task: FrameTask;
  active: boolean;
}

const entries = new Set<Entry>();
let handle = 0;
let last = 0;
/** 最小步长：标签页切回来时 delta 会非常大，限制到 50ms 防止弹簧炸开 */
const MAX_STEP = 0.05;

function loop(now: number): void {
  handle = 0;
  const delta = last ? Math.min((now - last) / 1000, MAX_STEP) : 1 / 60;
  last = now;
  let alive = false;
  // 复制一份再遍历：任务内部可能注册/注销
  for (const entry of Array.from(entries)) {
    if (!entry.active) continue;
    let keep = false;
    try {
      keep = entry.task(delta, now) !== false;
    } catch {
      keep = false;
    }
    if (!keep) entry.active = false;
    else alive = true;
  }
  if (alive) {
    handle = requestAnimationFrame(loop);
  } else {
    last = 0;
  }
}

function kick(): void {
  if (handle || typeof requestAnimationFrame !== 'function') return;
  last = 0;
  handle = requestAnimationFrame(loop);
}

function stopIfIdle(): void {
  for (const entry of entries) if (entry.active) return;
  if (handle) {
    cancelAnimationFrame(handle);
    handle = 0;
  }
  last = 0;
}

/**
 * 注册一个逐帧任务；`task` 返回 false 表示自己已经落定。
 * 返回一个句柄：`wake()` 让它重新参与循环，`stop()` 永久注销。
 */
export function addFrameTask(task: FrameTask): { wake: () => void; stop: () => void } {
  const entry: Entry = { task, active: false };
  entries.add(entry);
  return {
    wake() {
      if (entry.active) return;
      entry.active = true;
      kick();
    },
    stop() {
      entry.active = false;
      entries.delete(entry);
      stopIfIdle();
    },
  };
}

/** 是否有任务在跑（调试/性能面板用） */
export function frameTaskCount(): number {
  let count = 0;
  for (const entry of entries) if (entry.active) count += 1;
  return count;
}
