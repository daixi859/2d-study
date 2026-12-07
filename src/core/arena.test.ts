/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 08 章的竞技场必须真的“走得通”：出生点、核心与敌人之间的路径
 * 用和演示相同的 findPath 验证，避免地图改动后出现无法通关的角落。
 */
import { describe, expect, it } from "vitest";
import { ARENA_CELL, cellCenter, createArenaLayout, worldToCell } from "./arena";
import { cellKey, findPath, manhattan } from "./pathfinding";

describe("arena layout", () => {
  const layout = createArenaLayout();

  it("keeps spawn points and pickups on open cells", () => {
    const points = [layout.playerStart, layout.enemyStart, ...layout.pickupCells];
    for (const point of points) {
      expect(layout.map.blocked.has(cellKey(point.x, point.y))).toBe(false);
    }
  });

  it("walls off the outer border", () => {
    for (let x = 0; x < layout.map.cols; x += 1) {
      expect(layout.map.blocked.has(cellKey(x, 0))).toBe(true);
      expect(layout.map.blocked.has(cellKey(x, layout.map.rows - 1))).toBe(true);
    }
    for (let y = 0; y < layout.map.rows; y += 1) {
      expect(layout.map.blocked.has(cellKey(0, y))).toBe(true);
      expect(layout.map.blocked.has(cellKey(layout.map.cols - 1, y))).toBe(true);
    }
  });

  it("reaches every pickup from the player start", () => {
    for (const pickup of layout.pickupCells) {
      const result = findPath(layout.map, layout.playerStart, pickup, manhattan);
      expect(result.path).not.toBeNull();
      expect(result.cost).toBeGreaterThan(0);
    }
  });

  it("lets the enemy reach the player start", () => {
    const result = findPath(layout.map, layout.enemyStart, layout.playerStart, manhattan);
    expect(result.path).not.toBeNull();
    expect(result.cost).toBeGreaterThan(0);
  });

  it("converts world positions and cell centers consistently", () => {
    const cell = { x: 4, y: 2 };
    const center = cellCenter(cell);
    expect(center).toEqual({ x: 360, y: 200 });
    expect(worldToCell(center.x, center.y)).toEqual(cell);
    expect(worldToCell(0, 0)).toEqual({ x: 0, y: 0 });
    expect(worldToCell(ARENA_CELL - 0.001, ARENA_CELL - 0.001)).toEqual({ x: 0, y: 0 });
    expect(worldToCell(ARENA_CELL, ARENA_CELL)).toEqual({ x: 1, y: 1 });
  });
});
