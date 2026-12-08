/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 瓦片网格上的射线（Amanatides & Woo 的 DDA）。
 * 第 22 章用矩形列表做视线遮挡；那一套对静态大世界太慢。
 * 这里直接沿格子走，每一步只查一个瓦片，适合视野与子弹。
 */

import type { TileMap } from "./tilemap";
import { isSolidAt, worldToTile } from "./tilemap";
import type { Vec2 } from "./vec2";

export interface GridRayHit {
  /** 是否被实心瓦片挡住。 */
  blocked: boolean;
  /** 挡住射线的格子；未挡住时是终点所在格。 */
  cell: { x: number; y: number };
  /** 进入阻挡格的世界坐标；未挡住时等于终点。 */
  point: Vec2;
  /** 起点到 point 的距离。 */
  distance: number;
  /** 起点到终点的总距离。 */
  length: number;
}

/**
 * 从 from 射线到 to，返回第一个实心瓦片与进入点。
 * 起点所在的格子不参与判定：角色贴着墙站时，视野不应该被自己脚下那格挡掉。
 */
export function raycastTiles(map: TileMap, from: Vec2, to: Vec2): GridRayHit {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const endCell = worldToTile(map, to.x, to.y);

  if (length <= 1e-9) {
    return { blocked: false, cell: endCell, point: to, distance: 0, length: 0 };
  }

  const dirX = dx / length;
  const dirY = dy / length;
  let tx = Math.floor((from.x - map.originX) / map.tileWidth);
  let ty = Math.floor((from.y - map.originY) / map.tileHeight);

  const stepX = dirX > 1e-9 ? 1 : dirX < -1e-9 ? -1 : 0;
  const stepY = dirY > 1e-9 ? 1 : dirY < -1e-9 ? -1 : 0;

  const nextBoundaryX =
    map.originX + (stepX > 0 ? tx + 1 : tx) * map.tileWidth;
  const nextBoundaryY =
    map.originY + (stepY > 0 ? ty + 1 : ty) * map.tileHeight;

  let tMaxX = stepX === 0 ? Infinity : (nextBoundaryX - from.x) / dirX;
  let tMaxY = stepY === 0 ? Infinity : (nextBoundaryY - from.y) / dirY;
  const tDeltaX = stepX === 0 ? Infinity : map.tileWidth / Math.abs(dirX);
  const tDeltaY = stepY === 0 ? Infinity : map.tileHeight / Math.abs(dirY);

  // 浮点误差会让 tMax 出现极小的负数，钳到 0 再走第一步。
  tMaxX = Math.max(tMaxX, 0);
  tMaxY = Math.max(tMaxY, 0);

  let t = 0;
  // 最坏情况是一条射线穿过整张地图，循环次数上限取格子数之和再加余量。
  const guard = (map.width + map.height) * 2 + 4;
  for (let i = 0; i < guard; i += 1) {
    if (tMaxX < tMaxY) {
      t = tMaxX;
      tx += stepX;
      tMaxX += tDeltaX;
    } else {
      t = tMaxY;
      ty += stepY;
      tMaxY += tDeltaY;
    }

    if (t > length) break;
    if (isSolidAt(map, tx, ty)) {
      return {
        blocked: true,
        cell: { x: tx, y: ty },
        point: { x: from.x + dirX * t, y: from.y + dirY * t },
        distance: t,
        length,
      };
    }
  }

  return { blocked: false, cell: endCell, point: to, distance: length, length };
}

/** 视线是否被瓦片挡住：视野、隔墙喊话、子弹都能用。 */
export function tilesBlockLine(map: TileMap, from: Vec2, to: Vec2): boolean {
  return raycastTiles(map, from, to).blocked;
}
