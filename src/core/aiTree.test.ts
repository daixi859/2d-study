/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  action,
  condition,
  createBehaviorTree,
  decide,
  leaf,
  question,
  selector,
  sequence,
} from "./aiTree";

describe("行为树节点", () => {
  it("条件为真返回 success，为假返回 failure", () => {
    const yes = condition<{ ready: boolean }>("ready", "准备好了吗", (ctx) => ctx.ready);

    const success = yes.tick({ ready: true });
    expect(success.status).toBe("success");
    expect(success.checks).toBe(1);
    expect(success.path).toEqual(["ready"]);
    expect(success.entries).toEqual([{ id: "ready", status: "success" }]);

    const failure = yes.tick({ ready: false });
    expect(failure.status).toBe("failure");
    expect(failure.checks).toBe(1);
  });

  it("顺序节点要求全部孩子成功", () => {
    const tree = sequence<number>(
      "all",
      "全部",
      condition("first", "第一步", () => true),
      action("second", "第二步", () => "success"),
    );

    const result = tree.tick(0);
    expect(result.status).toBe("success");
    expect(result.checks).toBe(1);
    expect(result.path).toEqual(["all", "second"]);
  });

  it("顺序节点遇到 failure 立即停止，不执行后面的动作", () => {
    let thirdRan = false;
    const tree = sequence<number>(
      "all",
      "全部",
      condition("first", "第一步", () => true),
      condition("second", "第二步", () => false),
      action("third", "第三步", () => {
        thirdRan = true;
        return "success";
      }),
    );

    const result = tree.tick(0);
    expect(result.status).toBe("failure");
    expect(thirdRan).toBe(false);
    expect(result.checks).toBe(2);
    expect(result.path).toEqual(["all", "second"]);
    expect(result.entries.map((entry) => entry.id)).toEqual([
      "first",
      "second",
      "all",
    ]);
  });

  it("顺序节点遇到 running 立即返回 running", () => {
    const tree = sequence<number>(
      "all",
      "全部",
      condition("first", "第一步", () => true),
      action("second", "第二步", () => "running"),
      action("third", "第三步", () => {
        throw new Error("running 之后不应继续执行");
      }),
    );

    const result = tree.tick(0);
    expect(result.status).toBe("running");
    expect(result.path).toEqual(["all", "second"]);
    expect(result.checks).toBe(1);
  });

  it("选择节点跳过失败分支，返回第一个成功分支", () => {
    let thirdRan = false;
    const tree = selector<number>(
      "pick",
      "选择",
      condition("lowPriority", "低优先级", () => false),
      action("chosen", "被选中的动作", () => "success"),
      action("unused", "未执行的动作", () => {
        thirdRan = true;
        return "success";
      }),
    );

    const result = tree.tick(0);
    expect(result.status).toBe("success");
    expect(thirdRan).toBe(false);
    expect(result.checks).toBe(1);
    expect(result.path).toEqual(["pick", "chosen"]);
  });

  it("选择节点让 running 分支保持运行，直到动作自己完成", () => {
    let progress = 0;
    const tree = createBehaviorTree<number>(
      selector(
        "root",
        "根",
        action("work", "工作", () => {
          progress += 1;
          return progress < 3 ? "running" : "success";
        }),
      ),
    );

    const first = tree.tick(0);
    expect(first.status).toBe("running");
    expect(progress).toBe(1);

    const second = tree.tick(0);
    expect(second.status).toBe("running");
    expect(second.path).toEqual(["root", "work"]);
    expect(progress).toBe(2);

    const third = tree.tick(0);
    expect(third.status).toBe("success");
    expect(progress).toBe(3);
  });
});

describe("行为树的抢占与重置", () => {
  interface CombatContext {
    urgent: boolean;
    lowEnabled: boolean;
  }

  function makeContext(overrides: Partial<CombatContext> = {}): CombatContext {
    return { urgent: false, lowEnabled: true, ...overrides };
  }

  function makeTree(hooks: { onWalk?: () => void; onReset?: () => void } = {}) {
    const attack = sequence<CombatContext>(
      "attack",
      "攻击",
      condition("urgent", "有紧急目标", (ctx) => ctx.urgent),
      action("strike", "执行攻击", () => "success"),
    );
    const patrol = sequence<CombatContext>(
      "patrol",
      "巡逻",
      condition("lowEnabled", "巡逻可用", (ctx) => ctx.lowEnabled),
      action(
        "walk",
        "持续巡逻",
        () => {
          hooks.onWalk?.();
          return "running";
        },
        hooks.onReset,
      ),
    );
    return createBehaviorTree<CombatContext>(
      selector("root", "守卫 AI", attack, patrol),
    );
  }

  it("高优先级分支成功时抢占 running 的低优先级分支并调用 reset", () => {
    const ctx = makeContext();
    let resets = 0;
    let progress = 0;
    const tree = makeTree({
      onWalk: () => {
        progress += 1;
      },
      onReset: () => {
        resets += 1;
        progress = 0;
      },
    });

    const first = tree.tick(ctx);
    expect(first.status).toBe("running");
    expect(first.path).toEqual(["root", "patrol", "walk"]);
    expect(first.checks).toBe(2);
    expect(progress).toBe(1);

    ctx.urgent = true;
    const preempt = tree.tick(ctx);
    expect(preempt.status).toBe("success");
    expect(preempt.path).toEqual(["root", "attack", "strike"]);
    expect(preempt.checks).toBe(1);
    expect(resets).toBe(1);
    expect(progress).toBe(0);

    ctx.urgent = false;
    const resume = tree.tick(ctx);
    expect(resume.status).toBe("running");
    expect(resume.path).toEqual(["root", "patrol", "walk"]);
    expect(resets).toBe(1);
    expect(progress).toBe(1);
  });

  it("高优先级分支失败时，不重置仍在 running 的低优先级分支", () => {
    const ctx = makeContext();
    let resets = 0;
    const tree = makeTree({ onReset: () => (resets += 1) });

    tree.tick(ctx);
    const second = tree.tick(ctx);
    expect(second.status).toBe("running");
    expect(resets).toBe(0);
  });

  it("所有分支都失败时，重置之前 running 的分支", () => {
    const ctx = makeContext();
    let resets = 0;
    const tree = makeTree({ onReset: () => (resets += 1) });

    tree.tick(ctx);
    expect(resets).toBe(0);

    ctx.lowEnabled = false;
    const failed = tree.tick(ctx);
    expect(failed.status).toBe("failure");
    expect(failed.checks).toBe(2);
    expect(resets).toBe(1);
  });

  it("整棵树 reset 会重置 running 的动作", () => {
    let resets = 0;
    const tree = createBehaviorTree<number>(
      selector(
        "root",
        "根",
        action("work", "工作", () => "running", () => {
          resets += 1;
        }),
      ),
    );

    tree.tick(0);
    expect(resets).toBe(0);
    tree.reset();
    expect(resets).toBe(1);
  });
});

describe("决策树", () => {
  interface GuardContext {
    canSee: boolean;
    inRange: boolean;
    hasTarget: boolean;
  }

  function makeDecisionTree() {
    const chase = question<GuardContext>(
      "inRange",
      "目标在攻击范围内吗？",
      (ctx) => ctx.inRange,
      leaf("attack", "攻击", "ATTACK"),
      leaf("chase", "追击", "CHASE"),
    );

    const idle = question<GuardContext>(
      "hasTarget",
      "还有可疑目标吗？",
      (ctx) => ctx.hasTarget,
      leaf("search", "搜索", "SEARCH"),
      leaf("patrol", "巡逻", "PATROL"),
    );

    return question<GuardContext>(
      "canSee",
      "看见玩家了吗？",
      (ctx) => ctx.canSee,
      chase,
      idle,
    );
  }

  it("沿 yes 分支走到攻击叶节点", () => {
    const result = decide(makeDecisionTree(), {
      canSee: true,
      inRange: true,
      hasTarget: false,
    });

    expect(result.action).toBe("ATTACK");
    expect(result.leafId).toBe("attack");
    expect(result.path).toEqual(["canSee", "inRange", "attack"]);
    expect(result.checks).toBe(2);
    expect(result.entries).toEqual([
      { id: "canSee", answer: true },
      { id: "inRange", answer: true },
      { id: "attack", answer: null },
    ]);
  });

  it("看见玩家但超出攻击范围时选择追击", () => {
    const result = decide(makeDecisionTree(), {
      canSee: true,
      inRange: false,
      hasTarget: true,
    });

    expect(result.action).toBe("CHASE");
    expect(result.path).toEqual(["canSee", "inRange", "chase"]);
    expect(result.checks).toBe(2);
  });

  it("没看见玩家但有目标时选择搜索", () => {
    const result = decide(makeDecisionTree(), {
      canSee: false,
      inRange: true,
      hasTarget: true,
    });

    expect(result.action).toBe("SEARCH");
    expect(result.path).toEqual(["canSee", "hasTarget", "search"]);
    expect(result.checks).toBe(2);
    expect(result.entries[0].answer).toBe(false);
  });

  it("没有目标时回落到巡逻", () => {
    const result = decide(makeDecisionTree(), {
      canSee: false,
      inRange: true,
      hasTarget: false,
    });

    expect(result.action).toBe("PATROL");
    expect(result.leafId).toBe("patrol");
    expect(result.checks).toBe(2);
  });
});
