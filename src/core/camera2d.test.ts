/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  cameraRect,
  clampCamera,
  createCamera2D,
  followCamera,
  isRectVisible,
  screenToWorld,
  worldToScreen,
} from "./camera2d";

function camera() {
  return createCamera2D(800, 450);
}

describe("摄像机", () => {
  it("目标在死区内时完全不动", () => {
    const cam = camera();
    followCamera(cam, { x: 420, y: 230 }, { deadzoneX: 0.2, deadzoneY: 0.16 });
    expect(cam.x).toBe(0);
    expect(cam.y).toBe(0);
  });

  it("越过死区后只移动到边缘，不多不少", () => {
    const cam = camera();
    // 中央 400，死区半宽 80，目标在 540 时摄像机应右移 60。
    followCamera(cam, { x: 540, y: 225 }, { deadzoneX: 0.2, deadzoneY: 0.16 });
    expect(cam.x).toBeCloseTo(60, 6);
    expect(cam.y).toBeCloseTo(0, 6);
  });

  it("世界边界钳制，世界更小时居中", () => {
    const cam = camera();
    followCamera(cam, { x: 1500, y: 900 }, {
      deadzoneX: 0.2,
      deadzoneY: 0.16,
      world: { width: 1600, height: 960 },
    });
    expect(cam.x).toBe(800);
    expect(cam.y).toBe(510);

    const small = createCamera2D(1000, 700);
    clampCamera(small, 900, 600);
    expect(small.x).toBe(-50);
    expect(small.y).toBe(-50);
  });

  it("世界坐标与屏幕坐标互为逆运算", () => {
    const cam = createCamera2D(800, 450, 120, 80);
    const screen = worldToScreen(cam, { x: 400, y: 300 });
    expect(screen).toEqual({ x: 280, y: 220 });
    expect(screenToWorld(cam, screen)).toEqual({ x: 400, y: 300 });
  });

  it("视口裁剪判断", () => {
    const cam = createCamera2D(800, 450, 100, 100);
    expect(cameraRect(cam)).toEqual({ x: 100, y: 100, w: 800, h: 450 });
    expect(isRectVisible(cam, { x: 850, y: 200, w: 40, h: 40 })).toBe(true);
    expect(isRectVisible(cam, { x: 950, y: 200, w: 40, h: 40 })).toBe(false);
    expect(isRectVisible(cam, { x: 0, y: 0, w: 40, h: 40 })).toBe(false);
  });
});
