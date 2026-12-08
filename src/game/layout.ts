/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 毕业作品《闭馆之后》的展馆数据：地图、藏品、守卫巡逻路线与出生点。
 * 和竞技场模块一样，这里只放纯数据；模拟与渲染都从这份数据出发，
 * 单元测试直接验证“每件藏品都走得到”。
 */
import type { Rect } from "../core/collision";
import { cellKey, type GridMap, type GridPoint } from "../core/pathfinding";
import { createTileMap, type TileMap } from "../core/tilemap";
import type { Vec2 } from "../core/vec2";

export const MUSEUM_TILE = 40;
export const MUSEUM_COLS = 40;
export const MUSEUM_ROWS = 24;
export const MUSEUM_WORLD = {
  width: MUSEUM_COLS * MUSEUM_TILE,
  height: MUSEUM_ROWS * MUSEUM_TILE,
} as const;

/**
 * 展馆平面。字符含义：
 * `#` 墙、`x` 藏品展台、`s` 柱子/长椅/中央雕塑、`P` 出生点、
 * `E` 出口区、`.` 地板。第 9 行是三道门，把北侧三个展室与大厅隔开。
 */
export const MUSEUM_ROWS_TEXT = [
  "########################################",
  "#............#............#............#",
  "#............#............#............#",
  "#..........s.#..........s.#.........s..#",
  "#............#............#............#",
  "#......x.....#.....x......#....x.......#",
  "#............#............#............#",
  "#..s.........#.s..........#.s..........#",
  "#............#............#............#",
  "#######..##########..##########..#######",
  "#......................................#",
  "#......................................#",
  "#......................................#",
  "#.....s......s............s......s.....#",
  "#......................................#",
  "#.................sss..................#",
  "#.................sss..................#",
  "#......................................#",
  "#.....s......s............s......s.....#",
  "#......................................#",
  "#....P.................................#",
  "#........s.............s...............#",
  "#................................EEE...#",
  "########################################",
] as const;

export type RelicId = "A" | "B" | "C";

export interface RelicDef {
  id: RelicId;
  name: string;
  cell: GridPoint;
}

export interface GuardDef {
  id: string;
  name: string;
  /** 巡逻路线（格子中心），首尾自动循环。 */
  route: readonly GridPoint[];
}

export interface SolidBlock {
  kind: "pedestal" | "pillar";
  cell: GridPoint;
  rect: Rect;
}

export interface RoomTint {
  name: string;
  rect: Rect;
}

export interface MuseumLayout {
  rows: readonly string[];
  map: TileMap;
  grid: GridMap;
  relics: readonly RelicDef[];
  guards: readonly GuardDef[];
  spawnCell: GridPoint;
  spawn: Vec2;
  exitCells: readonly GridPoint[];
  exit: Rect;
  /** 所有实心装饰：展台单独区分，供拾取判定与绘制使用。 */
  blocks: readonly SolidBlock[];
  /** 3×2 的中央雕塑，绘制成一整块。 */
  sculpture: Rect;
  rooms: readonly RoomTint[];
}

const RELICS: readonly RelicDef[] = [
  { id: "A", name: "青铜沙漏", cell: { x: 7, y: 5 } },
  { id: "B", name: "航海钟", cell: { x: 19, y: 5 } },
  { id: "C", name: "蚀刻星盘", cell: { x: 31, y: 5 } },
];

const GUARDS: readonly GuardDef[] = [
  {
    id: "west",
    name: "西厅守卫",
    route: [
      { x: 5, y: 4 },
      { x: 10, y: 4 },
      { x: 10, y: 7 },
      { x: 5, y: 7 },
    ],
  },
  {
    id: "east",
    name: "东厅守卫",
    route: [
      { x: 29, y: 4 },
      { x: 35, y: 4 },
      { x: 35, y: 7 },
      { x: 29, y: 7 },
    ],
  },
  {
    id: "hall",
    name: "大厅守卫",
    route: [
      { x: 10, y: 12 },
      { x: 28, y: 12 },
      { x: 34, y: 19 },
      { x: 12, y: 19 },
    ],
  },
];

export function cellCenter(cell: GridPoint): Vec2 {
  return {
    x: (cell.x + 0.5) * MUSEUM_TILE,
    y: (cell.y + 0.5) * MUSEUM_TILE,
  };
}

export function cellRect(cell: GridPoint): Rect {
  return {
    x: cell.x * MUSEUM_TILE,
    y: cell.y * MUSEUM_TILE,
    w: MUSEUM_TILE,
    h: MUSEUM_TILE,
  };
}

export const SPAWN_CELL: GridPoint = { x: 5, y: 20 };
export const EXIT_CELLS: readonly GridPoint[] = [
  { x: 33, y: 22 },
  { x: 34, y: 22 },
  { x: 35, y: 22 },
];

const SCULPTURE_CELLS: readonly GridPoint[] = [
  { x: 18, y: 15 },
  { x: 19, y: 15 },
  { x: 20, y: 15 },
  { x: 18, y: 16 },
  { x: 19, y: 16 },
  { x: 20, y: 16 },
];

function isSculpture(cell: GridPoint): boolean {
  return SCULPTURE_CELLS.some((item) => item.x === cell.x && item.y === cell.y);
}

export function createMuseum(): MuseumLayout {
  const rows = MUSEUM_ROWS_TEXT;
  const blocked = new Set<string>();
  const blocks: SolidBlock[] = [];

  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y];
    for (let x = 0; x < row.length; x += 1) {
      const char = row[x];
      if (char === "#") {
        blocked.add(cellKey(x, y));
      } else if (char === "s") {
        blocked.add(cellKey(x, y));
        if (!isSculpture({ x, y })) {
          blocks.push({ kind: "pillar", cell: { x, y }, rect: cellRect({ x, y }) });
        }
      } else if (char === "x") {
        blocked.add(cellKey(x, y));
        blocks.push({ kind: "pedestal", cell: { x, y }, rect: cellRect({ x, y }) });
      }
    }
  }

  // 交给 createTileMap 时，所有实心装饰都当作墙：# 之外再补 x / s。
  const solidRows = rows.map((row) => row.replace(/[xs]/g, "#"));
  const map = createTileMap(solidRows, {
    tileWidth: MUSEUM_TILE,
    tileHeight: MUSEUM_TILE,
    solid: "#",
  });

  return {
    rows,
    map,
    grid: { cols: MUSEUM_COLS, rows: MUSEUM_ROWS, blocked },
    relics: RELICS,
    guards: GUARDS,
    spawnCell: SPAWN_CELL,
    spawn: cellCenter(SPAWN_CELL),
    exitCells: EXIT_CELLS,
    exit: {
      x: Math.min(...EXIT_CELLS.map((cell) => cell.x)) * MUSEUM_TILE,
      y: EXIT_CELLS[0].y * MUSEUM_TILE,
      w: EXIT_CELLS.length * MUSEUM_TILE,
      h: MUSEUM_TILE,
    },
    blocks,
    sculpture: {
      x: 18 * MUSEUM_TILE,
      y: 15 * MUSEUM_TILE,
      w: 3 * MUSEUM_TILE,
      h: 2 * MUSEUM_TILE,
    },
    rooms: [
      { name: "西展室", rect: { x: 1 * MUSEUM_TILE, y: 1 * MUSEUM_TILE, w: 12 * MUSEUM_TILE, h: 8 * MUSEUM_TILE } },
      { name: "中展室", rect: { x: 14 * MUSEUM_TILE, y: 1 * MUSEUM_TILE, w: 12 * MUSEUM_TILE, h: 8 * MUSEUM_TILE } },
      { name: "东展室", rect: { x: 27 * MUSEUM_TILE, y: 1 * MUSEUM_TILE, w: 12 * MUSEUM_TILE, h: 8 * MUSEUM_TILE } },
      { name: "大厅", rect: { x: 1 * MUSEUM_TILE, y: 10 * MUSEUM_TILE, w: 38 * MUSEUM_TILE, h: 13 * MUSEUM_TILE } },
    ],
  };
}

/** 判断某个格子是否可走（不在 blocked 集合里）。 */
export function isWalkableCell(grid: GridMap, cell: GridPoint): boolean {
  return grid.blocked.has(cellKey(cell.x, cell.y)) === false &&
    cell.x >= 0 &&
    cell.y >= 0 &&
    cell.x < grid.cols &&
    cell.y < grid.rows;
}

/** 展台的四个正交邻居里至少有一个能站人。 */
export function pedestalNeighbors(cell: GridPoint): GridPoint[] {
  return [
    { x: cell.x - 1, y: cell.y },
    { x: cell.x + 1, y: cell.y },
    { x: cell.x, y: cell.y - 1 },
    { x: cell.x, y: cell.y + 1 },
  ];
}
