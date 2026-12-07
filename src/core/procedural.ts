/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 程序化生成的最小工具：可复现的伪随机数、元胞自动机洞穴，
 * 以及用来检查“生成出来的世界能不能走通”的 Flood Fill 连通区。
 */

export interface CaveOptions {
  seed: number;
  width: number;
  height: number;
  /** 初始地面概率，0–1；默认 0.62。 */
  fill?: number;
  /** 平滑迭代次数；默认 3。 */
  smoothSteps?: number;
}

export interface Cave {
  width: number;
  height: number;
  /** 1 = 可通行地面，0 = 墙。行优先，长度为 width × height。 */
  cells: Uint8Array;
}

export interface CaveRegion {
  /** 该连通区内所有地面的行优先索引。 */
  cells: number[];
  size: number;
}

/**
 * Mulberry32：短小、快速、可复现的 32 位伪随机数生成器。
 * 同一个 seed 会得到完全相同的序列；这不是密码学安全的随机数。
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 生成一张洞穴地图：先用种子随机铺地面，再反复按邻居数量平滑。
 * 输出只由参数决定，因此同 seed + 同参数一定得到同一张地图。
 */
export function generateCave(options: CaveOptions): Cave {
  const { seed, width, height, fill = 0.62, smoothSteps = 3 } = options;
  if (width < 3 || height < 3) {
    throw new Error("洞穴尺寸至少需要 3×3");
  }

  const random = createSeededRandom(seed);
  let cells = new Uint8Array(width * height);

  // 外圈保持墙，地图才有边界。
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      cells[y * width + x] = random() < fill ? 1 : 0;
    }
  }

  for (let step = 0; step < smoothSteps; step += 1) {
    const next = new Uint8Array(cells.length);
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        let floorNeighbors = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            floorNeighbors += cells[(y + dy) * width + x + dx];
          }
        }
        // 8 邻域里至少 5 格是地面，才把中心保留/变成地面。
        next[y * width + x] = floorNeighbors >= 5 ? 1 : 0;
      }
    }
    cells = next;
  }

  return { width, height, cells };
}

/** 统计所有可通行格，包括与主区域不连通的孤立洞窟。 */
export function countFloors(cave: Cave): number {
  let count = 0;
  for (const cell of cave.cells) {
    if (cell === 1) count += 1;
  }
  return count;
}

/**
 * 四邻域 Flood Fill，把地面分成若干连通区，按面积从大到小排序。
 * 对角线相邻不算连通，因为斜着走不过去。
 */
export function findCaveRegions(cave: Cave): CaveRegion[] {
  const { width, height, cells } = cave;
  const visited = new Uint8Array(cells.length);
  const regions: CaveRegion[] = [];

  for (let start = 0; start < cells.length; start += 1) {
    if (cells[start] !== 1 || visited[start] === 1) continue;

    const cellsInRegion: number[] = [];
    const queue = [start];
    let head = 0;
    visited[start] = 1;

    while (head < queue.length) {
      const index = queue[head];
      head += 1;
      cellsInRegion.push(index);
      const x = index % width;
      const y = Math.floor(index / width);

      const neighbors = [
        x > 0 ? index - 1 : -1,
        x < width - 1 ? index + 1 : -1,
        y > 0 ? index - width : -1,
        y < height - 1 ? index + width : -1,
      ];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || visited[neighbor] === 1 || cells[neighbor] !== 1) continue;
        visited[neighbor] = 1;
        queue.push(neighbor);
      }
    }

    regions.push({ cells: cellsInRegion, size: cellsInRegion.length });
  }

  regions.sort((a, b) => b.size - a.size || a.cells[0] - b.cells[0]);
  return regions;
}
