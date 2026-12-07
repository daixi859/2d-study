/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { createStateMachine } from "./fsm";

type TestState = "idle" | "run";

interface TestContext {
  log: string[];
  next: TestState | null;
}

function makeMachine() {
  return createStateMachine<TestState, TestContext>("idle", {
    idle: {
      enter: (context) => context.log.push("enter idle"),
      update: (context) => {
        context.log.push("update idle");
        return context.next;
      },
      exit: (context) => context.log.push("exit idle"),
    },
    run: {
      enter: (context) => context.log.push("enter run"),
      update: (context) => {
        context.log.push("update run");
        return context.next;
      },
      exit: (context) => context.log.push("exit run"),
    },
  });
}

describe("finite state machine", () => {
  it("runs enter → update → exit → enter in order on a transition", () => {
    const machine = makeMachine();
    const context: TestContext = { log: [], next: "run" };
    machine.start(context);

    expect(machine.current).toBe("idle");
    expect(machine.update(context, 0.5)).toBe("run");
    expect(context.log).toEqual([
      "enter idle",
      "update idle",
      "exit idle",
      "enter run",
    ]);
    expect(machine.current).toBe("run");
    expect(machine.elapsed).toBe(0);
    expect(machine.transitions).toBe(1);
  });

  it("stays put when update returns null or the current state", () => {
    const machine = makeMachine();
    const context: TestContext = { log: [], next: null };
    machine.start(context);

    expect(machine.update(context, 0.25)).toBeNull();
    expect(machine.current).toBe("idle");
    expect(machine.elapsed).toBeCloseTo(0.25);

    context.next = "idle";
    expect(machine.update(context, 0.25)).toBeNull();
    expect(machine.current).toBe("idle");
    expect(machine.elapsed).toBeCloseTo(0.5);
    expect(machine.transitions).toBe(0);
  });

  it("supports explicit go() and ignores same-state requests", () => {
    const machine = makeMachine();
    const context: TestContext = { log: [], next: null };
    machine.start(context);

    expect(machine.go("idle", context)).toBe(false);
    expect(machine.go("run", context)).toBe(true);
    expect(machine.current).toBe("run");
    expect(machine.go("run", context)).toBe(false);
    expect(machine.transitions).toBe(1);
    expect(context.log).toEqual([
      "enter idle",
      "exit idle",
      "enter run",
    ]);
  });

  it("resets elapsed on every transition", () => {
    const machine = makeMachine();
    const context: TestContext = { log: [], next: null };
    machine.start(context);

    machine.update(context, 0.2);
    machine.update(context, 0.3);
    expect(machine.elapsed).toBeCloseTo(0.5);

    context.next = "run";
    machine.update(context, 0.1);
    expect(machine.elapsed).toBe(0);

    context.next = "idle";
    machine.update(context, 0.4);
    expect(machine.elapsed).toBe(0);
    expect(machine.transitions).toBe(2);
  });
});
