/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { createTileMap } from "./tilemap";
import { raycastTiles, tilesBlockLine } from "./gridRay";

const TILE = 32;

function mapWith(rows: string[]) {
  return createTileMap(rows, { tileWidth: TILE, tileHeight: TILE });
}

// 第 5 列整列是墙，其余为空。
const WALL_COLUMN = [
  "..........",
  "..........",
  "..........",
  "..........",
  "..........",
  ".....#....",
  "..........",
  "..........",
  "..........",
  "..........",
];

// 第 5 列只在上下两端有墙，中间 (5,5) 是缺口。
const WALL_WITH_GAP = [
  ".....#....",
  ".....#....",
  ".....#....",
  ".....#....",
  ".....#....",
  "..........",
  ".....#....",
  ".....#....",
  ".....#....",
  ".....#....",
];

describe("瓦片射线", () => {
  it("水平射线在墙前停下，并给出进入点", () => {
    const map = mapWith(WALL_COLUMN);
    const hit = raycastTiles(map, { x: 2.5 * TILE, y: 5.5 * TILE }, { x: 8.5 * TILE, y: 5.5 * TILE });
    expect(hit.blocked).toBe(true);
    expect(hit.cell).toEqual({ x: 5, y: 5 });
    expect(hit.distance).toBeCloseTo(2.5 * TILE, 6);
    expect(hit.point.x).toBeCloseTo(5 * TILE, 6);
    expect(hit.length).toBeCloseTo(6 * TILE, 6);
  });

  it("缝隙里的射线不受遮挡", () => {
    const map = mapWith(WALL_WITH_GAP);
    const hit = raycastTiles(map, { x: 2.5 * TILE, y: 5.5 * TILE }, { x: 8.5 * TILE, y: 5.5 * TILE });
    expect(hit.blocked).toBe(false);
    expect(hit.point).toEqual({ x: 8.5 * TILE, y: 5.5 * TILE });
    expect(hit.cell).toEqual({ x: 8, y: 5 });
  });

  it("斜向射线也能在正确的格子命中", () => {
    const map = mapWith(WALL_COLUMN);
    const hit = raycastTiles(map, { x: 4.5 * TILE, y: 4.5 * TILE }, { x: 6.5 * TILE, y: 6.5 * TILE });
    expect(hit.blocked).toBe(true);
    expect(hit.cell).toEqual({ x: 5, y: 5 });
  });

  it("终点在墙之前时不算遮挡", () => {
    const map = mapWith(WALL_COLUMN);
    const hit = raycastTiles(map, { x: 2.5 * TILE, y: 5.5 * TILE }, { x: 4.5 * TILE, y: 5.5 * TILE });
    expect(hit.blocked).toBe(false);
  });

  it("零长度射线不阻挡，tilesBlockLine 与结果一致", () => {
    const map = mapWith(WALL_COLUMN);
    const point = { x: 2.5 * TILE, y: 5.5 * TILE };
    expect(raycastTiles(map, point, point).blocked).toBe(false);
    expect(tilesBlockLine(map, point, { x: 8.5 * TILE, y: 5.5 * TILE })).toBe(true);
    expect(tilesBlockLine(map, point, { x: 9.5 * TILE, y: 1.5 * TILE })).toBe(false);
  });
});
