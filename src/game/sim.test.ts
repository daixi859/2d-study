/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { cellCenter, createMuseum } from "./layout";
import {
  createGameState,
  stepGame,
  type GameInput,
  type GameState,
  type SimEvent,
} from "./sim";

const museum = createMuseum();
const DT = 1 / 60;
const VIEW = { width: 900, height: 520 };

function fresh(): GameState {
  return createGameState(museum, VIEW);
}

function run(
  state: GameState,
  input: Partial<GameInput>,
  seconds: number,
  events: SimEvent[] = [],
): SimEvent[] {
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i += 1) {
    const frame: GameInput = {
      x: 0,
      y: 0,
      crouch: false,
      coin: false,
      ...input,
    };
    frame.coin = Boolean(input.coin) && i === 0;
    events.push(...stepGame(state, frame, museum, DT));
  }
  return events;
}

describe("游戏规则", () => {
  it("开局站在出生点，摄像机落在世界内", () => {
    const state = fresh();
    expect(state.phase).toBe("playing");
    expect(state.player.pos).toEqual(museum.spawn);
    expect(state.camera.x).toBe(0);
    expect(state.camera.y).toBeGreaterThanOrEqual(0);
  });

  it("右侧移动会前进，摄影机在死区外跟随", () => {
    const state = fresh();
    run(state, { x: 1 }, 2.4);
    expect(state.player.pos.x).toBeGreaterThan(museum.spawn.x + 200);
    expect(state.camera.x).toBeGreaterThan(0);
  });

  it("向西一直走会被墙挡住，不会穿出地图", () => {
    const state = fresh();
    state.player.pos = { x: 70, y: museum.spawn.y };
    run(state, { x: -1 }, 1);
    expect(state.player.pos.x).toBeGreaterThanOrEqual(51);
    expect(state.player.pos.x).toBeLessThan(52);
  });

  it("靠近展台会拾取藏品并发出事件", () => {
    const state = fresh();
    state.player.pos = { x: 300, y: 250 };
    const events: SimEvent[] = [];
    run(state, {}, 0.05, events);
    expect(state.relics).toContain("A");
    expect(events.some((event) => event.type === "relic")).toBe(true);
    expect(state.toast?.text).toContain("青铜沙漏");
  });

  it("站在展台相邻格中心就能拾取，不必贴到像素级", () => {
    const state = fresh();
    state.player.pos = cellCenter({ x: 7, y: 6 });
    run(state, {}, 0.05);
    expect(state.relics).toContain("A");
  });

  it("站到守卫身边会被抓住", () => {
    const state = fresh();
    const guard = state.guards[2];
    state.player.pos = { x: guard.pos.x + 18, y: guard.pos.y };
    const events: SimEvent[] = [];
    run(state, {}, 0.05, events);
    expect(state.phase).toBe("caught");
    expect(events.some((event) => event.type === "caught")).toBe(true);
    expect(state.caughtReason).toContain("大厅守卫");
  });

  it("被看见时警戒值上升，蹲伏在远处不会被发现", () => {
    const state = fresh();
    state.player.pos = cellCenter({ x: 16, y: 12 });
    run(state, {}, 1);
    expect(state.alarm).toBeGreaterThan(20);

    const crouched = fresh();
    crouched.player.pos = cellCenter({ x: 16, y: 12 });
    run(crouched, { crouch: true }, 1);
    expect(crouched.alarm).toBe(0);
  });

  it("硬币会消耗一枚，并让听觉范围内的守卫去搜查", () => {
    const state = fresh();
    state.player.pos = cellCenter({ x: 10, y: 20 });
    const events: SimEvent[] = [];
    run(state, { coin: true }, 0.1, events);
    expect(state.player.coins).toBe(2);
    expect(state.guards[2].state).toBe("search");
    expect(state.guards[2].target.y).toBeGreaterThan(state.guards[2].pos.y);
    expect(events.find((event) => event.type === "coin")?.heard).toBe(1);
  });

  it("警戒值拉满会直接失败", () => {
    const state = fresh();
    state.alarm = 99.4;
    state.player.pos = cellCenter({ x: 16, y: 12 });
    run(state, {}, 0.1);
    expect(state.phase).toBe("caught");
    expect(state.caughtReason).toContain("警戒值");
  });

  it("集齐三件藏品后进入出口才通关", () => {
    const state = fresh();
    state.relics = ["A", "B", "C"];
    state.player.pos = {
      x: museum.exit.x + 20,
      y: museum.exit.y + 20,
    };
    const events: SimEvent[] = [];
    run(state, {}, 0.05, events);
    expect(state.phase).toBe("won");
    expect(events.some((event) => event.type === "won")).toBe(true);
  });

  it("藏品不够时出口给出提示，不会通关", () => {
    const state = fresh();
    state.player.pos = {
      x: museum.exit.x + 20,
      y: museum.exit.y + 20,
    };
    run(state, {}, 0.05);
    expect(state.phase).toBe("playing");
    expect(state.toast?.text).toContain("还差 3 件");
  });

  it("冻结守卫时警戒不上升，用于观察视野", () => {
    const state = fresh();
    state.player.pos = cellCenter({ x: 16, y: 12 });
    for (let i = 0; i < 60; i += 1) {
      stepGame(state, { x: 0, y: 0, crouch: false, coin: false }, museum, DT, {
        freezeGuards: true,
      });
    }
    expect(state.alarm).toBe(0);
  });
});
