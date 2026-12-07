/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 13 章的精灵动画播放器：片段只保存精灵表里的帧编号，
 * 播放器用一个按 dt 累加的计时器决定什么时候换帧。
 */
export interface SpriteClip {
  /** 片段名，例如 idle / run / jump。 */
  name: string;
  /** 精灵表中的线性帧编号，从左到右、从上到下。 */
  frames: readonly number[];
  /** 播完最后一帧后是否回到第一帧；false 表示停在最后一帧。 */
  loop: boolean;
}

export interface SpriteAnimatorOptions {
  clips: readonly SpriteClip[];
  /** 初始片段；省略时使用第一个片段。 */
  initial?: string;
  /** 每秒播放多少帧。 */
  fps: number;
}

function safeFps(value: number): number {
  return Math.max(0.01, Number.isFinite(value) && value > 0 ? value : 12);
}

function safeDt(value: number): number {
  return Math.max(0, Number.isFinite(value) ? value : 0);
}

/**
 * 时间驱动的帧动画播放器。
 *
 * 它不关心精灵表长什么样，只暴露当前片段的当前帧编号；
 * 绘制方负责把帧编号换算成源矩形。
 */
export class SpriteAnimator {
  private readonly clipsByName = new Map<string, SpriteClip>();
  private active: SpriteClip;
  private index = 0;
  private elapsed = 0;
  private fpsValue: number;
  private finishedValue = false;

  constructor(options: SpriteAnimatorOptions) {
    if (options.clips.length === 0) {
      throw new Error("SpriteAnimator 至少需要一个片段");
    }

    for (const clip of options.clips) {
      if (clip.frames.length === 0) {
        throw new Error(`片段 ${clip.name} 没有帧`);
      }
      if (this.clipsByName.has(clip.name)) {
        throw new Error(`片段 ${clip.name} 重复`);
      }
      this.clipsByName.set(clip.name, clip);
    }

    const initialName = options.initial ?? options.clips[0].name;
    const initial = this.clipsByName.get(initialName);
    if (!initial) {
      throw new Error(`找不到初始片段 ${initialName}`);
    }

    this.active = initial;
    this.fpsValue = safeFps(options.fps);
  }

  get clip(): SpriteClip {
    return this.active;
  }

  get clipName(): string {
    return this.active.name;
  }

  /** 当前片段内部的帧序号，从 0 开始。 */
  get frameIndex(): number {
    return this.index;
  }

  /** 当前帧在整张精灵表中的编号。 */
  get sheetFrame(): number {
    return this.active.frames[this.index];
  }

  get fps(): number {
    return this.fpsValue;
  }

  get frameDuration(): number {
    return 1 / this.fpsValue;
  }

  /** 当前帧已经累计的时间，用于调试或绘制进度条。 */
  get frameElapsed(): number {
    return this.elapsed;
  }

  /** 非循环片段是否已经停在最后一帧。 */
  get finished(): boolean {
    return this.finishedValue;
  }

  /** 修改播放帧率；已经累计的时间会被夹到新的帧时长内。 */
  setFps(fps: number): void {
    this.fpsValue = safeFps(fps);
    this.elapsed = Math.min(this.elapsed, this.frameDuration);
  }

  /** 切换片段，并从第一帧、零时间重新开始。 */
  play(name: string): void {
    const clip = this.clipsByName.get(name);
    if (!clip) {
      throw new Error(`找不到片段 ${name}`);
    }
    this.active = clip;
    this.index = 0;
    this.elapsed = 0;
    this.finishedValue = false;
  }

  /** 按秒推进动画；一次 dt 可以跨过多个帧。 */
  update(dt: number): void {
    if (this.finishedValue) return;

    this.elapsed += safeDt(dt);
    // 多个 0.01 相加可能得到 0.099999…，留一点容差避免总差一帧。
    while (this.elapsed + 1e-9 >= this.frameDuration) {
      this.elapsed = Math.max(0, this.elapsed - this.frameDuration);
      this.advance();
      if (this.finishedValue) {
        this.elapsed = 0;
        break;
      }
    }
  }

  /**
   * 手动前进若干帧，主要用于暂停后的单步调试。
   * 单步不保留小数时间，避免和自动播放叠加出难解释的进度。
   */
  step(frames = 1): void {
    this.elapsed = 0;
    const count = Math.max(0, Math.floor(frames));
    for (let i = 0; i < count; i += 1) {
      if (this.finishedValue) break;
      this.advance();
    }
  }

  private advance(): void {
    if (this.index < this.active.frames.length - 1) {
      this.index += 1;
      return;
    }
    if (this.active.loop) {
      this.index = 0;
      return;
    }
    this.finishedValue = true;
  }
}
