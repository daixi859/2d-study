/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  composeTransforms,
  identityTransform,
  toDegrees,
  transformPoint,
  type Transform2D,
} from "./transform";

describe("局部坐标与世界坐标", () => {
  it("单位变换不改变点", () => {
    expect(transformPoint(identityTransform(), { x: 12, y: -7 })).toEqual({ x: 12, y: -7 });
  });

  it("Canvas 中正 90° 把 +x 转到 +y", () => {
    const parent: Transform2D = { x: 0, y: 0, rotation: Math.PI / 2, scale: 1 };
    const result = transformPoint(parent, { x: 50, y: 0 });
    expect(result.x).toBeCloseTo(0);
    expect(result.y).toBeCloseTo(50);
  });

  it("缩放、旋转、平移按 TRS 顺序组合", () => {
    const parent: Transform2D = { x: 100, y: 50, rotation: Math.PI / 2, scale: 2 };
    const result = transformPoint(parent, { x: 10, y: 0 });
    expect(result.x).toBeCloseTo(100);
    expect(result.y).toBeCloseTo(70);
  });

  it("父子变换可以连续组合", () => {
    const parent: Transform2D = { x: 100, y: 0, rotation: Math.PI / 2, scale: 1 };
    const local: Transform2D = { x: 50, y: 0, rotation: Math.PI / 2, scale: 1 };
    const child = composeTransforms(parent, local);

    expect(child.x).toBeCloseTo(100);
    expect(child.y).toBeCloseTo(50);
    expect(child.rotation).toBeCloseTo(Math.PI);
    expect(transformPoint(child, { x: 10, y: 0 }).x).toBeCloseTo(90);
    expect(transformPoint(child, { x: 10, y: 0 }).y).toBeCloseTo(50);
  });

  it("角度读数会归一化到 0–360", () => {
    expect(toDegrees(0)).toBe(0);
    expect(toDegrees(Math.PI / 2)).toBeCloseTo(90);
    expect(toDegrees(-Math.PI / 2)).toBeCloseTo(270);
    expect(toDegrees(Math.PI * 3)).toBeCloseTo(180);
  });
});
