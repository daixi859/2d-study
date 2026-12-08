/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */

/**
 * 场景栈与加载闸门。
 *
 * 原书 `005_Loading_Screens.md` 给出了“按键继续”的两条判定：
 * 目标区域可能不安全，或加载界面上有文字。`006_Gameplay_Flow.md`
 * 讨论了线性、分支、循环等流程结构。暂停菜单本身不在原文中，
 * 是本章为了展示“栈式场景切换”补上的延伸。
 */

export interface SceneLayer {
  name: string;
  /** 被上层压住时，这一层不再更新 */
  paused: boolean;
}

/**
 * 栈顶是当前场景。push 会暂停下层；pop 恢复下层。
 * replace 只换掉栈顶的名字，不改变下层的暂停状态。
 */
export class SceneStack {
  private layers: SceneLayer[];

  constructor(initial: string) {
    if (initial.trim() === "") {
      throw new Error("场景栈需要一个非空的初始场景");
    }
    this.layers = [{ name: initial, paused: false }];
  }

  get depth(): number {
    return this.layers.length;
  }

  get current(): SceneLayer {
    return this.layers[this.layers.length - 1];
  }

  get topName(): string {
    return this.current.name;
  }

  get entries(): readonly SceneLayer[] {
    return this.layers;
  }

  get canPop(): boolean {
    return this.layers.length > 1;
  }

  push(name: string): void {
    if (name.trim() === "") throw new Error("场景名不能为空");
    this.current.paused = true;
    this.layers.push({ name, paused: false });
  }

  pop(): string | null {
    if (!this.canPop) return null;
    const removed = this.layers.pop() as SceneLayer;
    this.current.paused = false;
    return removed.name;
  }

  replace(name: string): void {
    if (name.trim() === "") throw new Error("场景名不能为空");
    this.current.name = name;
  }

  reset(name: string): void {
    if (name.trim() === "") throw new Error("场景名不能为空");
    this.layers = [{ name, paused: false }];
  }

  /** 某层是否因为上面还有层而被暂停。 */
  isPaused(name: string): boolean {
    return this.layers.some((layer) => layer.name === name && layer.paused);
  }
}

export interface LoadingGate {
  /** 目标区域是否安全 */
  areaSafe: boolean;
  /** 加载界面上是否有需要阅读的文字 */
  hasText: boolean;
}

export interface GateDecision {
  /** true 表示必须等玩家按键，不能自动进入 */
  prompt: boolean;
  /** 逐条列出触发原因，便于在界面上显示 */
  reasons: string[];
}

/**
 * 原书的两条判定，满足任意一条就需要「Press any key to continue」。
 */
export function decideLoadingGate(gate: LoadingGate): GateDecision {
  const reasons: string[] = [];
  if (!gate.areaSafe) reasons.push("目标区域可能不安全");
  if (gate.hasText) reasons.push("加载界面上有文字");
  return { prompt: reasons.length > 0, reasons };
}

export function canAutoEnter(gate: LoadingGate): boolean {
  return !decideLoadingGate(gate).prompt;
}
