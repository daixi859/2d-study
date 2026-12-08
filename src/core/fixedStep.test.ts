/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { createFixedStep } from "./fixedStep";

const STEP = 1 / 60;

describe("固定步长累加器", () => {
  it("每一帧 1/60 秒恰好推进一次", () => {
    const clock = createFixedStep({ step: STEP });
    for (let i = 0; i < 60; i += 1) {
      expect(clock.advance(STEP)).toBe(1);
    }
  });

  it("一帧时长可以补齐多次 update，并保留余量", () => {
    const clock = createFixedStep({ step: 0.02 });
    expect(clock.advance(0.05)).toBe(2);
    expect(clock.remainder).toBeCloseTo(0.01, 6);
    expect(clock.alpha).toBeCloseTo(0.5, 6);
    expect(clock.advance(0.01)).toBe(1);
    expect(clock.remainder).toBeCloseTo(0, 6);
  });

  it("长卡顿被 maxSteps 截断，不会无限补帧", () => {
    const clock = createFixedStep({ step: 0.02, maxSteps: 4 });
    expect(clock.advance(5)).toBe(4);
    expect(clock.remainder).toBeLessThan(0.02);
    expect(clock.advance(0.001)).toBe(0);
  });

  it("负值与 NaN 当作 0，reset 清空余量", () => {
    const clock = createFixedStep({ step: 0.02 });
    expect(clock.advance(-1)).toBe(0);
    expect(clock.advance(Number.NaN)).toBe(0);
    clock.advance(0.03);
    clock.reset();
    expect(clock.remainder).toBe(0);
    expect(clock.alpha).toBe(0);
  });

  it("非法步长直接报错", () => {
    expect(() => createFixedStep({ step: 0 })).toThrow();
    expect(() => createFixedStep({ step: -1 })).toThrow();
  });
});
