/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { JumpForgiveness } from "./jump";

function makeJump(
  coyoteSeconds = 0.12,
  bufferSeconds = 0.12,
): JumpForgiveness {
  return new JumpForgiveness({ coyoteSeconds, bufferSeconds });
}

describe("JumpForgiveness", () => {
  it("jumps immediately from the ground and clears the windows", () => {
    const jump = makeJump();
    jump.update(0.016, true);
    jump.press();

    const decision = jump.update(0.016, true);

    expect(decision).toEqual({ jump: true, source: "ground" });
    expect(jump.coyoteRemaining).toBe(0);
    expect(jump.bufferRemaining).toBe(0);
  });

  it("allows a coyote jump after walking off a ledge, but not a double jump", () => {
    const jump = makeJump();
    jump.update(0.016, true);
    jump.update(0.016, false);
    jump.press();

    const decision = jump.update(0.016, false);

    expect(decision).toEqual({ jump: true, source: "coyote" });
    expect(jump.coyoteRemaining).toBe(0);
    expect(jump.update(0.016, false).jump).toBe(false);
  });

  it("lets the coyote window expire", () => {
    const jump = makeJump(0.05, 0.2);
    jump.update(0.016, true);
    jump.update(0.06, false);
    jump.update(0.06, false);
    jump.press();

    const decision = jump.update(0.001, false);

    expect(decision.jump).toBe(false);
    expect(jump.coyoteRemaining).toBe(0);
    expect(jump.bufferRemaining).toBeGreaterThan(0);
  });

  it("buffers a jump before landing and fires it on the landing frame", () => {
    const jump = makeJump();
    jump.update(0.016, false);
    jump.press();
    expect(jump.update(0.05, false).jump).toBe(false);

    const decision = jump.update(0.016, true);

    expect(decision).toEqual({ jump: true, source: "buffer" });
    expect(jump.bufferRemaining).toBe(0);
  });

  it("drops a buffered jump when the buffer expires", () => {
    const jump = makeJump(0.12, 0.05);
    jump.update(0.016, false);
    jump.press();
    jump.update(0.06, false);

    expect(jump.bufferRemaining).toBe(0);
    expect(jump.update(0.016, true).jump).toBe(false);
  });

  it("keeps normal ground jumps with zero-length windows and clamps active timers", () => {
    const jump = makeJump(0.12, 0.12);
    jump.press();
    jump.update(0.01, false);

    expect(jump.bufferRemaining).toBeGreaterThan(0);
    jump.setWindows(0, 0);
    expect(jump.coyoteRemaining).toBe(0);
    expect(jump.bufferRemaining).toBe(0);

    jump.press();
    expect(jump.update(0.016, true)).toEqual({
      jump: true,
      source: "ground",
    });
  });
});
