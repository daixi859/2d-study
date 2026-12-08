/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  InvincibilityTimer,
  approach,
  correctCeilingCorner,
  dampVelocity,
} from "./hitFeedback";

describe("朝目标逼近", () => {
  it("单步不超过最大变化量", () => {
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(10, 0, 3)).toBe(7);
    expect(approach(-4, 4, 2)).toBe(-2);
  });

  it("到达目标后不越过", () => {
    expect(approach(9, 10, 3)).toBe(10);
    expect(approach(11, 10, 3)).toBe(10);
    expect(approach(5, 5, 3)).toBe(5);
  });

  it("最大变化量为零时保持原值", () => {
    expect(approach(2, 10, 0)).toBe(2);
    expect(approach(2, 10, -1)).toBe(2);
  });
});

describe("指数阻尼", () => {
  it("按 e^(-k·dt) 衰减", () => {
    expect(dampVelocity(100, 2, 0.5)).toBeCloseTo(36.7879, 4);
  });

  it("一次大步与多次小步结果一致", () => {
    let stepped = 100;
    for (let i = 0; i < 60; i += 1) stepped = dampVelocity(stepped, 2, 1 / 60);

    expect(stepped).toBeCloseTo(dampVelocity(100, 2, 1), 8);
    expect(stepped).toBeCloseTo(100 * Math.exp(-2), 8);
  });

  it("保留速度方向，并跳过无效参数", () => {
    expect(dampVelocity(-40, 1, 0.25)).toBeLessThan(0);
    expect(dampVelocity(40, 0, 0.25)).toBe(40);
    expect(dampVelocity(40, 1, 0)).toBe(40);
  });
});

describe("无敌计时器", () => {
  it("第一次受伤启动计时，计时内挡下后续接触", () => {
    const timer = new InvincibilityTimer(0.9);

    expect(timer.tryHit()).toBe(true);
    expect(timer.active).toBe(true);
    expect(timer.remaining).toBeCloseTo(0.9);
    expect(timer.hits).toBe(1);

    timer.tick(0.45);
    expect(timer.remaining).toBeCloseTo(0.45);
    expect(timer.tryHit()).toBe(false);
    expect(timer.blocked).toBe(1);

    timer.tick(0.5);
    expect(timer.remaining).toBe(0);
    expect(timer.active).toBe(false);
    expect(timer.tryHit()).toBe(true);
    expect(timer.hits).toBe(2);
  });

  it("时长为零时每次接触都结算伤害", () => {
    const timer = new InvincibilityTimer(0);

    expect(timer.tryHit()).toBe(true);
    expect(timer.tryHit()).toBe(true);
    expect(timer.hits).toBe(2);
    expect(timer.blocked).toBe(0);
    expect(timer.remaining).toBe(0);
  });

  it("修改时长会裁掉超出部分，并可在关闭时清空", () => {
    const timer = new InvincibilityTimer(1);
    timer.tryHit();
    timer.tick(0.2);

    timer.setDuration(0.4);
    expect(timer.remaining).toBeCloseTo(0.4);

    timer.setDuration(0);
    expect(timer.remaining).toBe(0);
    expect(timer.active).toBe(false);
  });

  it("重置清空计时与计数，但保留时长", () => {
    const timer = new InvincibilityTimer(0.6);
    timer.tryHit();
    timer.tick(0.1);
    timer.reset();

    expect(timer.remaining).toBe(0);
    expect(timer.hits).toBe(0);
    expect(timer.blocked).toBe(0);
    expect(timer.duration).toBe(0.6);
  });

  it("计时不会因为超量推进变成负数", () => {
    const timer = new InvincibilityTimer(0.3);
    timer.tryHit();
    timer.tick(5);

    expect(timer.remaining).toBe(0);
  });
});

describe("天花板角落修正", () => {
  const block = { x: 450, y: 244, w: 96, h: 18 };

  it("左边缘擦到方块右侧时向右推出", () => {
    const player = { x: 542, y: 250, w: 22, h: 32 };
    const result = correctCeilingCorner(player, block, -220, 6);

    expect(result.kind).toBe("nudge-right");
    expect(result.x).toBe(546);
    expect(result.y).toBe(player.y);
    expect(result.velocityY).toBe(-220);
  });

  it("右边缘擦到方块左侧时向左推出", () => {
    const rightBlock = { x: 606, y: 244, w: 96, h: 18 };
    const player = { x: 589, y: 250, w: 22, h: 32 };
    const result = correctCeilingCorner(player, rightBlock, -220, 6);

    expect(result.kind).toBe("nudge-left");
    expect(result.x).toBe(584);
    expect(result.y).toBe(player.y);
    expect(result.velocityY).toBe(-220);
  });

  it("重叠太深时正常撞头", () => {
    const player = { x: 530, y: 250, w: 22, h: 32 };
    const result = correctCeilingCorner(player, block, -220, 6);

    expect(result.kind).toBe("bonk");
    expect(result.x).toBe(player.x);
    expect(result.y).toBe(262);
    expect(result.velocityY).toBe(0);
  });

  it("下坠或没有重叠时不做任何修正", () => {
    const player = { x: 542, y: 250, w: 22, h: 32 };

    expect(correctCeilingCorner(player, block, 180, 6)).toEqual({
      kind: "none",
      x: player.x,
      y: player.y,
      velocityY: 180,
    });

    const clear = { x: 100, y: 300, w: 22, h: 32 };
    expect(correctCeilingCorner(clear, block, -180, 6)).toEqual({
      kind: "none",
      x: clear.x,
      y: clear.y,
      velocityY: -180,
    });
  });

  it("关闭修正（maxNudge 为 0）时任何重叠都撞头", () => {
    const player = { x: 542, y: 250, w: 22, h: 32 };
    const result = correctCeilingCorner(player, block, -220, 0);

    expect(result.kind).toBe("bonk");
    expect(result.velocityY).toBe(0);
  });

  it("恰好等于推离阈值时仍算重叠太深", () => {
    const player = { x: 540, y: 250, w: 22, h: 32 };
    const result = correctCeilingCorner(player, block, -220, 6);

    expect(result.kind).toBe("bonk");
  });
});
