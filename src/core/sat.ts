/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 分离轴定理（SAT）的最小实现：只处理凸多边形。
 * 对每条边的法线做投影，只要找到一条投影不重叠的轴，
 * 两个凸多边形就一定没有碰撞；所有轴都重叠才算碰撞。
 */
import { dot, normalize, sub, type Vec2 } from "./vec2";

export type Polygon = readonly Vec2[];

export interface Projection {
  min: number;
  max: number;
}

export interface AxisTest {
  axis: Vec2;
  a: Projection;
  b: Projection;
  /** 两个投影区间的重叠长度；小于等于 0 表示这条轴分开了它们。 */
  overlap: number;
  separated: boolean;
}

export interface SatResult {
  colliding: boolean;
  axes: AxisTest[];
  /** 第一条能分开两个多边形的轴；发生碰撞时为 null。 */
  separatingAxis: AxisTest | null;
  /** 发生碰撞时重叠最短的轴，可作为后续 MTV 的方向候选。 */
  minimumAxis: AxisTest | null;
  /** 最短重叠长度（世界单位）；没有碰撞时为 0。 */
  depth: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** 以中心点、宽高和旋转角（弧度）构造一个矩形多边形。 */
export function orientedRectangle(
  center: Vec2,
  width: number,
  height: number,
  angle: number,
): Vec2[] {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners: Vec2[] = [
    { x: -halfWidth, y: -halfHeight },
    { x: halfWidth, y: -halfHeight },
    { x: halfWidth, y: halfHeight },
    { x: -halfWidth, y: halfHeight },
  ];

  return corners.map(({ x, y }) => ({
    x: center.x + x * cos - y * sin,
    y: center.y + x * sin + y * cos,
  }));
}

function addUniqueAxis(axes: Vec2[], axis: Vec2): void {
  if (axis.x === 0 && axis.y === 0) return;
  // 相反方向的法线代表同一条轴，不用重复投影。
  const exists = axes.some((existing) => Math.abs(dot(existing, axis)) > 1 - 1e-9);
  if (!exists) axes.push(axis);
}

/** 收集一个凸多边形的边法线；每条边一个，去掉平行重复。 */
export function polygonAxes(polygon: Polygon): Vec2[] {
  const axes: Vec2[] = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index];
    const next = polygon[(index + 1) % polygon.length];
    const edge = sub(next, current);
    const normal = normalize({ x: -edge.y, y: edge.x });
    addUniqueAxis(axes, normal);
  }
  return axes;
}

/** 收集两个多边形的候选轴；两个矩形的同向边只保留一条轴。 */
export function collectAxes(a: Polygon, b: Polygon): Vec2[] {
  const axes: Vec2[] = [];
  for (const axis of polygonAxes(a)) addUniqueAxis(axes, axis);
  for (const axis of polygonAxes(b)) addUniqueAxis(axes, axis);
  return axes;
}

/** 把一个顶点集投影到轴的方向上，返回标量区间 [min, max]。 */
export function projectPolygon(polygon: Polygon, axis: Vec2): Projection {
  if (polygon.length === 0) return { min: 0, max: 0 };
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const point of polygon) {
    const value = dot(point, axis);
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}

/** 对两个凸多边形执行 SAT，并保留每条轴的投影信息供教学可视化。 */
export function satTest(a: Polygon, b: Polygon): SatResult {
  const axes = collectAxes(a, b);
  const tests: AxisTest[] = axes.map((axis) => {
    const projectionA = projectPolygon(a, axis);
    const projectionB = projectPolygon(b, axis);
    const overlap =
      Math.min(projectionA.max, projectionB.max) -
      Math.max(projectionA.min, projectionB.min);
    return {
      axis,
      a: projectionA,
      b: projectionB,
      overlap,
      separated: overlap <= 0,
    };
  });

  const separatingAxis = tests.find((test) => test.separated) ?? null;
  const colliding = tests.length > 0 && separatingAxis === null;
  let minimumAxis: AxisTest | null = null;
  if (colliding) {
    minimumAxis = tests.reduce((shortest, test) =>
      test.overlap < shortest.overlap ? test : shortest,
    );
  }

  return {
    colliding,
    axes: tests,
    separatingAxis,
    minimumAxis,
    depth: minimumAxis?.overlap ?? 0,
  };
}

/** 旋转多边形的轴对齐包围盒。 */
export function polygonBounds(polygon: Polygon): Bounds {
  if (polygon.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of polygon) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }
  return { minX, minY, maxX, maxY };
}

/** 两个 AABB 是否相交（包含边缘接触）。 */
export function boundsOverlap(a: Bounds, b: Bounds): boolean {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY;
}

/** 两个 AABB 的交集；不相交时返回 null。 */
export function boundsIntersection(a: Bounds, b: Bounds): Bounds | null {
  const minX = Math.max(a.minX, b.minX);
  const minY = Math.max(a.minY, b.minY);
  const maxX = Math.min(a.maxX, b.maxX);
  const maxY = Math.min(a.maxY, b.maxY);
  if (minX > maxX || minY > maxY) return null;
  return { minX, minY, maxX, maxY };
}

/** 射线法判断点是否在多边形内部，用于拖动命中测试。 */
export function pointInPolygon(point: Vec2, polygon: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const current = polygon[i];
    const previous = polygon[j];
    const crosses =
      current.y > point.y !== previous.y > point.y &&
      point.x <
        ((previous.x - current.x) * (point.y - current.y)) /
          (previous.y - current.y) +
          current.x;
    if (crosses) inside = !inside;
  }
  return inside;
}
