/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 09 章的守卫行为：把“巡逻 / 追击 / 搜索 / 返回”写成四个状态，
 * 让状态自己的 update 决定何时转移，而不是在主循环里堆一串 if。
 */
import { createStateMachine, type StateDefinition, type StateMachine } from "./fsm";
import { length, sub, type Vec2 } from "./vec2";

export type GuardState = "patrol" | "chase" | "search" | "return";

export interface GuardSpeeds {
  patrol: number;
  chase: number;
  search: number;
  return: number;
}

export interface GuardContext {
  guard: Vec2;
  player: Vec2;
  patrolPoints: Vec2[];
  patrolIndex: number;
  visionRadius: number;
  /** 最后一次看见玩家的位置；追击丢失目标后用它搜索。 */
  lastSeen: Vec2;
  lostTimer: number;
  searchTimer: number;
  speeds: GuardSpeeds;
}

export type GuardMachine = StateMachine<GuardState, GuardContext>;

/** 追击中丢失目标多久后转入搜索。 */
export const GUARD_LOST_SECONDS = 0.8;
/** 搜索最多持续多久。 */
export const GUARD_SEARCH_SECONDS = 3;
/** 到达搜索点后至少停留多久，避免 SEARCH 一闪而过。 */
export const GUARD_SEARCH_MIN_SECONDS = 0.6;
/** 判定“到达”的距离阈值。 */
export const GUARD_ARRIVE_DISTANCE = 6;

/** 视野是纯半径检测；有墙时还需要再叠一条 line-of-sight 检测。 */
export function canSeePlayer(context: GuardContext): boolean {
  return length(sub(context.player, context.guard)) <= context.visionRadius;
}

/**
 * 朝 target 移动一步；返回本帧是否到达（或越过）目标。
 * 位置是可变对象，守卫的状态更新直接改 context.guard。
 */
export function moveToward(
  position: Vec2,
  target: Vec2,
  speed: number,
  dt: number,
): boolean {
  const delta = sub(target, position);
  const distance = length(delta);
  if (distance <= GUARD_ARRIVE_DISTANCE) {
    position.x = target.x;
    position.y = target.y;
    return true;
  }

  const step = speed * dt;
  if (step >= distance) {
    position.x = target.x;
    position.y = target.y;
    return true;
  }

  position.x += (delta.x / distance) * step;
  position.y += (delta.y / distance) * step;
  return false;
}

const patrolState: StateDefinition<GuardState, GuardContext> = {
  update(context, dt) {
    if (canSeePlayer(context)) return "chase";
    const target = context.patrolPoints[context.patrolIndex];
    if (moveToward(context.guard, target, context.speeds.patrol, dt)) {
      context.patrolIndex =
        (context.patrolIndex + 1) % context.patrolPoints.length;
    }
    return null;
  },
};

const chaseState: StateDefinition<GuardState, GuardContext> = {
  enter(context) {
    context.lostTimer = 0;
  },
  update(context, dt) {
    if (canSeePlayer(context)) {
      context.lastSeen.x = context.player.x;
      context.lastSeen.y = context.player.y;
      context.lostTimer = 0;
      moveToward(context.guard, context.player, context.speeds.chase, dt);
      return null;
    }

    // 看不见玩家时不再偷看实时位置，而是去最后看见他的地方。
    context.lostTimer += dt;
    moveToward(context.guard, context.lastSeen, context.speeds.chase, dt);
    return context.lostTimer > GUARD_LOST_SECONDS ? "search" : null;
  },
};

const searchState: StateDefinition<GuardState, GuardContext> = {
  enter(context) {
    context.searchTimer = 0;
  },
  update(context, dt) {
    if (canSeePlayer(context)) return "chase";

    context.searchTimer += dt;
    const arrived = moveToward(
      context.guard,
      context.lastSeen,
      context.speeds.search,
      dt,
    );
    if (
      (arrived && context.searchTimer >= GUARD_SEARCH_MIN_SECONDS) ||
      context.searchTimer > GUARD_SEARCH_SECONDS
    ) {
      return "return";
    }
    return null;
  },
};

const returnState: StateDefinition<GuardState, GuardContext> = {
  update(context, dt) {
    if (canSeePlayer(context)) return "chase";

    const home = context.patrolPoints[0];
    if (moveToward(context.guard, home, context.speeds.return, dt)) {
      context.patrolIndex = 0;
      return "patrol";
    }
    return null;
  },
};

export function createGuardMachine(): GuardMachine {
  return createStateMachine<GuardState, GuardContext>("patrol", {
    patrol: patrolState,
    chase: chaseState,
    search: searchState,
    return: returnState,
  });
}
