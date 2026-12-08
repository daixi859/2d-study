/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  lineOfSight,
  rayAABB,
  rayCircle,
  raycastNearest,
  type Occluders,
} from "./raycast";

const wall = { x: 100, y: 0, w: 20, h: 200 };

describe("rayAABB", () => {
  it("从左侧正面命中，法线指回射线来源", () => {
    const hit = rayAABB({ x: 0, y: 100 }, { x: 1, y: 0 }, wall);
    expect(hit.hit).toBe(true);
    expect(hit.distance).toBeCloseTo(100);
    expect(hit.point).toEqual({ x: 100, y: 100 });
    expect(hit.normal).toEqual({ x: -1, y: 0 });
    expect(hit.inside).toBe(false);
  });

  it("从右向左命中右侧墙面", () => {
    const hit = rayAABB({ x: 300, y: 100 }, { x: -1, y: 0 }, wall);
    expect(hit.distance).toBeCloseTo(180);
    expect(hit.normal).toEqual({ x: 1, y: 0 });
  });

  it("射线越过矩形上下边界时不命中", () => {
    expect(rayAABB({ x: 0, y: 300 }, { x: 1, y: 0 }, wall).hit).toBe(false);
  });

  it("矩形在射线背后时不命中", () => {
    expect(rayAABB({ x: 0, y: 100 }, { x: -1, y: 0 }, wall).hit).toBe(false);
  });

  it("maxDistance 之外的命中被忽略", () => {
    expect(rayAABB({ x: 0, y: 100 }, { x: 1, y: 0 }, wall, 50).hit).toBe(false);
  });

  it("起点在矩形内部时 distance 为 0 且标记 inside", () => {
    const hit = rayAABB({ x: 110, y: 100 }, { x: 1, y: 0 }, wall);
    expect(hit.hit).toBe(true);
    expect(hit.distance).toBe(0);
    expect(hit.inside).toBe(true);
  });

  it("斜向射线命中上边缘，法线朝上", () => {
    // 宽扁平台：斜线先到达它的顶面 y=150，此时 x=150 已经落在 [100, 300] 内。
    const platform = { x: 100, y: 150, w: 200, h: 50 };
    const hit = rayAABB(
      { x: 0, y: 0 },
      { x: Math.SQRT1_2, y: Math.SQRT1_2 },
      platform,
    );
    expect(hit.hit).toBe(true);
    expect(hit.normal.x).toBe(0);
    expect(hit.normal.y).toBe(-1);
    expect(hit.point.y).toBeCloseTo(150);
  });
});

describe("rayCircle", () => {
  const circle = { x: 100, y: 100, r: 20 };

  it("正面命中圆的近侧，距离等于圆心距减半径", () => {
    const hit = rayCircle({ x: 0, y: 100 }, { x: 1, y: 0 }, circle);
    expect(hit.hit).toBe(true);
    expect(hit.distance).toBeCloseTo(80);
    expect(hit.point.x).toBeCloseTo(80);
    expect(hit.normal).toEqual({ x: -1, y: 0 });
  });

  it("擦过圆外侧时不命中", () => {
    expect(rayCircle({ x: 0, y: 130 }, { x: 1, y: 0 }, circle).hit).toBe(false);
  });

  it("圆在射线背后时不命中", () => {
    expect(rayCircle({ x: 300, y: 100 }, { x: 1, y: 0 }, circle).hit).toBe(false);
  });

  it("起点在圆内时 distance 为 0", () => {
    const hit = rayCircle({ x: 95, y: 100 }, { x: 1, y: 0 }, circle);
    expect(hit.distance).toBe(0);
    expect(hit.inside).toBe(true);
  });

  it("斜向命中时法线是单位向量", () => {
    const hit = rayCircle(
      { x: 0, y: 0 },
      { x: Math.SQRT1_2, y: Math.SQRT1_2 },
      circle,
    );
    expect(hit.hit).toBe(true);
    expect(Math.hypot(hit.normal.x, hit.normal.y)).toBeCloseTo(1);
  });
});

describe("raycastNearest", () => {
  const occluders: Occluders = {
    rects: [
      { x: 200, y: 0, w: 20, h: 200 },
      { x: 100, y: 0, w: 20, h: 200 },
    ],
    circles: [{ x: 150, y: 100, r: 12 }],
  };

  it("在矩形与圆之间挑出最近的命中", () => {
    const hit = raycastNearest({ x: 0, y: 100 }, { x: 1, y: 0 }, occluders);
    expect(hit.kind).toBe("rect");
    expect(hit.index).toBe(1);
    expect(hit.distance).toBeCloseTo(100);
  });

  it("没有遮挡时返回 kind=null 与 Infinity", () => {
    const hit = raycastNearest({ x: 0, y: 300 }, { x: 1, y: 0 }, occluders);
    expect(hit.hit).toBe(false);
    expect(hit.kind).toBeNull();
    expect(hit.index).toBe(-1);
    expect(hit.distance).toBe(Number.POSITIVE_INFINITY);
  });

  it("maxDistance 截断时不会穿到更远的形状", () => {
    const hit = raycastNearest({ x: 0, y: 100 }, { x: 1, y: 0 }, occluders, 120);
    expect(hit.index).toBe(1);
    expect(hit.distance).toBeCloseTo(100);
  });
});

describe("lineOfSight", () => {
  const occluders: Occluders = { rects: [wall] };

  it("视线被墙挡住时 clear=false", () => {
    const result = lineOfSight({ x: 0, y: 100 }, { x: 300, y: 100 }, occluders);
    expect(result.clear).toBe(false);
    expect(result.distance).toBeCloseTo(300);
    expect(result.hit?.distance).toBeCloseTo(100);
  });

  it("绕开墙的视线保持通畅", () => {
    const result = lineOfSight({ x: 0, y: 300 }, { x: 300, y: 300 }, occluders);
    expect(result.clear).toBe(true);
    expect(result.hit).toBeNull();
  });

  it("目标就在墙后一步之内时不算被遮挡", () => {
    // 墙在 x=100，目标停在 x=90：射线的 maxDistance 就是 90。
    const result = lineOfSight({ x: 0, y: 100 }, { x: 90, y: 100 }, occluders);
    expect(result.clear).toBe(true);
  });

  it("起点与终点重合时视为通畅", () => {
    const result = lineOfSight({ x: 50, y: 50 }, { x: 50, y: 50 }, occluders);
    expect(result.clear).toBe(true);
    expect(result.distance).toBe(0);
  });
});
