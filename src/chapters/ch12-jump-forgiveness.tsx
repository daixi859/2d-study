/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 12 章：跳跃宽容。用 coyote time 与 jump buffer 两个计时器，
 * 接住“离开平台后才按跳”和“落地前就按跳”的输入。
 */

import { useEffect, useRef, useState } from "react";
import { aabbOverlap, type Rect } from "../core/collision";
import { createKeyboard } from "../core/input";
import { JumpForgiveness, type JumpSource } from "../core/jump";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { Button, RangeControl, Readout, ToggleControl } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const PLAYER_W = 24;
const PLAYER_H = 34;
const MOVE_SPEED = 220;
const JUMP_SPEED = 470;
const GRAVITY = 1500;
const MAX_FALL = 620;
const DEFAULT_WINDOW = 0.12;
const MIN_WINDOW_MS = 0;
const MAX_WINDOW_MS = 300;
const START_X = 42;
const START_Y = 365 - PLAYER_H;

const SOLIDS: Rect[] = [
  { x: 0, y: 365, w: WORLD_W, h: 40 },
  { x: 80, y: 305, w: 190, h: 16 },
  { x: 330, y: 245, w: 160, h: 16 },
  { x: 550, y: 185, w: 130, h: 16 },
];

const GOAL = { x: 616, y: 150, w: 24, h: 35 };

const COLORS = {
  bg: "#080c11",
  floor: "#0b1118",
  grid: "rgba(255,255,255,0.035)",
  platform: "#17222d",
  platformTop: "#3a556b",
  player: "#5b9bd5",
  playerEdge: "#b9dcf7",
  playerInk: "#101820",
  goal: "#f0c674",
  goalReached: "#8fd3a3",
  coyote: "#f0c674",
  buffer: "#8fd3ff",
  panel: "rgba(8,12,17,0.86)",
  panelEdge: "rgba(255,255,255,0.12)",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
  green: "#8fd3a3",
} as const;

const windowCode = `function pressJump(): void {
  pressed = true;
  bufferRemaining = bufferWindow;
}

function updateJump(dt: number, grounded: boolean): JumpSource | null {
  if (grounded) coyoteRemaining = coyoteWindow;
  else coyoteRemaining = Math.max(0, coyoteRemaining - dt);

  if (pressed) {
    pressed = false;
    if (grounded) return "ground";
    if (coyoteRemaining > 0) return "coyote";
  }

  if (bufferRemaining > 0 && grounded) return "buffer";

  bufferRemaining = Math.max(0, bufferRemaining - dt);
  return null;
}`;

const orderCode = `const jumpDown = keyboard.isDown(" ", "w", "arrowup");
if (jumpDown && !jumpWasDown) jump.press();
jumpWasDown = jumpDown;

moveAndCollide(dt); // 这一帧的 grounded 在这里才确定

const decision = jump.update(dt, grounded);
if (decision.jump) {
  velocityY = -JUMP_SPEED;
  grounded = false;
  lastJumpSource = decision.source;
}`;

const quiz = {
  question:
    "玩家在落地前 80ms 按下跳跃，落地时自动起跳。这依赖哪个机制？",
  options: [
    { text: "coyote time：离开地面后仍可跳" },
    {
      text: "jump buffer：提前按下的请求被保留",
      correct: true,
    },
    { text: "fixed timestep：固定物理步长" },
    { text: "broad phase：先筛掉远处的对象" },
  ],
  hint:
    "玩家按下按钮时还没有落地；系统需要把“想跳”这件事记住一小会儿。",
  explanation:
    "Jump buffer 把落地前的跳跃请求保留到落地帧；coyote time 则是离开平台后仍允许起跳。两者方向相反，但都只是在时间边界上宽容几帧。",
};

export function JumpForgivenessBody() {
  return (
    <>
      <section className="lesson-section">
      <p className="lead">
      第 05 章解决了“撞到平台后怎么推出去”，但平台跳跃还经常输在时间上：
      玩家已经跑出边缘几帧才按跳，或者落地前一瞬就按了跳，看起来都像“游戏没反应”。
      这一节给跳跃加两个<strong>宽容窗口</strong>：
      <strong>coyote time</strong> 允许离开平台后短暂补跳，
      <strong>jump buffer</strong> 允许落地前提前按跳。
      </p>
      <p>
      用 <code>A/D</code> 或方向键移动，<code>Space/W/↑</code> 跳跃。
      先关掉两个开关，试试贴着边缘起跳、在落地前提前按跳；再打开，
      观察右侧读数里的两个倒计时如何接住“差一点”的输入。
      </p>
      </section>

      <JumpForgivenessDemo />

      <section className="lesson-section">
      <h2>两个窗口，一种“记住输入”的思路</h2>
      <p>
      Coyote time 处理“离开之后”：玩家走出平台边缘时开始倒计时，在窗口内按跳仍算合法。
      Jump buffer 处理“到达之前”：玩家在空中提前按跳，系统先记住这个请求，
      等真正落地时再消费。它们都不是额外动作，也没有改变重力或跳跃高度，
      只是在时间边界上多容忍了几帧。
      </p>
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>机制</th><th>触发位置</th><th>它记住什么</th><th>避免的挫败感</th></tr>
      </thead>
      <tbody>
      <tr><td>Coyote time</td><td>离开平台之后</td><td>离地后还剩多少可跳时间</td><td>明明刚跑出边缘，按跳却没反应</td></tr>
      <tr><td>Jump buffer</td><td>落地之前</td><td>提前按下的跳跃请求</td><td>明明已经按下，落地却不跳</td></tr>
      </tbody>
      </table>
      </div>
      <CodeBlock title="jump-window.ts" code={windowCode} />
      <p>
      关键不是“把窗口调大”，而是明确窗口从什么时候开始、什么时候结束，
      以及一次请求只能用一次。否则玩家会得到一段看似随机、无法解释的额外起跳。
      </p>
      </section>

      <section className="lesson-section">
      <h2>顺序：先知道是否着地，再消费请求</h2>
      <p>
      跳跃请求可以在输入阶段记录，但“现在能不能跳”要等这一帧的碰撞解算完成才知道。
      所以演示在物理更新之后调用 <code>jump.update</code>：这样玩家刚落地的那一帧，
      缓冲请求就能立刻被消费，而不是等到下一帧。
      </p>
      <CodeBlock title="frame-order.ts" code={orderCode} />
      <p>
      起跳后还要把 coyote 计时清零：否则玩家会在离开地面后的窗口里再跳一次，
      变成事实上的二段跳。缓冲请求也要在成功起跳后清空，不能一直接着触发。
      </p>
      </section>

      <section className="lesson-section">
      <h2>宽容不等于没有规则</h2>
      <p>
      窗口太短，玩家仍然会觉得“差一点”；窗口太长，玩家已经明显离开平台却还能起跳，
      规则会变得不可信。这里的两个滑块故意允许把窗口调到 {MAX_WINDOW_MS}ms，
      方便你观察极端值，而不是把它们当作推荐参数。
      </p>
      <div className="callout">
      <p className="callout-title">让宽容窗口可观察</p>
      <p>
      在调试版本里显示剩余时间、在角色脚下画一圈余晖、记录最近一次起跳来自
      <code>GROUND</code>、<code>COYOTE</code> 还是 <code>BUFFER</code>，
      比盲猜“手感是不是变好了”更有用。真实项目里，这些调试视觉可以隐藏，
      但计时器的语义应该保持不变。
      </p>
      </div>
      <p>
      这一节没有加入可变跳跃高度、墙跳或土狼跳之外的空中动作；原书把 timed jumps 与
      wall jumps 放在同一节里，但它们需要另外的按键释放与墙面状态，先不混进来。
      </p>
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

type ReadoutTone = "ok" | "alert" | undefined;

interface DemoReadouts {
  state: string;
  stateTone: ReadoutTone;
  coyote: string;
  coyoteTone: ReadoutTone;
  buffer: string;
  bufferTone: ReadoutTone;
  source: string;
}

const EMPTY_READOUTS: DemoReadouts = {
  state: "—",
  stateTone: undefined,
  coyote: "—",
  coyoteTone: undefined,
  buffer: "—",
  bufferTone: undefined,
  source: "—",
};

interface DemoApi {
  reset: () => void;
  setCoyoteEnabled: (enabled: boolean) => void;
  setCoyoteMs: (value: number) => void;
  setBufferEnabled: (enabled: boolean) => void;
  setBufferMs: (value: number) => void;
}

function JumpForgivenessDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<DemoApi | null>(null);
  const [coyoteEnabled, setCoyoteEnabled] = useState(true);
  const [bufferEnabled, setBufferEnabled] = useState(true);
  const [coyoteMs, setCoyoteMs] = useState(DEFAULT_WINDOW * 1000);
  const [bufferMs, setBufferMs] = useState(DEFAULT_WINDOW * 1000);
  const [readouts, setReadouts] = useState<DemoReadouts>(EMPTY_READOUTS);

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    const keyboard = createKeyboard();
    const jump = new JumpForgiveness({
      coyoteSeconds: DEFAULT_WINDOW,
      bufferSeconds: DEFAULT_WINDOW,
    });

    const player: Rect = { x: START_X, y: START_Y, w: PLAYER_W, h: PLAYER_H };
    const lastGround = { x: player.x, y: player.y };
    let velocityX = 0;
    let velocityY = 0;
    let grounded = false;
    let facing = 1;
    let jumpWasDown = false;
    let lastJumpSource: JumpSource | null = null;
    let coyoteWindow = DEFAULT_WINDOW;
    let bufferWindow = DEFAULT_WINDOW;
    let reached = false;
    let elapsed = 0;

    function resetPlayer(): void {
      player.x = START_X;
      player.y = START_Y;
      velocityX = 0;
      velocityY = 0;
      grounded = false;
      jump.reset();
      jumpWasDown = keyboard.isDown(" ", "w", "arrowup");
      lastGround.x = player.x;
      lastGround.y = player.y;
      lastJumpSource = null;
      reached = false;
    }

    let coyoteActive = true;
    let bufferActive = true;
    let coyoteWindowMs = DEFAULT_WINDOW * 1000;
    let bufferWindowMs = DEFAULT_WINDOW * 1000;

    function updateWindows(): void {
      coyoteWindow = coyoteActive ? coyoteWindowMs / 1000 : 0;
      bufferWindow = bufferActive ? bufferWindowMs / 1000 : 0;
      jump.setWindows(coyoteWindow, bufferWindow);
    }

    function resolveHorizontal(dt: number): void {
      player.x = clamp(
        player.x + velocityX * dt,
        0,
        WORLD_W - player.w,
      );
    }

    function resolveVertical(dt: number): void {
      const previousBottom = player.y + player.h;
      player.y += velocityY * dt;
      grounded = false;

      // 浮空平台是单向的：上升时直接穿过，只有下落时才会接住玩家。
      if (velocityY <= 0) return;

      for (const solid of SOLIDS) {
        if (player.x + player.w <= solid.x || player.x >= solid.x + solid.w) {
          continue;
        }
        const nextBottom = player.y + player.h;
        if (previousBottom <= solid.y && nextBottom >= solid.y) {
          player.y = solid.y - player.h;
          velocityY = 0;
          grounded = true;
          break;
        }
      }
    }

    function update(dt: number): void {
      elapsed += dt;

      const left = keyboard.isDown("a", "arrowleft");
      const right = keyboard.isDown("d", "arrowright");
      const direction = Number(right) - Number(left);
      if (direction !== 0) facing = direction;
      velocityX = direction * MOVE_SPEED;

      const jumpDown = keyboard.isDown(" ", "w", "arrowup");
      if (jumpDown && !jumpWasDown) jump.press();
      jumpWasDown = jumpDown;

      velocityY = Math.min(velocityY + GRAVITY * dt, MAX_FALL);
      resolveHorizontal(dt);
      resolveVertical(dt);

      const decision = jump.update(dt, grounded);
      if (decision.jump) {
        velocityY = -JUMP_SPEED;
        grounded = false;
        lastJumpSource = decision.source;
      }

      if (grounded) {
        lastGround.x = player.x;
        lastGround.y = player.y;
      }

      if (!reached && aabbOverlap(player, GOAL)) reached = true;
      if (player.y > WORLD_H + 80) resetPlayer();
    }

    function drawPlatforms(ctx: CanvasRenderingContext2D): void {
      for (const solid of SOLIDS) {
        ctx.save();
        ctx.fillStyle = COLORS.platform;
        roundRectPath(ctx, solid.x, solid.y, solid.w, solid.h, 3);
        ctx.fill();
        ctx.strokeStyle = COLORS.platformTop;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(solid.x + 2, solid.y + 0.5);
        ctx.lineTo(solid.x + solid.w - 2, solid.y + 0.5);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawGoal(ctx: CanvasRenderingContext2D): void {
      const color = reached ? COLORS.goalReached : COLORS.goal;
      const pulse = 0.55 + Math.sin(elapsed * 4) * 0.2;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = color;
      ctx.fillRect(GOAL.x + GOAL.w / 2 - 1, 0, 2, GOAL.y);
      ctx.globalAlpha = 1;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(GOAL.x + GOAL.w / 2, GOAL.y);
      ctx.lineTo(GOAL.x + GOAL.w, GOAL.y + GOAL.h / 2);
      ctx.lineTo(GOAL.x + GOAL.w / 2, GOAL.y + GOAL.h);
      ctx.lineTo(GOAL.x, GOAL.y + GOAL.h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      drawLabel(ctx, reached ? "REACHED" : "GOAL", GOAL.x + GOAL.w / 2, GOAL.y - 10, {
        color,
        align: "center",
        font: "bold 9px ui-monospace, Consolas, monospace",
      });
    }

    function drawGhost(ctx: CanvasRenderingContext2D): void {
      if (grounded || coyoteWindow <= 0 || jump.coyoteRemaining <= 0) return;

      const alpha = jump.coyoteRemaining / coyoteWindow;
      ctx.save();
      ctx.globalAlpha = 0.18 + alpha * 0.32;
      ctx.strokeStyle = COLORS.coyote;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(
        lastGround.x,
        lastGround.y,
        player.w,
        player.h,
      );
      ctx.restore();

      drawLabel(ctx, "COYOTE", lastGround.x + player.w / 2, lastGround.y - 7, {
        color: COLORS.coyote,
        align: "center",
        font: "8px ui-monospace, Consolas, monospace",
      });
    }

    function drawBufferCue(ctx: CanvasRenderingContext2D): void {
      if (bufferWindow <= 0 || jump.bufferRemaining <= 0 || grounded) return;

      const alpha = jump.bufferRemaining / bufferWindow;
      const x = player.x + player.w / 2;
      const top = player.y - 12;
      ctx.save();
      ctx.globalAlpha = 0.3 + alpha * 0.55;
      ctx.strokeStyle = COLORS.buffer;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 5, top + 4);
      ctx.lineTo(x, top - 2);
      ctx.lineTo(x + 5, top + 4);
      ctx.stroke();
      ctx.restore();
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
      const { x, y, w, h } = player;

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h + 2, w * 0.45, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      const coyoteActive =
        !grounded && coyoteWindow > 0 && jump.coyoteRemaining > 0;
      if (coyoteActive) {
        ctx.globalAlpha = 0.2 + (jump.coyoteRemaining / coyoteWindow) * 0.45;
        ctx.strokeStyle = COLORS.coyote;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.shadowColor = COLORS.player;
      ctx.shadowBlur = grounded ? 15 : 7;
      ctx.fillStyle = COLORS.player;
      roundRectPath(ctx, x, y, w, h, 5);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = COLORS.playerEdge;
      ctx.lineWidth = 1.4;
      roundRectPath(ctx, x, y, w, h, 5);
      ctx.stroke();

      const eyeX = x + w * 0.5 + facing * 3;
      ctx.fillStyle = COLORS.playerInk;
      ctx.beginPath();
      ctx.arc(eyeX - 3, y + h * 0.34, 1.8, 0, Math.PI * 2);
      ctx.arc(eyeX + 3, y + h * 0.34, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawWindowBar(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      label: string,
      remaining: number,
      window: number,
      color: string,
    ): void {
      drawLabel(ctx, label, x, y, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        window > 0 ? `${Math.round(remaining * 1000)}ms` : "OFF",
        x + width,
        y,
        {
          color: window > 0 ? COLORS.muted : COLORS.dim,
          align: "right",
          font: "8px ui-monospace, Consolas, monospace",
        },
      );

      const barY = y + 5;
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(x, barY, width, 4);
      if (window > 0 && remaining > 0) {
        ctx.fillStyle = color;
        ctx.fillRect(x, barY, width * clamp(remaining / window, 0, 1), 4);
      }
      ctx.restore();
    }

    function drawHud(ctx: CanvasRenderingContext2D): void {
      const x = 12;
      const y = 12;
      const width = 286;
      const height = 94;

      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x, y, width, height, 7);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x, y, width, height, 7);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "JUMP FORGIVENESS", x + 12, y + 22, {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "A/D 或 ←→ 移动 · SPACE/W 跳跃", x + 12, y + 38, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      drawWindowBar(
        ctx,
        x + 12,
        y + 58,
        width - 24,
        "COYOTE",
        jump.coyoteRemaining,
        coyoteWindow,
        COLORS.coyote,
      );
      drawWindowBar(
        ctx,
        x + 12,
        y + 78,
        width - 24,
        "BUFFER",
        jump.bufferRemaining,
        bufferWindow,
        COLORS.buffer,
      );
    }

    function drawFrame(): void {
      const { ctx, width, height } = stage;
      clearStage(stage, COLORS.bg);

      const scale = Math.max(
        0.1,
        Math.min(width / WORLD_W, height / WORLD_H),
      );
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = (width - worldWidth) / 2;
      const worldY = (height - worldHeight) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);

      ctx.fillStyle = COLORS.floor;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      dotGrid(ctx, WORLD_W, WORLD_H, 40, COLORS.grid);
      drawPlatforms(ctx);
      drawGoal(ctx);
      drawGhost(ctx);
      drawBufferCue(ctx);
      drawPlayer(ctx);
      ctx.restore();

      drawHud(ctx);
    }

    function setCoyoteEnabledValue(enabled: boolean): void {
      coyoteActive = enabled;
      updateWindows();
      pushReadouts();
    }

    function setCoyoteMsValue(value: number): void {
      coyoteWindowMs = value;
      updateWindows();
      pushReadouts();
    }

    function setBufferEnabledValue(enabled: boolean): void {
      bufferActive = enabled;
      updateWindows();
      pushReadouts();
    }

    function setBufferMsValue(value: number): void {
      bufferWindowMs = value;
      updateWindows();
      pushReadouts();
    }

    function reset(): void {
      resetPlayer();
      drawFrame();
      pushReadouts();
    }

    function pushReadouts(): void {
      const state = reached ? "GOAL" : grounded ? "GROUND" : "AIR";
      const stateTone: ReadoutTone =
        reached || grounded ? "ok" : coyoteWindow <= 0 ? "alert" : undefined;
      setReadouts({
        state,
        stateTone,
        coyote: coyoteWindow > 0 ? `${Math.round(jump.coyoteRemaining * 1000)}ms` : "OFF",
        coyoteTone:
          coyoteWindow > 0 && jump.coyoteRemaining > 0 && !grounded ? "ok" : undefined,
        buffer: bufferWindow > 0 ? `${Math.round(jump.bufferRemaining * 1000)}ms` : "OFF",
        bufferTone: bufferWindow > 0 && jump.bufferRemaining > 0 ? "ok" : undefined,
        source: lastJumpSource === null ? "—" : lastJumpSource.toUpperCase(),
      });
    }

    apiRef.current = {
      reset,
      setCoyoteEnabled: setCoyoteEnabledValue,
      setCoyoteMs: setCoyoteMsValue,
      setBufferEnabled: setBufferEnabledValue,
      setBufferMs: setBufferMsValue,
    };

    const readoutClock = createReadoutClock(100);

    updateWindows();
    resetPlayer();
    drawFrame();
    pushReadouts();

    const stopLoop = startLoop((dt, now) => {
      update(dt);
      drawFrame();
      readoutClock(now, pushReadouts);
    });

    return () => {
      stopLoop();
      keyboard.destroy();
      stage.destroy();
      apiRef.current = null;
    };
  }, []);

  return (
    <div className="demo-card">
      <div className="demo-head">
        <span className="demo-title">实验 12 · 跳跃宽容</span>
        <span className="demo-eyebrow">Canvas · A/D move · Space jump</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <div className="window-control">
          <ToggleControl
            label="Coyote time"
            checked={coyoteEnabled}
            onChange={(value) => {
              setCoyoteEnabled(value);
              apiRef.current?.setCoyoteEnabled(value);
            }}
          />
          <RangeControl
            label="离地窗口"
            min={MIN_WINDOW_MS}
            max={MAX_WINDOW_MS}
            step={10}
            value={coyoteMs}
            format={(value) => `${value}ms`}
            onChange={(value) => {
              setCoyoteMs(value);
              apiRef.current?.setCoyoteMs(value);
            }}
          />
        </div>
        <div className="window-control">
          <ToggleControl
            label="Jump buffer"
            checked={bufferEnabled}
            onChange={(value) => {
              setBufferEnabled(value);
              apiRef.current?.setBufferEnabled(value);
            }}
          />
          <RangeControl
            label="落地窗口"
            min={MIN_WINDOW_MS}
            max={MAX_WINDOW_MS}
            step={10}
            value={bufferMs}
            format={(value) => `${value}ms`}
            onChange={(value) => {
              setBufferMs(value);
              apiRef.current?.setBufferMs(value);
            }}
          />
        </div>
        <Button onClick={() => apiRef.current?.reset()}>重新开始</Button>
      </div>
      <div className="demo-readouts">
        <Readout label="当前状态" value={<ToneValue text={readouts.state} tone={readouts.stateTone} />} />
        <Readout label="离地窗口" value={<ToneValue text={readouts.coyote} tone={readouts.coyoteTone} />} />
        <Readout label="落地缓冲" value={<ToneValue text={readouts.buffer} tone={readouts.bufferTone} />} />
        <Readout label="最近起跳" value={readouts.source} />
      </div>
      <p className="demo-hint">
        浮空平台是单向的：从下方可以穿过，只有下落时才会接住你。从平台边缘跑出去，
        在金色余晖消失前按跳，会补一次起跳；在落地前提前按跳，蓝色缓冲条会保留这次意图，
        落地时自动起跳。窗口越长越宽容，也越容易让玩家在看起来已经离开平台时仍能起跳；
        调参时要观察规则是否仍然可信。
      </p>
    </div>
  );
}

function ToneValue({ text, tone }: { text: string; tone?: "ok" | "alert" }) {
  return <span className={tone ? `readout-value is-${tone}` : "readout-value"}>{text}</span>;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const jumpForgivenessChapter: Chapter = {
  slug: "jump-forgiveness",
  number: "12",
  navTitle: "跳跃宽容",
  title: "跳跃宽容：给输入一个短暂窗口",
  subtitle:
    "用 coyote time 与 jump buffer 接住“差一点”的跳跃，让手感更宽容而不是更随便。",
  kicker: "第 12 章 · 游戏手感",
  summary:
    "在平台间跑跳，切换离地补跳与落地缓冲，观察两个计时器如何接住边缘输入。",
  source: {
    path: "chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/003_2D_Platformers.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/003_2D_Platformers.md",
  },
  Body: JumpForgivenessBody,
};
