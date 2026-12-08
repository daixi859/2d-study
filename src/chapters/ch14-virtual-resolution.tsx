/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 14 章：虚拟分辨率。先在一张低分辨率离屏缓冲里绘制整个游戏画面，
 * 再按“贴合”或“整数倍”缩放一次性呈现到窗口，保住像素画的硬边。
 */

import { useEffect, useRef, useState } from "react";
import { fitViewport } from "../core/viewport";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { Readout, SegmentedControl, ToggleControl } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

const SCENE_W = 320;
const SCENE_H = 180;

const PRESETS = [
  { value: "160", label: "160×90", width: 160, height: 90 },
  { value: "320", label: "320×180", width: 320, height: 180 },
  { value: "640", label: "640×360", width: 640, height: 360 },
] as const;

type PresetValue = (typeof PRESETS)[number]["value"];
type ScaleMode = "fit" | "integer";

const DEFAULT_PRESET: PresetValue = "160";

const COLORS = {
  bg: "#060a0e",
  letterbox: "#030609",
  wall: "#101b25",
  wallSeam: "rgba(255,255,255,0.035)",
  wallDither: "rgba(255,255,255,0.075)",
  floor: "#0b141c",
  floorLine: "rgba(255,255,255,0.055)",
  rug: "#382827",
  rugEdge: "#5b3a33",
  rugDot: "rgba(240,198,116,0.22)",
  wood: "#6b4f35",
  woodDark: "#3d2d1f",
  woodLight: "#94704b",
  frame: "#263947",
  sky: "#07121f",
  star: "#c8d2de",
  moon: "#f0c674",
  blue: "#5b9bd5",
  blueDark: "#2f5573",
  blueLight: "#b9dcf7",
  visor: "#f0c674",
  visorDark: "#3f321c",
  accent: "#e07a5f",
  accentDark: "#6f3d32",
  green: "#8fd3a3",
  greenDark: "#10251f",
  monitor: "#27323b",
  monitorDark: "#151d24",
  poster: "#172936",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
  gold: "#f0c674",
} as const;

const PRESET_ITEMS: { value: PresetValue; label: string }[] = PRESETS.map((item) => ({
  value: item.value,
  label: item.label,
}));

const MODE_ITEMS: { value: ScaleMode; label: string }[] = [
  { value: "fit", label: "贴合" },
  { value: "integer", label: "整数" },
];

const bufferCode = `const buffer = document.createElement("canvas");
buffer.width = VIRTUAL_W;
buffer.height = VIRTUAL_H;
const bctx = buffer.getContext("2d")!;
bctx.imageSmoothingEnabled = false;

// 每帧只按虚拟分辨率绘制游戏
bctx.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);
drawGame(bctx, world, camera);

// 最后把整张缓冲一次性贴到窗口
ctx.imageSmoothingEnabled = smoothing;
ctx.drawImage(
  buffer,
  0, 0, VIRTUAL_W, VIRTUAL_H, // 源：整张虚拟缓冲
  x, y, drawW, drawH,         // 目标：窗口里的适配区域
);`;

const fitCode = `const scaleX = windowW / VIRTUAL_W;
const scaleY = windowH / VIRTUAL_H;

// 贴合：取较小的倍率，保证整张画面都放得下
const fitScale = Math.min(scaleX, scaleY);

// 整数：只允许完整的像素倍数，剩余空间留黑
const scale = integer
  ? Math.max(1, Math.floor(fitScale))
  : fitScale;

const drawW = VIRTUAL_W * scale;
const drawH = VIRTUAL_H * scale;
const x = (windowW - drawW) / 2;
const y = (windowH - drawH) / 2;`;

const quiz = {
  question:
    "虚拟分辨率固定为 320×180，把窗口从 1280×720 放大到 1920×1080。游戏对象的逻辑坐标会怎样？",
  options: [
    { text: "全部按 1.5 倍重新计算" },
    { text: "保持不变，只有最终缩放倍率改变", correct: true },
    { text: "源矩形会随窗口自动变大" },
    { text: "需要重新加载所有精灵图" },
  ],
  hint:
    "游戏仍然画在 320×180 的缓冲里；窗口变大只影响最后把整张缓冲贴到屏幕上的那一步。",
  explanation:
    "虚拟分辨率把游戏逻辑与窗口尺寸解耦。窗口从 1280 宽变成 1920 宽，游戏内部的坐标、碰撞和摄像机都不变；改变的只是呈现时整张缓冲被放大的倍率。",
};

export function VirtualResolutionBody() {
  return (
    <>
      <section className="lesson-section">
      <p className="lead">
      第 13 章让角色有了动作，这一节决定这些动作<strong>在什么尺寸的画布上发生</strong>。
      如果每换一个窗口大小就重新计算所有物体和 HUD 的位置，像素画会忽大忽小；
      更稳的做法是把整个游戏画进一张固定分辨率的“虚拟屏幕”，最后整张画面一起缩放。
      </p>
      <p>
      先看默认的 160×90：整个房间只有这么多个像素。切换虚拟分辨率、缩放方式和
      平滑开关，观察像素块的大小、边缘的软硬，以及整数缩放留下的黑边。
      </p>
      </section>

      <VirtualResolutionDemo />

      <section className="lesson-section">
      <h2>先画小，再整张放大</h2>
      <p>
      虚拟分辨率是游戏内部使用的固定画布尺寸，和浏览器窗口大小无关。
      游戏逻辑、碰撞、摄像机与 HUD 都按这个尺寸设计；窗口变化时只改最后一步：
      把已经画好的整张缓冲贴到屏幕上。
      </p>
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>概念</th><th>含义</th><th>本实验</th></tr>
      </thead>
      <tbody>
      <tr><td>虚拟分辨率</td><td>游戏内部固定使用的像素尺寸</td><td>160×90 / 320×180 / 640×360</td></tr>
      <tr><td>窗口尺寸</td><td>呈现画面的实际 CSS 像素</td><td>桌面宽 1280 时约 883×497</td></tr>
      <tr><td>缩放倍率</td><td>屏幕像素 ÷ 虚拟像素</td><td>160×90 贴合时约 5.5×</td></tr>
      </tbody>
      </table>
      </div>
      <CodeBlock title="offscreen-buffer.ts" code={bufferCode} />
      <div className="callout">
      <p className="callout-title">窗口大小不再是游戏逻辑的参数</p>
      <p>
      摄像机、碰撞和摆放位置继续使用虚拟坐标。窗口变大时，不需要把每个对象的
      坐标乘一次比例，只把最后那张缓冲放大。这也是像素画在 1080p 与 1440p 上
      看起来一致的原因。
      </p>
      </div>
      </section>

      <section className="lesson-section">
      <h2>贴合与整数：清晰度换覆盖</h2>
      <p>
      先分别计算横向与纵向能放大的倍率，取较小值，整张画面才能保持比例。
      这个倍率通常不是整数：160×90 放进 883×497 时约为 5.52 倍，于是有的虚拟像素
      占 5 个屏幕像素，有的占 6 个，边缘会出现轻微的不均匀。
      </p>
      <CodeBlock title="fit-viewport.ts" code={fitCode} />
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>方式</th><th>倍率</th><th>结果</th><th>适合</th></tr>
      </thead>
      <tbody>
      <tr><td>贴合</td><td>min(scaleX, scaleY)</td><td>填满窗口，像素宽窄略有差异</td><td>普通画面、照片式缩放</td></tr>
      <tr><td>整数</td><td>floor(贴合倍率)</td><td>像素大小统一，可能留黑边</td><td>像素画、需要硬边的场景</td></tr>
      </tbody>
      </table>
      </div>
      <p>
      黑边不是失败，而是“每个像素都必须完整”的代价。整数缩放把画面缩小到
      能放下的最大整数倍，再把剩余空间居中留空；这比拉伸像素更符合像素画的规则。
      </p>
      </section>

      <section className="lesson-section">
      <h2>最近邻还是平滑</h2>
      <p>
      放大时，Canvas 可以把虚拟像素直接复制成方块（最近邻），也可以对相邻像素
      插值（平滑/线性过滤）。<code>imageSmoothingEnabled = false</code> 关闭插值，
      硬边和 1 像素细节会保留下来；打开后画面更柔和，但像素画的边缘会变糊。
      </p>
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>设置</th><th>视觉</th><th>成本与用途</th></tr>
      </thead>
      <tbody>
      <tr><td><code>false</code> · 最近邻</td><td>方块清晰，像素边界硬</td><td>便宜，像素画首选</td></tr>
      <tr><td><code>true</code> · 平滑</td><td>边缘过渡柔和</td><td>略贵，适合高分辨率插画</td></tr>
      </tbody>
      </table>
      </div>
      <div className="callout">
      <p className="callout-title">HUD 放在放大之后</p>
      <p>
      如果 HUD 也画进虚拟缓冲，它会和游戏一起被放大，字号与线条都受低分辨率限制。
      需要清晰文字时，把 HUD、调试信息和画布上的状态标签留到缩放完成后再绘制，
      它们就能按窗口的实际像素渲染。
      </p>
      </div>
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

interface DemoReadouts {
  buffer: string;
  scale: string;
  output: string;
  bar: string;
}

const EMPTY_READOUTS: DemoReadouts = {
  buffer: "—",
  scale: "—",
  output: "—",
  bar: "—",
};

interface DemoApi {
  setPreset: (value: PresetValue) => void;
  setMode: (value: ScaleMode) => void;
  setSmoothing: (value: boolean) => void;
}

function VirtualResolutionDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<DemoApi | null>(null);
  const [preset, setPreset] = useState<PresetValue>(DEFAULT_PRESET);
  const [mode, setMode] = useState<ScaleMode>("fit");
  const [smoothing, setSmoothing] = useState(false);
  const [readouts, setReadouts] = useState<DemoReadouts>(EMPTY_READOUTS);

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    let preset: (typeof PRESETS)[number] =
      PRESETS.find((item) => item.value === DEFAULT_PRESET) ?? PRESETS[0];
    let pixelBuffer = createPixelBuffer(preset.width, preset.height);
    let mode: ScaleMode = "fit";
    let smoothing = false;
    let sceneTime = 0;
    let lastFit = fitViewport(
      { width: preset.width, height: preset.height },
      { width: stage.width, height: stage.height },
    );

    function pushReadouts(): void {
      const integer = mode === "integer";
      setReadouts({
        buffer: `${pixelBuffer.canvas.width} × ${pixelBuffer.canvas.height}`,
        scale: integer ? `${lastFit.scale.toFixed(0)}×` : `${lastFit.scale.toFixed(2)}×`,
        output: `${Math.round(lastFit.drawWidth)} × ${Math.round(lastFit.drawHeight)}`,
        bar: `${Math.round(lastFit.barX)} / ${Math.round(lastFit.barY)}`,
      });
    }

    function changePreset(value: PresetValue): void {
      const next = PRESETS.find((item) => item.value === value);
      if (!next) return;
      preset = next;
      pixelBuffer = createPixelBuffer(preset.width, preset.height);
      drawFrame();
      pushReadouts();
    }

    function changeMode(value: ScaleMode): void {
      mode = value;
      drawFrame();
      pushReadouts();
    }

    function changeSmoothing(value: boolean): void {
      smoothing = value;
      drawFrame();
      pushReadouts();
    }

    function drawTag(
      text: string,
      x: number,
      y: number,
      align: CanvasTextAlign,
      color: string = COLORS.text,
    ): void {
      const { ctx } = stage;
      const font = "10px ui-monospace, Consolas, monospace";
      ctx.save();
      ctx.font = font;
      const padX = 8;
      const height = 20;
      const width = Math.ceil(ctx.measureText(text).width) + padX * 2;
      const left = align === "right" ? x - width : x;
      ctx.fillStyle = "rgba(5,9,13,0.78)";
      roundRectPath(ctx, left, y, width, height, 5);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth = 1;
      ctx.stroke();
      drawLabel(ctx, text, left + padX, y + height / 2 + 0.5, {
        color,
        font,
        baseline: "middle",
      });
      ctx.restore();
    }

    function drawBars(): void {
      const { ctx, width, height } = stage;
      ctx.fillStyle = COLORS.letterbox;
      const top = Math.max(0, lastFit.y);
      const bottom = Math.max(0, height - lastFit.y - lastFit.drawHeight);
      const left = Math.max(0, lastFit.x);
      const right = Math.max(0, width - lastFit.x - lastFit.drawWidth);
      if (top > 0) ctx.fillRect(0, 0, width, top);
      if (bottom > 0) ctx.fillRect(0, height - bottom, width, bottom);
      if (left > 0) ctx.fillRect(0, top, left, height - top - bottom);
      if (right > 0) ctx.fillRect(width - right, top, right, height - top - bottom);
    }

    function drawFrame(): void {
      drawPixelScene(
        pixelBuffer.ctx,
        pixelBuffer.canvas.width,
        pixelBuffer.canvas.height,
        sceneTime,
      );

      lastFit = fitViewport(
        { width: pixelBuffer.canvas.width, height: pixelBuffer.canvas.height },
        { width: stage.width, height: stage.height },
        { integer: mode === "integer" },
      );

      const { ctx, width, height } = stage;
      clearStage(stage, COLORS.bg);
      dotGrid(ctx, width, height, 30, "rgba(255,255,255,0.035)");
      drawBars();

      ctx.save();
      ctx.imageSmoothingEnabled = smoothing;
      ctx.drawImage(
        pixelBuffer.canvas,
        0,
        0,
        pixelBuffer.canvas.width,
        pixelBuffer.canvas.height,
        lastFit.x,
        lastFit.y,
        lastFit.drawWidth,
        lastFit.drawHeight,
      );
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = "rgba(240,198,116,0.55)";
      ctx.lineWidth = 1;
      ctx.strokeRect(
        lastFit.x + 0.5,
        lastFit.y + 0.5,
        Math.max(0, lastFit.drawWidth - 1),
        Math.max(0, lastFit.drawHeight - 1),
      );
      ctx.restore();

      drawTag(
        `OFFSCREEN · ${pixelBuffer.canvas.width}×${pixelBuffer.canvas.height}`,
        12,
        10,
        "left",
        COLORS.gold,
      );
      drawTag(`WINDOW · ${width}×${height}`, width - 12, 10, "right", COLORS.muted);
      drawTag(
        `${smoothing ? "LINEAR" : "NEAREST"} · ${mode === "integer" ? "INTEGER" : "FIT"}`,
        12,
        height - 30,
        "left",
        smoothing ? COLORS.accent : COLORS.green,
      );
      const scaleText = mode === "integer"
        ? `${lastFit.scale.toFixed(0)}×`
        : `${lastFit.scale.toFixed(2)}×`;
      drawTag(
        `${scaleText} → ${Math.round(lastFit.drawWidth)}×${Math.round(lastFit.drawHeight)}`,
        width - 12,
        height - 30,
        "right",
        COLORS.text,
      );
    }

    apiRef.current = {
      setPreset: changePreset,
      setMode: changeMode,
      setSmoothing: changeSmoothing,
    };

    const readoutClock = createReadoutClock(100);

    drawFrame();
    pushReadouts();

    const stopLoop = startLoop((dt, now) => {
      sceneTime += dt;
      drawFrame();
      readoutClock(now, pushReadouts);
    });

    return () => {
      stopLoop();
      stage.destroy();
      apiRef.current = null;
    };
  }, []);

  return (
    <div className="demo-card">
      <div className="demo-head">
        <span className="demo-title">实验 14 · 虚拟分辨率</span>
        <span className="demo-eyebrow">Canvas · offscreen buffer → fit & scale</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <div className="control-full">
          <SegmentedControl
            label="虚拟分辨率"
            items={PRESET_ITEMS}
            value={preset}
            onChange={(value) => {
              setPreset(value);
              apiRef.current?.setPreset(value);
            }}
          />
        </div>
        <SegmentedControl
          label="缩放方式"
          items={MODE_ITEMS}
          value={mode}
          onChange={(value) => {
            setMode(value);
            apiRef.current?.setMode(value);
          }}
        />
        <ToggleControl
          label="平滑插值"
          checked={smoothing}
          onChange={(value) => {
            setSmoothing(value);
            apiRef.current?.setSmoothing(value);
          }}
        />
      </div>
      <div className="demo-readouts">
        <Readout label="虚拟缓冲" value={readouts.buffer} />
        <Readout label="缩放倍率" value={readouts.scale} />
        <Readout label="实际画面" value={readouts.output} />
        <Readout label="黑边 X/Y" value={readouts.bar} />
      </div>
      <p className="demo-hint">
        虚拟缓冲越小，放大后每个像素越明显。整数缩放只取整倍数，画面可能变小并留黑，
        但每个虚拟像素占的屏幕像素数量完全相同；关闭平滑时，边缘是硬的。
      </p>
    </div>
  );
}

interface PixelBuffer {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

function createPixelBuffer(width: number, height: number): PixelBuffer {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建虚拟分辨率画布");
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/** 用基础坐标 320×180 绘制场景，按当前虚拟分辨率取整。 */
function drawPixelScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
): void {
  const ux = width / SCENE_W;
  const uy = height / SCENE_H;
  const X = (value: number) => Math.round(value * ux);
  const Y = (value: number) => Math.round(value * uy);
  const S = (value: number) => Math.max(1, Math.round(value * ux));

  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(X(x), Y(y), S(w), S(h));
  };

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);

  // 墙与地板
  rect(COLORS.wall, 0, 0, SCENE_W, SCENE_H);
  for (let x = 32; x < SCENE_W; x += 48) {
    rect(COLORS.wallSeam, x, 0, 1, 120);
  }
  for (let y = 10; y < 112; y += 12) {
    for (let x = 8 + ((y / 12) % 2) * 8; x < SCENE_W; x += 24) {
      rect(COLORS.wallDither, x, y, 1, 1);
    }
  }
  rect(COLORS.floor, 0, 120, SCENE_W, 60);
  rect(COLORS.woodDark, 0, 116, SCENE_W, 4);
  for (let y = 132; y < SCENE_H; y += 12) {
    rect(COLORS.floorLine, 0, y, SCENE_W, 1);
  }
  for (let y = 120; y < SCENE_H; y += 12) {
    const offset = (y / 12) % 2 === 0 ? 0 : 16;
    for (let x = offset; x < SCENE_W; x += 32) {
      rect(COLORS.floorLine, x, y, 1, 12);
    }
  }

  // 窗户：夜空、月亮、星星与十字窗框
  rect(COLORS.frame, 16, 16, 84, 64);
  rect(COLORS.sky, 20, 20, 76, 56);
  rect(COLORS.moon, 74, 26, 10, 10);
  rect(COLORS.sky, 79, 26, 5, 4);
  const stars: [number, number, number][] = [
    [28, 28, 2],
    [40, 36, 3],
    [62, 26, 1],
    [86, 34, 2],
    [48, 62, 1],
    [68, 58, 3],
    [88, 66, 2],
    [30, 68, 0],
  ];
  for (const [sx, sy, phase] of stars) {
    if ((Math.floor(time * 2) + phase) % 6 === 0) continue;
    rect(COLORS.star, sx, sy, 1, 1);
  }
  rect(COLORS.frame, 56, 20, 2, 56);
  rect(COLORS.frame, 20, 44, 76, 2);
  rect(COLORS.woodDark, 13, 80, 90, 4);

  // 书架与书
  rect(COLORS.wood, 106, 44, 86, 3);
  rect(COLORS.woodDark, 110, 47, 2, 8);
  rect(COLORS.woodDark, 186, 47, 2, 8);
  const books: [number, number, number, string][] = [
    [112, 6, 14, COLORS.blueDark],
    [119, 5, 11, COLORS.accentDark],
    [125, 7, 16, COLORS.blue],
    [133, 4, 12, COLORS.gold],
    [138, 6, 15, COLORS.blueDark],
    [145, 5, 10, COLORS.greenDark],
    [151, 7, 13, COLORS.accent],
  ];
  for (const [bx, bw, bh, color] of books) {
    rect(color, bx, 44 - bh, bw, bh);
    rect("rgba(255,255,255,0.18)", bx + 1, 44 - bh + 2, 1, Math.max(2, bh - 5));
  }
  rect(COLORS.green, 163, 36, 3, 8);
  rect(COLORS.green, 160, 33, 4, 4);
  rect(COLORS.green, 166, 31, 4, 4);
  rect(COLORS.accentDark, 170, 40, 12, 4);
  rect(COLORS.woodDark, 170, 40, 12, 1);

  // 墙上的像素风景海报
  rect(COLORS.wood, 214, 22, 64, 50);
  rect(COLORS.poster, 217, 25, 58, 44);
  rect(COLORS.gold, 224, 31, 8, 8);
  rect(COLORS.blueDark, 217, 55, 58, 14);
  rect(COLORS.blue, 223, 51, 20, 4);
  rect(COLORS.blueDark, 243, 47, 16, 8);
  rect(COLORS.blueLight, 247, 46, 3, 2);
  for (let y = 28; y < 68; y += 6) {
    rect("rgba(255,255,255,0.06)", 218, y, 56, 1);
  }

  // 地毯
  rect(COLORS.rug, 34, 146, 104, 18);
  rect(COLORS.rugEdge, 34, 146, 104, 2);
  rect(COLORS.rugEdge, 34, 162, 104, 2);
  for (let x = 40; x < 132; x += 8) {
    rect(COLORS.rugDot, x, 154, 4, 2);
    rect(COLORS.rugDot, x + 4, 156, 4, 2);
  }

  // 书桌与显示器
  rect(COLORS.woodDark, 180, 114, 4, 18);
  rect(COLORS.woodDark, 292, 114, 4, 18);
  rect(COLORS.wood, 174, 110, 126, 5);
  rect(COLORS.woodLight, 178, 110, 118, 1);
  rect(COLORS.monitorDark, 208, 74, 56, 36);
  rect(COLORS.monitor, 211, 77, 50, 30);
  rect(COLORS.greenDark, 214, 80, 44, 23);
  for (let y = 81; y < 103; y += 2) {
    rect("rgba(143,211,163,0.10)", 214, y, 44, 1);
  }
  for (let x = 0; x < 44; x += 2) {
    const waveY = 90 + Math.round(Math.sin(x * 0.28 + time * 4) * 4);
    rect(COLORS.green, 214 + x, waveY, 1, 1);
  }
  rect(COLORS.green, 214, 99, 44, 1);
  rect(COLORS.accent, 258, 106, 2, 1);
  rect(COLORS.monitorDark, 230, 107, 12, 3);
  rect(COLORS.woodDark, 186, 104, 32, 4);
  for (let x = 188; x < 216; x += 3) {
    rect(COLORS.muted, x, 105, 2, 1);
  }
  rect(COLORS.accentDark, 274, 101, 8, 8);
  rect(COLORS.accent, 274, 101, 8, 2);
  rect(COLORS.accentDark, 282, 103, 3, 4);

  // 机器人：按整数步移动，不做亚像素插值
  const bob = Math.floor(time * 2) % 2;
  const oy = bob;
  rect("rgba(0,0,0,0.35)", 52, 131, 30, 3);
  rect(COLORS.monitorDark, 62, 125 + oy, 4, 5);
  rect(COLORS.monitorDark, 71, 125 + oy, 4, 5);
  rect(COLORS.blueDark, 59, 129 + oy, 7, 2);
  rect(COLORS.blueDark, 72, 129 + oy, 7, 2);
  rect(COLORS.blueDark, 56, 113 + oy, 3, 10);
  rect(COLORS.blueDark, 79, 113 + oy, 3, 10);
  rect(COLORS.blue, 60, 112 + oy, 18, 13);
  rect(COLORS.blueLight, 62, 113 + oy, 4, 2);
  rect(COLORS.accent, 66, 116 + oy, 7, 3);
  rect(COLORS.blueDark, 58, 98 + oy, 22, 14);
  rect(COLORS.blue, 61, 99 + oy, 16, 11);
  rect(COLORS.blueLight, 62, 100 + oy, 3, 1);
  rect(COLORS.visor, 64, 103 + oy, 12, 4);
  rect(COLORS.visorDark, 66, 104 + oy, 2, 2);
  rect(COLORS.visorDark, 72, 104 + oy, 2, 2);
  const blink = Math.floor(time * 3) % 3 !== 0;
  rect(COLORS.dim, 68, 95 + oy, 1, 3);
  rect(blink ? COLORS.accent : COLORS.accentDark, 66, 93 + oy, 3, 3);
  rect("rgba(185,220,247,0.20)", 56, 117 + oy, 3, 2);

  // 右侧的植物与前景木箱
  rect(COLORS.accentDark, 296, 114, 12, 10);
  rect(COLORS.accent, 296, 114, 12, 2);
  rect(COLORS.greenDark, 300, 105, 2, 9);
  rect(COLORS.green, 294, 102, 6, 4);
  rect(COLORS.green, 302, 98, 5, 4);
  rect(COLORS.green, 298, 94, 4, 5);
  rect(COLORS.green, 306, 104, 4, 3);
  rect(COLORS.woodDark, 248, 136, 48, 30);
  rect(COLORS.wood, 251, 139, 42, 24);
  rect(COLORS.woodLight, 253, 140, 38, 1);
  for (let y = 145; y < 162; y += 5) {
    rect(COLORS.woodDark, 251, y, 42, 1);
  }
  for (let i = 0; i < 6; i += 1) {
    rect(COLORS.woodDark, 253 + i * 7, 141 + i * 3, 7, 2);
  }
  rect(COLORS.woodDark, 261, 142, 2, 18);

  // 漂浮的尘埃只取整像素位置
  for (let i = 0; i < 4; i += 1) {
    const dustX = 24 + ((time * 5 + i * 67) % 270);
    const dustY = 40 + ((i * 31 + Math.sin(time * 0.8 + i) * 12 + 120) % 100);
    rect("rgba(240,198,116,0.28)", dustX, dustY, 1, 1);
  }
}

export const virtualResolutionChapter: Chapter = {
  slug: "virtual-resolution",
  number: "14",
  navTitle: "虚拟分辨率",
  title: "虚拟分辨率：先把画面画小，再整张放大",
  subtitle:
    "用离屏缓冲把游戏分辨率与窗口大小解耦，让像素画在不同窗口里保持一致。",
  kicker: "第 14 章 · 画面与呈现",
  summary:
    "切换虚拟缓冲、贴合/整数缩放与平滑开关，观察低分辨率画面如何在窗口里保持硬边。",
  source: {
    path: "chapters/005_Assets/001_Making_Assets/002_Graphics/005_Virtual_Resolution.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/005_Assets/001_Making_Assets/002_Graphics/005_Virtual_Resolution.md",
  },
  Body: VirtualResolutionBody,
};
