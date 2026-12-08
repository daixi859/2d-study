/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 固定步长累加器。第 01 章讲了“为什么用固定步长”，这里把那段逻辑
 * 抽成可复用的类：主循环传入真实帧间隔，它决定这帧该跑几次 update。
 * 渲染使用 remainder 做插值，长卡顿用 maxSteps 截断，避免死亡螺旋。
 */

export interface FixedStepOptions {
  /** 每次 update 的固定步长（秒）。 */
  step: number;
  /** 单帧最多补几次 update，防止长卡顿后越补越慢。默认 5。 */
  maxSteps?: number;
}

export interface FixedStep {
  readonly step: number;
  readonly maxSteps: number;
  /** 距下一次 update 还差多少（秒）。 */
  readonly remainder: number;
  /** remainder / step，0..1，供渲染插值。 */
  readonly alpha: number;
  /** 吃进一帧真实时间，返回本帧应执行的 update 次数。 */
  advance(dt: number): number;
  reset(): void;
}

/**
 * 与 `while (acc >= step)` 的朴素写法相比，这里先把 dt 截到
 * `step * maxSteps`，再做固定次数循环：掉帧时宁可让游戏变慢，
 * 也不让补帧拖垮下一帧。
 */
export function createFixedStep(options: FixedStepOptions): FixedStep {
  if (!(options.step > 0)) throw new Error("固定步长必须大于 0");
  const step = options.step;
  const maxSteps = Math.max(1, Math.floor(options.maxSteps ?? 5));
  let accumulator = 0;

  return {
    step,
    maxSteps,
    get remainder() {
      return accumulator;
    },
    get alpha() {
      return accumulator / step;
    },
    advance(dt: number) {
      const budget = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), step * maxSteps) : 0;
      accumulator += budget;
      let steps = 0;
      // 累加的浮点误差会让 0.08 减四次 0.02 后差一点点，用 epsilon 兜底。
      while (accumulator + 1e-9 >= step && steps < maxSteps) {
        accumulator -= step;
        steps += 1;
      }
      if (accumulator < 0) accumulator = 0;
      return steps;
    },
    reset() {
      accumulator = 0;
    },
  };
}
