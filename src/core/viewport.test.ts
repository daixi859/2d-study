/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import { fitViewport } from "./viewport";

const virtual = { width: 320, height: 180 };

describe("fitViewport", () => {
  it("fits an exact multiple without gaps", () => {
    const fit = fitViewport(virtual, { width: 1280, height: 720 });
    expect(fit.scale).toBe(4);
    expect(fit.drawWidth).toBe(1280);
    expect(fit.drawHeight).toBe(720);
    expect(fit.x).toBe(0);
    expect(fit.y).toBe(0);
    expect(fit.barX).toBe(0);
    expect(fit.barY).toBe(0);
  });

  it("centers a 16:9 picture inside a wider window", () => {
    const fit = fitViewport(virtual, { width: 1000, height: 450 });
    expect(fit.scale).toBe(2.5);
    expect(fit.drawWidth).toBe(800);
    expect(fit.drawHeight).toBe(450);
    expect(fit.x).toBe(100);
    expect(fit.y).toBe(0);
    expect(fit.barX).toBe(100);
    expect(fit.barY).toBe(0);
  });

  it("adds top and bottom bars inside a taller window", () => {
    const fit = fitViewport(virtual, { width: 960, height: 720 });
    expect(fit.scale).toBe(3);
    expect(fit.drawWidth).toBe(960);
    expect(fit.drawHeight).toBe(540);
    expect(fit.x).toBe(0);
    expect(fit.y).toBe(90);
    expect(fit.barY).toBe(90);
  });

  it("floors the scale in integer mode and leaves letterbox bars", () => {
    const fit = fitViewport(virtual, { width: 900, height: 600 }, { integer: true });
    expect(fit.scale).toBe(2);
    expect(fit.drawWidth).toBe(640);
    expect(fit.drawHeight).toBe(360);
    expect(fit.x).toBe(130);
    expect(fit.y).toBe(120);
    expect(fit.barX).toBe(130);
    expect(fit.barY).toBe(120);
  });

  it("keeps at least 1x when the window is smaller than the buffer", () => {
    const fit = fitViewport(virtual, { width: 200, height: 100 }, { integer: true });
    expect(fit.scale).toBe(1);
    expect(fit.drawWidth).toBe(320);
    expect(fit.drawHeight).toBe(180);
    expect(fit.x).toBe(-60);
    expect(fit.y).toBe(-40);
    expect(fit.barX).toBe(0);
    expect(fit.barY).toBe(0);
  });

  it("returns an empty fit for non-positive sizes", () => {
    expect(fitViewport({ width: 0, height: 180 }, { width: 800, height: 600 })).toEqual({
      scale: 0,
      drawWidth: 0,
      drawHeight: 0,
      x: 0,
      y: 0,
      barX: 0,
      barY: 0,
    });
  });
});
