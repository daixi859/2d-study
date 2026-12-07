/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { generateMaze, mazeStats, solveMaze, type MazeAlgorithm } from "./maze";

const OPTIONS = { seed: 19, width: 27, height: 15 } as const;
const ALGORITHMS: MazeAlgorithm[] = ["recursive-backtracker", "binary-tree"];

/** 数一数通道瓦片之间共享的边；树应当满足 edges = nodes − 1。 */
function countPassageEdges(
  tiles: Uint8Array,
  width: number,
  height: number,
): number {
  let edges = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (tiles[index] !== 1) continue;
      if (x + 1 < width && tiles[index + 1] === 1) edges += 1;
      if (y + 1 < height && tiles[index + width] === 1) edges += 1;
    }
  }
  return edges;
}

describe("generateMaze", () => {
  it("同 seed 同算法可复现，换算法或换 seed 会改变结构", () => {
    const first = generateMaze({
      ...OPTIONS,
      algorithm: "recursive-backtracker",
    });
    const second = generateMaze({
      ...OPTIONS,
      algorithm: "recursive-backtracker",
    });
    const binary = generateMaze({ ...OPTIONS, algorithm: "binary-tree" });
    const otherSeed = generateMaze({
      ...OPTIONS,
      seed: 20,
      algorithm: "recursive-backtracker",
    });

    expect(first.tiles).toEqual(second.tiles);
    expect(first.walls).toEqual(second.walls);
    expect(solveMaze(first)).toEqual(solveMaze(second));
    expect(first.tiles).not.toEqual(binary.tiles);
    expect(first.tiles).not.toEqual(otherSeed.tiles);
  });

  it("两种算法都生成完美迷宫：连通、无环、边数为格子数 − 1", () => {
    for (const algorithm of ALGORITHMS) {
      for (const seed of [1, 19, 42]) {
        const maze = generateMaze({ ...OPTIONS, seed, algorithm });
        const stats = mazeStats(maze);
        const cellCount = OPTIONS.width * OPTIONS.height;

        expect(stats.carvedLinks).toBe(cellCount - 1);
        expect(stats.passageTiles).toBe(2 * cellCount - 1);
        expect(stats.connected).toBe(true);

        // 连通 + 边数 = 节点数 − 1 等价于无环：通道瓦片图是一棵树。
        const edges = countPassageEdges(
          maze.tiles,
          maze.tileWidth,
          maze.tileHeight,
        );
        expect(edges).toBe(stats.passageTiles - 1);
      }
    }
  });

  it("两种算法的死胡同与解路径长度呈现不同偏置", () => {
    const backtracker = mazeStats(
      generateMaze({ ...OPTIONS, algorithm: "recursive-backtracker" }),
    );
    const binary = mazeStats(
      generateMaze({ ...OPTIONS, algorithm: "binary-tree" }),
    );

    expect(binary.deadEnds).toBeGreaterThan(backtracker.deadEnds);
    expect(binary.solutionLength).toBeLessThan(backtracker.solutionLength);

    // Binary Tree 从左上到右下只能向下或向右，路径长度是固定的。
    expect(binary.solutionLength).toBe(
      2 * (OPTIONS.width + OPTIONS.height) - 3,
    );
  });

  it("修正起点/终点后，解路径与统计仍从新端点出发", () => {
    const maze = generateMaze({
      ...OPTIONS,
      algorithm: "binary-tree",
      start: 200,
      goal: 7,
    });
    const path = solveMaze(maze);
    const stats = mazeStats(maze);

    expect(path[0]).toBe(maze.start);
    expect(path[path.length - 1]).toBe(maze.goal);
    expect(stats.solutionLength).toBe(path.length);
    expect(stats.connected).toBe(true);
  });

  it("1×1 与单行/单列等退化尺寸仍生成有效迷宫", () => {
    for (const algorithm of ALGORITHMS) {
      const single = generateMaze({
        seed: 1,
        width: 1,
        height: 1,
        algorithm,
      });
      // 瓦片图始终带一圈外墙，所以 1×1 格子展开成 3×3 瓦片。
      expect(single.tileWidth).toBe(3);
      expect(single.tileHeight).toBe(3);
      expect(Array.from(single.tiles).filter((tile) => tile === 1)).toHaveLength(1);
      expect(single.tiles[4]).toBe(1);
      expect(solveMaze(single)).toEqual([4]);
      expect(mazeStats(single)).toMatchObject({
        passageTiles: 1,
        carvedLinks: 0,
        deadEnds: 0,
        solutionLength: 1,
        connected: true,
      });

      for (const [width, height] of [[5, 1], [1, 5]] as const) {
        const strip = generateMaze({ seed: 1, width, height, algorithm });
        expect(mazeStats(strip)).toMatchObject({
          passageTiles: 2 * width * height - 1,
          carvedLinks: width * height - 1,
          connected: true,
        });
        expect(solveMaze(strip)).toHaveLength(2 * width * height - 1);
      }
    }
  });

  it("拒绝非法尺寸、未知算法与越界起点/终点", () => {
    expect(() => generateMaze({ ...OPTIONS, width: 0 })).toThrow("正整数");
    expect(() => generateMaze({ ...OPTIONS, height: -1 })).toThrow("正整数");
    expect(() => generateMaze({ ...OPTIONS, width: 2.5 })).toThrow("正整数");
    expect(() =>
      generateMaze({
        ...OPTIONS,
        algorithm: "prim" as MazeAlgorithm,
      }),
    ).toThrow("未知的迷宫算法");
    expect(() => generateMaze({ ...OPTIONS, start: -1 })).toThrow(
      "起点或终点格子超出范围",
    );
    expect(() =>
      generateMaze({ ...OPTIONS, goal: OPTIONS.width * OPTIONS.height }),
    ).toThrow("起点或终点格子超出范围");
  });
});

describe("solveMaze", () => {
  it("解路径首尾正确，每一步都落在相邻且可通行的瓦片上", () => {
    const maze = generateMaze({ ...OPTIONS, algorithm: "binary-tree" });
    const path = solveMaze(maze);
    const stats = mazeStats(maze);

    expect(path[0]).toBe(maze.start);
    expect(path[path.length - 1]).toBe(maze.goal);
    expect(path.length).toBe(stats.solutionLength);
    expect(new Set(path).size).toBe(path.length);

    for (let i = 1; i < path.length; i += 1) {
      const previous = path[i - 1];
      const current = path[i];
      const dx = Math.abs(
        (current % maze.tileWidth) - (previous % maze.tileWidth),
      );
      const dy = Math.abs(
        Math.floor(current / maze.tileWidth) -
          Math.floor(previous / maze.tileWidth),
      );
      expect(dx + dy).toBe(1);
      expect(maze.tiles[current]).toBe(1);
    }
  });

  it("起点等于终点返回单格路径，不可达的终点返回空数组", () => {
    const maze = generateMaze({ ...OPTIONS, algorithm: "binary-tree" });

    expect(solveMaze(maze, maze.start, maze.start)).toEqual([maze.start]);

    const blocked = new Uint8Array(maze.tiles);
    blocked[maze.goal] = 0;
    expect(solveMaze({ ...maze, tiles: blocked })).toEqual([]);
  });
});
