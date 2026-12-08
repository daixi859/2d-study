/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import type { Rect } from "./collision";
import {
  TILE_EMPTY,
  TILE_SOLID,
  collectSolidTileRects,
  countSolidTiles,
  createTileMap,
  isSolidAt,
  moveRectAcrossSolids,
  moveRectThroughTiles,
  queryTiles,
  solidTilesInRect,
  tileAt,
  tileBoundsForRect,
  tileRect,
  tileToWorld,
  worldToTile,
} from "./tilemap";

const OPTIONS = { tileWidth: 10, tileHeight: 10, originX: 5, originY: 7 };

function makeMap(): ReturnType<typeof createTileMap> {
  return createTileMap(["....", ".#..", "...."], OPTIONS);
}

describe("createTileMap", () => {
  it("把字符行展开为瓦片编号，并保留地图原点", () => {
    const map = makeMap();
    expect(map.width).toBe(4);
    expect(map.height).toBe(3);
    expect(map.tileWidth).toBe(10);
    expect(map.originX).toBe(5);
    expect(map.originY).toBe(7);
    expect(tileAt(map, 1, 1)).toBe(TILE_SOLID);
    expect(tileAt(map, 0, 0)).toBe(TILE_EMPTY);
    expect(countSolidTiles(map)).toBe(1);
  });

  it("拒绝空地图、参差的行与非正瓦片尺寸", () => {
    expect(() => createTileMap([], OPTIONS)).toThrow();
    expect(() => createTileMap(["", ""], OPTIONS)).toThrow();
    expect(() => createTileMap(["##", "#"], OPTIONS)).toThrow();
    expect(() =>
      createTileMap(["#"], { tileWidth: 0, tileHeight: 10 }),
    ).toThrow();
  });
});

describe("坐标换算", () => {
  it("像素坐标向下取整到瓦片坐标，格线归入正方向那一格", () => {
    const map = makeMap();
    expect(worldToTile(map, 5, 7)).toEqual({ x: 0, y: 0 });
    expect(worldToTile(map, 14.999, 16.999)).toEqual({ x: 0, y: 0 });
    expect(worldToTile(map, 15, 17)).toEqual({ x: 1, y: 1 });
    expect(worldToTile(map, 4, 6)).toEqual({ x: -1, y: -1 });
    expect(worldToTile(map, 44, 36)).toEqual({ x: 3, y: 2 });
    expect(worldToTile(map, 45, 37)).toEqual({ x: 4, y: 3 });
  });

  it("瓦片坐标换回该格左上角", () => {
    const map = makeMap();
    expect(tileToWorld(map, 0, 0)).toEqual({ x: 5, y: 7 });
    expect(tileToWorld(map, 1, 1)).toEqual({ x: 15, y: 17 });
    expect(tileRect(map, 2, 1)).toEqual({ x: 25, y: 17, w: 10, h: 10 });
  });

  it("越界瓦片返回 -1，且不被当作实体", () => {
    const map = makeMap();
    expect(tileAt(map, -1, 0)).toBe(-1);
    expect(tileAt(map, 4, 0)).toBe(-1);
    expect(tileAt(map, 0, 3)).toBe(-1);
    expect(isSolidAt(map, -1, 0)).toBe(false);
    expect(isSolidAt(map, 1, 1)).toBe(true);
  });
});

describe("queryTiles", () => {
  it("只覆盖一格时返回一格；右/下边界恰好在格线上时不带下一格", () => {
    const map = makeMap();
    const one = queryTiles(map, { x: 5, y: 7, w: 10, h: 10 });
    expect(one.bounds).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
    expect(one.tiles).toHaveLength(1);
    expect(one.tiles[0]).toMatchObject({ tx: 0, ty: 0, value: TILE_EMPTY });

    const touching = queryTiles(map, { x: 6, y: 7, w: 9, h: 10 });
    expect(touching.bounds).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
    expect(touching.tiles).toHaveLength(1);

    const crossing = queryTiles(map, { x: 6, y: 7, w: 10, h: 10 });
    expect(crossing.bounds).toEqual({ minX: 0, minY: 0, maxX: 1, maxY: 0 });
    expect(crossing.tiles).toHaveLength(2);
  });

  it("跨越多个格子时返回矩形范围的笛卡尔积", () => {
    const map = makeMap();
    const query = queryTiles(map, { x: 13, y: 15, w: 5, h: 5 });
    expect(query.bounds).toEqual({ minX: 0, minY: 0, maxX: 1, maxY: 1 });
    expect(query.tiles.map((tile) => `${tile.tx},${tile.ty}`)).toEqual([
      "0,0",
      "1,0",
      "0,1",
      "1,1",
    ]);
    expect(solidTilesInRect(map, { x: 13, y: 15, w: 5, h: 5 })).toHaveLength(1);
  });

  it("把越界部分裁掉，只返回地图内的瓦片", () => {
    const map = makeMap();
    expect(queryTiles(map, { x: 100, y: 100, w: 10, h: 10 }).tiles).toHaveLength(0);
    expect(queryTiles(map, { x: 4, y: 6, w: 2, h: 2 }).tiles).toHaveLength(1);
    expect(queryTiles(map, { x: 44, y: 36, w: 10, h: 10 }).tiles).toHaveLength(1);
    expect(queryTiles(map, { x: 5, y: 7, w: 0, h: 10 }).tiles).toHaveLength(0);
  });

  it("tileBoundsForRect 保留未裁剪的范围，便于对照", () => {
    const map = makeMap();
    expect(tileBoundsForRect(map, { x: 100, y: 100, w: 10, h: 10 })).toEqual({
      minX: 9,
      minY: 9,
      maxX: 10,
      maxY: 10,
    });
  });

  it("全图扫描只收集阻挡格", () => {
    const map = makeMap();
    expect(collectSolidTileRects(map)).toEqual([
      { x: 15, y: 17, w: 10, h: 10 },
    ]);
  });
});

describe("moveRectAcrossSolids", () => {
  it("向右撞墙时停在墙面并报告 hitX", () => {
    const body: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const wall: Rect = { x: 10, y: 0, w: 10, h: 20 };
    const result = moveRectAcrossSolids(body, 5, 0, [wall]);
    expect(result).toMatchObject({ x: 0, y: 0, hitX: true, hitY: false });
  });

  it("恰好贴到墙面但没有穿透时不算命中", () => {
    const body: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const wall: Rect = { x: 20, y: 0, w: 10, h: 20 };
    const result = moveRectAcrossSolids(body, 10, 0, [wall]);
    expect(result).toMatchObject({ x: 10, hitX: false });
  });

  it("同一轴上重叠多个矩形时停在最靠外的那个", () => {
    const body: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const solids: Rect[] = [
      { x: 30, y: 0, w: 10, h: 20 },
      { x: 20, y: 0, w: 10, h: 20 },
    ];
    const right = moveRectAcrossSolids(body, 25, 0, solids);
    expect(right.x).toBe(10);
    const left = moveRectAcrossSolids({ ...body, x: 40 }, -25, 0, solids);
    expect(left.x).toBe(30);
  });

  it("下落时踩在地面上，grounded 为 true", () => {
    const body: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const floor: Rect = { x: 0, y: 20, w: 100, h: 10 };
    const result = moveRectAcrossSolids(body, 0, 15, [floor]);
    expect(result).toMatchObject({ y: 10, hitY: true, grounded: true });
  });

  it("向上撞到天花板时清零在 y 轴上的位置，但不判定落地", () => {
    const body: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const ceiling: Rect = { x: 0, y: -10, w: 100, h: 10 };
    const result = moveRectAcrossSolids(body, 0, -5, [ceiling]);
    expect(result).toMatchObject({ y: 0, hitY: true, grounded: false });
  });
});

describe("moveRectThroughTiles", () => {
  it("只查询移动带覆盖的瓦片，并正确落到地面", () => {
    const map = createTileMap(["....", "....", "####"], {
      tileWidth: 10,
      tileHeight: 10,
    });
    const body: Rect = { x: 5, y: 5, w: 5, h: 5 };
    const result = moveRectThroughTiles(map, body, 0, 20);
    expect(result).toMatchObject({ x: 5, y: 15, hitY: true, grounded: true });
    expect(result.checks).toBe(3);
    expect(result.candidates.map((tile) => `${tile.tx},${tile.ty}`)).toEqual([
      "0,0",
      "0,1",
      "0,2",
    ]);
  });

  it("向右撞墙时只返回重叠列，不扫描整张地图", () => {
    const map = createTileMap([".###", "....", "...."], {
      tileWidth: 10,
      tileHeight: 10,
    });
    const body: Rect = { x: 5, y: 5, w: 5, h: 5 };
    const result = moveRectThroughTiles(map, body, 5, 0);
    expect(result).toMatchObject({ x: 5, hitX: true, hitY: false });
    expect(result.checks).toBe(2);
  });

  it("x 轴解算后的位置会被 y 轴查询沿用", () => {
    const map = createTileMap(["....", "....", "####"], {
      tileWidth: 10,
      tileHeight: 10,
    });
    const body: Rect = { x: 5, y: 5, w: 5, h: 5 };
    const result = moveRectThroughTiles(map, body, 4, 20);
    expect(result).toMatchObject({ x: 9, y: 15, hitY: true, grounded: true });
    // x 扫过 2 格，y 扫过 2 列 × 3 行 = 6 格，共 8 次槽位检查。
    expect(result.checks).toBe(8);
    expect(result.candidates.map((tile) => `${tile.tx},${tile.ty}`)).toEqual([
      "0,0",
      "1,0",
      "0,1",
      "1,1",
      "0,2",
      "1,2",
    ]);
  });
});
