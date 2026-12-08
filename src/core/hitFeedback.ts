/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 26 章的纯逻辑：无敌计时器、指数阻尼与天花板角落修正。
 * 这些函数不接触 DOM，章节与单元测试共用同一份实现。
 */
import { aabbOverlap, type Rect } from "./collision";

/** 朝目标值逼近，单步不超过 maxDelta；到达后返回目标，不会过冲。 */
export function approach(current: number, target: number, maxDelta: number): number {
  if (maxDelta <= 0) return current;

  const difference = target - current;
  if (Math.abs(difference) <= maxDelta) return target;

  return current + Math.sign(difference) * maxDelta;
}

/**
 * 指数阻尼：每一步乘以 e^(-damping · dt)。
 * 与“每帧减一个固定值”不同，这个结果不随帧率改变。
 */
export function dampVelocity(value: number, damping: number, dt: number): number {
  if (value === 0 || damping <= 0 || dt <= 0) return value;

  return value * Math.exp(-damping * dt);
}

/**
 * 无敌计时器：受伤后启动一段不可再次受伤的时间。
 * tryHit 只在计时归零时返回 true；否则记一次被挡下的接触。
 */
export class InvincibilityTimer {
  private durationSeconds: number;
  private remainingSeconds = 0;
  private hitCount = 0;
  private blockedCount = 0;

  constructor(durationSeconds = 0.9) {
    this.durationSeconds = Math.max(0, durationSeconds);
  }

  get duration(): number {
    return this.durationSeconds;
  }

  get remaining(): number {
    return this.remainingSeconds;
  }

  get active(): boolean {
    return this.remainingSeconds > 0;
  }

  get hits(): number {
    return this.hitCount;
  }

  get blocked(): number {
    return this.blockedCount;
  }

  /** 修改时长；正在进行的无敌时间会被裁到新时长内。 */
  setDuration(seconds: number): void {
    this.durationSeconds = Math.max(0, seconds);
    this.remainingSeconds = Math.min(this.remainingSeconds, this.durationSeconds);
  }

  /** 推进计时；归零后下一次 tryHit 才会再次生效。 */
  tick(dt: number): void {
    if (this.remainingSeconds <= 0) return;

    this.remainingSeconds = Math.max(0, this.remainingSeconds - Math.max(0, dt));
  }

  /** 尝试结算一次伤害：返回 false 表示这次接触被无敌帧挡下。 */
  tryHit(): boolean {
    if (this.remainingSeconds > 0) {
      this.blockedCount += 1;
      return false;
    }

    this.hitCount += 1;
    this.remainingSeconds = this.durationSeconds;
    return true;
  }

  reset(): void {
    this.remainingSeconds = 0;
    this.hitCount = 0;
    this.blockedCount = 0;
  }
}

export type CornerCorrectionKind = "none" | "nudge-left" | "nudge-right" | "bonk";

export interface CornerCorrectionResult {
  kind: CornerCorrectionKind;
  x: number;
  y: number;
  velocityY: number;
}

/**
 * 天花板角落修正：上升时如果只是擦到方块边缘，就把玩家水平推到方块外；
 * 重叠太深则正常撞头（bonk）。算法对应原书 corner_correction 示例。
 */
export function correctCeilingCorner(
  player: Rect,
  block: Rect,
  velocityY: number,
  maxNudge: number,
): CornerCorrectionResult {
  const unchanged: CornerCorrectionResult = {
    kind: "none",
    x: player.x,
    y: player.y,
    velocityY,
  };

  // 只有上升且真的重叠时才需要处理；下落交给地面/平台碰撞。
  if (velocityY >= 0 || !aabbOverlap(player, block)) return unchanged;

  const nudge = Math.max(0, maxNudge);
  const blockRight = block.x + block.w;
  const playerRight = player.x + player.w;

  // 左边缘只压进方块右边缘一点点：向右推出去。
  if (nudge > 0 && player.x > blockRight - nudge) {
    return {
      kind: "nudge-right",
      x: blockRight,
      y: player.y,
      velocityY,
    };
  }

  // 右边缘只压进方块左边缘一点点：向左推出去。
  if (nudge > 0 && playerRight < block.x + nudge) {
    return {
      kind: "nudge-left",
      x: block.x - player.w,
      y: player.y,
      velocityY,
    };
  }

  return {
    kind: "bonk",
    x: player.x,
    y: block.y + block.h,
    velocityY: 0,
  };
}
