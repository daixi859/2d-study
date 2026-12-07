/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 *
 * 第三章的“可执行教材”：把窄相位（narrow phase）碰撞检测写成纯函数，
 * 让章节演示、单元测试和速查表共用同一份实现。
 */

/** 轴对齐矩形（AABB）：x/y 是左上角，w/h 是宽高。 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 圆：x/y 是圆心，r 是半径。 */
export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** 点是否在矩形内（包含边界）。 */
export function pointInRect(px: number, py: number, rect: Rect): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

/** 点是否在圆内（包含边界）。 */
export function pointInCircle(px: number, py: number, circle: Circle): boolean {
  const dx = px - circle.x;
  const dy = py - circle.y;
  return dx * dx + dy * dy <= circle.r * circle.r;
}

/**
 * AABB 碰撞检测：两个矩形在两条轴上同时重叠才算碰撞。
 * 等价于原书中的四个不等式检查。
 */
export function aabbOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/** 返回两个 AABB 的重叠矩形；没有重叠时返回 null。 */
export function aabbIntersection(a: Rect, b: Rect): Rect | null {
  if (!aabbOverlap(a, b)) return null;
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  return { x, y, w: right - x, h: bottom - y };
}

/**
 * 圆与圆的碰撞：比较圆心距与半径之和。
 * 使用距离平方比较，避免开平方；这与直接比较 distance 完全等价（距离均为非负数）。
 */
export function circleOverlap(a: Circle, b: Circle): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const radiusSum = a.r + b.r;
  return dx * dx + dy * dy < radiusSum * radiusSum;
}

/** 两个圆是否“恰好相切或重叠”，供读数展示使用。 */
export function circleDistance(a: Circle, b: Circle): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** 分轴解算的方向。 */
export type Axis = "x" | "y";

/** 沿单轴把移动矩形推出静态矩形后的结果。 */
export interface AxisResolution {
  /** 修正后的 x（axis="x"）或 y（axis="y"）坐标 */
  position: number;
  /** 修正前在该轴上的穿透深度 */
  depth: number;
  /** 把 moving 推离 solid 的单位法线 */
  normalX: number;
  normalY: number;
}

/**
 * 沿单轴解算 AABB 重叠：direction 表示移动方向（正负号即可）。
 * 这是“先移动 x、解算 x，再移动 y、解算 y”这种互锁式响应的核心。
 * 返回 null 表示该轴上不需要解算（没有重叠或方向为零）。
 */
export function resolveRectOnAxis(
  moving: Rect,
  solid: Rect,
  axis: Axis,
  direction: number,
): AxisResolution | null {
  if (direction === 0 || !aabbOverlap(moving, solid)) return null;

  if (axis === "x") {
    if (direction > 0) {
      return {
        position: solid.x - moving.w,
        depth: moving.x + moving.w - solid.x,
        normalX: -1,
        normalY: 0,
      };
    }
    return {
      position: solid.x + solid.w,
      depth: solid.x + solid.w - moving.x,
      normalX: 1,
      normalY: 0,
    };
  }

  if (direction > 0) {
    return {
      position: solid.y - moving.h,
      depth: moving.y + moving.h - solid.y,
      normalX: 0,
      normalY: -1,
    };
  }
  return {
    position: solid.y + solid.h,
    depth: solid.y + solid.h - moving.y,
    normalX: 0,
    normalY: 1,
  };
}

/**
 * 最小平移向量（MTV）的简化版本：返回把 a 推出 b 所需的最短位移。
 * 碰撞响应（collision response）通常从这一步开始：先分开，再处理速度。
 */
export function aabbMinimumTranslation(a: Rect, b: Rect): { x: number; y: number } | null {
  if (!aabbOverlap(a, b)) return null;

  const aCenterX = a.x + a.w / 2;
  const aCenterY = a.y + a.h / 2;
  const bCenterX = b.x + b.w / 2;
  const bCenterY = b.y + b.h / 2;

  const overlapX = a.w / 2 + b.w / 2 - Math.abs(aCenterX - bCenterX);
  const overlapY = a.h / 2 + b.h / 2 - Math.abs(aCenterY - bCenterY);

  if (overlapX < overlapY) {
    return { x: aCenterX < bCenterX ? -overlapX : overlapX, y: 0 };
  }
  return { x: 0, y: aCenterY < bCenterY ? -overlapY : overlapY };
}
