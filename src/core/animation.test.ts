/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { SpriteAnimator, type SpriteClip } from "./animation";

const idle: SpriteClip = { name: "idle", frames: [0, 1], loop: true };
const run: SpriteClip = { name: "run", frames: [4, 5, 6, 7], loop: true };
const jump: SpriteClip = { name: "jump", frames: [8, 9, 10], loop: false };

function makeAnimator(initial = "idle", fps = 10): SpriteAnimator {
  return new SpriteAnimator({ clips: [idle, run, jump], initial, fps });
}

describe("SpriteAnimator", () => {
  it("starts on the first frame of the initial clip", () => {
    const animator = makeAnimator();

    expect(animator.clipName).toBe("idle");
    expect(animator.frameIndex).toBe(0);
    expect(animator.sheetFrame).toBe(0);
    expect(animator.fps).toBe(10);
    expect(animator.frameDuration).toBeCloseTo(0.1);
    expect(animator.finished).toBe(false);
  });

  it("advances on a frame boundary and keeps the leftover time", () => {
    const animator = makeAnimator();

    animator.update(0.1);
    expect(animator.frameIndex).toBe(1);

    animator.update(0.05);
    expect(animator.frameIndex).toBe(1);
    expect(animator.frameElapsed).toBeCloseTo(0.05);

    animator.update(0.05);
    expect(animator.frameIndex).toBe(0);
    expect(animator.frameElapsed).toBeCloseTo(0);
  });

  it("accumulates small dt values instead of dropping them", () => {
    const animator = makeAnimator();
    for (let i = 0; i < 10; i += 1) animator.update(0.01);

    expect(animator.frameIndex).toBe(1);
    expect(animator.sheetFrame).toBe(1);
  });

  it("loops a clip from its last frame back to the first", () => {
    const animator = makeAnimator("run", 10);

    animator.update(0.4);

    expect(animator.frameIndex).toBe(0);
    expect(animator.sheetFrame).toBe(4);
    expect(animator.finished).toBe(false);
  });

  it("holds the last frame when a clip does not loop", () => {
    const animator = makeAnimator("jump", 10);

    animator.update(0.3);

    expect(animator.frameIndex).toBe(2);
    expect(animator.sheetFrame).toBe(10);
    expect(animator.finished).toBe(true);

    animator.update(0.5);
    expect(animator.frameIndex).toBe(2);
    expect(animator.finished).toBe(true);
  });

  it("resets frame and finished state when switching clips", () => {
    const animator = makeAnimator("jump", 10);
    animator.update(0.3);
    expect(animator.finished).toBe(true);

    animator.play("idle");

    expect(animator.clipName).toBe("idle");
    expect(animator.frameIndex).toBe(0);
    expect(animator.frameElapsed).toBe(0);
    expect(animator.finished).toBe(false);
  });

  it("steps manually and stops at the end of a non-looping clip", () => {
    const animator = makeAnimator("jump", 10);

    animator.step(2);
    expect(animator.frameIndex).toBe(2);
    expect(animator.finished).toBe(false);

    animator.step();
    expect(animator.frameIndex).toBe(2);
    expect(animator.finished).toBe(true);

    animator.step(5);
    expect(animator.frameIndex).toBe(2);
  });
});
