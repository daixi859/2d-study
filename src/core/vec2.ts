/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 *
 * 第二章的“可执行教材”：所有函数都是纯函数，便于单元测试，也便于在章节里逐条对照公式。
 */

/** 二维向量：对应原书《Vectors》中的 (x, y) 数对。 */
export interface Vec2 {
  x: number;
  y: number;
}

/** 构造向量。 */
export function vec2(x = 0, y = 0): Vec2 {
  return { x, y };
}

/** 向量加法：s = v + u，逐分量相加。 */
export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

/** 向量减法：v - u，逐分量相减。它也是“从 A 指向 B”的方向来源。 */
export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

/** 标量乘法（scalar multiplication）：长度缩放，方向保持不变（负数会反向）。 */
export function scale(v: Vec2, scalar: number): Vec2 {
  return { x: v.x * scalar, y: v.y * scalar };
}

/** 向量长度：||v|| = sqrt(vx² + vy²)。 */
export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

/** 长度的平方。比较距离时优先用它，可以省掉一次开平方。 */
export function lengthSq(v: Vec2): number {
  return v.x * v.x + v.y * v.y;
}

/**
 * 归一化：返回长度为 1、方向相同的单位向量。
 * 零向量没有方向，因此约定返回 (0, 0)，避免除以 0 产生 NaN。
 */
export function normalize(v: Vec2): Vec2 {
  const len = length(v);
  if (len === 0) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

/**
 * 把向量长度限制在 maxLength 以内，方向不变。
 * 原书用它给速度设上限，避免物体越跑越快、穿过薄墙（tunneling）。
 */
export function clampLength(v: Vec2, maxLength: number): Vec2 {
  if (maxLength <= 0) return { x: 0, y: 0 };
  const len = length(v);
  if (len <= maxLength || len === 0) return { x: v.x, y: v.y };
  const factor = maxLength / len;
  return { x: v.x * factor, y: v.y * factor };
}

/** 点积：v · u = vx·ux + vy·uy。可用于判断方向相似度与投影。 */
export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

/** 线性插值：t=0 返回 a，t=1 返回 b。摄像机平滑跟随会用到。 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 两个向量之间的线性插值。 */
export function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** 转换为字符串，方便调试与读数展示。 */
export function formatVec(v: Vec2, digits = 1): string {
  return `(${v.x.toFixed(digits)}, ${v.y.toFixed(digits)})`;
}
