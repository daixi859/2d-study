/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 11 章的对象池：预先创建固定数量的对象，在“活跃”和“空闲”之间
 * 移动引用，而不是在每一帧反复分配与丢弃。
 */
export interface PoolStats {
  /** 池的固定容量。 */
  capacity: number;
  /** 当前被借出的对象数。 */
  active: number;
  /** 当前可再次借出的对象数。 */
  free: number;
  /** 构造池时创建的对象总数。 */
  created: number;
  /** 成功借用次数，包含首次使用与复用。 */
  acquired: number;
  /** 成功归还次数。 */
  released: number;
  /** 池空时失败的借用次数。 */
  misses: number;
}

export interface ObjectPoolOptions<T> {
  /** 预分配多少对象；小于 1 时按 1 处理。 */
  capacity: number;
  /** 为每个槽位创建一个独立对象，index 仅供初始化使用。 */
  create: (index: number) => T;
}

/**
 * 固定容量的对象池。
 *
 * `acquire()` 取出一个空闲对象；没有空闲对象时返回 `null`，由调用方决定
 * 丢弃本次请求还是扩容。`release()` 把对象放回空闲栈；重复归还会被拒绝，
 * 避免同一个对象同时出现在活跃集合和空闲栈里。
 */
export class ObjectPool<T> {
  readonly capacity: number;

  private readonly free: T[] = [];
  private readonly active = new Set<T>();
  private readonly createItem: (index: number) => T;
  private acquiredCount = 0;
  private releasedCount = 0;
  private missCount = 0;

  constructor(options: ObjectPoolOptions<T>) {
    this.capacity = Math.max(1, Math.floor(options.capacity));
    this.createItem = options.create;
    for (let index = 0; index < this.capacity; index += 1) {
      this.free.push(this.createItem(index));
    }
  }

  /** 取一个空闲对象；池已空时返回 null，并记录一次 miss。 */
  acquire(): T | null {
    const item = this.free.pop();
    if (item === undefined) {
      this.missCount += 1;
      return null;
    }
    this.active.add(item);
    this.acquiredCount += 1;
    return item;
  }

  /** 归还一个当前借出的对象；未知对象或重复归还会返回 false。 */
  release(item: T): boolean {
    if (!this.active.delete(item)) return false;
    this.free.push(item);
    this.releasedCount += 1;
    return true;
  }

  /** 当前活跃对象，供主循环更新与绘制；调用方不要修改这个集合。 */
  get activeItems(): ReadonlySet<T> {
    return this.active;
  }

  get stats(): PoolStats {
    return {
      capacity: this.capacity,
      active: this.active.size,
      free: this.free.length,
      created: this.capacity,
      acquired: this.acquiredCount,
      released: this.releasedCount,
      misses: this.missCount,
    };
  }
}
