/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 26 章：受击反馈。把 I-Frames、击退惯性衰减与天花板角落修正放进
 * 同一个平台跳跃小场景，观察“公平的受伤”和“不打断跳跃的擦角”。
 */
import { useEffect, useRef, useState } from "react";
import { aabbOverlap, type Rect } from "../core/collision";
import { createKeyboard } from "../core/input";
import {
  InvincibilityTimer,
  approach,
  correctCeilingCorner,
  dampVelocity,
} from "../core/hitFeedback";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dashedLine, dotGrid, drawArrow, drawLabel, roundRectPath } from "../core/draw";
import { Button, RangeControl, Readout, ToggleControl } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const GROUND_Y = 360;
const PLAYER_W = 22;
const PLAYER_H = 32;
const START_X = 104;
const MOVE_SPEED = 210;
const MOVE_ACCEL = 1500;
const MOVE_DECEL = 1900;
const JUMP_SPEED = 470;
const GRAVITY = 1500;
const MAX_FALL = 640;

const MAX_HP = 100;
const CONTACT_DAMAGE = 5;
const DEFAULT_IFRAME_MS = 900;
const MIN_IFRAME_MS = 100;
const MAX_IFRAME_MS = 2000;

const KNOCKBACK_X = 300;
const KNOCKBACK_Y = 300;
const HIT_STUN = 0.24;
const KNOCKBACK_DAMPING = 3.2;

const CORNER_NUDGE = 6;
const SPIKE: Rect = { x: 250, y: GROUND_Y - 14, w: 96, h: 14 };
const LEFT_CEILING: Rect = { x: 450, y: 244, w: 96, h: 18 };
const RIGHT_CEILING: Rect = { x: 606, y: 244, w: 96, h: 18 };
const CEILINGS: Rect[] = [LEFT_CEILING, RIGHT_CEILING];
const GAP_LEFT = LEFT_CEILING.x + LEFT_CEILING.w;
const GAP_RIGHT = RIGHT_CEILING.x;

const COLORS = {
  bg: "#080c11",
  floor: "#0b1118",
  grid: "rgba(255,255,255,0.035)",
  ground: "#17222d",
  groundTop: "#3a556b",
  player: "#5b9bd5",
  playerEdge: "#b9dcf7",
  playerInk: "#101820",
  spike: "#ef8a76",
  spikeDeep: "#7a2f25",
  ceiling: "#17222d",
  ceilingTop: "#3a556b",
  gold: "#f0c674",
  green: "#8fd3a3",
  panel: "rgba(8,12,17,0.86)",
  panelEdge: "rgba(255,255,255,0.12)",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
} as const;

const quiz = {
  question:
    "为什么接触型伤害通常需要 I-Frames，而不是“只要还在重叠就继续扣血”？",
  options: [
    { text: "因为碰撞检测每帧都会漏掉一次接触" },
    { text: "因为无敌帧会提高游戏的帧率" },
    {
      text: "它把连续接触变成有间隔的单次伤害，避免每帧结算并给玩家反应时间",
      correct: true,
    },
    { text: "因为击退必须依赖无敌帧才能生效" },
  ],
  hint:
    "原书用 5 点伤害 × 30–60fps 算过一秒的伤害量。再想想“持续重叠”会让伤害结算发生多少次。",
  explanation:
    "没有 I-Frames 时，5 点伤害会按帧重复：30fps 是 150/s，60fps 是 300/s，玩家来不及反应。无敌帧把一次接触变成一个有间隔的事件，并用闪烁等反馈告诉玩家“现在不会继续扣血”。",
};

export function HitFeedbackBody() {
  return (
    <>
      <section className="lesson-section">
      <p className="lead">
      第 12 章解决的是“差一点才按跳”，这一节处理“真的被撞上之后”。
      一次接触型伤害如果每帧都结算，玩家在反应过来之前就会被扣光生命；
      而跳起来擦到天花板边缘几像素，也不该直接判一次失败的跳跃。
      原书把这三件事放在同一节：<strong>I-Frames</strong> 给玩家反应时间，
      <strong>击退惯性</strong> 把冲量衰减成可追踪的运动，
      <strong>角落修正</strong> 把“差几像素”的擦碰变成一次轻微的位置修正。
      </p>
      <p>
      用 <code>A/D</code> 或方向键移动，<code>Space/W/↑</code> 跳跃。
      走进中段的尖刺，观察生命、无敌帧与击退读数；
      再点“演示擦角”，让角色贴着天花板左角起跳。
      </p>
      </section>

      <HitFeedbackDemo />

      <section className="lesson-section">
      <h2>I-Frames：把“每帧受伤”改成“每次接触一次”</h2>
      <p>
      原书算过一笔账：{CONTACT_DAMAGE} 点伤害 × 30–60fps = 每秒 150–300 点。
      100 点生命会在玩家平均约 1 秒的反应时间之前归零。只检查“是否还在重叠”
      也不够：玩家可以贴着 Boss 的碰撞箱停住，只吃一次伤害。
      </p>
      <div className="formula-grid">
      <div className="formula-card">
      <span className="formula-name">无 I-Frames</span>
      <code>5 dmg × 60 = 300 / s</code>
      <p>接触持续存在，伤害也持续结算。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">有 I-Frames</span>
      <code>5 dmg / 0.9s</code>
      <p>受击后进入无敌窗口，窗口内不再扣血。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">可见反馈</span>
      <code>alpha = blink(t)</code>
      <p>闪烁或半透明让“现在打不到我”成为可读状态。</p>
      </div>
      </div>
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>接触状态</th><th>结算结果</th><th>玩家的感受</th></tr>
      </thead>
      <tbody>
      <tr><td>无无敌帧，持续重叠</td><td>每帧 −5</td><td>还没来得及反应就倒下</td></tr>
      <tr><td>无敌窗口内继续重叠</td><td>0 伤害，角色闪烁</td><td>知道还有时间离开</td></tr>
      <tr><td>窗口结束，仍然重叠</td><td>再次 −5 并击退</td><td>规则可预期，可以重新决策</td></tr>
      </tbody>
      </table>
      </div>
      <CodeBlock title="iframes.ts" code={iframesCode} />
      </section>

      <section className="lesson-section">
      <h2>击退惯性：冲量负责“被打飞”，阻尼负责“还回控制权”</h2>
      <p>
      受击时给一个水平冲量和一个向上冲量，角色会先被推开、再恢复操作。
      原书的 inertia 示例用反向加速度逐帧吃掉速度；这里把受击冲量单独拆出来，
      用连续时间的指数阻尼衰减：每一帧乘以 <code>e<sup>−k·dt</sup></code>，
      所以结果不随帧率漂移。输入速度与击退速度分开保存，
      读数才能量出“击退还剩多少”，输入加速也不会把击退冲量立刻吃掉。
      </p>
      <div className="formula-grid">
      <div className="formula-card">
      <span className="formula-name">输入加速</span>
      <code>v ← v + a · dt</code>
      <p>没有输入时按减速度逼近 0，转向不会瞬间完成。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">击退阻尼</span>
      <code>v ← v · e<sup>−k·dt</sup></code>
      <p>k 越大，击退消失得越快；指数形式与步长无关。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">位置积分</span>
      <code>x ← x + v · dt</code>
      <p>冲量最终要落到位置上，玩家才看得到“被打飞”。</p>
      </div>
      </div>
      <p>
      代码里用 <code>moveVx + knockVx</code> 组成实际水平速度。受击后的短暂硬直
      会让输入先停一下；硬直结束，<code>approach</code> 再把输入速度拉回目标值。
      </p>
      </section>

      <section className="lesson-section">
      <h2>角落修正：擦到边缘时，把玩家推过去</h2>
      <p>
      角色上升时头顶只压进方块边缘几个像素，严格碰撞会直接清零垂直速度，
      玩家会觉得“明明能过去”。原书在上升且发生碰撞时检查两个边缘：
      如果只是浅擦，就水平推开并保留上升速度；重叠太深才正常撞头。
      </p>
      <div className="table-wrap">
      <table className="data-table">
      <thead>
      <tr><th>条件</th><th>处理</th></tr>
      </thead>
      <tbody>
      <tr><td>左边缘压进方块右边缘不到 {CORNER_NUDGE}px</td><td>向右推到方块外侧，保留上升速度</td></tr>
      <tr><td>右边缘压进方块左边缘不到 {CORNER_NUDGE}px</td><td>向左推到方块外侧，保留上升速度</td></tr>
      <tr><td>重叠更深</td><td>正常撞头，垂直速度清零</td></tr>
      </tbody>
      </table>
      </div>
      <CodeBlock title="corner-correction.ts" code={cornerCode} />
      <p>
      修正只发生在上升阶段，而且有上限；它不是穿墙，只是把“差几像素”的失败
      改成一次可解释的位置修正。把开关关掉，再用同样的“演示擦角”，
      就能看到撞头与推入缺口的差别。
      </p>
      </section>

      <section className="lesson-section">
      <h2>反馈要能被看见</h2>
      <p>
      原书特别提醒：I-Frames 必须让玩家知道自己处于无敌状态。这里的角色会闪烁，
      并画出剩余无敌时间的弧线；受击时生命条变色、伤害数字上浮；击退时画出方向箭头；
      擦角成功时在角落显示被推开的像素数。规则本身不变，反馈让规则变得可信。
      </p>
      <div className="callout">
      <p className="callout-title">公平性优先于难度</p>
      <p>
      无敌帧不是“送玩家一条命”，而是把不可反应的连续伤害变成可理解的事件；
      角落修正是承认碰撞盒比像素画粗。两者都在减少
      “我知道该怎么做，但游戏不让我做”的挫败感。
      </p>
      </div>
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

interface DemoApi {
  setIframesEnabled: (value: boolean) => void;
  setIframeMs: (value: number) => void;
  setCorner: (value: boolean) => void;
  setKnockback: (value: boolean) => void;
  startCornerTest: () => void;
  reset: () => void;
}

function HitFeedbackDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<DemoApi | null>(null);
  const [iframesOn, setIframesOn] = useState(true);
  const [iframeMs, setIframeMs] = useState(DEFAULT_IFRAME_MS);
  const [cornerOn, setCornerOn] = useState(true);
  const [knockbackOn, setKnockbackOn] = useState(true);
  const [readouts, setReadouts] = useState<Record<string, string>>({});

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    const keyboard = createKeyboard();
    const invincibility = new InvincibilityTimer(DEFAULT_IFRAME_MS / 1000);

    let iframesEnabled = true;
    let iframeMsValue = DEFAULT_IFRAME_MS;
    let cornerEnabled = true;
    let knockbackEnabled = true;

    const player: Rect = { x: START_X, y: GROUND_Y - PLAYER_H, w: PLAYER_W, h: PLAYER_H };
    let hp = MAX_HP;
    let elapsed = 0;
    let facing = 1;
    let jumpWasDown = false;
    let grounded = true;
    let moveVx = 0;
    let knockVx = 0;
    let velocityY = 0;
    let hitStun = 0;
    let downTimer = 0;

    let hitTimer = 0;
    const hitPoint = { x: 0, y: 0 };
    let nudgeTimer = 0;
    let nudgePx = 0;
    let nudgeDir = 1;
    const nudgePoint = { x: 0, y: 0 };
    let bonkTimer = 0;
    const bonkPoint = { x: 0, y: 0 };
    let lastEvent = "—";

    function resetScene(): void {
      hp = MAX_HP;
      player.x = START_X;
      player.y = GROUND_Y - PLAYER_H;
      moveVx = 0;
      knockVx = 0;
      velocityY = 0;
      grounded = true;
      facing = 1;
      hitStun = 0;
      downTimer = 0;
      jumpWasDown = keyboard.isDown(" ", "w", "arrowup");
      invincibility.reset();
      hitTimer = 0;
      nudgeTimer = 0;
      bonkTimer = 0;
      lastEvent = "—";
    }

    function startCornerTest(): void {
      if (downTimer > 0) resetScene();

      player.x = GAP_LEFT - 4;
      player.y = GROUND_Y - PLAYER_H;
      moveVx = 0;
      knockVx = 0;
      velocityY = -JUMP_SPEED;
      grounded = false;
      hitStun = 0;
      jumpWasDown = true;
      hitTimer = 0;
      nudgeTimer = 0;
      bonkTimer = 0;
      lastEvent = "—";
    }

    function updateIframeSetting(): void {
      const seconds = iframesEnabled ? iframeMsValue / 1000 : 0;
      invincibility.setDuration(seconds);
    }

    function update(dt: number): void {
      elapsed += dt;

      if (downTimer > 0) {
        downTimer = Math.max(0, downTimer - dt);
        if (downTimer === 0) resetScene();
      }

      const left = keyboard.isDown("a", "arrowleft");
      const right = keyboard.isDown("d", "arrowright");
      const direction = Number(right) - Number(left);
      if (direction !== 0) facing = direction;

      const jumpDown = keyboard.isDown(" ", "w", "arrowup");
      if (downTimer <= 0 && jumpDown && !jumpWasDown && grounded) {
        velocityY = -JUMP_SPEED;
        grounded = false;
      }
      jumpWasDown = jumpDown;

      if (hitStun > 0) {
        hitStun = Math.max(0, hitStun - dt);
        moveVx = approach(moveVx, 0, MOVE_DECEL * dt);
      } else if (downTimer <= 0) {
        const target = direction * MOVE_SPEED;
        const rate = direction !== 0 ? MOVE_ACCEL : MOVE_DECEL;
        moveVx = approach(moveVx, target, rate * dt);
      } else {
        moveVx = approach(moveVx, 0, MOVE_DECEL * dt);
      }

      knockVx = dampVelocity(knockVx, KNOCKBACK_DAMPING, dt);
      if (Math.abs(knockVx) < 2) knockVx = 0;

      const horizontalVelocity = moveVx + knockVx;
      player.x = clamp(
        player.x + horizontalVelocity * dt,
        0,
        WORLD_W - player.w,
      );

      velocityY = Math.min(velocityY + GRAVITY * dt, MAX_FALL);
      player.y += velocityY * dt;
      grounded = false;

      if (player.y + player.h >= GROUND_Y) {
        player.y = GROUND_Y - player.h;
        velocityY = 0;
        grounded = true;
      } else if (velocityY < 0) {
        for (const block of CEILINGS) {
          const beforeX = player.x;
          const result = correctCeilingCorner(
            player,
            block,
            velocityY,
            cornerEnabled ? CORNER_NUDGE : 0,
          );
          if (result.kind === "none") continue;

          player.x = result.x;
          player.y = result.y;
          velocityY = result.velocityY;

          if (result.kind === "bonk") {
            knockVx *= 0.35;
            lastEvent = "BONK";
            bonkTimer = 0.55;
            bonkPoint.x = player.x + player.w / 2;
            bonkPoint.y = result.y;
          } else {
            nudgePx = Math.abs(result.x - beforeX);
            nudgeDir = result.kind === "nudge-right" ? 1 : -1;
            nudgeTimer = 0.8;
            nudgePoint.x = result.kind === "nudge-right"
              ? block.x + block.w
              : block.x;
            nudgePoint.y = block.y + block.h;
            lastEvent = result.kind === "nudge-right" ? "NUDGE →" : "NUDGE ←";
          }
          break;
        }
      }

      invincibility.tick(dt);

      if (downTimer <= 0 && aabbOverlap(player, SPIKE)) {
        if (invincibility.tryHit()) {
          hp = Math.max(0, hp - CONTACT_DAMAGE);
          const pushDirection =
            player.x + player.w / 2 < SPIKE.x + SPIKE.w / 2 ? -1 : 1;
          if (knockbackEnabled) {
            moveVx = 0;
            knockVx = pushDirection * KNOCKBACK_X;
            velocityY = -KNOCKBACK_Y;
            grounded = false;
            hitStun = HIT_STUN;
          }
          hitTimer = 0.4;
          hitPoint.x = player.x + player.w / 2;
          hitPoint.y = player.y + player.h / 2;
          lastEvent = hp <= 0 ? "DOWN" : "HIT";
          if (hp <= 0) downTimer = 1.4;
        } else {
          lastEvent = "I-FRAME";
        }
      }

      hitTimer = Math.max(0, hitTimer - dt);
      nudgeTimer = Math.max(0, nudgeTimer - dt);
      bonkTimer = Math.max(0, bonkTimer - dt);
    }

    function drawGround(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      ctx.fillStyle = COLORS.ground;
      ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
      ctx.strokeStyle = COLORS.groundTop;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y + 0.5);
      ctx.lineTo(WORLD_W, GROUND_Y + 0.5);
      ctx.stroke();
      ctx.restore();
    }

    function drawCeilings(ctx: CanvasRenderingContext2D): void {
      for (const block of CEILINGS) {
        ctx.save();
        ctx.fillStyle = COLORS.ceiling;
        roundRectPath(ctx, block.x, block.y, block.w, block.h, 3);
        ctx.fill();
        ctx.strokeStyle = COLORS.ceilingTop;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(block.x + 2, block.y + 0.5);
        ctx.lineTo(block.x + block.w - 2, block.y + 0.5);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = 0.65;
      dashedLine(ctx, GAP_LEFT, LEFT_CEILING.y + LEFT_CEILING.h, GAP_LEFT, GROUND_Y, COLORS.gold, [4, 5]);
      dashedLine(ctx, GAP_RIGHT, RIGHT_CEILING.y + RIGHT_CEILING.h, GAP_RIGHT, GROUND_Y, COLORS.gold, [4, 5]);
      ctx.restore();

      drawLabel(ctx, "CORNER NUDGE", (GAP_LEFT + GAP_RIGHT) / 2, LEFT_CEILING.y - 9, {
        color: COLORS.gold,
        align: "center",
        font: "bold 9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "GAP", (GAP_LEFT + GAP_RIGHT) / 2, LEFT_CEILING.y + LEFT_CEILING.h + 14, {
        color: COLORS.dim,
        align: "center",
        font: "8px ui-monospace, Consolas, monospace",
      });
    }

    function drawSpikes(ctx: CanvasRenderingContext2D): void {
      const teeth = 8;
      const toothWidth = SPIKE.w / teeth;

      ctx.save();
      ctx.fillStyle = COLORS.spikeDeep;
      ctx.fillRect(SPIKE.x, SPIKE.y + SPIKE.h - 3, SPIKE.w, 3);
      ctx.fillStyle = COLORS.spike;
      for (let i = 0; i < teeth; i += 1) {
        const x = SPIKE.x + i * toothWidth;
        ctx.beginPath();
        ctx.moveTo(x, SPIKE.y + SPIKE.h);
        ctx.lineTo(x + toothWidth / 2, SPIKE.y);
        ctx.lineTo(x + toothWidth, SPIKE.y + SPIKE.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      drawLabel(ctx, "SPIKES · 持续接触", SPIKE.x + SPIKE.w / 2, GROUND_Y + 23, {
        color: COLORS.spike,
        align: "center",
        font: "bold 9px ui-monospace, Consolas, monospace",
      });
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
      const { x, y, w, h } = player;
      const blinking =
        invincibility.active && Math.floor(elapsed * 20) % 2 === 0;

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h + 2, w * 0.45, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = blinking ? 0.32 : 1;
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

      if (invincibility.active) {
        const ratio = invincibility.duration > 0
          ? invincibility.remaining / invincibility.duration
          : 0;
        ctx.save();
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h / 2, 23, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
        ctx.restore();
      }

      if (hitStun > 0) {
        const angle = Math.atan2(velocityY, knockVx);
        const centerX = x + w / 2;
        const centerY = y + h / 2;
        drawArrow(
          ctx,
          centerX,
          centerY,
          centerX + Math.cos(angle) * 34,
          centerY + Math.sin(angle) * 34,
          COLORS.gold,
          2,
          8,
        );
      }
    }

    function drawHitFeedback(ctx: CanvasRenderingContext2D): void {
      if (hitTimer > 0) {
        const alpha = hitTimer / 0.4;
        const radius = 9 + (1 - alpha) * 22;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = COLORS.spike;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hitPoint.x, hitPoint.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        drawLabel(ctx, `−${CONTACT_DAMAGE}`, hitPoint.x, hitPoint.y - 28 - (1 - alpha) * 8, {
          color: COLORS.spike,
          align: "center",
          font: "bold 12px ui-monospace, Consolas, monospace",
        });
      }

      if (nudgeTimer > 0) {
        const alpha = nudgeTimer / 0.8;
        ctx.save();
        ctx.globalAlpha = alpha;
        drawArrow(
          ctx,
          nudgePoint.x - nudgeDir * 16,
          nudgePoint.y + 24,
          nudgePoint.x + nudgeDir * 16,
          nudgePoint.y + 24,
          COLORS.gold,
          2,
          7,
        );
        ctx.restore();
        drawLabel(ctx, `NUDGE ${nudgeDir > 0 ? "+" : "−"}${Math.round(nudgePx)}px`, nudgePoint.x, nudgePoint.y - 8, {
          color: COLORS.gold,
          align: "center",
          font: "bold 8px ui-monospace, Consolas, monospace",
        });
      }

      if (bonkTimer > 0) {
        const alpha = bonkTimer / 0.55;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = COLORS.spike;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bonkPoint.x - 7, bonkPoint.y + 8);
        ctx.lineTo(bonkPoint.x + 7, bonkPoint.y + 22);
        ctx.moveTo(bonkPoint.x + 7, bonkPoint.y + 8);
        ctx.lineTo(bonkPoint.x - 7, bonkPoint.y + 22);
        ctx.stroke();
        ctx.restore();
        drawLabel(ctx, "BONK", bonkPoint.x, bonkPoint.y - 2, {
          color: COLORS.spike,
          align: "center",
          font: "bold 8px ui-monospace, Consolas, monospace",
        });
      }
    }

    function drawHud(ctx: CanvasRenderingContext2D): void {
      const x = 12;
      const y = 12;
      const width = 310;
      const height = 108;

      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x, y, width, height, 7);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x, y, width, height, 7);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "HIT FEEDBACK", x + 12, y + 22, {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "A/D 移动 · SPACE 跳跃 · 走进尖刺受击", x + 12, y + 38, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      const hpColor = hp > 60 ? COLORS.green : hp > 30 ? COLORS.gold : COLORS.spike;
      drawLabel(ctx, "HP", x + 12, y + 60, {
        color: COLORS.muted,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, `${hp} / ${MAX_HP}`, x + width - 12, y + 60, {
        color: hpColor,
        align: "right",
        font: "9px ui-monospace, Consolas, monospace",
      });
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(x + 12, y + 66, width - 24, 6);
      ctx.fillStyle = hpColor;
      ctx.fillRect(x + 12, y + 66, (width - 24) * (hp / MAX_HP), 6);
      ctx.restore();

      const iframeColor = invincibility.active ? COLORS.gold : COLORS.dim;
      drawLabel(ctx, "I-FRAMES", x + 12, y + 88, {
        color: COLORS.muted,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        invincibility.duration > 0
          ? invincibility.active
            ? `${Math.round(invincibility.remaining * 1000)}ms`
            : "READY"
          : "OFF",
        x + width - 12,
        y + 88,
        {
          color: iframeColor,
          align: "right",
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(x + 12, y + 94, width - 24, 5);
      if (invincibility.active && invincibility.duration > 0) {
        ctx.fillStyle = COLORS.gold;
        ctx.fillRect(
          x + 12,
          y + 94,
          (width - 24) * (invincibility.remaining / invincibility.duration),
          5,
        );
      }
      ctx.restore();
    }

    function drawDownOverlay(ctx: CanvasRenderingContext2D): void {
      if (downTimer <= 0) return;

      ctx.save();
      ctx.fillStyle = "rgba(8,12,17,0.6)";
      ctx.fillRect(0, 0, stage.width, stage.height);
      drawLabel(ctx, "DOWN", stage.width / 2, stage.height / 2 - 4, {
        color: COLORS.spike,
        align: "center",
        font: "bold 24px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "生命归零 · 即将回到起点", stage.width / 2, stage.height / 2 + 18, {
        color: COLORS.muted,
        align: "center",
        font: "9px ui-monospace, Consolas, monospace",
      });
      ctx.restore();
    }

    function drawFrame(): void {
      const { ctx, width, height } = stage;
      clearStage(stage, COLORS.bg);

      const scale = Math.max(0.1, Math.min(width / WORLD_W, height / WORLD_H));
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

      drawGround(ctx);
      drawCeilings(ctx);
      drawSpikes(ctx);
      drawPlayer(ctx);
      drawHitFeedback(ctx);
      ctx.restore();

      drawHud(ctx);
      drawDownOverlay(ctx);
    }

    const setIframesEnabledValue = (value: boolean) => {
      iframesEnabled = value;
      updateIframeSetting();
    };
    const setIframeMsValue = (value: number) => {
      iframeMsValue = value;
      updateIframeSetting();
    };
    const setCornerValue = (value: boolean) => {
      cornerEnabled = value;
    };
    const setKnockbackValue = (value: boolean) => {
      knockbackEnabled = value;
    };

    apiRef.current = {
      setIframesEnabled: setIframesEnabledValue,
      setIframeMs: setIframeMsValue,
      setCorner: setCornerValue,
      setKnockback: setKnockbackValue,
      startCornerTest,
      reset: resetScene,
    };

    function updateReadouts(): void {
      setReadouts({
        hp: `${hp} / ${MAX_HP}`,
        iframe:
          invincibility.duration > 0
            ? invincibility.active
              ? `${Math.round(invincibility.remaining * 1000)}ms`
              : "READY"
            : "OFF",
        knock:
          Math.abs(knockVx) >= 2 ? `${Math.round(Math.abs(knockVx))} px/s` : "—",
        event: lastEvent,
      });
    }

    updateIframeSetting();
    resetScene();
    drawFrame();
    updateReadouts();

    const readoutClock = createReadoutClock(100);
    const stopLoop = startLoop((dt, now) => {
      update(dt);
      drawFrame();
      readoutClock(now, updateReadouts);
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
        <span className="demo-title">实验 26 · 受击反馈</span>
        <span className="demo-eyebrow">Canvas · i-frames / inertia / corner nudge</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <div className="window-control">
          <ToggleControl
            label="无敌帧"
            checked={iframesOn}
            onChange={(value) => {
              setIframesOn(value);
              apiRef.current?.setIframesEnabled(value);
            }}
          />
          <RangeControl
            label="无敌时长"
            min={MIN_IFRAME_MS}
            max={MAX_IFRAME_MS}
            step={50}
            value={iframeMs}
            format={(value) => `${value}ms`}
            onChange={(value) => {
              setIframeMs(value);
              apiRef.current?.setIframeMs(value);
            }}
          />
        </div>
        <ToggleControl
          label="角落修正"
          checked={cornerOn}
          onChange={(value) => {
            setCornerOn(value);
            apiRef.current?.setCorner(value);
          }}
        />
        <ToggleControl
          label="击退"
          checked={knockbackOn}
          onChange={(value) => {
            setKnockbackOn(value);
            apiRef.current?.setKnockback(value);
          }}
        />
        <Button onClick={() => apiRef.current?.startCornerTest()}>演示擦角</Button>
        <Button onClick={() => apiRef.current?.reset()}>重置</Button>
      </div>
      <div className="demo-readouts">
        <Readout label="生命" value={readouts.hp ?? "—"} />
        <Readout label="无敌帧" value={readouts.iframe ?? "—"} />
        <Readout label="击退速度" value={readouts.knock ?? "—"} />
        <Readout label="最近事件" value={readouts.event ?? "—"} />
      </div>
      <p className="demo-hint">
        尖刺是持续接触：同时关掉击退和无敌帧，站在尖刺里会看到生命按帧下降；
        只开无敌帧，同一段接触每个窗口只扣一次血。打开击退，再看冲量如何被阻尼吃掉。
        擦角测试会把角色放到天花板左角下方起跳：修正关闭时撞头，
        开启时最多水平推 {CORNER_NUDGE}px 进入缺口。
        闪烁、伤害数字、击退箭头和角落的像素数都不是装饰，它们让规则变得可读。
      </p>
    </div>
  );
}

const iframesCode = `const INVINCIBILITY = 0.9; // seconds
let invincibleFor = 0;

function update(dt: number): void {
  if (invincibleFor > 0) {
    invincibleFor = Math.max(0, invincibleFor - dt);
    return; // 接触仍在，但不再结算伤害
  }

  if (touchingHazard) {
    hp -= 5;
    invincibleFor = INVINCIBILITY;
    knockback();
  }
}`;

const cornerCode = `function correctCorner(player: Rect, block: Rect): void {
  if (player.vy >= 0) return;
  if (!overlap(player, block)) return;

  if (player.x > block.x + block.w - 6) {
    player.x = block.x + block.w; // 向右推
  } else if (player.x + player.w < block.x + 6) {
    player.x = block.x - player.w; // 向左推
  } else {
    player.y = block.y + block.h; // 正常撞头
    player.vy = 0;
  }
}`;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const hitFeedbackChapter: Chapter = {
  slug: "hit-feedback",
  number: "26",
  navTitle: "受击反馈",
  title: "受击反馈：无敌帧、击退惯性与角落修正",
  subtitle:
    "让一次受伤既公平又可读，也让擦到边缘的跳跃不会被一像素的碰撞判死。",
  kicker: "第 26 章 · 游戏手感",
  summary:
    "在平台间跑跳，触发尖刺伤害与击退惯性，用角落修正把擦边的跳跃送进缺口。",
  source: {
    path: "chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md",
  },
  Body: HitFeedbackBody,
};

