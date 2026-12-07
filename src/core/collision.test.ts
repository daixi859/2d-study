/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  aabbIntersection,
  aabbMinimumTranslation,
  aabbOverlap,
  circleDistance,
  circleOverlap,
  pointInCircle,
  pointInRect,
  resolveRectOnAxis,
  type Circle,
  type Rect,
} from "./collision";

const rectA: Rect = { x: 0, y: 0, w: 100, h: 100 };
const rectB: Rect = { x: 60, y: 60, w: 100, h: 100 };

describe("AABB", () => {
  it("两轴同时重叠才算碰撞", () => {
    expect(aabbOverlap(rectA, rectB)).toBe(true);
    expect(aabbOverlap(rectA, { x: 200, y: 0, w: 50, h: 50 })).toBe(false);
  });

  it("只有一条轴重叠时不算碰撞", () => {
    expect(aabbOverlap(rectA, { x: 150, y: 20, w: 50, h: 50 })).toBe(false);
  });

  it("刚好贴边不算重叠", () => {
    expect(aabbOverlap(rectA, { x: 100, y: 0, w: 50, h: 50 })).toBe(false);
  });

  it("返回重叠矩形", () => {
    expect(aabbIntersection(rectA, rectB)).toEqual({ x: 60, y: 60, w: 40, h: 40 });
    expect(aabbIntersection(rectA, { x: 500, y: 500, w: 10, h: 10 })).toBeNull();
  });

  it("最小平移向量把 A 推离 B", () => {
    const mtv = aabbMinimumTranslation(rectA, rectB);
    expect(mtv).toEqual({ x: 0, y: -40 });
  });
});

describe("分轴碰撞响应", () => {
  const solid: Rect = { x: 100, y: 100, w: 100, h: 100 };

  it("向右撞墙时把移动矩形贴到左侧", () => {
    const moving: Rect = { x: 80, y: 120, w: 50, h: 50 };
    expect(resolveRectOnAxis(moving, solid, "x", 1)).toEqual({
      position: 50,
      depth: 30,
      normalX: -1,
      normalY: 0,
    });
  });

  it("向左撞墙时把移动矩形贴到右侧", () => {
    const moving: Rect = { x: 170, y: 120, w: 50, h: 50 };
    expect(resolveRectOnAxis(moving, solid, "x", -1)).toEqual({
      position: 200,
      depth: 30,
      normalX: 1,
      normalY: 0,
    });
  });

  it("下落时把移动矩形放到平台上表面", () => {
    const moving: Rect = { x: 120, y: 80, w: 50, h: 50 };
    expect(resolveRectOnAxis(moving, solid, "y", 1)).toEqual({
      position: 50,
      depth: 30,
      normalX: 0,
      normalY: -1,
    });
  });

  it("上跳撞到天花板时把移动矩形放到下表面", () => {
    const moving: Rect = { x: 120, y: 170, w: 50, h: 50 };
    expect(resolveRectOnAxis(moving, solid, "y", -1)).toEqual({
      position: 200,
      depth: 30,
      normalX: 0,
      normalY: 1,
    });
  });

  it("没有重叠或方向为零时不修正", () => {
    expect(resolveRectOnAxis({ x: 300, y: 120, w: 50, h: 50 }, solid, "x", 1)).toBeNull();
    expect(resolveRectOnAxis({ x: 80, y: 120, w: 50, h: 50 }, solid, "x", 0)).toBeNull();
  });
});

describe("圆与点", () => {
  const circleA: Circle = { x: 0, y: 0, r: 50 };
  const circleB: Circle = { x: 80, y: 0, r: 40 };

  it("圆心距小于半径和时相交", () => {
    expect(circleOverlap(circleA, circleB)).toBe(true);
    expect(circleOverlap(circleA, { x: 100, y: 0, r: 40 })).toBe(false);
  });

  it("相切不算严格重叠", () => {
    expect(circleOverlap(circleA, { x: 90, y: 0, r: 40 })).toBe(false);
  });

  it("圆心距计算", () => {
    expect(circleDistance(circleA, circleB)).toBe(80);
  });

  it("点是否在矩形或圆内", () => {
    expect(pointInRect(50, 50, rectA)).toBe(true);
    expect(pointInRect(150, 50, rectA)).toBe(false);
    expect(pointInCircle(30, 0, circleA)).toBe(true);
    expect(pointInCircle(50, 0, circleA)).toBe(true);
    expect(pointInCircle(51, 0, circleA)).toBe(false);
  });
});
