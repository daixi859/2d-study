/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 18 章的“可执行教材”：扫掠 AABB（swept AABB）。
 * 单步检测只比较帧末位置；扫掠检测把这一帧的位移看成一条线段，
 * 用 slab 方法求 x/y 两轴的进入、离开时间，得到 0..1 的接触时间。
 */
import { aabbOverlap, type Rect } from "./collision";
import type { Vec2 } from "./vec2";

/** 轴对齐包围盒：x/y 是左上角，w/h 是宽高；与第三章的 Rect 语义一致。 */
export type AABB = Rect;

/** 扫掠检测结果。未命中时 time = 1，contact 为位移末端的中心点。 */
export interface SweptAABBResult {
  hit: boolean;
  /** 接触发生在整段位移的哪个比例处，范围 0..1；未命中为 1。 */
  time: number;
  /** 接触点（世界坐标）。 */
  contact: Vec2;
  /** 接触法线，从障碍表面指向移动体；起点已重叠时为 (0, 0)。 */
  normal: Vec2;
  /** 起点已经与障碍重叠，此时 time 固定为 0。 */
  startedOverlapping: boolean;
}

interface SlabInterval {
  entry: number;
  exit: number;
}

const EPSILON = 1e-9;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function centerAt(moving: AABB, deltaX: number, deltaY: number, time: number): Vec2 {
  return {
    x: moving.x + moving.w / 2 + deltaX * time,
    y: moving.y + moving.h / 2 + deltaY * time,
  };
}

/**
 * 单轴 slab：移动区间在 delta 时间内扫过静止区间，
 * 返回两者相交的时间区间 [entry, exit]；整段分离时返回 null。
 * delta 为正表示沿轴正方向移动，为负表示反方向。
 */
function slabInterval(
  movingMin: number,
  movingMax: number,
  solidMin: number,
  solidMax: number,
  delta: number,
): SlabInterval | null {
  if (Math.abs(delta) < EPSILON) {
    // 该轴没有位移：只有起点区间已经重叠，整段路径才可能相交。
    if (movingMax <= solidMin || movingMin >= solidMax) return null;
    return { entry: -Infinity, exit: Infinity };
  }

  if (delta > 0) {
    return {
      entry: (solidMin - movingMax) / delta,
      exit: (solidMax - movingMin) / delta,
    };
  }

  return {
    entry: (solidMax - movingMin) / delta,
    exit: (solidMin - movingMax) / delta,
  };
}

function miss(moving: AABB, deltaX: number, deltaY: number): SweptAABBResult {
  return {
    hit: false,
    time: 1,
    contact: centerAt(moving, deltaX, deltaY, 1),
    normal: { x: 0, y: 0 },
    startedOverlapping: false,
  };
}

/**
 * 扫掠 AABB：移动盒从当前位置出发，位移为 (deltaX, deltaY)，
 * 判断它在 0..1 之间是否碰到静止盒，并返回最早接触的时间与位置。
 *
 * 处理四种边界情况：
 * - 起点已经重叠：hit = true、time = 0、startedOverlapping = true；
 * - 路径完全没碰到：hit = false、time = 1；
 * - 起点已经在障碍后方并继续远离：同样返回未命中；
 * - 零速度：未重叠时不命中，已重叠时按“起点重叠”处理。
 */
export function sweptAABB(
  moving: AABB,
  solid: AABB,
  deltaX: number,
  deltaY: number,
): SweptAABBResult {
  if (aabbOverlap(moving, solid)) {
    const center = centerAt(moving, 0, 0, 0);
    return {
      hit: true,
      time: 0,
      contact: {
        x: clamp(center.x, solid.x, solid.x + solid.w),
        y: clamp(center.y, solid.y, solid.y + solid.h),
      },
      normal: { x: 0, y: 0 },
      startedOverlapping: true,
    };
  }

  const xSlab = slabInterval(
    moving.x,
    moving.x + moving.w,
    solid.x,
    solid.x + solid.w,
    deltaX,
  );
  const ySlab = slabInterval(
    moving.y,
    moving.y + moving.h,
    solid.y,
    solid.y + solid.h,
    deltaY,
  );

  // 某一轴整段都没有重叠，两个盒子的路径不可能相交。
  if (!xSlab || !ySlab) return miss(moving, deltaX, deltaY);

  // 两条轴都进入才算真正碰撞：进入取较晚者，离开取较早者。
  const entry = Math.max(xSlab.entry, ySlab.entry);
  const exit = Math.min(xSlab.exit, ySlab.exit);
  if (entry > exit || entry > 1 + EPSILON || exit < -EPSILON) {
    return miss(moving, deltaX, deltaY);
  }
  // 起点贴着墙面但已经开始远离：只在 t=0 接触，之后不会再相遇。
  if (exit <= EPSILON && entry < -EPSILON) {
    return miss(moving, deltaX, deltaY);
  }

  const time = Math.min(1, Math.max(0, entry));

  let normal: Vec2;
  if (xSlab.entry > ySlab.entry + EPSILON) {
    normal = { x: deltaX > 0 ? -1 : 1, y: 0 };
  } else if (ySlab.entry > xSlab.entry + EPSILON) {
    normal = { x: 0, y: deltaY > 0 ? -1 : 1 };
  } else {
    // 角落同时接触：把位移更大的轴当作主法线，结果仍然是单位轴向量。
    normal =
      Math.abs(deltaX) >= Math.abs(deltaY)
        ? { x: deltaX > 0 ? -1 : 1, y: 0 }
        : { x: 0, y: deltaY > 0 ? -1 : 1 };
  }

  const center = centerAt(moving, deltaX, deltaY, time);
  const contact: Vec2 =
    normal.x !== 0
      ? {
          x: normal.x < 0 ? solid.x : solid.x + solid.w,
          y: clamp(center.y, solid.y, solid.y + solid.h),
        }
      : {
          x: clamp(center.x, solid.x, solid.x + solid.w),
          y: normal.y < 0 ? solid.y : solid.y + solid.h,
        };

  return {
    hit: true,
    time,
    contact,
    normal,
    startedOverlapping: false,
  };
}
