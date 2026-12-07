/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  add,
  clampLength,
  dot,
  length,
  lengthSq,
  lerp,
  lerpVec,
  normalize,
  scale,
  sub,
  vec2,
} from "./vec2";

describe("vec2 基本运算", () => {
  it("逐分量相加", () => {
    expect(add(vec2(4, 1), vec2(1, 4))).toEqual({ x: 5, y: 5 });
  });

  it("逐分量相减，得到指向目标的向量", () => {
    expect(sub(vec2(10, 4), vec2(3, 1))).toEqual({ x: 7, y: 3 });
  });

  it("标量乘法会保持方向，负数会反向", () => {
    expect(scale(vec2(1, 2), 3)).toEqual({ x: 3, y: 6 });
    expect(scale(vec2(1, 2), -2)).toEqual({ x: -2, y: -4 });
  });
});

describe("长度与归一化", () => {
  it("用勾股定理计算长度", () => {
    expect(length(vec2(3, 4))).toBe(5);
    expect(lengthSq(vec2(3, 4))).toBe(25);
  });

  it("归一化后长度为 1", () => {
    const unit = normalize(vec2(3, 4));
    expect(unit.x).toBeCloseTo(0.6);
    expect(unit.y).toBeCloseTo(0.8);
    expect(length(unit)).toBeCloseTo(1);
  });

  it("零向量没有方向，归一化返回零向量而不是 NaN", () => {
    expect(normalize(vec2(0, 0))).toEqual({ x: 0, y: 0 });
  });
});

describe("限长与插值", () => {
  it("超过上限时保留方向并压缩长度", () => {
    const clamped = clampLength(vec2(300, 400), 100);
    expect(length(clamped)).toBeCloseTo(100);
    expect(clamped.x / clamped.y).toBeCloseTo(0.75);
  });

  it("未超过上限时原样返回", () => {
    expect(clampLength(vec2(3, 4), 10)).toEqual({ x: 3, y: 4 });
  });

  it("点积与线性插值", () => {
    expect(dot(vec2(1, 2), vec2(4, 3))).toBe(10);
    expect(lerp(0, 10, 0.5)).toBe(5);
    expect(lerpVec(vec2(0, 0), vec2(10, 20), 0.5)).toEqual({ x: 5, y: 10 });
  });
});
