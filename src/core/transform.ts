/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 *
 * 第六章的“可执行教材”：把局部坐标、父变换与世界坐标写成纯函数。
 * 约定与 Canvas 一致：x 向右，y 向下，正角度在屏幕上顺时针旋转。
 */
import type { Vec2 } from "./vec2";

/** 二维仿射变换：平移 + 旋转 + 均匀缩放。 */
export interface Transform2D {
  x: number;
  y: number;
  /** 弧度，正方向在 Canvas 中是顺时针。 */
  rotation: number;
  scale: number;
}

/** 单位变换：不移动、不旋转、不缩放。 */
export function identityTransform(): Transform2D {
  return { x: 0, y: 0, rotation: 0, scale: 1 };
}

/**
 * 把一个局部点变换到父空间。
 * 顺序是“先缩放、再旋转、最后平移”，这也是 2D 引擎里最常见的 TRS 组合顺序。
 */
export function transformPoint(parent: Transform2D, point: Vec2): Vec2 {
  const cos = Math.cos(parent.rotation);
  const sin = Math.sin(parent.rotation);
  return {
    x: parent.x + (point.x * cos - point.y * sin) * parent.scale,
    y: parent.y + (point.x * sin + point.y * cos) * parent.scale,
  };
}

/**
 * 组合父子变换，得到子节点的世界变换。
 * 子节点的世界旋转 = 父旋转 + 子局部旋转；世界缩放 = 父缩放 × 子局部缩放。
 */
export function composeTransforms(parent: Transform2D, local: Transform2D): Transform2D {
  const position = transformPoint(parent, { x: local.x, y: local.y });
  return {
    x: position.x,
    y: position.y,
    rotation: parent.rotation + local.rotation,
    scale: parent.scale * local.scale,
  };
}

/** 把弧度转换成 [0, 360) 的角度，方便读数展示。 */
export function toDegrees(rotation: number): number {
  const degrees = (rotation * 180) / Math.PI;
  return ((degrees % 360) + 360) % 360;
}
