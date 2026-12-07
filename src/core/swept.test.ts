/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { aabbOverlap, type Rect } from "./collision";
import { sweptAABB } from "./swept";

const box = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

describe("sweptAABB", () => {
  it("高速子弹一帧跨过薄墙时仍能命中", () => {
    const bullet = box(0, 0, 10, 10);
    const wall = box(100, -40, 6, 100);
    const result = sweptAABB(bullet, wall, 150, 0);

    expect(result.hit).toBe(true);
    expect(result.startedOverlapping).toBe(false);
    expect(result.time).toBeCloseTo(0.6);
    expect(result.contact).toEqual({ x: 100, y: 5 });
    expect(result.normal).toEqual({ x: -1, y: 0 });

    // 对照：帧末快照已经越过墙，单步 AABB 什么也看不到。
    expect(aabbOverlap({ ...bullet, x: bullet.x + 150 }, wall)).toBe(false);
  });

  it("路径完全没碰到时返回未命中", () => {
    const bullet = box(0, 0, 10, 10);
    const wall = box(100, -120, 6, 40);
    const result = sweptAABB(bullet, wall, 150, 0);

    expect(result.hit).toBe(false);
    expect(result.time).toBe(1);
    expect(result.startedOverlapping).toBe(false);
    expect(result.normal).toEqual({ x: 0, y: 0 });
  });

  it("起点已经重叠时立即命中，不再求解 slab", () => {
    const bullet = box(98, 0, 10, 10);
    const wall = box(100, -10, 6, 40);
    const result = sweptAABB(bullet, wall, 100, 0);

    expect(result.hit).toBe(true);
    expect(result.time).toBe(0);
    expect(result.startedOverlapping).toBe(true);
    expect(result.normal).toEqual({ x: 0, y: 0 });
  });

  it("起点已经在墙后并继续远离时不会命中", () => {
    const bullet = box(130, 0, 10, 10);
    const wall = box(100, -10, 6, 40);
    const result = sweptAABB(bullet, wall, 100, 0);

    expect(result.hit).toBe(false);
    expect(result.time).toBe(1);
    expect(result.startedOverlapping).toBe(false);
  });

  it("零速度未重叠时不命中，已重叠时按起点重叠处理", () => {
    const wall = box(100, -10, 6, 40);
    const outside = sweptAABB(box(0, 0, 10, 10), wall, 0, 0);
    const inside = sweptAABB(box(101, 0, 10, 10), wall, 0, 0);

    expect(outside.hit).toBe(false);
    expect(outside.time).toBe(1);

    expect(inside.hit).toBe(true);
    expect(inside.time).toBe(0);
    expect(inside.startedOverlapping).toBe(true);
  });

  it("向左移动时命中墙的右面，法线指向 +x", () => {
    const bullet = box(150, 0, 10, 10);
    const wall = box(100, -10, 6, 40);
    const result = sweptAABB(bullet, wall, -60, 0);

    expect(result.hit).toBe(true);
    expect(result.time).toBeCloseTo(44 / 60);
    expect(result.contact.x).toBeCloseTo(106);
    expect(result.contact.y).toBeCloseTo(5);
    expect(result.normal).toEqual({ x: 1, y: 0 });
  });

  it("垂直下落时命中墙的顶面，法线指向 -y", () => {
    const bullet = box(98, 0, 10, 10);
    const platform = box(90, 100, 30, 6);
    const result = sweptAABB(bullet, platform, 0, 150);

    expect(result.hit).toBe(true);
    expect(result.time).toBeCloseTo(0.6);
    expect(result.contact).toEqual({ x: 103, y: 100 });
    expect(result.normal).toEqual({ x: 0, y: -1 });
  });

  it("刚好在帧末接触也算命中，接触时间为 1", () => {
    const bullet = box(0, 0, 10, 10);
    const wall = box(110, -10, 6, 40);
    const result = sweptAABB(bullet, wall, 100, 0);

    expect(result.hit).toBe(true);
    expect(result.time).toBe(1);
    expect(result.contact).toEqual({ x: 110, y: 5 });
    expect(result.normal).toEqual({ x: -1, y: 0 });
  });

  it("擦边路径不算命中", () => {
    const bullet = box(0, 0, 10, 10);
    const wall = box(100, 10, 6, 40);
    const result = sweptAABB(bullet, wall, 150, 0);

    expect(result.hit).toBe(false);
    expect(result.time).toBe(1);
  });

  it("极大的单帧位移仍能算出很小的接触时间", () => {
    const bullet = box(0, 0, 10, 10);
    const wall = box(100, -40, 6, 100);
    const result = sweptAABB(bullet, wall, 10_000, 0);

    expect(result.hit).toBe(true);
    expect(result.time).toBeCloseTo(0.009);
    expect(result.contact).toEqual({ x: 100, y: 5 });
  });

  it("默认演示参数：第 14 步整段跨过 6px 墙，扫掠在 t=0.125 拦住", () => {
    const step = 1600 / 60;
    // 与章节的 DEFAULT_START_Y = 200、10px 高的子弹保持一致。
    const before = box(60 + 13 * step, 200, 10, 10);
    const wall = box(420, 100, 6, 224);
    const after = { ...before, x: before.x + step };

    // 单步检测的帧末快照已经在墙右侧，完全看不到穿过墙的过程。
    expect(aabbOverlap(after, wall)).toBe(false);
    // 章节里的“整段穿越”判定：帧初在左、帧末在右。
    expect(before.x + before.w).toBeLessThanOrEqual(wall.x);
    expect(after.x).toBeGreaterThanOrEqual(wall.x + wall.w);

    const result = sweptAABB(before, wall, step, 0);
    expect(result.hit).toBe(true);
    expect(result.time).toBeCloseTo(0.125);
    expect(result.contact).toEqual({ x: 420, y: 205 });
    expect(result.normal).toEqual({ x: -1, y: 0 });
  });

  it("角落同时接触时，用法线主轴给出稳定的单位法线", () => {
    const bullet = box(0, 0, 10, 10);
    const wall = box(50, 50, 20, 20);
    const diagonal = sweptAABB(bullet, wall, 100, 100);

    expect(diagonal.hit).toBe(true);
    expect(diagonal.time).toBeCloseTo(0.4);
    expect(diagonal.normal).toEqual({ x: -1, y: 0 });

    const vertical = sweptAABB(bullet, wall, 110, 100);
    expect(vertical.hit).toBe(true);
    expect(vertical.time).toBeCloseTo(0.4);
    expect(vertical.normal).toEqual({ x: 0, y: -1 });
  });
});
