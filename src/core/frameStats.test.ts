/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  FrameStatsBuffer,
  percentileFromSorted,
  summarizeFrameTimes,
} from "./frameStats";

describe("FrameStatsBuffer", () => {
  it("keeps only the newest samples once capacity is reached", () => {
    const stats = new FrameStatsBuffer({ capacity: 3 });

    for (const frameMs of [10, 20, 30, 40, 50]) {
      stats.push(frameMs);
    }

    expect(stats.length).toBe(3);
    expect(stats.isFull).toBe(true);
    expect(stats.toArray()).toEqual([30, 40, 50]);
    expect(stats.summary().count).toBe(3);
    expect(stats.summary().meanMs).toBeCloseTo(40, 10);
    expect(stats.summary().maxMs).toBe(50);
  });

  it("computes the mean frame time and the matching average FPS", () => {
    const stats = new FrameStatsBuffer({ capacity: 8 });

    stats.push(10);
    stats.push(20);
    stats.push(30);

    const summary = stats.summary();
    expect(summary.meanMs).toBeCloseTo(20, 10);
    expect(summary.fps).toBeCloseTo(50, 10);
    expect(summary.maxMs).toBe(30);
  });

  it("reports p50 and p95 with the nearest-rank definition", () => {
    const stats = new FrameStatsBuffer({ capacity: 100 });
    for (let frameMs = 1; frameMs <= 100; frameMs += 1) {
      stats.push(frameMs);
    }

    const summary = stats.summary();
    expect(summary.p50Ms).toBe(50);
    expect(summary.p95Ms).toBe(95);
    expect(summary.count).toBe(100);

    // 未排序的普通数组也能通过 summarizeFrameTimes 得到同样结果。
    const unsorted = summarizeFrameTimes([100, 1, 50, 95, 25]);
    expect(unsorted.p50Ms).toBe(50);
    expect(percentileFromSorted([10, 20, 30, 40], 0)).toBe(10);
    expect(percentileFromSorted([10, 20, 30, 40], 100)).toBe(40);
  });

  it("returns zeroed statistics for an empty buffer", () => {
    const stats = new FrameStatsBuffer({ capacity: 5, budgetMs: 16.7 });
    const summary = stats.summary();

    expect(stats.length).toBe(0);
    expect(summary.count).toBe(0);
    expect(summary.meanMs).toBe(0);
    expect(summary.fps).toBe(0);
    expect(summary.p50Ms).toBe(0);
    expect(summary.p95Ms).toBe(0);
    expect(summary.maxMs).toBe(0);
    expect(summary.overBudget).toBe(0);
    expect(summary.overBudgetRatio).toBe(0);
    expect(summary.budgetMs).toBe(16.7);
  });

  it("counts only frames strictly over the budget", () => {
    const stats = new FrameStatsBuffer({ capacity: 10, budgetMs: 16.7 });

    stats.push(10);
    stats.push(16.7);
    let summary = stats.summary();
    expect(summary.overBudget).toBe(0);
    expect(summary.overBudgetRatio).toBe(0);

    stats.push(16.71);
    stats.push(33);
    summary = stats.summary();
    expect(summary.overBudget).toBe(2);
    expect(summary.overBudgetRatio).toBeCloseTo(2 / 4, 10);
    expect(summary.p95Ms).toBe(33);
  });

  it("ignores invalid samples and can be reset without changing its limits", () => {
    const stats = new FrameStatsBuffer({ capacity: 4, budgetMs: 20 });

    stats.push(Number.NaN);
    stats.push(Number.POSITIVE_INFINITY);
    stats.push(-1);
    expect(stats.length).toBe(0);

    stats.push(12);
    stats.push(18);
    stats.reset();

    expect(stats.length).toBe(0);
    expect(stats.summary().count).toBe(0);
    expect(stats.capacity).toBe(4);
    expect(stats.budgetMs).toBe(20);
  });

  it("normalizes capacity to at least one and falls back on invalid budgets", () => {
    const zero = new FrameStatsBuffer({ capacity: 0, budgetMs: 0 });
    const fractional = new FrameStatsBuffer({ capacity: 2.9 });

    expect(zero.capacity).toBe(1);
    expect(zero.budgetMs).toBeCloseTo(1000 / 60, 10);
    expect(fractional.capacity).toBe(2);

    zero.push(5);
    zero.push(9);
    expect(zero.toArray()).toEqual([9]);
  });
});
