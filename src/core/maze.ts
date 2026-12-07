/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 19 章：迷宫生成。完美迷宫是格子图上的一棵生成树：格子是节点，
 * 打通的相邻墙是边。递归回溯（随机 DFS）与 Binary Tree 都保证
 * 连通、无环，但选边的顺序不同，于是走廊长度与死胡同数量也不同。
 */
import { createSeededRandom } from "./procedural";

export type MazeAlgorithm = "recursive-backtracker" | "binary-tree";

export const MAZE_ALGORITHMS: readonly MazeAlgorithm[] = [
  "recursive-backtracker",
  "binary-tree",
];

export interface MazeOptions {
  seed: number;
  /** 迷宫格子的列数（不是瓦片数）。 */
  width: number;
  /** 迷宫格子的行数（不是瓦片数）。 */
  height: number;
  /** 默认 recursive-backtracker。 */
  algorithm?: MazeAlgorithm;
  /** 起点格子索引，行优先；默认左上角 0。 */
  start?: number;
  /** 终点格子索引，行优先；默认右下角 width × height − 1。 */
  goal?: number;
}

export interface Maze {
  algorithm: MazeAlgorithm;
  seed: number;
  /** 格子列数。 */
  width: number;
  /** 格子行数。 */
  height: number;
  /**
   * 每个格子的墙，行优先。bit 0/1/2/3 分别代表北/东/南/西；
   * 1 表示这面墙还在，0 表示已经打通。
   */
  walls: Uint8Array;
  /**
   * 用于绘制和 BFS 的瓦片网格：(2 × width + 1) × (2 × height + 1)。
   * 1 = 可通行，0 = 墙。外围恒为一圈墙。
   */
  tiles: Uint8Array;
  tileWidth: number;
  tileHeight: number;
  /** 起点/终点在 tiles 中的索引。 */
  start: number;
  goal: number;
  /** 起点/终点在格子网格中的索引。 */
  startCell: number;
  goalCell: number;
}

export interface MazeStats {
  /** 可通行的瓦片数：格子数 + 打通的连接数。 */
  passageTiles: number;
  /** 打通的相邻格子对数；完美迷宫应为格子数 − 1。 */
  carvedLinks: number;
  /** 只有一个出口的格子数。 */
  deadEnds: number;
  /** BFS 最短路径经过的瓦片数；不可达时为 0。 */
  solutionLength: number;
  /** 从起点出发能否走到全部通道瓦片。 */
  connected: boolean;
}

const NORTH = 0;
const EAST = 1;
const SOUTH = 2;
const WEST = 3;

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const WALL_BITS = [1, 2, 4, 8];
const OPPOSITE = [SOUTH, WEST, NORTH, EAST];

/** 打通一堵墙：两边的格子都要删掉对应的墙标记。 */
function carve(
  walls: Uint8Array,
  width: number,
  cell: number,
  direction: number,
): number {
  const target = cell + DY[direction] * width + DX[direction];
  walls[cell] = walls[cell] & ~WALL_BITS[direction];
  walls[target] = walls[target] & ~WALL_BITS[OPPOSITE[direction]];
  return target;
}

/**
 * 随机 DFS（递归回溯）。用显式栈代替调用栈，避免大迷宫把调用栈撑爆。
 * 每次从当前格随机挑一个未访问的邻居并打通，无路可走时回溯。
 */
function carveRecursiveBacktracker(
  width: number,
  height: number,
  random: () => number,
): Uint8Array {
  const cellCount = width * height;
  const walls = new Uint8Array(cellCount).fill(15);
  const visited = new Uint8Array(cellCount);
  const stack = [0];
  visited[0] = 1;

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const x = current % width;
    const y = Math.floor(current / width);
    const options: number[] = [];

    for (let direction = 0; direction < 4; direction += 1) {
      const nx = x + DX[direction];
      const ny = y + DY[direction];
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      if (visited[ny * width + nx] === 0) options.push(direction);
    }

    if (options.length === 0) {
      stack.pop();
      continue;
    }

    const direction = options[Math.floor(random() * options.length)];
    const next = carve(walls, width, current, direction);
    visited[next] = 1;
    stack.push(next);
  }

  return walls;
}

/**
 * Binary Tree：从右下角开始，每个格子只向上或向左打通。
 * 顶行只能向左，左列只能向上，左上角没有父边。
 * 每个非根格子恰好一条父边，因此 N 个格子得到 N − 1 条边。
 */
function carveBinaryTree(
  width: number,
  height: number,
  random: () => number,
): Uint8Array {
  const walls = new Uint8Array(width * height).fill(15);

  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      const options: number[] = [];
      if (y > 0) options.push(NORTH);
      if (x > 0) options.push(WEST);
      if (options.length === 0) continue;

      const direction = options[Math.floor(random() * options.length)];
      carve(walls, width, y * width + x, direction);
    }
  }

  return walls;
}

/**
 * 把格子墙展开成瓦片网格：每个格子占一个奇数坐标，
 * 打通的墙在中间生成一个通道瓦片。
 */
function buildTiles(
  walls: Uint8Array,
  width: number,
  height: number,
): { tiles: Uint8Array; tileWidth: number; tileHeight: number } {
  const tileWidth = width * 2 + 1;
  const tileHeight = height * 2 + 1;
  const tiles = new Uint8Array(tileWidth * tileHeight);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cell = y * width + x;
      const tx = x * 2 + 1;
      const ty = y * 2 + 1;
      tiles[ty * tileWidth + tx] = 1;

      if (x + 1 < width && (walls[cell] & WALL_BITS[EAST]) === 0) {
        tiles[ty * tileWidth + tx + 1] = 1;
      }
      if (y + 1 < height && (walls[cell] & WALL_BITS[SOUTH]) === 0) {
        tiles[(ty + 1) * tileWidth + tx] = 1;
      }
    }
  }

  return { tiles, tileWidth, tileHeight };
}

function cellToTile(cell: number, width: number, tileWidth: number): number {
  const x = cell % width;
  const y = Math.floor(cell / width);
  return (y * 2 + 1) * tileWidth + (x * 2 + 1);
}

/**
 * 生成一座完美迷宫。同一个 seed + 同一算法 + 同一尺寸会得到同一张图；
 * 换算法会改变随机数的使用方式，因此即使 seed 相同，结构也会不同。
 */
export function generateMaze(options: MazeOptions): Maze {
  const { seed, width, height, algorithm = "recursive-backtracker" } = options;

  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  ) {
    throw new Error("迷宫尺寸必须是正整数");
  }
  if (!MAZE_ALGORITHMS.includes(algorithm)) {
    throw new Error(`未知的迷宫算法：${algorithm}`);
  }

  const cellCount = width * height;
  const startCell = options.start ?? 0;
  const goalCell = options.goal ?? cellCount - 1;
  if (
    !Number.isInteger(startCell) ||
    startCell < 0 ||
    startCell >= cellCount ||
    !Number.isInteger(goalCell) ||
    goalCell < 0 ||
    goalCell >= cellCount
  ) {
    throw new Error("起点或终点格子超出范围");
  }

  const random = createSeededRandom(seed);
  const walls =
    algorithm === "binary-tree"
      ? carveBinaryTree(width, height, random)
      : carveRecursiveBacktracker(width, height, random);
  const { tiles, tileWidth, tileHeight } = buildTiles(walls, width, height);

  return {
    algorithm,
    seed,
    width,
    height,
    walls,
    tiles,
    tileWidth,
    tileHeight,
    start: cellToTile(startCell, width, tileWidth),
    goal: cellToTile(goalCell, width, tileWidth),
    startCell,
    goalCell,
  };
}

interface SearchResult {
  visited: Uint8Array;
  parent: Int32Array;
}

/** 四邻域 BFS，返回访问标记与父节点表。 */
function breadthFirst(maze: Maze, from: number): SearchResult {
  const visited = new Uint8Array(maze.tiles.length);
  const parent = new Int32Array(maze.tiles.length).fill(-1);

  if (from < 0 || from >= maze.tiles.length || maze.tiles[from] !== 1) {
    return { visited, parent };
  }

  const queue = new Int32Array(maze.tiles.length);
  let head = 0;
  let tail = 0;
  queue[tail] = from;
  tail += 1;
  visited[from] = 1;

  while (head < tail) {
    const current = queue[head];
    head += 1;
    const x = current % maze.tileWidth;
    const y = Math.floor(current / maze.tileWidth);

    for (let direction = 0; direction < 4; direction += 1) {
      const nx = x + DX[direction];
      const ny = y + DY[direction];
      if (nx < 0 || nx >= maze.tileWidth || ny < 0 || ny >= maze.tileHeight) {
        continue;
      }

      const next = ny * maze.tileWidth + nx;
      if (maze.tiles[next] !== 1 || visited[next] === 1) continue;

      visited[next] = 1;
      parent[next] = current;
      queue[tail] = next;
      tail += 1;
    }
  }

  return { visited, parent };
}

function reconstructPath(
  parent: Int32Array,
  from: number,
  to: number,
  visited: Uint8Array,
): number[] {
  if (to < 0 || to >= visited.length || visited[to] === 0) return [];

  const path: number[] = [];
  let cursor = to;
  while (true) {
    path.push(cursor);
    if (cursor === from) break;
    const previous = parent[cursor];
    if (previous < 0) return [];
    cursor = previous;
  }

  return path.reverse();
}

/**
 * 用 BFS 求两点之间的最短解路径，返回经过的瓦片索引。
 * 通道的移动代价都是 1，因此不需要 A* 的启发式。
 * 起点/终点默认使用迷宫生成时记录的 start/goal。
 */
export function solveMaze(
  maze: Maze,
  from: number = maze.start,
  to: number = maze.goal,
): number[] {
  const { visited, parent } = breadthFirst(maze, from);
  return reconstructPath(parent, from, to, visited);
}

/**
 * 统计迷宫结构。完美迷宫应当满足：
 * carvedLinks = 格子数 − 1、passageTiles = 2 × 格子数 − 1、connected = true。
 */
export function mazeStats(maze: Maze): MazeStats {
  let carvedLinks = 0;
  let deadEnds = 0;

  for (let cell = 0; cell < maze.walls.length; cell += 1) {
    let openings = 0;
    for (let direction = 0; direction < 4; direction += 1) {
      if ((maze.walls[cell] & WALL_BITS[direction]) === 0) openings += 1;
    }
    if (openings === 1) deadEnds += 1;
    // 每条边只从格子东/南两面计数一次，避免重复。
    if ((maze.walls[cell] & WALL_BITS[EAST]) === 0) carvedLinks += 1;
    if ((maze.walls[cell] & WALL_BITS[SOUTH]) === 0) carvedLinks += 1;
  }

  let passageTiles = 0;
  let reachableTiles = 0;
  const { visited, parent } = breadthFirst(maze, maze.start);

  for (let tile = 0; tile < maze.tiles.length; tile += 1) {
    if (maze.tiles[tile] !== 1) continue;
    passageTiles += 1;
    if (visited[tile] === 1) reachableTiles += 1;
  }

  const solution = reconstructPath(parent, maze.start, maze.goal, visited);

  return {
    passageTiles,
    carvedLinks,
    deadEnds,
    solutionLength: solution.length,
    connected: passageTiles > 0 && reachableTiles === passageTiles,
  };
}
