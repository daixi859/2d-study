/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 18 章：连续碰撞。单步 AABB 只检查帧末快照，高速子弹会整帧跳过薄墙；
 * 扫掠 AABB 把相邻采样之间的位移看成线段，用 slab 判定求接触时间。
 */
import {
  aabbIntersection,
  aabbOverlap,
} from "../core/collision";
import { sweptAABB, type AABB } from "../core/swept";
import type { Vec2 } from "../core/vec2";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import {
  button,
  rangeControl,
  readout,
  segmentedControl,
} from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const ARENA = { x: 24, y: 52, width: 672, height: 296 };
const WALL_X = 420;
const WALL_Y = 100;
const WALL_H = 224;
const BULLET_W = 10;
const BULLET_H = 10;
const START_X = 60;
const DEFAULT_START_Y = 200;
const FIXED_STEP = 1 / 60;
const DEFAULT_SPEED = 1600;
const DEFAULT_THICKNESS = 6;
const MIN_SPEED = 400;
const MAX_SPEED = 3200;
const MIN_THICKNESS = 2;
const MAX_THICKNESS = 24;

type DetectionMode = "discrete" | "swept";
type ShotStatus = "ready" | "flying" | "hit" | "tunnel" | "missed";

const STATUS_LABELS: Record<ShotStatus, string> = {
  ready: "READY",
  flying: "FLYING",
  hit: "HIT",
  tunnel: "TUNNEL",
  missed: "MISSED",
};

const COLORS = {
  bg: "#050b0f",
  arena: "rgba(7,15,20,0.8)",
  arenaEdge: "rgba(240,198,116,0.2)",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  green: "#8fd3a3",
  accent: "#e07a5f",
  wall: "#233441",
  wallEdge: "#5f7d92",
  wallSeam: "rgba(255,255,255,0.08)",
  prev: "rgba(125,155,176,0.8)",
  trajectory: "rgba(240,198,116,0.42)",
  sample: "rgba(240,198,116,0.38)",
} as const;

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      第 03 章的 AABB 回答的是“现在重叠了吗”，而游戏每帧只在一个时间点问一次。
      当子弹足够快、墙足够薄时，帧末位置可能已经整段越过墙，前后两个快照都不重叠，
      这一帧就被漏掉了。原书把这种现象叫作 <strong>bullet through paper</strong>，
      也叫隧穿（tunneling）。
    </p>
    <p>
      下面的实验把一次射击拆成固定步长的若干帧。先用默认参数发射，看单步 AABB
      如何让子弹出现在墙的另一侧；再切到扫掠 AABB，用同一组速度与墙厚，
      观察它如何在 0..1 之间找到接触时间与墙面接触点。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 18 · 子弹与薄墙</span>
      <span class="demo-eyebrow">Canvas · fixed step · slab sweep</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      每个圆点是固定步长下的一个位置采样。单步模式只在帧末检查重叠，默认参数下
      子弹会从墙的一侧直接跳到另一侧；扫掠模式把相邻采样之间的整段位移交给 slab 判定，
      同样高速也会停在墙面。单步模式只回答“帧末是否重叠”，所以接触时间与接触点显示为
      <code>—</code>；切到扫掠并命中后才有这两个读数。点击画布可选择发射高度；
      模式、速度或墙厚改变后需要重新发射。
    </p>
  </div>

  <section class="lesson-section">
    <h2>隧穿：快照之间的空隙</h2>
    <p>
      原书把逐帧检测称为 time-stepping technique：每个循环“拍一张快照”，只分析当前位置。
      它便宜、直接，但检测不到快照之间的运动。设一帧位移为 <code>d</code>，
      墙厚为 <code>t</code>，子弹在运动方向上的长度为 <code>s</code>；
      当 <code>d &gt; t + s</code> 时，帧末位置就可能完整地越过墙。
      本实验默认一帧移动约 26.7px，而墙只有 6px、子弹 10px，因此很容易复现。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>检测方式</th><th>检查的时间点</th><th>高速小物体</th><th>额外得到</th></tr>
        </thead>
        <tbody>
          <tr><td>单步 AABB</td><td>帧末的一个快照</td><td>可能漏掉整段穿越</td><td>一个布尔值</td></tr>
          <tr><td>扫掠 AABB</td><td>整段位移 <code>[0, 1]</code></td><td>能找到最早接触</td><td>接触时间、接触点、法线</td></tr>
          <tr><td>Speculative contacts</td><td>预测接触并交给约束求解</td><td>需要更多物理信息</td><td>接触约束与求解器配合</td></tr>
        </tbody>
      </table>
    </div>
    <div data-code-frame></div>
    <p>
      两种方式使用同一个固定步长与同一段位移，差别只在“检查帧末”还是“检查整段”。
      这也解释了为什么默认参数下切到扫掠模式后，子弹不再出现在墙后：
      它不是在更晚的帧才被检测到，而是在这一帧内部的 <code>t</code> 处就被拦住了。
    </p>
  </section>

  <section class="lesson-section">
    <h2>把位移当成线段</h2>
    <p>
      扫掠 AABB 不移动障碍，而是把移动盒沿运动方向的尺寸“加”到障碍上，
      再让移动盒的中心沿位移走一条线段。沿 x 轴，移动投影是
      <code>[minX, maxX]</code>，墙的投影是 <code>[solidMin, solidMax]</code>。
      如果 <code>dx &gt; 0</code>，进入时间是
      <code>(solidMin − maxX) / dx</code>，离开时间是
      <code>(solidMax − minX) / dx</code>；<code>dx &lt; 0</code> 时两个式子对调。
    </p>
    <p>
      两条轴都进入才算真正碰撞：所以取两个进入时间里较晚的那个，
      和两个离开时间里较早的那个。若 <code>entry ≤ exit</code> 且
      <code>entry</code> 落在 <code>[0, 1]</code> 内，这段位移中就发生过接触。
      这就是 slab / ray 判定的核心。
    </p>
    <div data-code-swept></div>
    <ul>
      <li>起点已经重叠：直接返回 <code>hit = true</code>、<code>time = 0</code>。</li>
      <li>路径完全没碰到：<code>hit = false</code>、<code>time = 1</code>。</li>
      <li>起点已经在墙后并继续远离：沿轴的进入/离开时间都为负，返回未命中。</li>
      <li>零速度：未重叠时不命中；已重叠时按“起点重叠”处理。</li>
    </ul>
    <div class="callout">
      <p class="callout-title">只对需要的物体开启</p>
      <p>
        原书提醒：ray casting、speculative contacts 这类方案可能很贵，
        应该只对快速移动、真正需要的物体启用。慢速角色和厚平台继续用单步 AABB 就够了；
        把所有物体都升级成连续检测，通常只是浪费预算。
      </p>
    </div>
    <p>
      本实验只做到“发现接触并停在接触点”，没有继续处理反弹、穿透深度、摩擦或多接触。
      它展示的是检测层的修复，不是一套完整物理引擎。旋转形状、圆形扫掠与 CCD 的求解器集成，
      都需要在各自的表示上重新推导。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const frameCode = `// 同一个固定步长，只改变“检查什么”
const dx = speed * dt;

// 单步：只把帧末位置拿去和墙比较
bullet.x += dx;
if (aabbOverlap(bullet, wall)) {
  stopBullet();
} else if (
  previous.x + previous.w <= wall.x &&   // 帧初还在墙左侧
  bullet.x >= wall.x + wall.w            // 帧末已到墙右侧
) {
  markTunneling();                       // 整段穿越被跳过
}

// 扫掠：把从 previous 到帧末的整段位移交给 slab 判定
const sweep = sweptAABB(previous, wall, dx, 0);
if (sweep.hit) {
  bullet.x = previous.x + dx * sweep.time;  // 停在接触瞬间
  spawnImpact(sweep.contact);               // 墙面接触点
  bounceWithNormal(sweep.normal);           // 响应阶段的起点
} else {
  bullet.x += dx;
}`;

const sweptCode = `interface AABB { x: number; y: number; w: number; h: number }

interface SweptResult {
  hit: boolean;
  time: number;                        // 接触发生在位移的 0..1 处
  contact: { x: number; y: number };
  normal: { x: number; y: number };
}

// 单轴 slab：求移动区间与静止区间相交的 [entry, exit]
function slab(min: number, max: number, solidMin: number,
              solidMax: number, delta: number) {
  if (delta === 0) {
    if (max <= solidMin || min >= solidMax) return null;
    return { entry: -Infinity, exit: Infinity };
  }
  return delta > 0
    ? { entry: (solidMin - max) / delta,
        exit: (solidMax - min) / delta }
    : { entry: (solidMax - min) / delta,
        exit: (solidMin - max) / delta };
}

export function sweptAABB(moving: AABB, solid: AABB,
                          dx: number, dy: number): SweptResult {
  if (aabbOverlap(moving, solid)) {
    return { hit: true, time: 0, contact: centerOf(moving),
             normal: { x: 0, y: 0 } };
  }

  const x = slab(moving.x, moving.x + moving.w,
                 solid.x, solid.x + solid.w, dx);
  const y = slab(moving.y, moving.y + moving.h,
                 solid.y, solid.y + solid.h, dy);
  if (!x || !y) return miss(moving, dx, dy);

  // 进入时间取两轴较晚者，离开时间取较早者
  const entry = Math.max(x.entry, y.entry);
  const exit = Math.min(x.exit, y.exit);
  if (entry > exit || entry > 1 || exit < 0) return miss(moving, dx, dy);
  // 起点已经在障碍后方并继续远离：只在 t=0 相切，不算新的碰撞
  if (exit <= 0 && entry < 0) return miss(moving, dx, dy);

  const time = Math.max(0, entry);
  const normal = x.entry >= y.entry
    ? { x: dx > 0 ? -1 : 1, y: 0 }
    : { x: 0, y: dy > 0 ? -1 : 1 };
  const cx = moving.x + moving.w / 2 + dx * time;
  const cy = moving.y + moving.h / 2 + dy * time;

  return {
    hit: true,
    time,
    contact: normal.x !== 0
      ? { x: normal.x < 0 ? solid.x : solid.x + solid.w,
          y: clamp(cy, solid.y, solid.y + solid.h) }
      : { x: clamp(cx, solid.x, solid.x + solid.w),
          y: normal.y < 0 ? solid.y : solid.y + solid.h },
    normal,
  };
}
// miss() 返回 hit:false、time:1；aabbOverlap、clamp、centerOf 见前几章`;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function makeBullet(launchY: number): AABB {
  return { x: START_X, y: launchY, w: BULLET_W, h: BULLET_H };
}

function bulletCenter(rect: AABB): Vec2 {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

function wallRect(thickness: number): AABB {
  return { x: WALL_X, y: WALL_Y, w: thickness, h: WALL_H };
}

export const continuousCollisionChapter: Chapter = {
  slug: "continuous-collision",
  number: "18",
  navTitle: "连续碰撞",
  title: "连续碰撞：高速物体为什么会穿墙",
  subtitle:
    "同一颗高速子弹，对比帧末快照与扫掠 AABB，读懂隧穿与接触时间。",
  kicker: "第 18 章 · 碰撞可靠性",
  summary:
    "发射一颗高速子弹，观察单步 AABB 的隧穿与扫掠 AABB 的接触时间、接触点。",
  source: {
    path: "chapters/004_GameDev_Basics/002_CollisionDetection/006_Issues.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/006_Issues.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.setAttribute(
      "aria-label",
      "连续碰撞演示：高速子弹穿过薄墙，对比单步 AABB 与扫掠 AABB",
    );
    stage.canvas.style.cursor = "crosshair";

    let mode: DetectionMode = "discrete";
    let speed = DEFAULT_SPEED;
    let thickness = DEFAULT_THICKNESS;
    let launchY = DEFAULT_START_Y;

    let bullet = makeBullet(launchY);
    let previous: AABB = { ...bullet };
    let status: ShotStatus = "ready";
    let samples: Vec2[] = [bulletCenter(bullet)];
    let contactTime: number | null = null;
    let contactPoint: Vec2 | null = null;
    let flying = false;
    let accumulator = 0;
    let view = { scale: 1, x: 0, y: 0 };

    const resultReadout = readout("检测结果");
    const timeReadout = readout("接触时间 t");
    const contactReadout = readout("接触点");
    const stepReadout = readout("每帧位移");
    readoutsHost.append(
      resultReadout.root,
      timeReadout.root,
      contactReadout.root,
      stepReadout.root,
    );

    function updateReadouts(): void {
      resultReadout.value.textContent = STATUS_LABELS[status];
      resultReadout.value.classList.toggle(
        "is-alert",
        status === "tunnel" || status === "missed",
      );
      resultReadout.value.classList.toggle("is-ok", status === "hit");

      timeReadout.value.textContent =
        contactTime === null ? "—" : contactTime.toFixed(3);
      timeReadout.value.classList.toggle("is-ok", contactTime !== null);

      contactReadout.value.textContent = contactPoint
        ? `(${contactPoint.x.toFixed(0)}, ${contactPoint.y.toFixed(0)})`
        : "—";
      contactReadout.value.classList.toggle("is-ok", contactPoint !== null);

      stepReadout.value.textContent = `${(speed * FIXED_STEP).toFixed(1)} px`;
    }

    const modeControl = segmentedControl<DetectionMode>(
      "检测方式",
      [
        { value: "discrete", label: "单步 AABB" },
        { value: "swept", label: "扫掠 AABB" },
      ],
      (next) => {
        mode = next;
        resetShot();
      },
    );

    const speedControl = rangeControl({
      label: "速度",
      min: MIN_SPEED,
      max: MAX_SPEED,
      step: 100,
      value: DEFAULT_SPEED,
      format: (value) => `${value} px/s`,
    });
    const thicknessControl = rangeControl({
      label: "墙厚",
      min: MIN_THICKNESS,
      max: MAX_THICKNESS,
      step: 1,
      value: DEFAULT_THICKNESS,
      format: (value) => `${value} px`,
    });
    const fireButton = button("发射");
    const resetButton = button("重置");

    speedControl.input.addEventListener("input", () => {
      speed = Number(speedControl.input.value);
      resetShot();
    });
    thicknessControl.input.addEventListener("input", () => {
      thickness = Number(thicknessControl.input.value);
      resetShot();
    });
    fireButton.addEventListener("click", fireShot);
    resetButton.addEventListener("click", () => {
      launchY = DEFAULT_START_Y;
      resetShot();
    });

    controlsHost.append(
      modeControl,
      speedControl.root,
      thicknessControl.root,
      fireButton,
      resetButton,
    );

    function resetShot(): void {
      bullet = makeBullet(launchY);
      previous = { ...bullet };
      samples = [bulletCenter(bullet)];
      contactTime = null;
      contactPoint = null;
      accumulator = 0;
      flying = false;
      status = "ready";
      updateReadouts();
      drawFrame();
    }

    function fireShot(): void {
      bullet = makeBullet(launchY);
      previous = { ...bullet };
      samples = [bulletCenter(bullet)];
      contactTime = null;
      contactPoint = null;
      accumulator = 0;
      flying = true;
      status = "flying";
      updateReadouts();
      drawFrame();
    }

    function simulateStep(dt: number): void {
      if (!flying) return;

      previous = { ...bullet };
      const wall = wallRect(thickness);
      const dx = speed * dt;

      if (mode === "discrete") {
        bullet = { ...bullet, x: bullet.x + dx };
        samples.push(bulletCenter(bullet));

        // 只检查帧末快照：landing 在墙里才算命中。
        if (aabbOverlap(bullet, wall)) {
          status = "hit";
          flying = false;
          updateReadouts();
          return;
        }

        // 帧初在墙左、帧末在墙右：整段位移跨过了墙，快照却没有重叠。
        if (
          previous.x + previous.w <= wall.x &&
          bullet.x >= wall.x + wall.w
        ) {
          status = "tunnel";
          flying = false;
          updateReadouts();
          return;
        }
      } else {
        const sweep = sweptAABB(previous, wall, dx, 0);
        if (sweep.hit) {
          bullet = { ...previous, x: previous.x + dx * sweep.time };
          samples.push(bulletCenter(bullet));
          contactTime = sweep.time;
          contactPoint = sweep.contact;
          status = "hit";
          flying = false;
          updateReadouts();
          return;
        }

        bullet = { ...bullet, x: bullet.x + dx };
        samples.push(bulletCenter(bullet));
      }

      if (bullet.x > ARENA.x + ARENA.width) {
        status = "missed";
        flying = false;
        updateReadouts();
      }
    }

    function onPointerDown(event: PointerEvent): void {
      if (event.button !== 0) return;
      const point = pointerToStage(stage, event);
      const world = {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
      if (
        world.x < ARENA.x ||
        world.x > ARENA.x + ARENA.width ||
        world.y < ARENA.y ||
        world.y > ARENA.y + ARENA.height
      ) {
        return;
      }

      launchY = clamp(
        world.y - BULLET_H / 2,
        WALL_Y + 6,
        WALL_Y + WALL_H - BULLET_H - 6,
      );
      fireShot();
      event.preventDefault();
    }

    stage.canvas.addEventListener("pointerdown", onPointerDown);

    function drawPill(
      ctx: CanvasRenderingContext2D,
      text: string,
      x: number,
      y: number,
      align: "left" | "right",
      color: string,
    ): void {
      const font = "8px ui-monospace, Consolas, monospace";
      ctx.save();
      ctx.font = font;
      const padding = 7;
      const height = 17;
      const width = Math.ceil(ctx.measureText(text).width) + padding * 2;
      const left = align === "right" ? x - width : x;
      ctx.fillStyle = "rgba(5,10,13,0.86)";
      roundRectPath(ctx, left, y, width, height, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
      drawLabel(ctx, text, left + padding, y + height / 2 + 0.5, {
        color,
        font,
        baseline: "middle",
      });
      ctx.restore();
    }

    function drawWall(ctx: CanvasRenderingContext2D): void {
      const wall = wallRect(thickness);
      ctx.save();
      ctx.fillStyle = COLORS.wall;
      roundRectPath(ctx, wall.x, wall.y, wall.w, wall.h, 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.wallEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, wall.x, wall.y, wall.w, wall.h, 2);
      ctx.stroke();

      if (wall.w >= 8) {
        ctx.strokeStyle = COLORS.wallSeam;
        ctx.beginPath();
        for (let y = wall.y + 22; y < wall.y + wall.h - 6; y += 28) {
          ctx.moveTo(wall.x + 2, y + 0.5);
          ctx.lineTo(wall.x + wall.w - 2, y + 0.5);
        }
        ctx.stroke();
      }
      ctx.restore();

      drawLabel(ctx, `WALL ${thickness}px`, wall.x + wall.w / 2, wall.y - 9, {
        color: COLORS.muted,
        font: "8px ui-monospace, Consolas, monospace",
        align: "center",
      });
    }

    function drawTrajectory(ctx: CanvasRenderingContext2D): void {
      const start = { x: START_X + BULLET_W / 2, y: launchY + BULLET_H / 2 };
      const end = bulletCenter(bullet);

      ctx.save();
      ctx.strokeStyle =
        status === "tunnel" ? "rgba(224,122,95,0.65)" : COLORS.trajectory;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = "rgba(240,198,116,0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(start.x, start.y, 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = COLORS.sample;
      for (const sample of samples) {
        ctx.beginPath();
        ctx.arc(sample.x, sample.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawPreviousGhost(ctx: CanvasRenderingContext2D): void {
      if (status === "ready") return;

      ctx.save();
      ctx.strokeStyle = COLORS.prev;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.strokeRect(
        previous.x + 0.5,
        previous.y + 0.5,
        Math.max(1, previous.w - 1),
        Math.max(1, previous.h - 1),
      );
      ctx.restore();

      drawLabel(
        ctx,
        "PREV",
        previous.x + previous.w / 2,
        previous.y - 6,
        {
          color: COLORS.prev,
          font: "8px ui-monospace, Consolas, monospace",
          align: "center",
        },
      );
    }

    function drawBullet(ctx: CanvasRenderingContext2D): void {
      const color =
        status === "hit"
          ? COLORS.green
          : status === "tunnel"
            ? COLORS.accent
            : status === "missed"
              ? COLORS.muted
              : COLORS.gold;

      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = status === "hit" ? 14 : 8;
      ctx.fillStyle = color;
      roundRectPath(ctx, bullet.x, bullet.y, bullet.w, bullet.h, 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, bullet.x, bullet.y, bullet.w, bullet.h, 2);
      ctx.stroke();
      ctx.restore();

      drawLabel(
        ctx,
        "CUR",
        bullet.x + bullet.w / 2,
        bullet.y + bullet.h + 12,
        {
          color,
          font: "8px ui-monospace, Consolas, monospace",
          align: "center",
        },
      );
    }

    function drawDiscreteFailure(ctx: CanvasRenderingContext2D): void {
      if (mode !== "discrete") return;
      const wall = wallRect(thickness);

      if (status === "hit") {
        const overlap = aabbIntersection(bullet, wall);
        if (!overlap) return;
        ctx.save();
        ctx.fillStyle = "rgba(224,122,95,0.28)";
        ctx.fillRect(overlap.x, overlap.y, overlap.w, overlap.h);
        ctx.strokeStyle = COLORS.accent;
        ctx.lineWidth = 1;
        ctx.strokeRect(
          overlap.x + 0.5,
          overlap.y + 0.5,
          Math.max(1, overlap.w - 1),
          Math.max(1, overlap.h - 1),
        );
        ctx.restore();
        drawLabel(
          ctx,
          "OVERLAP",
          overlap.x + overlap.w / 2,
          overlap.y + overlap.h + 12,
          {
            color: COLORS.accent,
            font: "bold 8px ui-monospace, Consolas, monospace",
            align: "center",
          },
        );
      } else if (status === "tunnel") {
        const cx = wall.x + wall.w / 2;
        const cy = bullet.y + bullet.h / 2;
        ctx.save();
        ctx.strokeStyle = COLORS.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 7);
        ctx.lineTo(cx + 7, cy + 7);
        ctx.moveTo(cx + 7, cy - 7);
        ctx.lineTo(cx - 7, cy + 7);
        ctx.stroke();
        ctx.restore();
        drawLabel(ctx, "TUNNEL", cx, cy - 15, {
          color: COLORS.accent,
          font: "bold 9px ui-monospace, Consolas, monospace",
          align: "center",
        });
      }
    }

    function drawContactMarker(ctx: CanvasRenderingContext2D): void {
      if (status !== "hit" || !contactPoint || contactTime === null) return;

      const { x, y } = contactPoint;
      ctx.save();
      ctx.strokeStyle = COLORS.green;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.lineTo(x + 12, y);
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x, y + 12);
      ctx.stroke();
      ctx.fillStyle = COLORS.green;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawLabel(ctx, `t = ${contactTime.toFixed(3)}`, x + 12, y - 12, {
        color: COLORS.green,
        font: "bold 9px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        `CONTACT (${x.toFixed(0)}, ${y.toFixed(0)})`,
        x + 12,
        y + 4,
        {
          color: COLORS.green,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawWorld(ctx: CanvasRenderingContext2D): void {
      const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      background.addColorStop(0, "#07121a");
      background.addColorStop(1, COLORS.bg);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      dotGrid(ctx, WORLD_W, WORLD_H, 24, "rgba(255,255,255,0.035)");

      drawLabel(ctx, "CONTINUOUS COLLISION", 24, 20, {
        color: COLORS.gold,
        font: "10px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "TIME-STEP SNAPSHOT vs SWEPT AABB", 24, 36, {
        color: COLORS.muted,
        font: "9px ui-monospace, Consolas, monospace",
      });

      ctx.save();
      ctx.fillStyle = COLORS.arena;
      roundRectPath(ctx, ARENA.x, ARENA.y, ARENA.width, ARENA.height, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.arenaEdge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      drawWall(ctx);
      drawTrajectory(ctx);
      drawPreviousGhost(ctx);
      drawBullet(ctx);
      drawDiscreteFailure(ctx);
      drawContactMarker(ctx);

      const modeText =
        mode === "discrete" ? "MODE · SINGLE STEP" : "MODE · SWEPT AABB";
      drawPill(ctx, modeText, ARENA.x + 10, ARENA.y + 10, "left", COLORS.muted);

      const statusColor =
        status === "tunnel" || status === "missed"
          ? COLORS.accent
          : status === "hit"
            ? COLORS.green
            : status === "flying"
              ? COLORS.gold
              : COLORS.muted;
      drawPill(
        ctx,
        STATUS_LABELS[status],
        ARENA.x + ARENA.width - 10,
        ARENA.y + 10,
        "right",
        statusColor,
      );

      drawLabel(
        ctx,
        "● 采样点   虚线框 上一帧   实心块 当前帧   绿圈 扫掠接触点",
        ARENA.x,
        WORLD_H - 30,
        {
          color: COLORS.dim,
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        `FIXED STEP ${(FIXED_STEP * 1000).toFixed(1)}ms`,
        ARENA.x + ARENA.width,
        WORLD_H - 30,
        {
          color: COLORS.dim,
          font: "9px ui-monospace, Consolas, monospace",
          align: "right",
        },
      );
      drawLabel(
        ctx,
        "点击画布选择发射高度并发射",
        ARENA.x,
        WORLD_H - 12,
        {
          color: COLORS.dim,
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawFrame(): void {
      const { ctx, width, height } = stage;
      const scale = Math.min(width / WORLD_W, height / WORLD_H);
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = (width - worldWidth) / 2;
      const worldY = (height - worldHeight) / 2;
      view = { scale, x: worldX, y: worldY };

      clearStage(stage, COLORS.bg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);
      drawWorld(ctx);
      ctx.restore();
    }

    const frameCodeHost = root.querySelector<HTMLElement>("[data-code-frame]");
    if (frameCodeHost) {
      frameCodeHost.append(codeBlock("frame-step.ts", frameCode));
    }
    const sweptCodeHost = root.querySelector<HTMLElement>("[data-code-swept]");
    if (sweptCodeHost) {
      sweptCodeHost.append(codeBlock("swept.ts", sweptCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "一颗高速子弹在一帧内从墙的左侧移动到右侧，单步 AABB 却没有检测到碰撞。最直接的原因是什么？",
          options: [
            {
              text: "帧末快照没有与墙重叠，整段穿越被跳过",
              correct: true,
            },
            { text: "墙的包围盒太厚，把子弹的位置覆盖了" },
            { text: "子弹的碰撞盒太小，无法触发任何检测" },
            { text: "速度没有归一化，位移方向发生了偏转" },
          ],
          hint:
            "Time-stepping 只在每次循环里拍一张快照。想想这一帧里子弹的中间位置有没有被检查过，以及帧末快照落在墙的哪一侧。",
          explanation:
            "单步检测只回答“帧末位置是否与墙重叠”。当一帧位移大于墙厚加子弹尺寸时，帧末位置可能已经完全越过墙，两个采样点都不重叠，于是发生隧穿。扫掠 AABB 用 slab 方法检查整段位移，能在 0..1 之间找到真正的接触时间。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({
          slug: "maze",
          number: "19",
          navTitle: "迷宫生成",
        }),
      );
    }

    resetShot();

    const stopLoop = startLoop((dt) => {
      if (status === "flying") {
        accumulator += dt;
        let steps = 0;
        while (
          accumulator >= FIXED_STEP &&
          status === "flying" &&
          steps < 8
        ) {
          simulateStep(FIXED_STEP);
          accumulator -= FIXED_STEP;
          steps += 1;
        }
      } else {
        accumulator = 0;
      }
      drawFrame();
    });

    return () => {
      stopLoop();
      stage.canvas.removeEventListener("pointerdown", onPointerDown);
      stage.destroy();
    };
  },
};
