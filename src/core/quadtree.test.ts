/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { aabbOverlap } from "./collision";
import {
  buildQuadTree,
  collectPairs,
  countNodes,
  treeDepth,
  type Aabb,
  type QuadItem,
  type QuadNode,
  type QuadPair,
} from "./quadtree";

const WORLD: Aabb = { x: 0, y: 0, w: 100, h: 100 };

function item(
  id: number,
  x: number,
  y: number,
  w: number,
  h: number,
): QuadItem<number> {
  return { id, value: id, bounds: { x, y, w, h } };
}

function pairKeys<T>(pairs: QuadPair<T>[]): Set<string> {
  return new Set(
    pairs.map(({ a, b }) => {
      const low = Math.min(a.id, b.id);
      const high = Math.max(a.id, b.id);
      return `${low}:${high}`;
    }),
  );
}

function collectIds(node: QuadNode<unknown>, out: number[] = []): number[] {
  for (const child of node.items) out.push(child.id);
  if (node.children) {
    for (const child of node.children) collectIds(child, out);
  }
  return out;
}

function makeRandomItems(count: number): QuadItem<number>[] {
  let seed = 0x12345678;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x1_0000_0000;
  };

  const items: QuadItem<number>[] = [];
  for (let id = 1; id <= count; id += 1) {
    const w = 4 + random() * 16;
    const h = 4 + random() * 16;
    items.push(
      item(id, random() * (WORLD.w - w), random() * (WORLD.h - h), w, h),
    );
  }
  return items;
}

describe("quadtree broad phase", () => {
  it("subdivides when capacity is exceeded and keeps straddlers in the parent", () => {
    const items = [
      item(1, 10, 10, 5, 5),
      item(2, 60, 10, 5, 5),
      item(3, 10, 60, 5, 5),
      item(4, 60, 60, 5, 5),
      item(5, 40, 40, 20, 20),
    ];
    const tree = buildQuadTree(items, WORLD, { capacity: 1, maxDepth: 4 });

    expect(tree.children).not.toBeNull();
    expect(tree.children).toHaveLength(4);
    expect(tree.items.map((entry) => entry.id)).toEqual([5]);
    expect(collectIds(tree).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
    expect(countNodes(tree)).toBe(5);
    expect(treeDepth(tree)).toBe(1);
  });

  it("pairs parent objects with overlapping objects in their subtree once", () => {
    const items = [
      item(1, 45, 45, 5, 5),
      item(2, 55, 45, 5, 5),
      item(3, 45, 55, 5, 5),
      item(4, 55, 55, 5, 5),
      item(5, 40, 40, 20, 20),
    ];
    const tree = buildQuadTree(items, WORLD, { capacity: 1, maxDepth: 4 });
    const pairs = collectPairs(tree);

    expect(pairs).toHaveLength(4);
    expect(pairKeys(pairs)).toEqual(
      new Set(["1:5", "2:5", "3:5", "4:5"]),
    );
  });

  it("returns exactly the overlapping AABB pairs, never missing one", () => {
    const items = makeRandomItems(60);
    const tree = buildQuadTree(items, WORLD, { capacity: 3, maxDepth: 5 });
    const candidates = pairKeys(collectPairs(tree));

    const expected = new Set<string>();
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        if (!aabbOverlap(items[i].bounds, items[j].bounds)) continue;
        expected.add(`${items[i].id}:${items[j].id}`);
      }
    }

    expect(expected.size).toBeGreaterThan(0);
    expect(candidates).toEqual(expected);
  });

  it("reduces candidate pairs when objects are spread out", () => {
    const items: QuadItem<number>[] = [];
    let id = 1;
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        items.push(item(id, 10 + col * 20, 10 + row * 20, 2, 2));
        id += 1;
      }
    }

    const tree = buildQuadTree(items, WORLD, { capacity: 1, maxDepth: 5 });
    const pairs = collectPairs(tree);

    expect(items).toHaveLength(25);
    expect(pairs).toHaveLength(0);
  });

  it("stops splitting at maxDepth without losing objects", () => {
    const bounds: Aabb = { x: 0, y: 0, w: 8, h: 8 };
    const items: QuadItem<number>[] = [];
    for (let id = 1; id <= 10; id += 1) {
      items.push(item(id, 1, 1, 1, 1));
    }

    const tree = buildQuadTree(items, bounds, { capacity: 1, maxDepth: 1 });

    expect(treeDepth(tree)).toBe(1);
    expect(countNodes(tree)).toBe(5);
    expect(collectIds(tree).sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });
});
