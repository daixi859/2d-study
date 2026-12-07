/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 08 章的竞技场数据：把地图、出生点与核心位置放在纯数据层，
 * 章节演示和单元测试共用同一张地图。
 */
import type { Rect } from "./collision";
import { cellKey, type GridMap, type GridPoint } from "./pathfinding";

export const ARENA_COLS = 20;
export const ARENA_ROWS = 15;
export const ARENA_CELL = 80;
export const ARENA_WORLD = {
  w: ARENA_COLS * ARENA_CELL,
  h: ARENA_ROWS * ARENA_CELL,
} as const;

export interface ArenaLayout {
  map: GridMap;
  /** 每个被阻挡的格子对应一个 80 × 80 的静态碰撞体 */
  solids: Rect[];
  /** 供绘制与小地图使用 */
  blockedCells: GridPoint[];
  playerStart: GridPoint;
  enemyStart: GridPoint;
  pickupCells: GridPoint[];
}

/**
 * 一张固定的小地图：外圈是墙，内部留出可以绕行的缺口。
 * 固定数据让“所有核心都可达”可以用单元测试验证，而不是靠试玩碰运气。
 */
export function createArenaLayout(): ArenaLayout {
  const blockedCells: GridPoint[] = [];
  const block = (x: number, y: number) => {
    blockedCells.push({ x, y });
  };

  // 外圈
  for (let x = 0; x < ARENA_COLS; x += 1) {
    block(x, 0);
    block(x, ARENA_ROWS - 1);
  }
  for (let y = 1; y < ARENA_ROWS - 1; y += 1) {
    block(0, y);
    block(ARENA_COLS - 1, y);
  }

  // 内部墙：竖墙、横墙与一个小方块，故意留出多条绕行路线
  for (let y = 2; y <= 8; y += 1) block(6, y);
  for (let x = 9; x <= 15; x += 1) block(x, 5);
  for (let y = 8; y <= 12; y += 1) block(13, y);
  for (let x = 2; x <= 5; x += 1) block(x, 10);
  block(16, 10);
  block(17, 10);
  block(16, 11);
  block(17, 11);

  const blocked = new Set(blockedCells.map((cell) => cellKey(cell.x, cell.y)));
  const solids = blockedCells.map((cell) => ({
    x: cell.x * ARENA_CELL,
    y: cell.y * ARENA_CELL,
    w: ARENA_CELL,
    h: ARENA_CELL,
  }));

  return {
    map: { cols: ARENA_COLS, rows: ARENA_ROWS, blocked },
    solids,
    blockedCells,
    playerStart: { x: 2, y: 2 },
    enemyStart: { x: 17, y: 12 },
    pickupCells: [
      { x: 4, y: 2 },
      { x: 17, y: 2 },
      { x: 10, y: 13 },
    ],
  };
}

/** 世界坐标 → 网格坐标。负数会自然落入边界外，调用方负责处理。 */
export function worldToCell(x: number, y: number, cellSize = ARENA_CELL): GridPoint {
  return {
    x: Math.floor(x / cellSize),
    y: Math.floor(y / cellSize),
  };
}

/** 网格坐标 → 格子中心的世界坐标。 */
export function cellCenter(cell: GridPoint, cellSize = ARENA_CELL): { x: number; y: number } {
  return {
    x: (cell.x + 0.5) * cellSize,
    y: (cell.y + 0.5) * cellSize,
  };
}
