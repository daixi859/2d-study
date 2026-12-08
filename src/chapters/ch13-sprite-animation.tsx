/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 13 章：精灵表动画。用一张由 Canvas 生成的 4×3 精灵表，
 * 演示源矩形裁切、dt 时间累加、循环片段与非循环片段。
 */

import { useEffect, useRef, useState } from "react";
import { SpriteAnimator, type SpriteClip } from "../core/animation";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { Button, RangeControl, Readout, SegmentedControl, ToggleControl } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const CELL_W = 32;
const CELL_H = 40;
const SHEET_COLS = 4;
const SHEET_ROWS = 3;
const SHEET_SCALE = 2;
const PREVIEW_SCALE = 5;
const SHEET_X = 76;
const SHEET_Y = 88;
const SHEET_DRAW_W = CELL_W * SHEET_COLS * SHEET_SCALE;
const SHEET_DRAW_H = CELL_H * SHEET_ROWS * SHEET_SCALE;
const PREVIEW = { x: 362, y: 64, w: 338, h: 312 };
const PREVIEW_FLOOR = 318;
const FPS_MIN = 2;
const FPS_MAX = 24;
const DEFAULT_FPS = 8;

const COLORS = {
  bg: "#080c11",
  grid: "rgba(255,255,255,0.035)",
  cell: "rgba(255,255,255,0.035)",
  cellEmpty: "rgba(255,255,255,0.015)",
  cellEdge: "rgba(255,255,255,0.10)",
  sheetEdge: "rgba(255,255,255,0.16)",
  player: "#5b9bd5",
  playerDark: "#2f5573",
  playerEdge: "#b9dcf7",
  visor: "#f0c674",
  visorDim: "#6d5731",
  accent: "#e07a5f",
  ink: "#0b1116",
  metal: "#8398aa",
  panel: "rgba(8,12,17,0.82)",
  panelEdge: "rgba(255,255,255,0.12)",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
  gold: "#f0c674",
  green: "#8fd3a3",
  motion: "rgba(185,220,247,0.20)",
} as const;

type ClipName = "idle" | "run" | "jump";

const CLIPS: SpriteClip[] = [
  { name: "idle", frames: [0, 1], loop: true },
  { name: "run", frames: [4, 5, 6, 7], loop: true },
  { name: "jump", frames: [8, 9, 10], loop: false },
];

const CLIP_ITEMS: { value: ClipName; label: string }[] = [
  { value: "idle", label: "Idle" },
  { value: "run", label: "Run" },
  { value: "jump", label: "Jump" },
];

interface Pose {
  bob: number;
  spread: number;
  liftLeft: number;
  liftRight: number;
  armLeft: number;
  armRight: number;
  scarf: number;
  blink: boolean;
}

const POSES: Record<number, Pose> = {
  0: { bob: 0, spread: 0, liftLeft: 0, liftRight: 0, armLeft: 0, armRight: 0, scarf: 2, blink: false },
  1: { bob: 1, spread: 0, liftLeft: 0, liftRight: 0, armLeft: 0, armRight: 0, scarf: 3, blink: true },
  4: { bob: 0, spread: 3, liftLeft: 0, liftRight: 2, armLeft: 2, armRight: -2, scarf: 3, blink: false },
  5: { bob: -1, spread: 1, liftLeft: 1, liftRight: 0, armLeft: 0, armRight: 0, scarf: 2, blink: false },
  6: { bob: 0, spread: 3, liftLeft: 2, liftRight: 0, armLeft: -2, armRight: 2, scarf: 3, blink: false },
  7: { bob: -1, spread: 1, liftLeft: 0, liftRight: 1, armLeft: 0, armRight: 0, scarf: 2, blink: false },
  8: { bob: 2, spread: 0, liftLeft: 0, liftRight: 0, armLeft: 2, armRight: 2, scarf: 1, blink: false },
  9: { bob: 0, spread: 1, liftLeft: 2, liftRight: 2, armLeft: -4, armRight: -4, scarf: 2, blink: false },
  10: { bob: -2, spread: 0, liftLeft: 3, liftRight: 3, armLeft: -5, armRight: -5, scarf: 3, blink: false },
};

const sourceCode = `const col = frame % SHEET_COLS;
const row = Math.floor(frame / SHEET_COLS);

const sx = col * CELL_W;
const sy = row * CELL_H;

ctx.imageSmoothingEnabled = false;
ctx.drawImage(
  sheet,
  sx, sy, CELL_W, CELL_H,          // 源矩形
  dx, dy, CELL_W * scale, CELL_H * scale // 目标矩形
);`;

const clockCode = `const frameDuration = 1 / fps; // 8fps → 0.125s

function update(dt: number): void {
  if (finished) return;

  elapsed += dt;
  while (elapsed >= frameDuration) {
    elapsed -= frameDuration;
    advanceFrame();
    if (finished) {
      elapsed = 0;
      break;
    }
  }
}

function advanceFrame(): void {
  if (frameIndex < frames.length - 1) {
    frameIndex += 1;
  } else if (loop) {
    frameIndex = 0;
  } else {
    finished = true; // 停在最后一帧
  }
}`;

const switchCode = `// 切换片段：帧号和计时器都从 0 开始
animator.play("run");

// 每帧只推进当前片段
if (playing) {
  animator.update(dt);
}

// 暂停后单步：适合检查源矩形或关键姿势
animator.step();`;

const quiz = {
  question:
    "把屏幕从 60Hz 换到 144Hz，而播放器用 update(dt) 累加时间。动画速度会怎样？",
  options: [
    { text: "变成原来的 2.4 倍" },
    { text: "变成原来的 60/144" },
    { text: "基本不变，因为按秒推进", correct: true },
    { text: "完全停止，等待新的刷新率" },
  ],
  hint:
    "播放器累加的是秒，帧时长来自动画片段自己的 fps，不是屏幕每秒刷新多少次。",
  explanation:
    "每帧传入 dt，累计到 frameDuration = 1 / fps 才换帧，所以刷新率只影响画面更新频率，不改变动画播放速度。只有“每个 rAF 帧号加一”的写法才会随刷新率变快。",
};

export function SpriteAnimationBody() {
  return (
    <>
      <section className="lesson-section">
      <p className="lead">
      第 12 章让输入在时间上有余地；这一节让<strong>画面</strong>也由时间驱动。
      一张精灵表把多个动作帧打包进同一张图，播放器只改“从图里裁哪一块”，
      就能让同一个角色在不同姿势之间切换。
      </p>
      <p>
      点选 <code>Idle</code>、<code>Run</code>、<code>Jump</code>，调节播放帧率，
      或暂停后单步。左侧是 4×3 的精灵表，高亮格子就是当前源矩形；
      右侧把同一块图放大到预览区。精灵表本身由 Canvas 在启动时绘制，不依赖外部图片。
      </p>
      </section>

      <SpriteAnimationDemo />

      <section className="lesson-section">
      <h2>精灵表：用源矩形选一帧</h2>
      <p>
      每个姿势都画在固定大小的格子里。给定线性帧号 <code>n</code>，先算出列与行，
      再乘以格子尺寸，就得到 <code>drawImage</code> 需要的源矩形。
      目标矩形可以更大，所以低分辨率像素画能被整齐放大。
      </p>
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>量</th><th>公式</th><th>本例</th></tr>
      </thead>
      <tbody>
      <tr><td>列</td><td><code>n % 4</code></td><td>帧 6 → 第 2 列</td></tr>
      <tr><td>行</td><td><code>⌊n / 4⌋</code></td><td>帧 6 → 第 1 行</td></tr>
      <tr><td>源 x / y</td><td><code>col × 32</code> / <code>row × 40</code></td><td><code>sx = 64, sy = 40</code></td></tr>
      <tr><td>目标尺寸</td><td>源尺寸 × 缩放</td><td><code>32×40 → 160×200</code></td></tr>
      </tbody>
      </table>
      </div>
      <CodeBlock title="source-rect.ts" code={sourceCode} />
      <div className="callout">
      <p className="callout-title">源矩形与目标矩形可以不同</p>
      <p>
      <code>drawImage</code> 的九个参数把“图里的哪一块”和“画到屏幕的哪一块”分开。
      精灵表只有一张纹理，换帧时改变源坐标即可；不需要为每个动作帧重新加载图片。
      </p>
      </div>
      </section>

      <section className="lesson-section">
      <h2>动画时钟：先累加 dt，再推进帧</h2>
      <p>
      每个片段有自己的播放帧率。单帧时长是 <code>1 / fps</code> 秒；
      每帧把 <code>dt</code> 累加到计时器，累计时间够一帧才前进。
      这样动画速度与显示器刷新率解耦：60Hz 和 144Hz 下，8fps 的动画都每 125ms 换一张。
      </p>
      <CodeBlock title="animation-clock.ts" code={clockCode} />
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>播放帧率</th><th>单帧时长</th><th>60Hz 下约几个渲染帧换一次</th></tr>
      </thead>
      <tbody>
      <tr><td>4 fps</td><td>250ms</td><td>15 个</td></tr>
      <tr><td>8 fps</td><td>125ms</td><td>7–8 个</td></tr>
      <tr><td>24 fps</td><td>约 42ms</td><td>2–3 个</td></tr>
      </tbody>
      </table>
      </div>
      <div className="callout">
      <p className="callout-title">不要每个 rAF 都加一帧</p>
      <p>
      如果渲染循环每跑一次就把帧号加一，60Hz 屏幕上的动画会比 144Hz 慢一倍多。
      时间累加器让“动画的 8fps”和“屏幕的 60Hz”成为两个独立的概念。
      </p>
      </div>
      </section>

      <section className="lesson-section">
      <h2>片段、循环与暂停</h2>
      <p>
      片段只保存“用精灵表里的哪几帧”和“是否循环”。切换片段时把帧序号与累计时间清零，
      这样 Run 从第一帧起跑，Jump 也从蹲下开始。非循环片段播完后停在最后一帧，
      适合落地、受击或一次性特效；暂停则停止累加，但仍继续绘制当前姿势。
      </p>
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>片段</th><th>精灵表帧</th><th>循环</th><th>播完后的行为</th></tr>
      </thead>
      <tbody>
      <tr><td>Idle</td><td>0, 1</td><td>是</td><td>回到帧 0，继续呼吸</td></tr>
      <tr><td>Run</td><td>4, 5, 6, 7</td><td>是</td><td>回到帧 4，继续跑</td></tr>
      <tr><td>Jump</td><td>8, 9, 10</td><td>否</td><td>停在帧 10，等待下一次切换</td></tr>
      </tbody>
      </table>
      </div>
      <CodeBlock title="switch-clip.ts" code={switchCode} />
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

interface DemoReadouts {
  clip: string;
  frame: string;
  duration: string;
  state: string;
  stateTone: "ok" | undefined;
}

const EMPTY_READOUTS: DemoReadouts = {
  clip: "—",
  frame: "—",
  duration: "—",
  state: "—",
  stateTone: undefined,
};

interface DemoApi {
  playClip: (name: ClipName) => void;
  setFps: (value: number) => void;
  setPlaying: (value: boolean) => void;
  step: () => void;
  replay: () => void;
}

function SpriteAnimationDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<DemoApi | null>(null);
  const [clipName, setClipName] = useState<ClipName>("idle");
  const [fps, setFps] = useState(DEFAULT_FPS);
  const [playing, setPlaying] = useState(true);
  const [readouts, setReadouts] = useState<DemoReadouts>(EMPTY_READOUTS);

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    const sheet = buildSpriteSheet();
    const animator = new SpriteAnimator({
      clips: CLIPS,
      initial: "idle",
      fps: DEFAULT_FPS,
    });

    let playingState = true;
    let sceneTime = 0;

    function pushReadouts(): void {
      const state = animator.finished
        ? "HOLD"
        : !playingState
          ? "PAUSE"
          : animator.clip.loop
            ? "LOOP"
            : "PLAY";
      setReadouts({
        clip: animator.clipName.toUpperCase(),
        frame: `${animator.frameIndex + 1} / ${animator.clip.frames.length}`,
        duration: `${Math.round(animator.frameDuration * 1000)}ms`,
        state,
        stateTone: state === "LOOP" || state === "PLAY" ? "ok" : undefined,
      });
    }

    function playClip(name: ClipName): void {
      animator.play(name);
      drawFrame();
      pushReadouts();
    }

    function changeFps(value: number): void {
      animator.setFps(value);
      pushReadouts();
    }

    function changePlaying(value: boolean): void {
      playingState = value;
      pushReadouts();
    }

    function stepFrame(): void {
      playingState = false;
      setPlaying(false);
      animator.step();
      drawFrame();
      pushReadouts();
    }

    function replay(): void {
      animator.play(animator.clipName);
      playingState = true;
      setPlaying(true);
      drawFrame();
      pushReadouts();
    }

    function drawSheet(ctx: CanvasRenderingContext2D): void {
      const currentFrame = animator.sheetFrame;
      const clipFrames = new Set(animator.clip.frames);
      const currentRow = cellPosition(currentFrame).row;

      drawLabel(ctx, "SPRITESHEET · 4 × 3", 22, 28, {
        color: COLORS.text,
        font: "12px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "每格 32×40 · 线性帧号从左到右、从上到下", 22, 46, {
        color: COLORS.muted,
        font: "10px ui-monospace, Consolas, monospace",
      });

      const { col, row } = cellPosition(currentFrame);
      const sx = col * CELL_W;
      const sy = row * CELL_H;
      drawLabel(ctx, "source rect", 698, 28, {
        color: COLORS.muted,
        font: "10px ui-monospace, Consolas, monospace",
        align: "right",
      });
      drawLabel(ctx, `sx ${sx} · sy ${sy} · ${CELL_W}×${CELL_H}`, 698, 46, {
        color: COLORS.gold,
        font: "11px ui-monospace, Consolas, monospace",
        align: "right",
      });

      for (let r = 0; r < SHEET_ROWS; r += 1) {
        const rowClip = CLIPS.find((clip) => cellPosition(clip.frames[0]).row === r);
        drawLabel(ctx, rowClip?.name.toUpperCase() ?? "—", 24, SHEET_Y + r * CELL_H * SHEET_SCALE + 44, {
          color: r === currentRow ? COLORS.gold : COLORS.dim,
          font: "10px ui-monospace, Consolas, monospace",
          baseline: "middle",
        });
      }

      for (let c = 0; c < SHEET_COLS; c += 1) {
        drawLabel(ctx, String(c), SHEET_X + c * CELL_W * SHEET_SCALE + 32, 80, {
          color: COLORS.dim,
          font: "9px ui-monospace, Consolas, monospace",
          align: "center",
          baseline: "middle",
        });
      }

      // 先铺格子背景和当前帧底色，再把整张精灵表画上去。
      for (let frame = 0; frame < SHEET_COLS * SHEET_ROWS; frame += 1) {
        const cell = cellPosition(frame);
        const x = SHEET_X + cell.col * CELL_W * SHEET_SCALE;
        const y = SHEET_Y + cell.row * CELL_H * SHEET_SCALE;
        const used = frame in POSES;
        const inClip = clipFrames.has(frame);
        ctx.fillStyle = used ? COLORS.cell : COLORS.cellEmpty;
        ctx.fillRect(x + 1, y + 1, CELL_W * SHEET_SCALE - 2, CELL_H * SHEET_SCALE - 2);
        if (inClip) {
          ctx.fillStyle = frame === currentFrame
            ? "rgba(240,198,116,0.18)"
            : "rgba(91,155,213,0.07)";
          ctx.fillRect(x + 1, y + 1, CELL_W * SHEET_SCALE - 2, CELL_H * SHEET_SCALE - 2);
        }
        if (!used) {
          drawLabel(ctx, "—", x + 32, y + 40, {
            color: COLORS.dim,
            font: "14px ui-monospace, Consolas, monospace",
            align: "center",
            baseline: "middle",
          });
        }
      }

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheet, SHEET_X, SHEET_Y, SHEET_DRAW_W, SHEET_DRAW_H);
      ctx.restore();

      // 边框画在精灵表之上，当前源矩形最醒目。
      for (let frame = 0; frame < SHEET_COLS * SHEET_ROWS; frame += 1) {
        const cell = cellPosition(frame);
        const x = SHEET_X + cell.col * CELL_W * SHEET_SCALE;
        const y = SHEET_Y + cell.row * CELL_H * SHEET_SCALE;
        if (clipFrames.has(frame)) {
          ctx.strokeStyle = frame === currentFrame ? COLORS.gold : "rgba(91,155,213,0.45)";
          ctx.lineWidth = frame === currentFrame ? 2 : 1;
          ctx.strokeRect(x + 1, y + 1, CELL_W * SHEET_SCALE - 2, CELL_H * SHEET_SCALE - 2);
        } else {
          ctx.strokeStyle = COLORS.cellEdge;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, CELL_W * SHEET_SCALE - 1, CELL_H * SHEET_SCALE - 1);
        }
      }

      ctx.strokeStyle = COLORS.sheetEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(SHEET_X - 0.5, SHEET_Y - 0.5, SHEET_DRAW_W + 1, SHEET_DRAW_H + 1);
    }

    function drawPreview(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      roundRectPath(ctx, PREVIEW.x, PREVIEW.y, PREVIEW.w, PREVIEW.h, 8);
      ctx.fillStyle = COLORS.panel;
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "LIVE PREVIEW", PREVIEW.x + 16, PREVIEW.y + 24, {
        color: COLORS.muted,
        font: "10px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        `${animator.clipName.toUpperCase()} · ${animator.clip.loop ? "LOOP" : "ONCE"}`,
        PREVIEW.x + PREVIEW.w - 16,
        PREVIEW.y + 24,
        {
          color: COLORS.gold,
          font: "10px ui-monospace, Consolas, monospace",
          align: "right",
        },
      );

      if (animator.clipName === "run") {
        ctx.save();
        for (let i = 0; i < 5; i += 1) {
          const phase = (sceneTime * 150 + i * 19) % 84;
          ctx.fillStyle = COLORS.motion;
          ctx.fillRect(PREVIEW.x + 24 + phase, 258 + i * 10, 24, 2);
        }
        ctx.restore();
      }

      // 地面与脚底阴影。
      ctx.strokeStyle = "rgba(255,255,255,0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PREVIEW.x + 24, PREVIEW_FLOOR);
      ctx.lineTo(PREVIEW.x + PREVIEW.w - 24, PREVIEW_FLOOR);
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(531, PREVIEW_FLOOR - 1, 46, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const { col, row } = cellPosition(animator.sheetFrame);
      const dx = 531 - (CELL_W * PREVIEW_SCALE) / 2;
      const dy = PREVIEW_FLOOR - 38 * PREVIEW_SCALE;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sheet,
        col * CELL_W,
        row * CELL_H,
        CELL_W,
        CELL_H,
        dx,
        dy,
        CELL_W * PREVIEW_SCALE,
        CELL_H * PREVIEW_SCALE,
      );
      ctx.restore();

      const currentDot = animator.frameIndex;
      const count = animator.clip.frames.length;
      const startX = 531 - ((count - 1) * 16) / 2;
      for (let i = 0; i < count; i += 1) {
        ctx.beginPath();
        ctx.arc(startX + i * 16, PREVIEW.y + 280, i === currentDot ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = i === currentDot
          ? animator.finished
            ? COLORS.green
            : COLORS.gold
          : "rgba(255,255,255,0.18)";
        ctx.fill();
      }

      drawLabel(
        ctx,
        `sheet #${animator.sheetFrame} · ${Math.round(animator.frameDuration * 1000)}ms / frame`,
        PREVIEW.x + 16,
        PREVIEW.y + PREVIEW.h - 16,
        {
          color: COLORS.muted,
          font: "10px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        `${animator.frameIndex + 1} / ${count}`,
        PREVIEW.x + PREVIEW.w - 16,
        PREVIEW.y + PREVIEW.h - 16,
        {
          color: COLORS.text,
          font: "10px ui-monospace, Consolas, monospace",
          align: "right",
        },
      );
    }

    function drawFrame(): void {
      const { ctx } = stage;
      clearStage(stage, COLORS.bg);

      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = (stage.width - worldWidth) / 2;
      const worldY = (stage.height - worldHeight) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);

      dotGrid(ctx, WORLD_W, WORLD_H, 40, COLORS.grid);
      drawSheet(ctx);
      drawPreview(ctx);
      ctx.restore();
    }

    apiRef.current = {
      playClip,
      setFps: changeFps,
      setPlaying: changePlaying,
      step: stepFrame,
      replay,
    };

    const readoutClock = createReadoutClock(100);

    drawFrame();
    pushReadouts();

    const stopLoop = startLoop((dt, now) => {
      if (playingState) {
        animator.update(dt);
        sceneTime += dt;
      }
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
        <span className="demo-title">实验 13 · 精灵表动画</span>
        <span className="demo-eyebrow">Canvas · source rect → drawImage</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <div className="control-full">
          <SegmentedControl
            label="动作片段"
            items={CLIP_ITEMS}
            value={clipName}
            onChange={(value) => {
              setClipName(value);
              apiRef.current?.playClip(value);
            }}
          />
        </div>
        <RangeControl
          label="播放帧率"
          min={FPS_MIN}
          max={FPS_MAX}
          step={1}
          value={fps}
          format={(value) => `${value} fps`}
          onChange={(value) => {
            setFps(value);
            apiRef.current?.setFps(value);
          }}
        />
        <ToggleControl
          label="播放"
          checked={playing}
          onChange={(value) => {
            setPlaying(value);
            apiRef.current?.setPlaying(value);
          }}
        />
        <Button onClick={() => apiRef.current?.step()}>下一帧</Button>
        <Button onClick={() => apiRef.current?.replay()}>重新播放</Button>
      </div>
      <div className="demo-readouts">
        <Readout label="当前片段" value={readouts.clip} />
        <Readout label="当前帧" value={readouts.frame} />
        <Readout label="帧时长" value={readouts.duration} />
        <Readout
          label="播放状态"
          value={<ToneValue text={readouts.state} tone={readouts.stateTone} />}
        />
      </div>
      <p className="demo-hint">
        精灵表里的线性帧号从左到右、从上到下递增：帧 4 在第 2 行第 1 列。
        Run 循环播放 4 帧，Jump 只播一次并停在最后一帧；把帧率调低，
        每张姿势会停留更久，但角色移动速度不会被改变。
      </p>
    </div>
  );
}

function ToneValue({ text, tone }: { text: string; tone?: "ok" }) {
  return <span className={tone ? `readout-value is-${tone}` : "readout-value"}>{text}</span>;
}

function cellPosition(frame: number): { col: number; row: number } {
  return { col: frame % SHEET_COLS, row: Math.floor(frame / SHEET_COLS) };
}

function drawRobot(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  pose: Pose,
): void {
  const px = (x: number, y: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(originX + x, originY + y, w, h);
  };

  const bob = pose.bob;
  const torsoY = 18 + bob;
  const headY = 7 + bob;
  const hipY = 30 + bob;

  // 围巾尾巴在身体后面，长度随姿势变化。
  px(9 - pose.scarf, 19 + bob, pose.scarf + 3, 2, COLORS.accent);
  px(8, 18 + bob, 17, 3, COLORS.accent);

  // 腿与脚：抬腿时缩短，脚底留在格子底部附近。
  const drawLeg = (x: number, lift: number, shade: string): void => {
    const bottom = 38 - lift;
    px(x, hipY, 4, Math.max(2, bottom - hipY - 2), shade);
    px(x - 1, bottom - 2, 6, 2, COLORS.ink);
  };
  drawLeg(10 - pose.spread, pose.liftLeft, COLORS.playerDark);
  drawLeg(18 + pose.spread, pose.liftRight, COLORS.player);

  // 手臂：正负偏移形成摆动，Jump 时同时抬起。
  const drawArm = (x: number, offset: number): void => {
    const y = 19 + bob + offset;
    px(x, y, 3, 8, COLORS.playerDark);
    px(x, y + 6, 3, 2, COLORS.metal);
  };
  drawArm(6, pose.armLeft);
  drawArm(23, pose.armRight);

  // 躯干、胸甲和腰带。
  px(9, torsoY - 1, 14, 14, COLORS.ink);
  px(10, torsoY, 12, 12, COLORS.player);
  px(12, torsoY + 3, 8, 5, COLORS.playerDark);
  px(16, torsoY + 4, 2, 2, COLORS.visor);
  px(10, torsoY + 10, 12, 2, COLORS.ink);

  // 头部、面罩与眼睛。
  px(8, headY - 1, 16, 13, COLORS.ink);
  px(9, headY, 14, 11, COLORS.playerEdge);
  px(10, headY + 1, 12, 9, COLORS.player);
  px(12, headY + 3, 8, 5, pose.blink ? COLORS.visorDim : COLORS.visor);
  if (pose.blink) {
    px(13, headY + 5, 6, 1, COLORS.visor);
  } else {
    px(14, headY + 5, 2, 2, COLORS.ink);
    px(18, headY + 5, 2, 2, COLORS.ink);
  }

  // 天线。
  px(15, 4 + bob, 2, 3, COLORS.metal);
  px(14, 2 + bob, 4, 2, COLORS.accent);
}

function buildSpriteSheet(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = CELL_W * SHEET_COLS;
  canvas.height = CELL_H * SHEET_ROWS;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建精灵表画布");
  ctx.imageSmoothingEnabled = false;

  for (const [key, pose] of Object.entries(POSES)) {
    const frame = Number(key);
    const { col, row } = cellPosition(frame);
    drawRobot(ctx, col * CELL_W, row * CELL_H, pose);
  }

  return canvas;
}

export const spriteAnimationChapter: Chapter = {
  slug: "sprite-animation",
  number: "13",
  navTitle: "精灵动画",
  title: "精灵表动画：用源矩形播放动作",
  subtitle:
    "把动作帧打包进一张图，再用 dt 累加器决定什么时候换帧。",
  kicker: "第 13 章 · 画面与时间",
  summary:
    "切换 idle/run/jump，调整帧率与单步，观察精灵表源矩形和时间累加器如何共同驱动动画。",
  source: {
    path: "chapters/005_Assets/001_Making_Assets/002_Graphics/004_Spritesheets.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/005_Assets/001_Making_Assets/002_Graphics/004_Spritesheets.md",
  },
  Body: SpriteAnimationBody,
};
