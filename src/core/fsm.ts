/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 09 章的通用有限状态机：状态只负责自己的 update，并返回下一个状态或 null。
 * 转移时统一执行 exit → 切换 → enter，避免每个状态各写一套切换逻辑。
 */
export interface StateDefinition<S extends string, C> {
  /** 进入状态时执行一次：重置计时器、准备视觉反馈等。 */
  enter?: (context: C) => void;
  /**
   * 每帧执行。返回下一个状态表示请求转移；返回 null 表示留在当前状态。
   * 返回值与当前状态相同时按“留在原地”处理。
   */
  update: (context: C, dt: number) => S | null;
  /** 离开状态时执行一次：清理只属于这个状态的数据。 */
  exit?: (context: C) => void;
}

export interface StateMachine<S extends string, C> {
  readonly current: S;
  /** 在当前状态里停留的时间（秒），转移时归零。 */
  readonly elapsed: number;
  /** 已经发生的转移次数，便于调试与读数。 */
  readonly transitions: number;
  /** 触发初始状态的 enter；每个状态机只应调用一次。 */
  start(context: C): void;
  /** 推进一帧；发生转移时返回新状态。 */
  update(context: C, dt: number): S | null;
  /** 外部事件触发的显式转移；返回是否真的发生了转移。 */
  go(next: S, context: C): boolean;
}

export function createStateMachine<S extends string, C>(
  initial: S,
  states: Record<S, StateDefinition<S, C>>,
): StateMachine<S, C> {
  let current = initial;
  let elapsed = 0;
  let transitions = 0;

  const transition = (next: S, context: C): void => {
    if (next === current) return;
    states[current].exit?.(context);
    current = next;
    elapsed = 0;
    transitions += 1;
    states[next].enter?.(context);
  };

  return {
    get current() {
      return current;
    },
    get elapsed() {
      return elapsed;
    },
    get transitions() {
      return transitions;
    },
    start(context) {
      states[current].enter?.(context);
    },
    update(context, dt) {
      elapsed += dt;
      const next = states[current].update(context, dt);
      if (next === null || next === current) return null;
      transition(next, context);
      return next;
    },
    go(next, context) {
      if (next === current) return false;
      transition(next, context);
      return true;
    },
  };
}
