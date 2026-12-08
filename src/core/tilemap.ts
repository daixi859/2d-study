/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 23 章的“可执行教材”：瓦片地图与瓦片碰撞。
 * 地图是一张二维的瓦片编号表，像素坐标通过除以瓦片尺寸再取整换算到格子坐标。
 * 碰撞查询先算出实体 AABB 覆盖的格子范围，只检查这些格子；
 * 全图扫描则把所有阻挡格展开成矩形，作为“旧做法”的对照。
 */
import { aabbOverlap, type Rect } from "./collision";

export const TILE_EMPTY = 0;
export const TILE_SOLID = 1;

/** 行优先的瓦片地图；originX/originY 是地图左上角在世界中的位置。 */
export interface TileMap {
  width: number;
  height: number;
  tileWidth: number;
  tileHeight: number;
  originX: number;
  originY: number;
  tiles: Uint8Array;
}

export interface TileRef {
  tx: number;
  ty: number;
  /** 行优先索引，等于 ty * width + tx。 */
  index: number;
  value: number;
}

/** 闭区间：minX..maxX、minY..maxY 都包含端点。 */
export interface TileBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface TileQuery {
  /** 只包含落在 map 边界内的瓦片。 */
  tiles: TileRef[];
  /** 已裁剪到 map 内的闭区间；没有候选时 min > max。 */
  bounds: TileBounds;
}

export interface TileMapOptions {
  tileWidth: number;
  tileHeight: number;
  originX?: number;
  originY?: number;
  /** 视为阻挡的字符，默认 "#"。 */
  solid?: string;
}

export interface RectMoveResult {
  x: number;
  y: number;
  hitX: boolean;
  hitY: boolean;
  /** 向下移动时撞到实体，说明角色正踩在上面。 */
  grounded: boolean;
}

export interface TileMoveResult extends RectMoveResult {
  /** x/y 两遍查询一共检查了多少个瓦片槽位（包含空格）。 */
  checks: number;
  /** 两遍查询覆盖的瓦片并集，用于把候选范围画出来。 */
  candidates: TileRef[];
}

const EDGE_EPSILON = 1e-9;

const EMPTY_BOUNDS: TileBounds = {
  minX: 0,
  minY: 0,
  maxX: -1,
  maxY: -1,
};

/**
 * 从字符行创建地图：每个字符一格，"#" 为阻挡，其余为空。
 * 行长度必须一致；地图尺寸不能为零。
 */
export function createTileMap(
  rows: readonly string[],
  options: TileMapOptions,
): TileMap {
  if (rows.length === 0) throw new Error("瓦片地图至少需要一行");
  const width = rows[0].length;
  if (width === 0) throw new Error("瓦片地图至少需要一列");
  if (rows.some((row) => row.length !== width)) {
    throw new Error("瓦片地图的每一行长度必须一致");
  }
  if (!(options.tileWidth > 0) || !(options.tileHeight > 0)) {
    throw new Error("瓦片尺寸必须是正数");
  }

  const solid = options.solid ?? "#";
  const tiles = new Uint8Array(width * rows.length);
  for (let ty = 0; ty < rows.length; ty += 1) {
    for (let tx = 0; tx < width; tx += 1) {
      if (rows[ty][tx] === solid) tiles[ty * width + tx] = TILE_SOLID;
    }
  }

  return {
    width,
    height: rows.length,
    tileWidth: options.tileWidth,
    tileHeight: options.tileHeight,
    originX: options.originX ?? 0,
    originY: options.originY ?? 0,
    tiles,
  };
}

/** 世界像素坐标 → 瓦片坐标。边界恰好在格线上时归入正方向那一格。 */
export function worldToTile(map: TileMap, x: number, y: number): { x: number; y: number } {
  return {
    x: Math.floor((x - map.originX) / map.tileWidth),
    y: Math.floor((y - map.originY) / map.tileHeight),
  };
}

/** 瓦片坐标 → 该格左上角的世界像素坐标。 */
export function tileToWorld(map: TileMap, tx: number, ty: number): { x: number; y: number } {
  return {
    x: map.originX + tx * map.tileWidth,
    y: map.originY + ty * map.tileHeight,
  };
}

/** 越界返回 -1；空格返回 0，阻挡返回 1。 */
export function tileAt(map: TileMap, tx: number, ty: number): number {
  if (tx < 0 || tx >= map.width || ty < 0 || ty >= map.height) return -1;
  return map.tiles[ty * map.width + tx];
}

export function isSolidAt(map: TileMap, tx: number, ty: number): boolean {
  return tileAt(map, tx, ty) === TILE_SOLID;
}

/** 一个瓦片的世界矩形。 */
export function tileRect(map: TileMap, tx: number, ty: number): Rect {
  return {
    x: map.originX + tx * map.tileWidth,
    y: map.originY + ty * map.tileHeight,
    w: map.tileWidth,
    h: map.tileHeight,
  };
}

/**
 * 一个世界矩形覆盖的瓦片闭区间。右/下边界恰好落在格线上时，
 * 不把下一格算进来：ceil(right / tile) - 1 就是为此存在的。
 */
export function tileBoundsForRect(map: TileMap, rect: Rect): TileBounds {
  if (rect.w <= 0 || rect.h <= 0) return { ...EMPTY_BOUNDS };

  const localLeft = rect.x - map.originX;
  const localTop = rect.y - map.originY;
  const localRight = localLeft + rect.w;
  const localBottom = localTop + rect.h;

  return {
    minX: Math.floor(localLeft / map.tileWidth),
    minY: Math.floor(localTop / map.tileHeight),
    // 减去极小量，避免 0.1 + 0.2 这类浮点误差在格线上多算一格。
    maxX: Math.ceil(localRight / map.tileWidth - EDGE_EPSILON) - 1,
    maxY: Math.ceil(localBottom / map.tileHeight - EDGE_EPSILON) - 1,
  };
}

/** 查询一个世界矩形覆盖的所有瓦片；越界部分会被裁掉。 */
export function queryTiles(map: TileMap, rect: Rect): TileQuery {
  const raw = tileBoundsForRect(map, rect);
  const bounds: TileBounds = {
    minX: Math.max(0, raw.minX),
    minY: Math.max(0, raw.minY),
    maxX: Math.min(map.width - 1, raw.maxX),
    maxY: Math.min(map.height - 1, raw.maxY),
  };

  if (bounds.minX > bounds.maxX || bounds.minY > bounds.maxY) {
    return { tiles: [], bounds: { ...EMPTY_BOUNDS } };
  }

  const tiles: TileRef[] = [];
  for (let ty = bounds.minY; ty <= bounds.maxY; ty += 1) {
    for (let tx = bounds.minX; tx <= bounds.maxX; tx += 1) {
      const index = ty * map.width + tx;
      tiles.push({ tx, ty, index, value: map.tiles[index] });
    }
  }

  return { tiles, bounds };
}

/** 只保留阻挡瓦片；空格仍被查询过，只是不参与响应。 */
export function solidTilesInRect(map: TileMap, rect: Rect): TileRef[] {
  return queryTiles(map, rect).tiles.filter((tile) => tile.value === TILE_SOLID);
}

export function collectSolidTileRects(map: TileMap): Rect[] {
  const rects: Rect[] = [];
  for (let ty = 0; ty < map.height; ty += 1) {
    for (let tx = 0; tx < map.width; tx += 1) {
      if (map.tiles[ty * map.width + tx] !== TILE_SOLID) continue;
      rects.push(tileRect(map, tx, ty));
    }
  }
  return rects;
}

export function countSolidTiles(map: TileMap): number {
  let count = 0;
  for (const value of map.tiles) {
    if (value === TILE_SOLID) count += 1;
  }
  return count;
}

/**
 * 分轴解算：先沿 x 移动并对所有实体求重叠，再沿 y 移动并解算。
 * 同一轴上重叠多个矩形时，取最靠外的修正位置，避免顺序影响结果。
 * 这是第 05 章“分轴推出”的直接复用，只是实体列表来自不同的查询方式。
 */
export function moveRectAcrossSolids(
  body: Rect,
  deltaX: number,
  deltaY: number,
  solids: readonly Rect[],
): RectMoveResult {
  let x = body.x;
  let y = body.y;
  let hitX = false;
  let hitY = false;

  if (deltaX !== 0) {
    const moved: Rect = { x: x + deltaX, y, w: body.w, h: body.h };
    if (deltaX > 0) {
      let limit = Number.POSITIVE_INFINITY;
      for (const solid of solids) {
        if (!aabbOverlap(moved, solid)) continue;
        hitX = true;
        limit = Math.min(limit, solid.x - body.w);
      }
      x = hitX ? limit : moved.x;
    } else {
      let limit = Number.NEGATIVE_INFINITY;
      for (const solid of solids) {
        if (!aabbOverlap(moved, solid)) continue;
        hitX = true;
        limit = Math.max(limit, solid.x + solid.w);
      }
      x = hitX ? limit : moved.x;
    }
  }

  if (deltaY !== 0) {
    const moved: Rect = { x, y: y + deltaY, w: body.w, h: body.h };
    if (deltaY > 0) {
      let limit = Number.POSITIVE_INFINITY;
      for (const solid of solids) {
        if (!aabbOverlap(moved, solid)) continue;
        hitY = true;
        limit = Math.min(limit, solid.y - body.h);
      }
      y = hitY ? limit : moved.y;
    } else {
      let limit = Number.NEGATIVE_INFINITY;
      for (const solid of solids) {
        if (!aabbOverlap(moved, solid)) continue;
        hitY = true;
        limit = Math.max(limit, solid.y + solid.h);
      }
      y = hitY ? limit : moved.y;
    }
  }

  return { x, y, hitX, hitY, grounded: hitY && deltaY > 0 };
}

/**
 * 用瓦片查询移动一个矩形：x 轴只查询移动扫过的那一条横向带，
 * y 轴只查询解算后的纵向带。调用方应保证单轴位移小于一块瓦片；
 * 更大的位移请用第 18 章的扫掠 AABB。
 */
export function moveRectThroughTiles(
  map: TileMap,
  body: Rect,
  deltaX: number,
  deltaY: number,
): TileMoveResult {
  const candidates = new Map<number, TileRef>();
  let checks = 0;
  let x = body.x;
  let y = body.y;
  let hitX = false;
  let hitY = false;

  if (deltaX !== 0) {
    const sweep: Rect = {
      x: Math.min(body.x, body.x + deltaX),
      y: body.y,
      w: body.w + Math.abs(deltaX),
      h: body.h,
    };
    const query = queryTiles(map, sweep);
    checks += query.tiles.length;
    for (const tile of query.tiles) candidates.set(tile.index, tile);

    const solids = query.tiles
      .filter((tile) => tile.value === TILE_SOLID)
      .map((tile) => tileRect(map, tile.tx, tile.ty));
    const resolved = moveRectAcrossSolids(body, deltaX, 0, solids);
    x = resolved.x;
    hitX = resolved.hitX;
  }

  if (deltaY !== 0) {
    const sweep: Rect = {
      x,
      y: Math.min(body.y, body.y + deltaY),
      w: body.w,
      h: body.h + Math.abs(deltaY),
    };
    const query = queryTiles(map, sweep);
    checks += query.tiles.length;
    for (const tile of query.tiles) candidates.set(tile.index, tile);

    const solids = query.tiles
      .filter((tile) => tile.value === TILE_SOLID)
      .map((tile) => tileRect(map, tile.tx, tile.ty));
    const resolved = moveRectAcrossSolids(
      { x, y: body.y, w: body.w, h: body.h },
      0,
      deltaY,
      solids,
    );
    y = resolved.y;
    hitY = resolved.hitY;
  }

  return {
    x,
    y,
    hitX,
    hitY,
    grounded: hitY && deltaY > 0,
    checks,
    candidates: [...candidates.values()],
  };
}
