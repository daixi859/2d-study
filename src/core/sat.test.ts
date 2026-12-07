/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  boundsIntersection,
  boundsOverlap,
  collectAxes,
  orientedRectangle,
  pointInPolygon,
  polygonAxes,
  polygonBounds,
  projectPolygon,
  satTest,
} from "./sat";

const axisAligned = (x: number, y: number, width: number, height: number) =>
  orientedRectangle({ x, y }, width, height, 0);

describe("orientedRectangle", () => {
  it("旋转 90° 后宽高方向互换", () => {
    const rectangle = orientedRectangle({ x: 10, y: 20 }, 100, 40, Math.PI / 2);
    const bounds = polygonBounds(rectangle);
    expect(bounds.minX).toBeCloseTo(-10);
    expect(bounds.maxX).toBeCloseTo(30);
    expect(bounds.minY).toBeCloseTo(-30);
    expect(bounds.maxY).toBeCloseTo(70);
  });
});

describe("SAT projections", () => {
  it("轴对齐矩形只产生两条候选轴", () => {
    const a = axisAligned(0, 0, 100, 50);
    const b = axisAligned(60, 0, 100, 50);
    const axes = collectAxes(a, b);
    expect(axes).toHaveLength(2);
    expect(axes.some((axis) => Math.abs(Math.abs(axis.x) - 1) < 1e-9)).toBe(true);
    expect(axes.some((axis) => Math.abs(Math.abs(axis.y) - 1) < 1e-9)).toBe(true);
  });

  it("投影返回正确的标量区间", () => {
    const rectangle = axisAligned(10, 0, 20, 10);
    expect(projectPolygon(rectangle, { x: 1, y: 0 })).toEqual({ min: 0, max: 20 });
    expect(projectPolygon(rectangle, { x: 0, y: 1 })).toEqual({ min: -5, max: 5 });
  });
});

describe("satTest", () => {
  it("轴对齐矩形重叠时返回碰撞与最短重叠轴", () => {
    const a = axisAligned(0, 0, 100, 50);
    const b = axisAligned(60, 0, 100, 50);
    const result = satTest(a, b);
    expect(result.colliding).toBe(true);
    expect(result.separatingAxis).toBeNull();
    expect(result.minimumAxis).not.toBeNull();
    expect(result.depth).toBeCloseTo(40);
    expect(result.axes).toHaveLength(2);
  });

  it("存在分离间隙时返回分离轴和零重叠", () => {
    const a = axisAligned(0, 0, 100, 50);
    const b = axisAligned(120, 0, 100, 50);
    const result = satTest(a, b);
    expect(result.colliding).toBe(false);
    expect(result.separatingAxis).not.toBeNull();
    expect(result.separatingAxis?.overlap).toBeLessThan(0);
    expect(result.depth).toBe(0);
  });

  it("边缘刚好接触不算穿透", () => {
    const a = axisAligned(0, 0, 100, 50);
    const b = axisAligned(100, 0, 100, 50);
    expect(satTest(a, b).colliding).toBe(false);
  });

  it("旋转矩形可以出现 AABB 重叠但 SAT 分离", () => {
    const a = orientedRectangle({ x: 0, y: 0 }, 120, 40, Math.PI / 5);
    const b = orientedRectangle({ x: 90, y: 55 }, 120, 40, -Math.PI / 5);
    const boundsA = polygonBounds(a);
    const boundsB = polygonBounds(b);
    const result = satTest(a, b);

    expect(boundsOverlap(boundsA, boundsB)).toBe(true);
    expect(result.colliding).toBe(false);
    expect(result.separatingAxis).not.toBeNull();
  });

  it("同一旋转角的两个矩形只保留两条轴", () => {
    const a = orientedRectangle({ x: 0, y: 0 }, 100, 40, Math.PI / 6);
    const b = orientedRectangle({ x: 60, y: 20 }, 100, 40, Math.PI / 6);
    expect(polygonAxes(a)).toHaveLength(2);
    expect(collectAxes(a, b)).toHaveLength(2);
  });
});

describe("bounds and point tests", () => {
  it("AABB 交集可用于显示误报区域", () => {
    const a = { minX: -50, minY: -20, maxX: 50, maxY: 20 };
    const b = { minX: 10, minY: -10, maxX: 80, maxY: 30 };
    expect(boundsOverlap(a, b)).toBe(true);
    expect(boundsIntersection(a, b)).toEqual({ minX: 10, minY: -10, maxX: 50, maxY: 20 });
  });

  it("点内测试能区分内部与外部", () => {
    const rectangle = axisAligned(0, 0, 100, 50);
    expect(pointInPolygon({ x: 0, y: 0 }, rectangle)).toBe(true);
    expect(pointInPolygon({ x: 80, y: 0 }, rectangle)).toBe(false);
  });
});
