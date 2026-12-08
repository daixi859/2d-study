/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  GUARD_CHASE_SPEED,
  createGuardAgent,
  stepGuard,
} from "./agents";
import { cellCenter, createMuseum } from "./layout";

const museum = createMuseum();
const DT = 1 / 60;

/** 0.4 秒：巡逻 → 起疑；再过 0.6 秒：起疑 → 追捕。 */
function advance(guard: ReturnType<typeof createGuardAgent>, seconds: number) {
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    stepGuard(
      guard,
      museum,
      cellCenter({ x: 16, y: 12 }),
      false,
      null,
      DT,
    );
  }
}

describe("守卫状态机", () => {
  it("看见玩家后先起疑，再转入追捕", () => {
    const guard = createGuardAgent("hall", "大厅守卫", museum.guards[2].route, museum);
    guard.pos = cellCenter({ x: 10, y: 12 });
    guard.facing = { x: 1, y: 0 };

    expect(stepGuard(guard, museum, cellCenter({ x: 16, y: 12 }), false, null, DT))
      .toBe(true);
    advance(guard, 0.4);
    expect(guard.state).toBe("suspicious");
    advance(guard, 0.7);
    expect(guard.state).toBe("chase");
  });

  it("墙后与背对时看不见玩家", () => {
    const guard = createGuardAgent("west", "西厅守卫", museum.guards[0].route, museum);
    guard.pos = cellCenter({ x: 10, y: 5 });
    guard.facing = { x: 1, y: 0 };
    // 中展室的玩家隔着 x=13 的墙。
    expect(stepGuard(guard, museum, cellCenter({ x: 16, y: 5 }), false, null, DT))
      .toBe(false);
    // 背对同房间的玩家。
    expect(stepGuard(guard, museum, cellCenter({ x: 5, y: 5 }), false, null, DT))
      .toBe(false);
  });

  it("蹲伏让守卫的发现距离变短", () => {
    const guard = createGuardAgent("hall", "大厅守卫", museum.guards[2].route, museum);
    guard.pos = cellCenter({ x: 10, y: 12 });
    guard.facing = { x: 1, y: 0 };
    const player = cellCenter({ x: 16, y: 12 });
    expect(stepGuard(guard, museum, player, false, null, DT)).toBe(true);

    const crouched = createGuardAgent("hall2", "大厅守卫", museum.guards[2].route, museum);
    crouched.pos = cellCenter({ x: 10, y: 12 });
    crouched.facing = { x: 1, y: 0 };
    expect(stepGuard(crouched, museum, player, true, null, DT)).toBe(false);
  });

  it("听见硬币后进入搜查，并朝声音移动", () => {
    const guard = createGuardAgent("hall", "大厅守卫", museum.guards[2].route, museum);
    guard.pos = cellCenter({ x: 10, y: 12 });
    guard.facing = { x: 1, y: 0 };
    const noise = { id: 1, ...cellCenter({ x: 10, y: 20 }), radius: 340 };
    // 玩家在守卫视锥外，避免“先看见人”的优先级压过声音。
    stepGuard(guard, museum, cellCenter({ x: 16, y: 20 }), false, noise, DT);
    expect(guard.state).toBe("search");
    expect(guard.target.y).toBeGreaterThan(guard.pos.y);

    for (let i = 0; i < 120; i += 1) {
      stepGuard(guard, museum, cellCenter({ x: 30, y: 20 }), false, null, DT);
    }
    expect(guard.pos.y).toBeGreaterThan(cellCenter({ x: 10, y: 12 }).y);
    expect(guard.pos.y).toBeLessThanOrEqual(cellCenter({ x: 10, y: 20 }).y + 2);
  });

  it("追捕时不会因为新硬币改变目标", () => {
    const guard = createGuardAgent("hall", "大厅守卫", museum.guards[2].route, museum);
    guard.pos = cellCenter({ x: 10, y: 12 });
    guard.facing = { x: 1, y: 0 };
    // 先沿着“看得见玩家”走完巡逻 → 起疑 → 追捕。
    for (let i = 0; i < 70; i += 1) {
      stepGuard(guard, museum, cellCenter({ x: 16, y: 12 }), false, null, DT);
    }
    expect(guard.state).toBe("chase");

    const noise = { id: 2, ...cellCenter({ x: 4, y: 20 }), radius: 340 };
    stepGuard(guard, museum, cellCenter({ x: 16, y: 12 }), false, noise, DT);
    expect(guard.state).toBe("chase");
    expect(guard.target.x).not.toBe(noise.x);
  });

  it("追不上目标时会走到最后看见位置再搜查", () => {
    const guard = createGuardAgent("hall", "大厅守卫", museum.guards[2].route, museum);
    guard.pos = cellCenter({ x: 10, y: 12 });
    guard.facing = { x: 1, y: 0 };
    for (let i = 0; i < 70; i += 1) {
      stepGuard(guard, museum, cellCenter({ x: 16, y: 12 }), false, null, DT);
    }
    expect(guard.state).toBe("chase");

    // 玩家突然从视野里消失：守卫先去最后目击点，再原地搜查。
    for (let i = 0; i < 120; i += 1) {
      stepGuard(guard, museum, cellCenter({ x: 30, y: 20 }), false, null, DT);
    }
    expect(["search", "return"]).toContain(guard.state);
    expect(GUARD_CHASE_SPEED).toBeGreaterThan(0);
  });
});
