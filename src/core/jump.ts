/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 12 章的跳跃宽容窗口：coyote time（离地后仍可跳）与
 * jump buffer（落地前提前按跳，落地时补发）。两个计时器都只保存
 * 剩余秒数，真正的物理与重力仍由章节负责。
 */
export type JumpSource = "ground" | "coyote" | "buffer";

export interface JumpDecision {
  jump: boolean;
  /** 这次跳跃由地面、coyote window 还是落地缓冲触发。 */
  source: JumpSource | null;
}

export interface JumpWindowOptions {
  /** 离开平台后仍允许起跳的秒数。 */
  coyoteSeconds: number;
  /** 提前按下跳跃后，最多保留多久的请求。 */
  bufferSeconds: number;
}

function seconds(value: number): number {
  return Math.max(0, Number.isFinite(value) ? value : 0);
}

/**
 * 跳跃宽容控制器。
 *
 * `press()` 只记录“玩家想跳”的意图；`update()` 根据当前是否着地
 * 判断现在跳、利用 coyote window 跳，还是把请求留到落地时再消费。
 */
export class JumpForgiveness {
  coyoteRemaining = 0;
  bufferRemaining = 0;

  private coyoteWindow: number;
  private bufferWindow: number;
  private pressed = false;
  private wasGrounded = false;

  constructor(options: JumpWindowOptions) {
    this.coyoteWindow = seconds(options.coyoteSeconds);
    this.bufferWindow = seconds(options.bufferSeconds);
  }

  /** 更新窗口长度；正在倒计时的剩余时间也会被夹到新范围内。 */
  setWindows(coyoteSeconds: number, bufferSeconds: number): void {
    this.coyoteWindow = seconds(coyoteSeconds);
    this.bufferWindow = seconds(bufferSeconds);
    this.coyoteRemaining = Math.min(this.coyoteRemaining, this.coyoteWindow);
    this.bufferRemaining = Math.min(this.bufferRemaining, this.bufferWindow);
  }

  /** 记录一次跳跃按键的按下沿，并刷新缓冲时间。 */
  press(): void {
    this.pressed = true;
    this.bufferRemaining = this.bufferWindow;
  }

  reset(): void {
    this.coyoteRemaining = 0;
    this.bufferRemaining = 0;
    this.pressed = false;
    this.wasGrounded = false;
  }

  /**
   * 用这一帧的着地状态推进计时器。调用方在返回 jump=true 时
   * 负责把纵向速度设为起跳速度，并在物理更新后把 grounded 改为 false。
   */
  update(dt: number, grounded: boolean): JumpDecision {
    const step = seconds(dt);

    if (grounded) {
      this.coyoteRemaining = this.coyoteWindow;
      this.wasGrounded = true;
    } else if (this.wasGrounded) {
      // 第一次离开地面：开始 coyote 倒计时。
      this.coyoteRemaining = this.coyoteWindow;
      this.wasGrounded = false;
    } else {
      this.coyoteRemaining = Math.max(0, this.coyoteRemaining - step);
    }

    let source: JumpSource | null = null;
    if (this.pressed) {
      if (grounded) {
        source = "ground";
      } else if (this.coyoteRemaining > 0) {
        source = "coyote";
      }
      // 空中且没有 coyote 时，请求继续留在 bufferRemaining 里。
      this.pressed = false;
    } else if (this.bufferRemaining > 0 && grounded) {
      source = "buffer";
    }

    if (source) {
      this.pressed = false;
      this.bufferRemaining = 0;
      this.coyoteRemaining = 0;
      // 刚起跳的下一帧不能再次触发 coyote。
      this.wasGrounded = false;
      return { jump: true, source };
    }

    this.bufferRemaining = Math.max(0, this.bufferRemaining - step);
    return { jump: false, source: null };
  }
}
