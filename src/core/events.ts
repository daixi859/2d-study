/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 20 章的事件总线：发布者只调用 emit，不持有订阅者的引用；
 * 订阅者用 on / once 登记，用返回的函数或 off 注销。
 * emit 前复制监听者列表，监听者在本轮增删不会破坏遍历；
 * 单个监听者抛错会被隔离，其它监听者仍能收到事件。
 */

/** 事件载荷到处理函数的映射；Events 是“事件名 → 载荷类型”的对象类型。 */
export type EventHandler<Payload> = (payload: Payload) => void;

export interface EventBusOptions<Events extends object> {
  /**
   * 监听者抛出异常时调用。默认写入 console.error；
   * 测试或上层诊断可以替换它，把错误收进自己的日志。
   */
  onListenerError?: (error: unknown, type: keyof Events) => void;
}

/**
 * 一个很小的带类型事件总线。
 *
 * - `on` 返回取消订阅函数，重复调用是安全的空操作；
 * - `once` 在第一次触发前就注销自己，即使处理函数抛错也只会执行一次；
 * - `emit` 返回成功送达的处理函数数量，便于调试与读数；
 * - `off` 按函数引用移除同一事件上的全部登记。
 */
export interface EventBus<Events extends object> {
  on<K extends keyof Events>(
    type: K,
    handler: EventHandler<Events[K]>,
  ): () => void;
  once<K extends keyof Events>(
    type: K,
    handler: EventHandler<Events[K]>,
  ): () => void;
  off<K extends keyof Events>(
    type: K,
    handler: EventHandler<Events[K]>,
  ): boolean;
  emit<K extends keyof Events>(type: K, payload: Events[K]): number;
  listenerCount<K extends keyof Events>(type: K): number;
}

interface ListenerRecord {
  handler: (payload: never) => void;
  once: boolean;
  active: boolean;
}

export function createEventBus<Events extends object>(
  options: EventBusOptions<Events> = {},
): EventBus<Events> {
  const buckets = new Map<keyof Events, ListenerRecord[]>();
  const reportError =
    options.onListenerError ??
    ((error: unknown, type: keyof Events) => {
      console.error(`[events] listener for "${String(type)}" failed`, error);
    });

  const removeRecord = (type: keyof Events, record: ListenerRecord): boolean => {
    if (!record.active) return false;
    record.active = false;
    const bucket = buckets.get(type);
    if (!bucket) return false;
    const index = bucket.indexOf(record);
    if (index !== -1) bucket.splice(index, 1);
    if (bucket.length === 0) buckets.delete(type);
    return true;
  };

  const add = <K extends keyof Events>(
    type: K,
    handler: EventHandler<Events[K]>,
    once: boolean,
  ): (() => void) => {
    const record: ListenerRecord = {
      handler: handler as unknown as (payload: never) => void,
      once,
      active: true,
    };
    const bucket = buckets.get(type);
    if (bucket) bucket.push(record);
    else buckets.set(type, [record]);
    return () => {
      removeRecord(type, record);
    };
  };

  return {
    on(type, handler) {
      return add(type, handler, false);
    },
    once(type, handler) {
      return add(type, handler, true);
    },
    off(type, handler) {
      const bucket = buckets.get(type);
      if (!bucket) return false;
      let removed = false;
      for (const record of [...bucket]) {
        if (record.active && (record.handler as unknown) === (handler as unknown)) {
          removed = removeRecord(type, record) || removed;
        }
      }
      return removed;
    },
    emit(type, payload) {
      const bucket = buckets.get(type);
      if (!bucket || bucket.length === 0) return 0;

      // 先复制再遍历：处理函数在本轮新增或注销监听者都不会打乱循环。
      const snapshot = bucket.slice();
      let delivered = 0;
      for (const record of snapshot) {
        if (!record.active) continue;
        if (record.once) removeRecord(type, record);
        try {
          record.handler(payload as never);
          delivered += 1;
        } catch (error) {
          // 一个订阅者出错，不应该连带其它订阅者收不到事件。
          reportError(error, type);
        }
      }
      return delivered;
    },
    listenerCount(type) {
      return buckets.get(type)?.length ?? 0;
    },
  };
}
