/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { createEventBus } from "./events";

interface TestEvents {
  score: { amount: number };
  message: string;
}

describe("createEventBus", () => {
  it("delivers an event to listeners in subscription order", () => {
    const bus = createEventBus<TestEvents>();
    const seen: string[] = [];

    bus.on("score", ({ amount }) => seen.push(`first:${amount}`));
    bus.on("score", ({ amount }) => seen.push(`second:${amount}`));
    bus.on("score", ({ amount }) => seen.push(`third:${amount}`));

    expect(bus.emit("score", { amount: 7 })).toBe(3);
    expect(seen).toEqual(["first:7", "second:7", "third:7"]);
    expect(bus.listenerCount("score")).toBe(3);
    expect(bus.listenerCount("message")).toBe(0);
  });

  it("stops delivery through the returned unsubscribe function and tolerates repeats", () => {
    const bus = createEventBus<TestEvents>();
    const seen: string[] = [];

    bus.on("message", () => seen.push("keep"));
    const unsubscribe = bus.on("message", () => seen.push("remove"));
    bus.on("message", () => seen.push("also keep"));

    unsubscribe();
    unsubscribe();
    bus.emit("message", "ping");

    expect(seen).toEqual(["keep", "also keep"]);
    expect(bus.listenerCount("message")).toBe(2);
  });

  it("removes every registration of a handler with off and reports whether anything changed", () => {
    const bus = createEventBus<TestEvents>();
    let calls = 0;
    const handler = () => {
      calls += 1;
    };

    bus.on("message", handler);
    bus.on("message", handler);
    expect(bus.listenerCount("message")).toBe(2);

    expect(bus.off("message", handler)).toBe(true);
    expect(bus.listenerCount("message")).toBe(0);
    expect(bus.off("message", handler)).toBe(false);

    bus.emit("message", "ignored");
    expect(calls).toBe(0);
  });

  it("runs a once listener exactly once and drops it before the call", () => {
    const bus = createEventBus<TestEvents>();
    const seen: string[] = [];

    bus.once("message", (text) => seen.push(`once:${text}`));
    bus.on("message", (text) => seen.push(`on:${text}`));

    expect(bus.emit("message", "ping")).toBe(2);
    expect(bus.emit("message", "pong")).toBe(1);
    expect(seen).toEqual(["once:ping", "on:ping", "on:pong"]);
    expect(bus.listenerCount("message")).toBe(1);
  });

  it("cancels a once listener that never fires and accepts repeated cancellation", () => {
    const bus = createEventBus<TestEvents>();
    let calls = 0;
    const unsubscribe = bus.once("message", () => {
      calls += 1;
    });

    unsubscribe();
    unsubscribe();
    bus.emit("message", "nothing");

    expect(calls).toBe(0);
    expect(bus.listenerCount("message")).toBe(0);
  });

  it("snapshots the listener list so mutation during emit cannot skip or append listeners", () => {
    const bus = createEventBus<TestEvents>();
    const calls: string[] = [];
    let cancelSecond: () => void = () => undefined;
    let addedLate = false;

    bus.on("message", () => {
      calls.push("first");
      cancelSecond();
      if (!addedLate) {
        addedLate = true;
        bus.on("message", () => calls.push("late"));
      }
    });
    cancelSecond = bus.on("message", () => calls.push("second"));
    bus.on("message", () => calls.push("third"));

    expect(bus.emit("message", "one")).toBe(2);
    expect(calls).toEqual(["first", "third"]);

    calls.length = 0;
    expect(bus.emit("message", "two")).toBe(3);
    expect(calls).toEqual(["first", "third", "late"]);
  });

  it("isolates a throwing listener and keeps delivering to the rest", () => {
    const errors: Array<{ error: unknown; type: keyof TestEvents }> = [];
    const bus = createEventBus<TestEvents>({
      onListenerError: (error, type) => errors.push({ error, type }),
    });
    const seen: string[] = [];

    bus.on("score", () => {
      throw new Error("broken observer");
    });
    bus.on("score", ({ amount }) => seen.push(`still:${amount}`));
    bus.once("score", () => {
      throw new Error("broken once");
    });
    bus.on("score", ({ amount }) => seen.push(`after:${amount}`));

    expect(bus.emit("score", { amount: 5 })).toBe(2);
    expect(seen).toEqual(["still:5", "after:5"]);
    expect(errors).toHaveLength(2);
    expect(errors[0].type).toBe("score");
    expect((errors[0].error as Error).message).toBe("broken observer");
    expect(errors[1].error instanceof Error).toBe(true);

    // 抛错的一次性监听者也应该已经被移除。
    expect(bus.emit("score", { amount: 6 })).toBe(2);
    expect(seen).toEqual(["still:5", "after:5", "still:6", "after:6"]);
    expect(errors).toHaveLength(3);
    expect(errors[2].type).toBe("score");
    expect((errors[2].error as Error).message).toBe("broken observer");
  });
});
