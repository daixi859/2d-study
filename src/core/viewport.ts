/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 虚拟分辨率适配：把一个固定大小的画面（虚拟缓冲）等比放进窗口，
 * 选择“贴合”或“整数倍”缩放，并计算两侧留黑。
 */

export interface ViewportSize {
  width: number;
  height: number;
}

export interface ViewportFitOptions {
  /** 只使用整数倍缩放，避免像素大小不均匀；内容小于窗口时才会放大。 */
  integer?: boolean;
}

export interface ViewportFit {
  /** 虚拟像素到屏幕 CSS 像素的倍率。 */
  scale: number;
  /** 缩放后画面的宽高（CSS 像素）。 */
  drawWidth: number;
  drawHeight: number;
  /** 画面左上角在窗口中的位置；居中放置。 */
  x: number;
  y: number;
  /** 左右、上下两侧各留出的黑边；画面超出窗口时为 0。 */
  barX: number;
  barY: number;
}

/**
 * 计算虚拟缓冲在窗口里的等比适配。
 * 贴合模式用 min(scaleX, scaleY)；整数模式再向下取整，剩余空间留黑。
 */
export function fitViewport(
  content: ViewportSize,
  screen: ViewportSize,
  options: ViewportFitOptions = {},
): ViewportFit {
  if (
    content.width <= 0 ||
    content.height <= 0 ||
    screen.width <= 0 ||
    screen.height <= 0
  ) {
    return {
      scale: 0,
      drawWidth: 0,
      drawHeight: 0,
      x: 0,
      y: 0,
      barX: 0,
      barY: 0,
    };
  }

  const fitScale = Math.min(screen.width / content.width, screen.height / content.height);
  // 加一个极小量，避免 3.999999997 这类浮点误差被向下取整成 3。
  const scale = options.integer
    ? Math.max(1, Math.floor(fitScale + 1e-9))
    : fitScale;
  const drawWidth = content.width * scale;
  const drawHeight = content.height * scale;
  const x = (screen.width - drawWidth) / 2;
  const y = (screen.height - drawHeight) / 2;

  return {
    scale,
    drawWidth,
    drawHeight,
    x,
    y,
    barX: Math.max(0, x),
    barY: Math.max(0, y),
  };
}
