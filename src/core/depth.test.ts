/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { sortForDrawing } from "./depth";

describe("sortForDrawing", () => {
  it("draws smaller foot Y first within a layer", () => {
    const items = [
      { id: "near", layer: 1, footY: 340 },
      { id: "far", layer: 1, footY: 280 },
      { id: "middle", layer: 1, footY: 310 },
    ];
    expect(sortForDrawing(items).map((item) => item.id)).toEqual([
      "far",
      "middle",
      "near",
    ]);
  });

  it("keeps layers separate even when foot Y disagrees", () => {
    const items = [
      { id: "actor", layer: 2, footY: 200 },
      { id: "ground", layer: 1, footY: 380 },
      { id: "ui", layer: 3, footY: 0 },
    ];
    expect(sortForDrawing(items).map((item) => item.id)).toEqual([
      "ground",
      "actor",
      "ui",
    ]);
  });

  it("preserves input order when layer and foot Y tie", () => {
    const items = [
      { id: "first", layer: 1, footY: 300 },
      { id: "second", layer: 1, footY: 300 },
      { id: "third", layer: 1, footY: 300 },
    ];
    expect(sortForDrawing(items).map((item) => item.id)).toEqual([
      "first",
      "second",
      "third",
    ]);
  });

  it("does not mutate the input array", () => {
    const items = [
      { id: "near", layer: 1, footY: 340 },
      { id: "far", layer: 1, footY: 280 },
    ];
    const before = items.map((item) => item.id);
    const sorted = sortForDrawing(items);
    expect(items.map((item) => item.id)).toEqual(before);
    expect(sorted).not.toBe(items);
  });

  it("supports negative values", () => {
    const items = [
      { id: "b", layer: -1, footY: 10 },
      { id: "a", layer: -1, footY: -20 },
    ];
    expect(sortForDrawing(items).map((item) => item.id)).toEqual(["a", "b"]);
  });
});
