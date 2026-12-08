/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 感知（perception）：视野扇形 + 视线遮挡。
 * 第 09 章的状态机只做半径判定；第 22 章补了视线。这里把两者合成
 * 一个传感器，并把“能看见”与“画出来的视野多边形”放在同一处，
 * 保证调试层与实际判定永远一致。
 */

import { raycastTiles } from "./gridRay";
import type { TileMap } from "./tilemap";
import { dot, length, lengthSq, sub, type Vec2 } from "./vec2";

export interface Sensor {
  origin: Vec2;
  /** 朝向，不必归一化；零向量按“全向”处理。 */
  facing: Vec2;
  range: number;
  /** 半角（弧度）：0.6 表示左右各 0.6 rad，总视角 1.2 rad。 */
  halfAngle: number;
}

export function createSensor(
  origin: Vec2,
  facing: Vec2,
  range: number,
  halfAngle: number,
): Sensor {
  return { origin, facing, range, halfAngle };
}

/** 目标是否落在扇形内（不考虑墙）。 */
export function inCone(sensor: Sensor, target: Vec2): boolean {
  const offset = sub(target, sensor.origin);
  const distanceSq = lengthSq(offset);
  if (distanceSq > sensor.range * sensor.range) return false;
  if (distanceSq < 1e-9) return true;
  const facingLength = length(sensor.facing);
  if (facingLength < 1e-9) return true;
  const cosLimit = Math.cos(Math.max(0, sensor.halfAngle));
  return dot(offset, sensor.facing) / (Math.sqrt(distanceSq) * facingLength) >= cosLimit;
}

/** 扇形 + 瓦片视线：这是守卫“真的看见”的判定。 */
export function canPerceive(sensor: Sensor, target: Vec2, map: TileMap): boolean {
  return inCone(sensor, target) && !raycastTiles(map, sensor.origin, target).blocked;
}

/**
 * 用于绘制的视野多边形：从原点向扇形边缘打 `rays` 条射线，
 * 被墙挡住时取命中点，否则取射程端点。返回顶点按角度递增排列。
 */
export function viewPolygon(sensor: Sensor, map: TileMap, rays = 24): Vec2[] {
  const count = Math.max(2, Math.floor(rays));
  const facingLength = length(sensor.facing);
  const base =
    facingLength < 1e-9
      ? 0
      : Math.atan2(sensor.facing.y, sensor.facing.x);
  const points: Vec2[] = [{ x: sensor.origin.x, y: sensor.origin.y }];

  for (let i = 0; i <= count; i += 1) {
    const angle = base - sensor.halfAngle + (sensor.halfAngle * 2 * i) / count;
    const end: Vec2 = {
      x: sensor.origin.x + Math.cos(angle) * sensor.range,
      y: sensor.origin.y + Math.sin(angle) * sensor.range,
    };
    const hit = raycastTiles(map, sensor.origin, end);
    points.push(hit.blocked ? hit.point : end);
  }

  return points;
}
