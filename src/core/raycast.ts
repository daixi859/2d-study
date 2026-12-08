/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 22 章的“可执行教材”：射线检测（ray casting）与视线遮挡。
 * 射线写成 origin + direction * t，direction 必须是单位向量，
 * 这样 t 就是世界单位的距离。矩形用 slab 方法逐轴求进入/离开时间，
 * 圆则解二次方程；两者都返回最近的命中点与表面法线。
 */
import type { Circle, Rect } from "./collision";
import { normalize, type Vec2 } from "./vec2";

const EPSILON = 1e-9;

export interface RayHit {
  hit: boolean;
  /** 从起点沿射线到命中点的距离；未命中为 Infinity。 */
  distance: number;
  /** 命中点；未命中时退回射线起点。 */
  point: Vec2;
  /** 表面法线，指向射线来源；起点已在形状内部时为零向量。 */
  normal: Vec2;
  /** 起点已经落在形状内部，此时 distance 固定为 0。 */
  inside: boolean;
}

/** 参与遮挡的形状集合。 */
export interface Occluders {
  rects?: readonly Rect[];
  circles?: readonly Circle[];
}

export interface RaycastHit extends RayHit {
  kind: "rect" | "circle" | null;
  /** 命中形状在对应数组里的下标；未命中为 -1。 */
  index: number;
}

export interface LineOfSight {
  clear: boolean;
  /** 起点到终点的距离。 */
  distance: number;
  /** 挡住视线的形状；视线通畅时为 null。 */
  hit: RaycastHit | null;
}

function miss(origin: Vec2): RayHit {
  return {
    hit: false,
    distance: Number.POSITIVE_INFINITY,
    point: { x: origin.x, y: origin.y },
    normal: { x: 0, y: 0 },
    inside: false,
  };
}

/**
 * 射线与轴对齐矩形的相交，使用 slab 方法：
 * 在 x、y 两条轴上各求一个进入/离开时间区间，
 * 两区间重叠的部分就是射线真正落在矩形内的那一段。
 * 较晚的进入时间是命中距离，最先收紧的那个轴给出表面法线。
 */
export function rayAABB(
  origin: Vec2,
  direction: Vec2,
  rect: Rect,
  maxDistance = Number.POSITIVE_INFINITY,
): RayHit {
  const maxX = rect.x + rect.w;
  const maxY = rect.y + rect.h;

  if (
    origin.x >= rect.x &&
    origin.x <= maxX &&
    origin.y >= rect.y &&
    origin.y <= maxY
  ) {
    return {
      hit: true,
      distance: 0,
      point: { x: origin.x, y: origin.y },
      normal: { x: 0, y: 0 },
      inside: true,
    };
  }

  let entry = 0;
  let exit = maxDistance;
  let normal: Vec2 = { x: 0, y: 0 };

  if (Math.abs(direction.x) < EPSILON) {
    // 平行于 x 轴：只有起点已经落在 x 区间内，才可能命中。
    if (origin.x < rect.x || origin.x > maxX) return miss(origin);
  } else {
    const inverse = 1 / direction.x;
    let near = (rect.x - origin.x) * inverse;
    let far = (maxX - origin.x) * inverse;
    let nearNormal: Vec2 = { x: -1, y: 0 };
    if (near > far) {
      // 方向为负：先碰到的是 maxX 那一面。
      const swap = near;
      near = far;
      far = swap;
      nearNormal = { x: 1, y: 0 };
    }
    if (near > entry) {
      entry = near;
      normal = nearNormal;
    }
    exit = Math.min(exit, far);
    if (entry > exit) return miss(origin);
  }

  if (Math.abs(direction.y) < EPSILON) {
    if (origin.y < rect.y || origin.y > maxY) return miss(origin);
  } else {
    const inverse = 1 / direction.y;
    let near = (rect.y - origin.y) * inverse;
    let far = (maxY - origin.y) * inverse;
    let nearNormal: Vec2 = { x: 0, y: -1 };
    if (near > far) {
      const swap = near;
      near = far;
      far = swap;
      nearNormal = { x: 0, y: 1 };
    }
    if (near > entry) {
      entry = near;
      normal = nearNormal;
    }
    exit = Math.min(exit, far);
    if (entry > exit) return miss(origin);
  }

  return {
    hit: true,
    distance: entry,
    point: {
      x: origin.x + direction.x * entry,
      y: origin.y + direction.y * entry,
    },
    normal,
    inside: false,
  };
}

/**
 * 射线与圆的相交：把圆心投影到射线上，先看垂距是否小于半径，
 * 再解出前后两个交点，取较近的那个。起点在圆内时直接返回距离 0。
 */
export function rayCircle(
  origin: Vec2,
  direction: Vec2,
  circle: Circle,
  maxDistance = Number.POSITIVE_INFINITY,
): RayHit {
  const offsetX = origin.x - circle.x;
  const offsetY = origin.y - circle.y;
  const distanceSq = offsetX * offsetX + offsetY * offsetY;
  const radiusSq = circle.r * circle.r;

  if (distanceSq <= radiusSq) {
    return {
      hit: true,
      distance: 0,
      point: { x: origin.x, y: origin.y },
      normal: { x: 0, y: 0 },
      inside: true,
    };
  }

  // 圆心在射线上的投影；为正说明圆在射线背后，越走越远。
  const projection = offsetX * direction.x + offsetY * direction.y;
  if (projection > 0) return miss(origin);

  const perpendicularSq = distanceSq - projection * projection;
  if (perpendicularSq > radiusSq) return miss(origin);

  const halfChord = Math.sqrt(radiusSq - perpendicularSq);
  const distance = -projection - halfChord;
  if (distance < 0 || distance > maxDistance) return miss(origin);

  const point = {
    x: origin.x + direction.x * distance,
    y: origin.y + direction.y * distance,
  };
  return {
    hit: true,
    distance,
    point,
    normal: normalize({ x: point.x - circle.x, y: point.y - circle.y }),
    inside: false,
  };
}

/** 在所有遮挡形状里找最近的一次命中；距离相同时保留先找到的那个。 */
export function raycastNearest(
  origin: Vec2,
  direction: Vec2,
  occluders: Occluders,
  maxDistance = Number.POSITIVE_INFINITY,
): RaycastHit {
  let best: RaycastHit = { ...miss(origin), kind: null, index: -1 };

  const rects = occluders.rects ?? [];
  for (let index = 0; index < rects.length; index += 1) {
    const hit = rayAABB(origin, direction, rects[index], maxDistance);
    if (hit.hit && hit.distance < best.distance) {
      best = { ...hit, kind: "rect", index };
    }
  }

  const circles = occluders.circles ?? [];
  for (let index = 0; index < circles.length; index += 1) {
    const hit = rayCircle(origin, direction, circles[index], maxDistance);
    if (hit.hit && hit.distance < best.distance) {
      best = { ...hit, kind: "circle", index };
    }
  }

  return best;
}

/**
 * 视线检测：把“从 from 看到 to”写成一条长度正好等于两点距离的射线。
 * 射线先撞到东西，就说明中间有遮挡。
 */
export function lineOfSight(from: Vec2, to: Vec2, occluders: Occluders): LineOfSight {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < EPSILON) return { clear: true, distance: 0, hit: null };

  const direction = { x: deltaX / distance, y: deltaY / distance };
  const hit = raycastNearest(from, direction, occluders, distance);
  if (hit.hit) return { clear: false, distance, hit };
  return { clear: true, distance, hit: null };
}
