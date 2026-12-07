/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  cellKey,
  euclidean,
  findPath,
  manhattan,
  zeroHeuristic,
  type GridMap,
  type GridPoint,
} from "./pathfinding";

function mapOf(cols: number, rows: number, blocked: string[] = []): GridMap {
  return { cols, rows, blocked: new Set(blocked) };
}

describe("启发式", () => {
  it("曼哈顿距离是两轴差之和", () => {
    expect(manhattan({ x: 2, y: 3 }, { x: 7, y: 1 })).toBe(7);
  });

  it("欧几里得距离是直线距离", () => {
    expect(euclidean({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it("h = 0 用于退化成 Dijkstra", () => {
    expect(zeroHeuristic({ x: 0, y: 0 }, { x: 99, y: 99 })).toBe(0);
  });
});

describe("A* 寻路", () => {
  it("空地上找到最短路径", () => {
    const result = findPath(
      mapOf(5, 3),
      { x: 0, y: 0 },
      { x: 4, y: 0 },
    );

    expect(result.cost).toBe(4);
    expect(result.path).toHaveLength(5);
    expect(result.path?.[0]).toEqual({ x: 0, y: 0 });
    expect(result.path?.at(-1)).toEqual({ x: 4, y: 0 });
    expect(result.visited.length).toBeGreaterThan(0);
    expect(result.visited[0]).toEqual({ x: 0, y: 0 });
  });

  it("遇到墙会绕路", () => {
    const result = findPath(
      mapOf(5, 3, [cellKey(2, 1)]),
      { x: 0, y: 1 },
      { x: 4, y: 1 },
    );

    expect(result.path).not.toBeNull();
    expect(result.cost).toBe(6);
    expect(result.path).toHaveLength(7);
    expect(result.path?.some((point) => point.x === 2 && point.y === 1)).toBe(false);
  });

  it("完全封死时返回 null", () => {
    const result = findPath(
      mapOf(5, 3, [cellKey(2, 0), cellKey(2, 1), cellKey(2, 2)]),
      { x: 0, y: 1 },
      { x: 4, y: 1 },
    );

    expect(result.path).toBeNull();
    expect(result.cost).toBe(Infinity);
    expect(result.visited.length).toBeGreaterThan(0);
  });

  it("起点就是终点", () => {
    const start: GridPoint = { x: 2, y: 2 };
    const result = findPath(mapOf(4, 4), start, start);

    expect(result.cost).toBe(0);
    expect(result.path).toEqual([start]);
    expect(result.visited).toEqual([start]);
  });

  it("A* 与 Dijkstra 在可达地图上得到相同代价", () => {
    const map = mapOf(7, 5, [cellKey(3, 1), cellKey(3, 2), cellKey(3, 3)]);
    const start = { x: 0, y: 2 };
    const goal = { x: 6, y: 2 };

    const astar = findPath(map, start, goal, manhattan);
    const dijkstra = findPath(map, start, goal, zeroHeuristic);

    expect(astar.cost).toBe(dijkstra.cost);
    expect(astar.path).not.toBeNull();
  });

  it("每一步都保存了开放集快照", () => {
    const result = findPath(mapOf(4, 4), { x: 0, y: 0 }, { x: 3, y: 3 });

    expect(result.frontier).toHaveLength(result.visited.length);
    expect(result.openSizes).toHaveLength(result.visited.length);
    expect(result.openSizes[0]).toBeGreaterThan(0);
  });
});
