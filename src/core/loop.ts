/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

export interface LoopOptions {
  /**
   * 单帧最大时间步（秒）。默认 100ms，用来避免切回标签页时
   * 一个巨大的 dt 把模拟“炸飞”。
   */
  maxDt?: number;
}

/**
 * requestAnimationFrame 驱动的主循环。
 * 返回一个停止函数：章节卸载时必须调用，否则旧画布会继续跑。
 */
export function startLoop(
  step: (dt: number, now: number) => void,
  options: LoopOptions = {},
): () => void {
  const maxDt = options.maxDt ?? 0.1;
  let rafId = 0;
  let last = performance.now();

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, maxDt);
    last = now;
    step(dt, now);
    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(rafId);
}

/**
 * 按固定频率节流 DOM 读数更新。
 * 物理可以每帧更新，但文本读数没必要每帧写一次。
 */
export function createReadoutClock(intervalMs = 100): (now: number, render: () => void) => void {
  let last = 0;
  return (now, render) => {
    if (now - last < intervalMs) return;
    last = now;
    render();
  };
}
