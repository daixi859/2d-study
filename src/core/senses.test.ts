/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { createTileMap } from "./tilemap";
import { canPerceive, createSensor, inCone, viewPolygon } from "./senses";

const TILE = 32;
const OPEN = Array.from({ length: 10 }, () => "..........");
const WALL_COLUMN = OPEN.map((row, y) => (y === 5 ? row.slice(0, 5) + "#" + row.slice(6) : row));

describe("视野扇形", () => {
  const sensor = createSensor({ x: 0, y: 0 }, { x: 1, y: 0 }, 100, Math.PI / 4);

  it("正前方在扇形内，背后不在", () => {
    expect(inCone(sensor, { x: 60, y: 0 })).toBe(true);
    expect(inCone(sensor, { x: -60, y: 0 })).toBe(false);
  });

  it("超出半角与射程都不算看见", () => {
    expect(inCone(sensor, { x: 20, y: 60 })).toBe(false);
    expect(inCone(sensor, { x: 130, y: 0 })).toBe(false);
    expect(inCone(sensor, { x: 70, y: 70 })).toBe(false);
  });

  it("零朝向按全向处理，只受射程限制", () => {
    const omni = createSensor({ x: 0, y: 0 }, { x: 0, y: 0 }, 100, 0.4);
    expect(inCone(omni, { x: -50, y: 20 })).toBe(true);
    expect(inCone(omni, { x: 120, y: 0 })).toBe(false);
  });

  it("扇形 + 视线：墙后看不见", () => {
    const map = createTileMap(WALL_COLUMN, { tileWidth: TILE, tileHeight: TILE });
    const guard = createSensor({ x: 3.5 * TILE, y: 5.5 * TILE }, { x: 1, y: 0 }, 6 * TILE, 0.5);
    expect(canPerceive(guard, { x: 7.5 * TILE, y: 5.5 * TILE }, map)).toBe(false);
    expect(canPerceive(guard, { x: 4.6 * TILE, y: 5.5 * TILE }, map)).toBe(true);
  });

  it("视野多边形从原点出发，被墙截断时不会超出射程", () => {
    const map = createTileMap(WALL_COLUMN, { tileWidth: TILE, tileHeight: TILE });
    const sensor = createSensor({ x: 3.5 * TILE, y: 5.5 * TILE }, { x: 1, y: 0 }, 200, 0.6);
    const polygon = viewPolygon(sensor, map, 12);
    expect(polygon).toHaveLength(14);
    expect(polygon[0]).toEqual({ x: 3.5 * TILE, y: 5.5 * TILE });
    for (const point of polygon.slice(1)) {
      const distance = Math.hypot(point.x - sensor.origin.x, point.y - sensor.origin.y);
      expect(distance).toBeLessThanOrEqual(200 + 1e-6);
    }
    // 正前方的点应该停在第 5 列墙面上，而不是射程尽头。
    const front = polygon[Math.ceil((polygon.length - 1) / 2)];
    expect(front.x).toBeLessThanOrEqual(5 * TILE + 1e-6);
  });
});
