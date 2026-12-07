/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 21 章的性能诊断工具：把最近若干帧的帧时间放进有界环形缓冲，
 * 用平均值、P50/P95 与超预算帧数描述分布，而不是只看一个平均 FPS。
 */

/** 60 Hz 下的一帧预算：1000 / 60 ≈ 16.67ms。 */
export const DEFAULT_FRAME_BUDGET_MS = 1000 / 60;

export interface FrameStatsOptions {
  /** 环形缓冲容量（帧数）；默认 150，小于 1 时按 1 处理。 */
  capacity?: number;
  /** 单帧预算（毫秒）；默认 16.67ms。 */
  budgetMs?: number;
}

export interface FrameStatsSummary {
  /** 当前样本数，最多等于容量。 */
  count: number;
  /** 平均帧时间（毫秒）。 */
  meanMs: number;
  /** 由平均帧时间换算的平均 FPS：1000 / meanMs。 */
  fps: number;
  /** 第 50 百分位帧时间（毫秒）。 */
  p50Ms: number;
  /** 第 95 百分位帧时间（毫秒）。 */
  p95Ms: number;
  /** 最长的一帧（毫秒）。 */
  maxMs: number;
  /** 严格大于预算的帧数；恰好等于预算不算超预算。 */
  overBudget: number;
  /** overBudget / count，空样本时为 0。 */
  overBudgetRatio: number;
  /** 本次统计使用的预算（毫秒）。 */
  budgetMs: number;
}

/**
 * 最近秩百分位（nearest-rank）。
 *
 * 输入必须按升序排好。`p = 95` 表示“至少 95% 的样本不超过返回值”；
 * 它不是线性插值，所以样本很少时 P95 可能直接等于最大值。
 */
export function percentileFromSorted(
  sorted: readonly number[],
  percentile: number,
): number {
  if (sorted.length === 0 || !Number.isFinite(percentile)) return 0;
  const clamped = Math.min(100, Math.max(0, percentile));
  const rank = Math.max(1, Math.ceil((clamped / 100) * sorted.length));
  return sorted[Math.min(rank, sorted.length) - 1];
}

/**
 * 从一组帧时间计算统计量，不修改入参。
 * 非有限值或负数会被忽略；非法预算回退到 `DEFAULT_FRAME_BUDGET_MS`。
 */
export function summarizeFrameTimes(
  samples: readonly number[],
  budgetMs: number = DEFAULT_FRAME_BUDGET_MS,
): FrameStatsSummary {
  const budget =
    Number.isFinite(budgetMs) && budgetMs > 0 ? budgetMs : DEFAULT_FRAME_BUDGET_MS;
  const sorted = samples
    .filter((ms) => Number.isFinite(ms) && ms >= 0)
    .sort((a, b) => a - b);

  if (sorted.length === 0) {
    return {
      count: 0,
      meanMs: 0,
      fps: 0,
      p50Ms: 0,
      p95Ms: 0,
      maxMs: 0,
      overBudget: 0,
      overBudgetRatio: 0,
      budgetMs: budget,
    };
  }

  const total = sorted.reduce((sum, ms) => sum + ms, 0);
  const meanMs = total / sorted.length;
  const overBudget = sorted.filter((ms) => ms > budget).length;

  return {
    count: sorted.length,
    meanMs,
    fps: meanMs > 0 ? 1000 / meanMs : 0,
    p50Ms: percentileFromSorted(sorted, 50),
    p95Ms: percentileFromSorted(sorted, 95),
    maxMs: sorted[sorted.length - 1],
    overBudget,
    overBudgetRatio: overBudget / sorted.length,
    budgetMs: budget,
  };
}

/**
 * 有界帧时间环形缓冲。
 *
 * 写满以后，新样本覆盖最旧的一帧，`toArray()` 始终按“最旧 → 最新”返回。
 * 这样内存占用固定，也不会在每一帧创建越来越大的数组。
 */
export class FrameStatsBuffer {
  readonly capacity: number;
  readonly budgetMs: number;

  private readonly values: Float64Array;
  private start = 0;
  private count = 0;

  constructor(options: FrameStatsOptions = {}) {
    const rawCapacity = options.capacity ?? 150;
    const capacity = Number.isFinite(rawCapacity) ? Math.floor(rawCapacity) : 150;
    this.capacity = Math.max(1, capacity);

    const rawBudget = options.budgetMs ?? DEFAULT_FRAME_BUDGET_MS;
    this.budgetMs =
      Number.isFinite(rawBudget) && rawBudget > 0 ? rawBudget : DEFAULT_FRAME_BUDGET_MS;

    this.values = new Float64Array(this.capacity);
  }

  /** 当前样本数。 */
  get length(): number {
    return this.count;
  }

  /** 缓冲是否已经写满。 */
  get isFull(): boolean {
    return this.count === this.capacity;
  }

  /** 记录一帧；非有限值或负数会被忽略。 */
  push(frameMs: number): void {
    if (!Number.isFinite(frameMs) || frameMs < 0) return;

    if (this.count < this.capacity) {
      const index = (this.start + this.count) % this.capacity;
      this.values[index] = frameMs;
      this.count += 1;
      return;
    }

    // 缓冲区已满：覆盖最旧的一帧，并把起点向后移动一格。
    this.values[this.start] = frameMs;
    this.start = (this.start + 1) % this.capacity;
  }

  /** 按“最旧 → 最新”复制出样本，调用方可以随意排序或修改。 */
  toArray(): number[] {
    const result: number[] = new Array(this.count);
    for (let index = 0; index < this.count; index += 1) {
      result[index] = this.values[(this.start + index) % this.capacity];
    }
    return result;
  }

  /** 计算当前窗口的统计量；空样本返回全 0。 */
  summary(): FrameStatsSummary {
    return summarizeFrameTimes(this.toArray(), this.budgetMs);
  }

  /** 清空所有样本，容量与预算保持不变。 */
  reset(): void {
    this.start = 0;
    this.count = 0;
  }
}
