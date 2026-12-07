/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 *
 * 第七章的“可执行教材”：在二维网格上实现 A*。
 * 开放集用数组线性扫描，节点数不多时足够；真实项目通常换成二叉堆。
 */

/** 网格坐标。 */
export interface GridPoint {
  x: number;
  y: number;
}

/** 网格地图：blocked 里存的是 cellKey() 生成的字符串。 */
export interface GridMap {
  cols: number;
  rows: number;
  blocked: ReadonlySet<string>;
}

/** 启发式函数：估计从 a 到 b 的剩余代价。 */
export type Heuristic = (a: GridPoint, b: GridPoint) => number;

/** 一次搜索的完整结果，visited/frontier 按展开顺序保存，供动画回放。 */
export interface PathResult {
  path: GridPoint[] | null;
  visited: GridPoint[];
  frontier: GridPoint[][];
  openSizes: number[];
  cost: number;
}

/** 网格坐标的唯一键。 */
export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** 四邻域移动下的曼哈顿距离：|dx| + |dy|。 */
export function manhattan(a: GridPoint, b: GridPoint): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** 欧几里得距离：允许斜向移动时更自然。 */
export function euclidean(a: GridPoint, b: GridPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** h = 0：A* 退化成 Dijkstra，用来做对比。 */
export function zeroHeuristic(_a: GridPoint, _b: GridPoint): number {
  return 0;
}

/**
 * A* 搜索。启发式必须不高估剩余代价（admissible），否则可能找不到最短路径。
 * 这里假设四邻域、每步代价为 1。
 */
export function findPath(
  map: GridMap,
  start: GridPoint,
  goal: GridPoint,
  heuristic: Heuristic = manhattan,
): PathResult {
  if (!inBounds(map, start) || !inBounds(map, goal)) {
    return { path: null, visited: [], frontier: [], openSizes: [], cost: Infinity };
  }

  if (samePoint(start, goal)) {
    return {
      path: [start],
      visited: [start],
      frontier: [[]],
      openSizes: [0],
      cost: 0,
    };
  }

  interface OpenRecord {
    point: GridPoint;
    g: number;
    h: number;
    f: number;
  }

  const open: OpenRecord[] = [];
  const openMap = new Map<string, OpenRecord>();
  const closed = new Set<string>();
  const cameFrom = new Map<string, GridPoint>();
  const gScore = new Map<string, number>();
  const visited: GridPoint[] = [];
  const frontier: GridPoint[][] = [];
  const openSizes: number[] = [];

  const startKey = cellKey(start.x, start.y);
  const goalKey = cellKey(goal.x, goal.y);
  const startRecord: OpenRecord = {
    point: start,
    g: 0,
    h: heuristic(start, goal),
    f: heuristic(start, goal),
  };
  open.push(startRecord);
  openMap.set(startKey, startRecord);
  gScore.set(startKey, 0);

  const snapshotFrontier = () => {
    const points: GridPoint[] = [];
    for (const record of open) {
      if (!closed.has(cellKey(record.point.x, record.point.y))) {
        points.push(record.point);
      }
    }
    frontier.push(points);
    openSizes.push(points.length);
  };

  while (open.length > 0) {
    // 线性扫描最小 f；f 相同时优先 h 更小的节点，路径通常更直。
    let bestIndex = 0;
    for (let i = 1; i < open.length; i += 1) {
      const candidate = open[i];
      const best = open[bestIndex];
      if (candidate.f < best.f || (candidate.f === best.f && candidate.h < best.h)) {
        bestIndex = i;
      }
    }

    const current = open.splice(bestIndex, 1)[0];
    const currentKey = cellKey(current.point.x, current.point.y);
    openMap.delete(currentKey);

    if (closed.has(currentKey)) continue;
    closed.add(currentKey);
    visited.push(current.point);

    if (currentKey === goalKey) {
      snapshotFrontier();
      return {
        path: reconstructPath(cameFrom, start, goal),
        visited,
        frontier,
        openSizes,
        cost: current.g,
      };
    }

    for (const neighbor of neighbors(map, current.point)) {
      const neighborKey = cellKey(neighbor.x, neighbor.y);
      if (closed.has(neighborKey) || map.blocked.has(neighborKey)) continue;

      const tentativeG = current.g + 1;
      if (tentativeG >= (gScore.get(neighborKey) ?? Infinity)) continue;

      gScore.set(neighborKey, tentativeG);
      cameFrom.set(neighborKey, current.point);

      const h = heuristic(neighbor, goal);
      const existing = openMap.get(neighborKey);
      if (existing) {
        existing.g = tentativeG;
        existing.h = h;
        existing.f = tentativeG + h;
      } else {
        const record: OpenRecord = {
          point: neighbor,
          g: tentativeG,
          h,
          f: tentativeG + h,
        };
        open.push(record);
        openMap.set(neighborKey, record);
      }
    }

    snapshotFrontier();
  }

  return {
    path: null,
    visited,
    frontier,
    openSizes,
    cost: Infinity,
  };
}

function inBounds(map: GridMap, point: GridPoint): boolean {
  return point.x >= 0 && point.y >= 0 && point.x < map.cols && point.y < map.rows;
}

function samePoint(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function neighbors(map: GridMap, point: GridPoint): GridPoint[] {
  const candidates = [
    { x: point.x, y: point.y - 1 },
    { x: point.x + 1, y: point.y },
    { x: point.x, y: point.y + 1 },
    { x: point.x - 1, y: point.y },
  ];
  return candidates.filter((candidate) => inBounds(map, candidate));
}

function reconstructPath(
  cameFrom: Map<string, GridPoint>,
  start: GridPoint,
  goal: GridPoint,
): GridPoint[] | null {
  const path: GridPoint[] = [goal];
  let current = goal;
  const startKey = cellKey(start.x, start.y);

  while (cellKey(current.x, current.y) !== startKey) {
    const parent = cameFrom.get(cellKey(current.x, current.y));
    if (!parent) return null;
    path.push(parent);
    current = parent;
  }

  path.reverse();
  return path;
}
