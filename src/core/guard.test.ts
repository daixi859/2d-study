/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  canSeePlayer,
  createGuardMachine,
  GUARD_LOST_SECONDS,
  type GuardContext,
} from "./guard";

function makeContext(overrides: Partial<GuardContext> = {}): GuardContext {
  return {
    guard: { x: 0, y: 0 },
    player: { x: 50, y: 0 },
    patrolPoints: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    patrolIndex: 0,
    visionRadius: 100,
    lastSeen: { x: 0, y: 0 },
    lostTimer: 0,
    searchTimer: 0,
    speeds: {
      patrol: 100,
      chase: 150,
      search: 120,
      return: 90,
    },
    ...overrides,
  };
}

describe("guard finite state machine", () => {
  it("sees a player inside the vision radius, but not outside", () => {
    const near = makeContext({ player: { x: 100, y: 0 }, visionRadius: 100 });
    const far = makeContext({ player: { x: 101, y: 0 }, visionRadius: 100 });
    expect(canSeePlayer(near)).toBe(true);
    expect(canSeePlayer(far)).toBe(false);
  });

  it("leaves patrol for chase when the player is visible", () => {
    const context = makeContext();
    const machine = createGuardMachine();
    machine.start(context);

    expect(machine.current).toBe("patrol");
    expect(machine.update(context, 0.1)).toBe("chase");
    expect(machine.current).toBe("chase");
    expect(machine.transitions).toBe(1);
  });

  it("chases the last seen point after losing sight, then searches", () => {
    const context = makeContext();
    const machine = createGuardMachine();
    machine.start(context);

    machine.update(context, 0.1); // patrol → chase
    machine.update(context, 0.1); // chase sees the player
    expect(context.lastSeen).toEqual({ x: 50, y: 0 });

    context.player = { x: 500, y: 0 };
    expect(machine.update(context, 0.5)).toBeNull();
    expect(machine.current).toBe("chase");
    expect(machine.update(context, GUARD_LOST_SECONDS + 0.01)).toBe("search");
    expect(machine.current).toBe("search");
    expect(machine.elapsed).toBe(0);
  });

  it("moves from search to chase when the player becomes visible again", () => {
    const context = makeContext({
      player: { x: 50, y: 0 },
      lastSeen: { x: 100, y: 0 },
    });
    const machine = createGuardMachine();
    machine.start(context);
    machine.go("search", context);

    expect(machine.update(context, 0.1)).toBe("chase");
    expect(machine.current).toBe("chase");
  });

  it("returns home after searching, then resumes patrol", () => {
    const context = makeContext({
      guard: { x: 50, y: 0 },
      player: { x: 500, y: 0 },
      lastSeen: { x: 50, y: 0 },
    });
    const machine = createGuardMachine();
    machine.start(context);
    machine.go("search", context);

    // 在搜索点停留足够久后转入 return
    expect(machine.update(context, 0.7)).toBe("return");
    expect(machine.current).toBe("return");

    // 从 (50, 0) 走回 (0, 0)，到达后恢复巡逻
    expect(machine.update(context, 0.6)).toBe("patrol");
    expect(machine.current).toBe("patrol");
    expect(machine.go("patrol", context)).toBe(false);
  });

  it("gives up searching after the timeout even without reaching the point", () => {
    const context = makeContext({
      guard: { x: 0, y: 0 },
      player: { x: 500, y: 0 },
      lastSeen: { x: 1000, y: 0 },
    });
    const machine = createGuardMachine();
    machine.start(context);
    machine.go("search", context);

    expect(machine.update(context, 3.1)).toBe("return");
    expect(machine.current).toBe("return");
  });
});
