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

// 全关卡用同一套瓦片：40px 方格，40 列 × 24 行 = 1600 × 960 像素的世界。
export const MUSEUM_TILE = 40;
export const MUSEUM_COLS = 40;
export const MUSEUM_ROWS = 24;
/** 世界尺寸（像素）。摄像机钳制、小地图缩放都以它为准。 */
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

/** 一件藏品：id 用于存档/渲染查重，名字用于吐司，cell 是展台所在格。 */
export interface RelicDef {
  id: RelicId;
  name: string;
  cell: GridPoint;
}

/** 一名守卫：巡逻路线写格子（方便对着地图字符调），运行时再换成像素。 */
export interface GuardDef {
  id: string;
  name: string;
  /** 巡逻路线（格子中心），首尾自动循环。 */
  route: readonly GridPoint[];
}

/** 实心装饰。展台（pedestal）会被涂成金色并参与拾取，柱子只是一块石头。 */
export interface SolidBlock {
  kind: "pedestal" | "pillar";
  cell: GridPoint;
  rect: Rect;
}

/** 展厅地板的淡色区块与左下角的名字标签。 */
export interface RoomTint {
  name: string;
  rect: Rect;
}

/**
 * 关卡的“已编译”形态：原始字符地图 + 派生出来的碰撞网格、
 * 瓦片图、藏品/守卫定义与包围盒。模拟与渲染只读它，不再回头解析字符串。
 */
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

// 三件藏品都在北侧展室的展台上，各占一间，逼玩家跑遍全图。
const RELICS: readonly RelicDef[] = [
  { id: "A", name: "青铜沙漏", cell: { x: 7, y: 5 } },
  { id: "B", name: "航海钟", cell: { x: 19, y: 5 } },
  { id: "C", name: "蚀刻星盘", cell: { x: 31, y: 5 } },
];

// 三名守卫：西厅、东厅各一名绕小四边形；大厅那名跑一个横跨全图的
// 大四边形，所以取中间藏品时会被大厅巡逻线扫到。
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

/** 格子下标 → 格子中心的世界坐标（碰撞、导航、渲染都用它对齐）。 */
export function cellCenter(cell: GridPoint): Vec2 {
  return {
    x: (cell.x + 0.5) * MUSEUM_TILE,
    y: (cell.y + 0.5) * MUSEUM_TILE,
  };
}

/** 格子下标 → 该格的像素矩形（左上角为准，不偏移半格）。 */
export function cellRect(cell: GridPoint): Rect {
  return {
    x: cell.x * MUSEUM_TILE,
    y: cell.y * MUSEUM_TILE,
    w: MUSEUM_TILE,
    h: MUSEUM_TILE,
  };
}

// 出生点在大厅西南角，离东南出口最远：开局必须穿过整个大厅。
export const SPAWN_CELL: GridPoint = { x: 5, y: 20 };
// 东南角的三个格子共同组成出口区域，宽度 3 格。
export const EXIT_CELLS: readonly GridPoint[] = [
  { x: 33, y: 22 },
  { x: 34, y: 22 },
  { x: 35, y: 22 },
];

// 地图里的 6 个 `s` 格子其实是一块 3×2 的中央雕塑；
// 列在这里是为了把它们从“柱子”里排除，画成一整块而不是六块。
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

/**
 * 解析字符地图，产出布局。字符 → 语义的映射就在循环里：
 * `#` 墙、`s` 柱子（雕塑格除外）、`x` 展台，三者都进 blocked 网格。
 */
export function createMuseum(): MuseumLayout {
  const rows = MUSEUM_ROWS_TEXT;
  const blocked = new Set<string>();
  const blocks: SolidBlock[] = [];

  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y];
    for (let x = 0; x < row.length; x += 1) {
      const char = row[x];
      if (char === "#") {
        // 墙：只标记不可走，不需要单独绘制（drawWalls 直接读字符）。
        blocked.add(cellKey(x, y));
      } else if (char === "s") {
        blocked.add(cellKey(x, y));
        // 雕塑格已由 layout.sculpture 整体绘制，这里不重复登记。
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
    // 寻路用的网格：A* 只看 blocked 集合，不看瓦片像素。
    grid: { cols: MUSEUM_COLS, rows: MUSEUM_ROWS, blocked },
    relics: RELICS,
    guards: GUARDS,
    spawnCell: SPAWN_CELL,
    spawn: cellCenter(SPAWN_CELL),
    exitCells: EXIT_CELLS,
    exit: {
      // 出口矩形 = 三个出口格的外接矩形，左上角取最左那格。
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
      // 展厅矩形是手写的（不是从地图推的），只影响地板染色与标签位置。
      { name: "西展室", rect: { x: 1 * MUSEUM_TILE, y: 1 * MUSEUM_TILE, w: 12 * MUSEUM_TILE, h: 8 * MUSEUM_TILE } },
      { name: "中展室", rect: { x: 14 * MUSEUM_TILE, y: 1 * MUSEUM_TILE, w: 12 * MUSEUM_TILE, h: 8 * MUSEUM_TILE } },
      { name: "东展室", rect: { x: 27 * MUSEUM_TILE, y: 1 * MUSEUM_TILE, w: 12 * MUSEUM_TILE, h: 8 * MUSEUM_TILE } },
      { name: "大厅", rect: { x: 1 * MUSEUM_TILE, y: 10 * MUSEUM_TILE, w: 38 * MUSEUM_TILE, h: 13 * MUSEUM_TILE } },
    ],
  };
}

/** 判断某个格子是否可走（不在 blocked 集合里）。 */
/**
 * 判断某个格子是否可走：“不在 blocked 里”且“在网格范围内”。
 * 先查集合再查边界，两者都满足才算可走。
 */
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
