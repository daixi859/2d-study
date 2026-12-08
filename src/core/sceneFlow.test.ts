/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  SceneStack,
  canAutoEnter,
  decideLoadingGate,
} from "./sceneFlow";

describe("SceneStack", () => {
  it("从单个场景开始，栈顶就是当前场景且未暂停", () => {
    const stack = new SceneStack("room-a");
    expect(stack.depth).toBe(1);
    expect(stack.topName).toBe("room-a");
    expect(stack.current.paused).toBe(false);
    expect(stack.canPop).toBe(false);
  });

  it("push 会暂停下层，并把新场景放到栈顶", () => {
    const stack = new SceneStack("room-a");
    stack.push("loading");

    expect(stack.depth).toBe(2);
    expect(stack.topName).toBe("loading");
    expect(stack.entries[0]).toEqual({ name: "room-a", paused: true });
    expect(stack.current.paused).toBe(false);
  });

  it("多层 push 时，只有栈顶是不暂停的", () => {
    const stack = new SceneStack("room-a");
    stack.push("room-b");
    stack.push("pause");

    expect(stack.depth).toBe(3);
    expect(stack.entries).toEqual([
      { name: "room-a", paused: true },
      { name: "room-b", paused: true },
      { name: "pause", paused: false },
    ]);
  });

  it("pop 返回被移除的层，并恢复新的栈顶", () => {
    const stack = new SceneStack("room-a");
    stack.push("pause");

    expect(stack.pop()).toBe("pause");
    expect(stack.depth).toBe(1);
    expect(stack.topName).toBe("room-a");
    expect(stack.current.paused).toBe(false);
  });

  it("不允许 pop 掉最后一层", () => {
    const stack = new SceneStack("room-a");
    expect(stack.pop()).toBeNull();
    expect(stack.depth).toBe(1);
  });

  it("replace 只换栈顶名字，保持深度与下层的暂停状态", () => {
    const stack = new SceneStack("room-a");
    stack.push("loading");
    stack.replace("room-b");

    expect(stack.depth).toBe(2);
    expect(stack.topName).toBe("room-b");
    expect(stack.entries[0]).toEqual({ name: "room-a", paused: true });
  });

  it("reset 回到单层栈", () => {
    const stack = new SceneStack("room-a");
    stack.push("pause");
    stack.reset("room-b");

    expect(stack.depth).toBe(1);
    expect(stack.topName).toBe("room-b");
    expect(stack.current.paused).toBe(false);
  });

  it("isPaused 能按名字判断层是否被压住", () => {
    const stack = new SceneStack("room-a");
    stack.push("pause");

    expect(stack.isPaused("room-a")).toBe(true);
    expect(stack.isPaused("pause")).toBe(false);
    expect(stack.isPaused("room-b")).toBe(false);
  });

  it("拒绝空场景名", () => {
    expect(() => new SceneStack("  ")).toThrow();
    const stack = new SceneStack("room-a");
    expect(() => stack.push("")).toThrow();
    expect(() => stack.replace("")).toThrow();
  });
});

describe("decideLoadingGate", () => {
  it("区域安全且没有文字时，可以自动进入", () => {
    expect(decideLoadingGate({ areaSafe: true, hasText: false })).toEqual({
      prompt: false,
      reasons: [],
    });
    expect(canAutoEnter({ areaSafe: true, hasText: false })).toBe(true);
  });

  it("区域不安全时，必须等玩家按键", () => {
    const decision = decideLoadingGate({ areaSafe: false, hasText: false });
    expect(decision.prompt).toBe(true);
    expect(decision.reasons).toEqual(["目标区域可能不安全"]);
  });

  it("加载界面有文字时，必须等玩家按键", () => {
    const decision = decideLoadingGate({ areaSafe: true, hasText: true });
    expect(decision.prompt).toBe(true);
    expect(decision.reasons).toEqual(["加载界面上有文字"]);
  });

  it("两条同时成立时，两条原因都列出", () => {
    const decision = decideLoadingGate({ areaSafe: false, hasText: true });
    expect(decision.prompt).toBe(true);
    expect(decision.reasons).toEqual([
      "目标区域可能不安全",
      "加载界面上有文字",
    ]);
    expect(canAutoEnter({ areaSafe: false, hasText: true })).toBe(false);
  });
});
