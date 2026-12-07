/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { ObjectPool } from "./pool";

interface Bullet {
  id: number;
  active: boolean;
}

function makePool(capacity: number): ObjectPool<Bullet> {
  return new ObjectPool<Bullet>({
    capacity,
    create: (id) => ({ id, active: false }),
  });
}

describe("ObjectPool", () => {
  it("preallocates every slot and starts with all objects free", () => {
    const pool = makePool(4);
    const stats = pool.stats;

    expect(stats.capacity).toBe(4);
    expect(stats.created).toBe(4);
    expect(stats.free).toBe(4);
    expect(stats.active).toBe(0);
    expect(stats.acquired).toBe(0);
  });

  it("moves objects between active and free and reuses the last released one", () => {
    const pool = makePool(2);
    const first = pool.acquire();
    const second = pool.acquire();

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(first).not.toBe(second);
    expect(pool.activeItems.size).toBe(2);
    expect(pool.activeItems.has(first!)).toBe(true);
    expect(pool.stats.active).toBe(2);
    expect(pool.stats.free).toBe(0);

    expect(pool.release(first!)).toBe(true);
    expect(pool.activeItems.has(first!)).toBe(false);
    expect(pool.stats.active).toBe(1);
    expect(pool.stats.free).toBe(1);
    expect(pool.acquire()).toBe(first);
    expect(pool.stats.acquired).toBe(3);
  });

  it("returns null and records a miss when the pool is exhausted", () => {
    const pool = makePool(2);
    pool.acquire();
    pool.acquire();

    expect(pool.acquire()).toBeNull();
    expect(pool.stats.misses).toBe(1);
    expect(pool.stats.active).toBe(2);
    expect(pool.stats.free).toBe(0);
  });

  it("rejects double release and unknown objects", () => {
    const pool = makePool(1);
    const item = pool.acquire();
    const stranger: Bullet = { id: 99, active: false };

    expect(item).not.toBeNull();
    expect(pool.release(item!)).toBe(true);
    expect(pool.release(item!)).toBe(false);
    expect(pool.release(stranger)).toBe(false);
    expect(pool.stats.free).toBe(1);
    expect(pool.stats.active).toBe(0);
    expect(pool.stats.released).toBe(1);
  });

  it("normalizes capacity to a positive integer", () => {
    const empty = makePool(0);
    const fractional = makePool(2.9);

    expect(empty.stats.capacity).toBe(1);
    expect(empty.stats.created).toBe(1);
    expect(fractional.stats.capacity).toBe(2);
    expect(fractional.stats.free).toBe(2);
  });
});
