/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

/**
 * Canvas 舞台：统一处理三件在真实项目里最容易被忽略的事：
 * 1. 容器尺寸变化（ResizeObserver）；
 * 2. 设备像素比（DPR），避免高分屏发虚；
 * 3. 把逻辑坐标统一成 CSS 像素，章节代码不需要关心缩放。
 */
export interface Stage {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** 逻辑宽度（CSS 像素） */
  width: number;
  /** 逻辑高度（CSS 像素） */
  height: number;
  dpr: number;
  resize: () => void;
  destroy: () => void;
}

export interface StageOptions {
  /** 宽高比，默认 16/9 */
  aspect?: number;
  /** 容器没有宽度时的兜底宽度 */
  fallbackWidth?: number;
}

export function createStage(host: HTMLElement, options: StageOptions = {}): Stage {
  const aspect = options.aspect ?? 16 / 9;
  const fallbackWidth = options.fallbackWidth ?? 720;

  host.classList.add("stage");
  host.style.aspectRatio = String(aspect);
  host.innerHTML = "";

  const canvas = document.createElement("canvas");
  canvas.className = "stage-canvas";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "交互式 Canvas 演示");
  host.append(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("当前浏览器不支持 Canvas 2D 上下文");
  }

  const stage: Stage = {
    canvas,
    ctx,
    width: fallbackWidth,
    height: fallbackWidth / aspect,
    dpr: 1,
    resize: () => undefined,
    destroy: () => undefined,
  };

  const resize = () => {
    const rect = host.getBoundingClientRect();
    const width = Math.max(320, Math.round(rect.width || fallbackWidth));
    const height = Math.max(180, Math.round(rect.height || width / aspect));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // 只在尺寸真的变化时重建缓冲区，避免每帧无谓地清空画布。
    if (
      canvas.width === Math.round(width * dpr) &&
      canvas.height === Math.round(height * dpr)
    ) {
      stage.width = width;
      stage.height = height;
      stage.dpr = dpr;
      return;
    }

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stage.width = width;
    stage.height = height;
    stage.dpr = dpr;
  };

  stage.resize = resize;
  resize();

  const observer = new ResizeObserver(resize);
  observer.observe(host);

  stage.destroy = () => {
    observer.disconnect();
    host.innerHTML = "";
  };

  return stage;
}

/** 把指针事件坐标换算为舞台逻辑坐标（CSS 像素）。 */
export function pointerToStage(stage: Stage, event: PointerEvent | MouseEvent): { x: number; y: number } {
  const rect = stage.canvas.getBoundingClientRect();
  const scaleX = stage.width / rect.width;
  const scaleY = stage.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

/** 清空画布并铺一层纯色背景，对应原书强调的“每帧清屏”。 */
export function clearStage(stage: Stage, color: string): void {
  const { ctx, width, height } = stage;
  ctx.save();
  ctx.setTransform(stage.dpr, 0, 0, stage.dpr, 0, 0);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
