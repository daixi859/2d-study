/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  countFloors,
  createSeededRandom,
  findCaveRegions,
  generateCave,
  type Cave,
} from "./procedural";

describe("createSeededRandom", () => {
  it("同一 seed 产生同一序列，不同 seed 产生不同序列", () => {
    const first = createSeededRandom(2026);
    const second = createSeededRandom(2026);
    const other = createSeededRandom(2027);

    const a = Array.from({ length: 8 }, () => first());
    const b = Array.from({ length: 8 }, () => second());
    const c = Array.from({ length: 8 }, () => other());

    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

describe("generateCave", () => {
  it("同一种子与参数生成完全相同的地图，外圈始终是墙", () => {
    const options = { seed: 42, width: 48, height: 26, fill: 0.5, smoothSteps: 5 };
    const first = generateCave(options);
    const second = generateCave(options);
    const different = generateCave({ ...options, seed: 43 });

    expect(first.cells).toEqual(second.cells);
    expect(first.cells).not.toEqual(different.cells);
    expect(countFloors(first)).toBeGreaterThan(0);

    for (let x = 0; x < first.width; x += 1) {
      expect(first.cells[x]).toBe(0);
      expect(first.cells[(first.height - 1) * first.width + x]).toBe(0);
    }
    for (let y = 0; y < first.height; y += 1) {
      expect(first.cells[y * first.width]).toBe(0);
      expect(first.cells[y * first.width + first.width - 1]).toBe(0);
    }
  });

  it("拒绝无法形成边界的尺寸", () => {
    expect(() => generateCave({ seed: 1, width: 2, height: 10 })).toThrow();
    expect(() => generateCave({ seed: 1, width: 10, height: 2 })).toThrow();
  });
});

describe("findCaveRegions", () => {
  it("只按四邻域连通，并按面积从大到小排序", () => {
    const cave: Cave = {
      width: 5,
      height: 5,
      cells: Uint8Array.from([
        0, 0, 0, 0, 0,
        0, 1, 1, 0, 0,
        0, 1, 0, 0, 1,
        0, 0, 0, 0, 1,
        0, 0, 0, 0, 0,
      ]),
    };

    const regions = findCaveRegions(cave);
    expect(regions).toHaveLength(2);
    expect(regions.map((region) => region.size)).toEqual([3, 2]);
    expect(regions[0].cells).toEqual([6, 7, 11]);
    expect(regions[1].cells).toEqual([14, 19]);
  });

  it("生成出的地图至少有一个连通区，且主区域不超过全部地面", () => {
    const cave = generateCave({ seed: 7, width: 56, height: 28 });
    const regions = findCaveRegions(cave);
    expect(regions.length).toBeGreaterThan(0);
    expect(regions[0].size).toBeLessThanOrEqual(countFloors(cave));
  });
});
