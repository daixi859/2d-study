/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { findPath } from "../core/pathfinding";
import {
  cellCenter,
  createMuseum,
  isWalkableCell,
  MUSEUM_COLS,
  MUSEUM_ROWS_TEXT,
  MUSEUM_ROWS,
  MUSEUM_TILE,
  MUSEUM_WORLD,
  pedestalNeighbors,
} from "./layout";

const museum = createMuseum();

describe("展馆布局", () => {
  it("每行等宽，行数与常量一致", () => {
    expect(MUSEUM_ROWS_TEXT).toHaveLength(MUSEUM_ROWS);
    for (const row of MUSEUM_ROWS_TEXT) {
      expect(row).toHaveLength(MUSEUM_COLS);
    }
  });

  it("地图尺寸与世界尺寸一致", () => {
    expect(museum.map.tileWidth).toBe(MUSEUM_TILE);
    expect(museum.map.width).toBe(MUSEUM_COLS);
    expect(museum.map.height).toBe(MUSEUM_ROWS);
    expect(MUSEUM_WORLD).toEqual({
      width: MUSEUM_COLS * MUSEUM_TILE,
      height: MUSEUM_ROWS * MUSEUM_TILE,
    });
  });

  it("出生点与出口都站在地板上", () => {
    expect(isWalkableCell(museum.grid, museum.spawnCell)).toBe(true);
    for (const cell of museum.exitCells) {
      expect(isWalkableCell(museum.grid, cell)).toBe(true);
    }
    expect(museum.spawn).toEqual(cellCenter(museum.spawnCell));
    expect(museum.exit.w).toBe(museum.exitCells.length * MUSEUM_TILE);
  });

  it("每件藏品都在实心展台上，并且旁边能站人", () => {
    for (const relic of museum.relics) {
      expect(isWalkableCell(museum.grid, relic.cell)).toBe(false);
      const open = pedestalNeighbors(relic.cell).filter((cell) =>
        isWalkableCell(museum.grid, cell),
      );
      expect(open.length).toBeGreaterThan(0);
    }
  });

  it("三件藏品与出口都能从出生点走到", () => {
    for (const relic of museum.relics) {
      const target = pedestalNeighbors(relic.cell).find((cell) =>
        isWalkableCell(museum.grid, cell),
      );
      expect(target).toBeDefined();
      expect(findPath(museum.grid, museum.spawnCell, target!).path).not.toBeNull();
    }
    expect(findPath(museum.grid, museum.spawnCell, museum.exitCells[0]).path).not.toBeNull();
  });

  it("守卫巡逻点都在可行走区域", () => {
    for (const guard of museum.guards) {
      expect(guard.route.length).toBeGreaterThanOrEqual(3);
      for (const point of guard.route) {
        expect(isWalkableCell(museum.grid, point)).toBe(true);
      }
    }
  });

  it("中央雕塑的六个格子都是实心的", () => {
    const { x, y, w, h } = museum.sculpture;
    for (let ty = y / MUSEUM_TILE; ty < (y + h) / MUSEUM_TILE; ty += 1) {
      for (let tx = x / MUSEUM_TILE; tx < (x + w) / MUSEUM_TILE; tx += 1) {
        expect(isWalkableCell(museum.grid, { x: tx, y: ty })).toBe(false);
      }
    }
  });
});
