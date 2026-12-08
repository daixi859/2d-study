/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 二维摄像机：位置、死区跟随与世界边界钳制。
 * 第 04 章用内联代码演示了同样的事；这里抽成不依赖 Canvas 的纯函数，
 * 任何俯视角游戏都能直接拿去用。
 */

import type { Rect } from "./collision";
import type { Vec2 } from "./vec2";

export interface Camera2D {
  /** 视口左上角在世界坐标里的位置。 */
  x: number;
  y: number;
  /** 视口尺寸（世界像素，通常等于画布逻辑尺寸）。 */
  width: number;
  height: number;
}

export interface FollowOptions {
  /** 死区占视口的比例：0.2 表示中央 20% 是“角色可以自由走动”的区域。 */
  deadzoneX?: number;
  deadzoneY?: number;
  /** 世界尺寸；给出时摄像机不会越出地图。 */
  world?: { width: number; height: number };
}

export function createCamera2D(width: number, height: number, x = 0, y = 0): Camera2D {
  return { x, y, width, height };
}

/** 让摄像机的中心跟随目标，但目标在死区内时保持不动。 */
export function followCamera(
  camera: Camera2D,
  target: Vec2,
  options: FollowOptions = {},
): void {
  const dzX = Math.max(0, Math.min(1, options.deadzoneX ?? 0.2)) * camera.width;
  const dzY = Math.max(0, Math.min(1, options.deadzoneY ?? 0.16)) * camera.height;
  const centerX = camera.x + camera.width / 2;
  const centerY = camera.y + camera.height / 2;

  if (target.x < centerX - dzX / 2) {
    camera.x += target.x - (centerX - dzX / 2);
  } else if (target.x > centerX + dzX / 2) {
    camera.x += target.x - (centerX + dzX / 2);
  }

  if (target.y < centerY - dzY / 2) {
    camera.y += target.y - (centerY - dzY / 2);
  } else if (target.y > centerY + dzY / 2) {
    camera.y += target.y - (centerY + dzY / 2);
  }

  if (options.world) clampCamera(camera, options.world.width, options.world.height);
}

/** 把视口钳进世界；世界比视口还小时居中显示。 */
export function clampCamera(camera: Camera2D, worldWidth: number, worldHeight: number): void {
  camera.x =
    worldWidth <= camera.width
      ? (worldWidth - camera.width) / 2
      : Math.max(0, Math.min(worldWidth - camera.width, camera.x));
  camera.y =
    worldHeight <= camera.height
      ? (worldHeight - camera.height) / 2
      : Math.max(0, Math.min(worldHeight - camera.height, camera.y));
}

export function worldToScreen(camera: Camera2D, point: Vec2): Vec2 {
  return { x: point.x - camera.x, y: point.y - camera.y };
}

export function screenToWorld(camera: Camera2D, point: Vec2): Vec2 {
  return { x: point.x + camera.x, y: point.y + camera.y };
}

export function cameraRect(camera: Camera2D): Rect {
  return { x: camera.x, y: camera.y, w: camera.width, h: camera.height };
}

/** 快速裁剪判断：矩形是否可能出现在视口内。 */
export function isRectVisible(camera: Camera2D, rect: Rect): boolean {
  return (
    rect.x + rect.w >= camera.x &&
    rect.x <= camera.x + camera.width &&
    rect.y + rect.h >= camera.y &&
    rect.y <= camera.y + camera.height
  );
}
