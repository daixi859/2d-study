/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 22 章：射线检测与视线遮挡。第 09 章的守卫只按半径判断“看不看得见”，
 * 墙对它是不存在的。这里从同一条射线出发：让射线扫过所有墙与柱子，
 * 找到最近命中，再把“半径 + 视线”组合成守卫真正能用的视野。
 */
import { createKeyboard } from "../core/input";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import {
  lineOfSight,
  raycastNearest,
  type Occluders,
  type RaycastHit,
} from "../core/raycast";
import type { Rect } from "../core/collision";
import { length, normalize, sub, type Vec2 } from "../core/vec2";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const ARENA = { x: 24, y: 40, width: 672, height: 244 };
const FAN = { x: 24, y: 296, width: 672, height: 92 };

const PLAYER_SPEED = 180;
const PLAYER_RADIUS = 9;
const GUARD_RADIUS = 10;

const VISION_MIN = 120;
const VISION_MAX = 360;
const VISION_DEFAULT = 260;

const FAN_RAYS = 7;
/** 视锥总张角，单位弧度（约 70°）。 */
const FAN_SPREAD = (70 * Math.PI) / 180;

const PLAYER_SPAWN: Vec2 = { x: 250, y: 175 };
const GUARD_SPAWN: Vec2 = { x: 430, y: 175 };

const WALLS: Rect[] = [
  // 外框
  { x: 24, y: 40, w: 672, h: 10 },
  { x: 24, y: 274, w: 672, h: 10 },
  { x: 24, y: 40, w: 10, h: 244 },
  { x: 686, y: 40, w: 10, h: 244 },
  // 中间竖墙，中段留一道缺口正对玩家出生点
  { x: 350, y: 50, w: 16, h: 90 },
  { x: 350, y: 210, w: 16, h: 64 },
  // 右侧矮墙，用来制造更多被挡的射线
  { x: 480, y: 232, w: 140, h: 14 },
];

/** 立柱用圆表示：射线要同时处理矩形与圆两种形状。 */
const PILLARS = [
  { x: 170, y: 96, r: 20 },
  { x: 596, y: 104, r: 22 },
  { x: 150, y: 232, r: 18 },
];

const COLORS = {
  bg: "#050b0f",
  arena: "rgba(7,15,20,0.82)",
  arenaEdge: "rgba(240,198,116,0.2)",
  wall: "#1a2530",
  wallEdge: "#33455a",
  pillar: "#243240",
  pillarEdge: "#3d5266",
  player: "#5b9bd5",
  playerInk: "#e8f1fa",
  guard: "#ef8a76",
  guardBlind: "#8a94a0",
  fan: "rgba(10,20,27,0.94)",
  fanEdge: "rgba(255,255,255,0.11)",
  sight: "rgba(143,211,163,0.92)",
  blocked: "rgba(224,122,95,0.95)",
  coneSees: "rgba(143,211,163,0.07)",
  coneBlind: "rgba(224,122,95,0.06)",
  text: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  green: "#8fd3a3",
  accent: "#e07a5f",
} as const;

interface FanRay {
  /** -0.5（最左）到 0.5（最右），相对视野中心线的位置。 */
  relative: number;
  direction: Vec2;
  hit: RaycastHit;
  clear: boolean;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      第 09 章的守卫用“距离 ≤ 视野半径”判断有没有看见玩家。这在一张空地图上没问题，
      可一旦有墙它就失效了：玩家明明躲在墙后，守卫却照样开始追击。
      真实游戏里的视野是两件事的组合——<strong>够得着</strong>（半径）和<strong>没有挡住</strong>（视线）。
      后者要靠射线检测：从守卫出发射出一条线，沿途找到第一个被撞到的东西。
    </p>
    <p>
      用 <code>WASD</code> 或方向键移动蓝色玩家，也可以直接点击场地里的位置。默认站在墙的缺口前，
      守卫能看见你；往上或往下走进墙后，观察“仅半径”仍然说看见，而“半径 + 射线”已经变成被挡。
      金色射线会停在墙面接触点上，红色小箭头是命中处的表面法线。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 22 · 射线与视线</span>
      <span class="demo-eyebrow">Canvas · ray → slab / circle → nearest hit</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      守卫每帧朝玩家发出一条主射线，同时向视野两侧各扫出一组射线（底部面板把它们并排画出来）。
      每条射线都记录最近命中的距离、命中点与法线。关掉“视线遮挡”开关，
      守卫就退回只按半径判断的旧逻辑——正好是第 09 章留下的那个缺口。
    </p>
  </div>

  <section class="lesson-section">
    <h2>射线是换一种问法的碰撞检测</h2>
    <p>
      射线写成 <code>P(t) = origin + direction · t</code>，其中 <code>t ≥ 0</code> 是沿射线的距离。
      把 <code>direction</code> 归一化成单位向量，<code>t</code> 就直接是世界单位（这里是像素），
      不必每帧再乘一次长度。原书把射线检测放在碰撞检测一章的末尾，因为它解决的还是同一类问题：
      这条路径上会不会撞到东西、在哪里撞到、从哪个面撞到。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>问题</th><th>输入</th><th>回答</th></tr>
        </thead>
        <tbody>
          <tr><td>AABB 重叠</td><td>两个矩形</td><td>是 / 否</td></tr>
          <tr><td>SAT</td><td>两个凸多边形</td><td>是 / 否，以及最短的重叠轴</td></tr>
          <tr><td>射线检测</td><td>起点、方向、若干形状</td><td>最近命中的距离、点与法线</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      矩形部分沿用第 18 章的 slab 思路：x、y 两条轴各有一个进入时间与离开时间，
      两条轴都进入的那一刻才算命中。区别在于第 18 章扫掠的是“会移动的盒子”，
      这里扫掠的是一条没有粗细的线——所以不用给移动体加上宽高，只要拿原点坐标去求交点即可。
      哪条轴把进入时间推得更晚，哪条轴就给出表面法线。
    </p>
    <div data-code-aabb></div>
  </section>

  <section class="lesson-section">
    <h2>圆没有边，用二次方程求交</h2>
    <p>
      圆没有可供投影的边，没法直接套用 slab。把射线代入圆的方程
      <code>‖origin + t·dir − center‖² = r²</code>，展开后是一个关于 <code>t</code> 的一元二次方程，
      判别式小于零就说明射线擦不到圆。教学实现里更易读的写法（也是本节采用的）是先用投影：
      圆心落在射线背后就必然不相交；再用勾股定理求垂距，减去半弦长，得到近侧交点。
    </p>
    <div data-code-circle></div>
    <div class="callout">
      <p class="callout-title">起点在形状内部</p>
      <p>
        如果起点已经落在矩形或圆里面，最近命中距离就是 0。这里把它单独标记成
        <code>inside</code>，因为此时法线没有意义：没有一个明确的表面朝向你。
        碰撞响应一旦依赖法线，就必须先处理这个分支，否则会把角色推向随机方向。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>从“撞到了”到“挡住了视线”</h2>
    <p>
      视线检测只是把玩家所在的位置当成射线终点：射线长度正好等于两点距离。
      如果沿这条线先撞到了别的形状，说明中间有遮挡。两个容易写错的细节：
      一是必须用<code>maxDistance</code>截断，否则射线会越过目标继续前进，
      把目标身后的墙也算成遮挡；二是命中距离要严格小于目标距离，
      正好相等的情况说明命中的就是目标本身所在的表面。
    </p>
    <div data-code-los></div>
    <p>
      把半径和视线合起来，守卫的判断才完整：
      <code>能看见 = 距离 ≤ 视野半径 且 视线通畅</code>。
      前者很便宜（一次比较），后者要扫过所有遮挡物。常见的优化是先用半径或包围盒筛掉远处的形状，
      再对可能挡路的形状做射线检测——这和宽阶段、窄阶段的分工是同一个思路。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const rayAABBCode = `// 射线：origin + direction * t，direction 是单位向量
function rayAABB(origin, dir, rect, maxDistance = Infinity) {
  let entry = 0;          // 进入时间：取两条轴里较晚的那个
  let exit = maxDistance; // 离开时间：取较早的那个
  let normal = { x: 0, y: 0 };

  for (const axis of ["x", "y"]) {
    const originAxis = origin[axis];
    const min = rect[axis];
    const max = rect[axis] + (axis === "x" ? rect.w : rect.h);

    if (Math.abs(dir[axis]) < 1e-9) {
      // 平行于这条轴：只有起点已经落在区间内才可能命中
      if (originAxis < min || originAxis > max) return { hit: false };
      continue;
    }

    const inverse = 1 / dir[axis];
    let near = (min - originAxis) * inverse;
    let far = (max - originAxis) * inverse;
    let nearNormal = axis === "x" ? { x: -1, y: 0 } : { x: 0, y: -1 };
    if (near > far) {
      [near, far] = [far, near];                       // 方向为负：先碰到另一面
      nearNormal = axis === "x" ? { x: 1, y: 0 } : { x: 0, y: 1 };
    }

    if (near > entry) {
      entry = near;
      normal = nearNormal;                             // 把进入时间推晚的轴给出法线
    }
    exit = Math.min(exit, far);
    if (entry > exit) return { hit: false };           // 两段区间不相交
  }

  return {
    hit: true,
    distance: entry,
    point: {
      x: origin.x + dir.x * entry,
      y: origin.y + dir.y * entry,
    },
    normal,
  };
}`;

const rayCircleCode = `// 圆心在射线上的投影 + 勾股定理
function rayCircle(origin, dir, circle, maxDistance = Infinity) {
  const offset = { x: origin.x - circle.x, y: origin.y - circle.y };
  const distanceSq = offset.x ** 2 + offset.y ** 2;

  if (distanceSq <= circle.r ** 2) {
    return { hit: true, distance: 0, inside: true };         // 起点在圆内
  }

  const projection = offset.x * dir.x + offset.y * dir.y;
  if (projection > 0) return { hit: false };                 // 圆在射线背后

  const perpendicularSq = distanceSq - projection ** 2;
  if (perpendicularSq > circle.r ** 2) return { hit: false }; // 擦不到

  const halfChord = Math.sqrt(circle.r ** 2 - perpendicularSq);
  const distance = -projection - halfChord;                  // 近侧交点
  if (distance < 0 || distance > maxDistance) return { hit: false };

  const point = {
    x: origin.x + dir.x * distance,
    y: origin.y + dir.y * distance,
  };
  return {
    hit: true,
    distance,
    point,
    normal: normalize({ x: point.x - circle.x, y: point.y - circle.y }),
  };
}`;

const lineOfSightCode = `// 视线 = 长度正好等于两点距离的射线
function lineOfSight(from, to, occluders) {
  const delta = { x: to.x - from.x, y: to.y - from.y };
  const distance = Math.hypot(delta.x, delta.y);
  if (distance < 1e-9) return { clear: true, distance: 0 };

  const dir = { x: delta.x / distance, y: delta.y / distance };

  // 关键：用目标距离截断，否则会把目标身后的墙也算成遮挡
  const hit = raycastNearest(from, dir, occluders, distance);
  return { clear: !hit.hit, distance, hit: hit.hit ? hit : null };
}

// 守卫能不能看见玩家：半径先筛，视线再确认
function canSeePlayer(guard, player, radius, occluders) {
  const delta = { x: player.x - guard.x, y: player.y - guard.y };
  if (Math.hypot(delta.x, delta.y) > radius) return false;
  return lineOfSight(guard, player, occluders).clear;
}`;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function occludersOf(): Occluders {
  return { rects: WALLS, circles: PILLARS };
}

/** 玩家是圆，用最近点把圆推出去；与第 03 章的分轴推出同一个思路。 */
function resolvePlayer(position: Vec2): void {
  for (const wall of WALLS) {
    const nearestX = clamp(position.x, wall.x, wall.x + wall.w);
    const nearestY = clamp(position.y, wall.y, wall.y + wall.h);
    const deltaX = position.x - nearestX;
    const deltaY = position.y - nearestY;
    const distanceSq = deltaX * deltaX + deltaY * deltaY;

    if (distanceSq >= PLAYER_RADIUS * PLAYER_RADIUS) continue;

    if (distanceSq > 1e-6) {
      const distance = Math.sqrt(distanceSq);
      const push = PLAYER_RADIUS - distance;
      position.x += (deltaX / distance) * push;
      position.y += (deltaY / distance) * push;
      continue;
    }

    // 圆心正好落在矩形内：沿最浅的一条轴推出去。
    const left = position.x - wall.x;
    const right = wall.x + wall.w - position.x;
    const top = position.y - wall.y;
    const bottom = wall.y + wall.h - position.y;
    const shallow = Math.min(left, right, top, bottom);
    if (shallow === left) position.x = wall.x - PLAYER_RADIUS;
    else if (shallow === right) position.x = wall.x + wall.w + PLAYER_RADIUS;
    else if (shallow === top) position.y = wall.y - PLAYER_RADIUS;
    else position.y = wall.y + wall.h + PLAYER_RADIUS;
  }

  for (const pillar of PILLARS) {
    const deltaX = position.x - pillar.x;
    const deltaY = position.y - pillar.y;
    const minDistance = PLAYER_RADIUS + pillar.r;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance >= minDistance || distance < 1e-6) continue;
    const push = minDistance - distance;
    position.x += (deltaX / distance) * push;
    position.y += (deltaY / distance) * push;
  }
}

interface SceneView {
  player: Vec2;
  guard: Vec2;
  guardDirection: Vec2;
  visionRadius: number;
  naiveSees: boolean;
  raySees: boolean;
  effectiveSees: boolean;
  mainHit: RaycastHit;
  mainDistance: number;
  mainBlocked: boolean;
  fan: FanRay[];
  blockedCount: number;
  showRays: boolean;
  useLineOfSight: boolean;
}

function buildFan(guard: Vec2, direction: Vec2, visionRadius: number): FanRay[] {
  const base = Math.atan2(direction.y, direction.x);
  const occluders = occludersOf();
  const rays: FanRay[] = [];

  for (let index = 0; index < FAN_RAYS; index += 1) {
    const t = index / (FAN_RAYS - 1);
    const angle = base - FAN_SPREAD / 2 + FAN_SPREAD * t;
    const rayDirection = { x: Math.cos(angle), y: Math.sin(angle) };
    const hit = raycastNearest(guard, rayDirection, occluders, visionRadius);
    rays.push({ relative: t - 0.5, direction: rayDirection, hit, clear: !hit.hit });
  }

  return rays;
}

function drawWall(ctx: CanvasRenderingContext2D, wall: Rect): void {
  ctx.save();
  ctx.fillStyle = COLORS.wall;
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  ctx.strokeStyle = COLORS.wallEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, wall.w - 1, wall.h - 1);
  ctx.restore();
}

function drawPillar(
  ctx: CanvasRenderingContext2D,
  pillar: { x: number; y: number; r: number },
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(pillar.x, pillar.y, pillar.r, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.pillar;
  ctx.fill();
  ctx.strokeStyle = COLORS.pillarEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/**
 * 视野多边形：沿视野弧线均匀扫出一圈射线，
 * 把每条射线的端点（命中点或最远距离处）连起来，就得到被墙裁切后的可视区域。
 * 这是原书 ray casting 小节里“可见范围”的直接画法。
 */
function drawVisibilityPolygon(
  ctx: CanvasRenderingContext2D,
  origin: Vec2,
  direction: Vec2,
  radius: number,
  sees: boolean,
): void {
  const base = Math.atan2(direction.y, direction.x);
  const occluders = occludersOf();
  const start = base - FAN_SPREAD / 2;
  const sweep = FAN_SPREAD;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(origin.x, origin.y);
  for (let step = 0; step <= 96; step += 1) {
    const angle = start + (sweep * step) / 96;
    const rayDirection = { x: Math.cos(angle), y: Math.sin(angle) };
    const hit = raycastNearest(origin, rayDirection, occluders, radius);
    const reach = hit.hit ? hit.distance : radius;
    ctx.lineTo(
      origin.x + rayDirection.x * reach,
      origin.y + rayDirection.y * reach,
    );
  }
  ctx.closePath();

  ctx.fillStyle = sees ? COLORS.coneSees : COLORS.coneBlind;
  ctx.fill();
  ctx.strokeStyle = sees ? "rgba(143,211,163,0.34)" : "rgba(224,122,95,0.32)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: "left" | "right",
  color: string,
): void {
  const font = "9px ui-monospace, Consolas, monospace";
  ctx.save();
  ctx.font = font;
  const padding = 7;
  const height = 18;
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

function drawWorld(ctx: CanvasRenderingContext2D, view: SceneView): void {
  const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  background.addColorStop(0, "#07121a");
  background.addColorStop(1, COLORS.bg);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  dotGrid(ctx, WORLD_W, WORLD_H, 24, "rgba(255,255,255,0.03)");

  drawLabel(ctx, "RAY CASTING · LINE OF SIGHT", ARENA.x, 20, {
    color: COLORS.gold,
    font: "10px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, "RADIUS → DIRECTION → SLAB / CIRCLE → NEAREST HIT", ARENA.x, 34, {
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

  for (const wall of WALLS) drawWall(ctx, wall);
  for (const pillar of PILLARS) drawPillar(ctx, pillar);

  drawVisibilityPolygon(
    ctx,
    view.guard,
    view.guardDirection,
    view.visionRadius,
    view.effectiveSees,
  );

  // 半径圆：它只说明“够得着”，不说明“看得见”。
  ctx.save();
  ctx.strokeStyle = "rgba(91,155,213,0.22)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(view.guard.x, view.guard.y, view.visionRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (view.showRays) {
    for (const ray of view.fan) {
      const endDistance = ray.clear ? view.visionRadius : ray.hit.distance;
      const endX = view.guard.x + ray.direction.x * endDistance;
      const endY = view.guard.y + ray.direction.y * endDistance;

      ctx.save();
      ctx.strokeStyle = ray.clear
        ? "rgba(240,198,116,0.16)"
        : "rgba(240,198,116,0.42)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(view.guard.x, view.guard.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      if (!ray.clear) {
        ctx.fillStyle = COLORS.gold;
        ctx.beginPath();
        ctx.arc(endX, endY, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 主射线：守卫 → 玩家方向，被挡住时停在接触点。
  const mainEnd = view.mainBlocked ? view.mainHit.point : view.player;
  ctx.save();
  ctx.strokeStyle = view.raySees ? COLORS.sight : COLORS.blocked;
  ctx.lineWidth = 2;
  if (view.raySees) ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(view.guard.x, view.guard.y);
  ctx.lineTo(mainEnd.x, mainEnd.y);
  ctx.stroke();
  ctx.restore();

  if (view.mainBlocked) {
    ctx.save();
    ctx.fillStyle = COLORS.accent;
    ctx.beginPath();
    ctx.arc(view.mainHit.point.x, view.mainHit.point.y, 4, 0, Math.PI * 2);
    ctx.fill();

    // 法线：从表面指向射线来源。
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(view.mainHit.point.x, view.mainHit.point.y);
    ctx.lineTo(
      view.mainHit.point.x + view.mainHit.normal.x * 22,
      view.mainHit.point.y + view.mainHit.normal.y * 22,
    );
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.fillStyle = view.effectiveSees ? COLORS.guard : COLORS.guardBlind;
  ctx.beginPath();
  ctx.arc(view.guard.x, view.guard.y, GUARD_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(5,10,13,0.7)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(view.player.x, view.player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.playerInk;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  drawTag(
    ctx,
    view.effectiveSees ? "SEES" : "BLIND",
    view.guard.x,
    view.guard.y + GUARD_RADIUS + 6,
    "left",
    view.effectiveSees ? COLORS.green : COLORS.accent,
  );

  drawTag(
    ctx,
    view.naiveSees ? "RADIUS: SEE" : "RADIUS: BLIND",
    ARENA.x + 14,
    ARENA.y + 12,
    "left",
    view.naiveSees ? COLORS.accent : COLORS.muted,
  );
  drawTag(
    ctx,
    view.useLineOfSight
      ? view.raySees
        ? "SIGHT: CLEAR"
        : "SIGHT: BLOCKED"
      : "SIGHT: IGNORED",
    ARENA.x + ARENA.width - 14,
    ARENA.y + 12,
    "right",
    !view.useLineOfSight
      ? COLORS.muted
      : view.raySees
        ? COLORS.green
        : COLORS.accent,
  );

  drawFanPanel(ctx, view);
}

function drawFanPanel(ctx: CanvasRenderingContext2D, view: SceneView): void {
  ctx.save();
  ctx.fillStyle = COLORS.fan;
  roundRectPath(ctx, FAN.x, FAN.y, FAN.width, FAN.height, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.fanEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  drawLabel(ctx, "SIGHT FAN", FAN.x + 12, FAN.y + 18, {
    color: COLORS.muted,
    font: "9px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, `${FAN_RAYS} RAYS ACROSS THE VIEW CONE`, FAN.x + 92, FAN.y + 18, {
    color: COLORS.dim,
    font: "8px ui-monospace, Consolas, monospace",
  });
  drawLabel(
    ctx,
    `BLOCKED ${view.blockedCount} / ${FAN_RAYS}`,
    FAN.x + FAN.width - 12,
    FAN.y + 18,
    {
      color: view.blockedCount > 0 ? COLORS.accent : COLORS.green,
      font: "8px ui-monospace, Consolas, monospace",
      align: "right",
    },
  );

  if (!view.showRays) {
    drawLabel(ctx, "射线显示已关闭", FAN.x + FAN.width / 2, FAN.y + 58, {
      color: COLORS.dim,
      font: "10px ui-monospace, Consolas, monospace",
      align: "center",
    });
    ctx.restore();
    return;
  }

  const trackX = FAN.x + 12;
  const trackWidth = FAN.width - 24;
  const centreX = trackX + trackWidth / 2;
  const rowY = FAN.y + 60;
  const maxBar = 30;

  view.fan.forEach((ray) => {
    const x = centreX + ray.relative * trackWidth;
    const reach = ray.clear
      ? 1
      : clamp(ray.hit.distance / view.visionRadius, 0, 1);
    const top = rowY - reach * maxBar;

    ctx.strokeStyle = ray.clear ? "rgba(240,198,116,0.42)" : COLORS.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, rowY);
    ctx.lineTo(x, top);
    ctx.stroke();

    ctx.fillStyle = ray.clear ? COLORS.gold : COLORS.accent;
    ctx.beginPath();
    ctx.arc(x, top, 2.5, 0, Math.PI * 2);
    ctx.fill();

    drawLabel(ctx, ray.clear ? "—" : ray.hit.distance.toFixed(0), x, rowY + 14, {
      color: ray.clear ? COLORS.dim : COLORS.accent,
      font: "8px ui-monospace, Consolas, monospace",
      align: "center",
    });
  });

  drawLabel(ctx, "0 px", trackX, rowY + 28, {
    color: COLORS.dim,
    font: "8px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, `${view.visionRadius} px`, trackX + trackWidth, rowY + 28, {
    color: COLORS.dim,
    font: "8px ui-monospace, Consolas, monospace",
    align: "right",
  });

  ctx.restore();
}

export const raycastingChapter: Chapter = {
  slug: "raycasting",
  number: "22",
  navTitle: "射线与视线",
  title: "射线检测：墙后面的敌人看不见你",
  subtitle: "用一条射线求最近命中，把半径视野升级成真正会被墙挡住的视线判断。",
  kicker: "第 22 章 · 碰撞进阶",
  summary:
    "移动玩家躲到墙后，对比“只按半径”与“半径 + 射线”的视野判定，观察命中点与法线。",
  source: {
    path: "chapters/004_GameDev_Basics/002_CollisionDetection/007_SAT_RayCasting.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/007_SAT_RayCasting.md",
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
      "射线检测演示：移动玩家，观察守卫的视线是否被墙挡住",
    );

    const keyboard = createKeyboard();
    const player: Vec2 = { ...PLAYER_SPAWN };
    const guard: Vec2 = { ...GUARD_SPAWN };
    let visionRadius = VISION_DEFAULT;
    let useLineOfSight = true;
    let showRays = true;
    let view = { scale: 1, x: 0, y: 0 };

    const losControl = toggleControl("视线遮挡", true);
    const raysControl = toggleControl("显示射线", true);
    const radiusControl = rangeControl({
      label: "视野半径",
      min: VISION_MIN,
      max: VISION_MAX,
      step: 10,
      value: VISION_DEFAULT,
      format: (value) => `${Math.round(value)} px`,
    });
    const resetButton = button("重置位置");

    const naiveReadout = readout("仅半径");
    const rayReadout = readout("半径 + 射线");
    const hitReadout = readout("最近遮挡");
    const fanReadout = readout("被挡射线");
    readoutsHost.append(
      naiveReadout.root,
      rayReadout.root,
      hitReadout.root,
      fanReadout.root,
    );

    function scene(): SceneView {
      const delta = sub(player, guard);
      const guardDirection =
        length(delta) < 1e-6 ? { x: -1, y: 0 } : normalize(delta);
      const distanceToPlayer = length(delta);

      const naiveSees = distanceToPlayer <= visionRadius;
      const sight = lineOfSight(guard, player, occludersOf());
      const raySees = naiveSees && sight.clear;

      // 主射线严格按“到玩家的距离”截断：玩家身后的东西不算遮挡。
      const mainHit = raycastNearest(
        guard,
        guardDirection,
        occludersOf(),
        distanceToPlayer,
      );
      const mainBlocked = mainHit.hit;
      const fan = buildFan(guard, guardDirection, visionRadius);
      const blockedCount = fan.filter((ray) => !ray.clear).length;

      return {
        player,
        guard,
        guardDirection,
        visionRadius,
        naiveSees,
        raySees,
        effectiveSees: useLineOfSight ? raySees : naiveSees,
        mainHit,
        mainDistance: distanceToPlayer,
        mainBlocked,
        fan,
        blockedCount,
        showRays,
        useLineOfSight,
      };
    }

    function updateReadouts(current: SceneView): void {
      naiveReadout.value.textContent = current.naiveSees ? "看见" : "看不见";
      naiveReadout.value.classList.toggle(
        "is-alert",
        current.naiveSees && !current.raySees,
      );

      // 守卫的实际判定：跟着“视线遮挡”开关走，关掉就退回只看半径。
      rayReadout.value.textContent = current.effectiveSees ? "看见" : "被挡";
      rayReadout.value.classList.toggle("is-ok", current.effectiveSees);
      rayReadout.value.classList.toggle("is-alert", !current.effectiveSees);

      hitReadout.value.textContent = current.mainBlocked
        ? `${current.mainHit.distance.toFixed(0)} px`
        : "—";
      hitReadout.value.classList.toggle("is-alert", current.mainBlocked);

      fanReadout.value.textContent = `${current.blockedCount} / ${FAN_RAYS}`;
      fanReadout.value.classList.toggle("is-alert", current.blockedCount > 0);
    }

    function drawFrame(): void {
      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = (stage.width - worldWidth) / 2;
      const worldY = (stage.height - worldHeight) / 2;
      view = { scale, x: worldX, y: worldY };

      const current = scene();
      const { ctx } = stage;
      clearStage(stage, COLORS.bg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);
      drawWorld(ctx, current);
      ctx.restore();
      updateReadouts(current);
    }

    function movePlayer(dt: number): void {
      let moveX = 0;
      let moveY = 0;
      if (keyboard.isDown("a", "arrowleft")) moveX -= 1;
      if (keyboard.isDown("d", "arrowright")) moveX += 1;
      if (keyboard.isDown("w", "arrowup")) moveY -= 1;
      if (keyboard.isDown("s", "arrowdown")) moveY += 1;
      if (moveX === 0 && moveY === 0) return;

      const magnitude = Math.hypot(moveX, moveY);
      player.x += (moveX / magnitude) * PLAYER_SPEED * dt;
      player.y += (moveY / magnitude) * PLAYER_SPEED * dt;

      resolvePlayer(player);
      player.x = clamp(
        player.x,
        ARENA.x + PLAYER_RADIUS,
        ARENA.x + ARENA.width - PLAYER_RADIUS,
      );
      player.y = clamp(
        player.y,
        ARENA.y + PLAYER_RADIUS,
        ARENA.y + ARENA.height - PLAYER_RADIUS,
      );
    }

    function stageToWorld(point: Vec2): Vec2 {
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    function onPointerDown(event: PointerEvent): void {
      const world = stageToWorld(pointerToStage(stage, event));
      if (
        world.x < ARENA.x ||
        world.x > ARENA.x + ARENA.width ||
        world.y < ARENA.y ||
        world.y > ARENA.y + ARENA.height
      ) {
        return;
      }

      player.x = world.x;
      player.y = world.y;
      resolvePlayer(player);
      drawFrame();
      event.preventDefault();
    }

    stage.canvas.addEventListener("pointerdown", onPointerDown);

    losControl.input.addEventListener("change", () => {
      useLineOfSight = losControl.input.checked;
      drawFrame();
    });

    raysControl.input.addEventListener("change", () => {
      showRays = raysControl.input.checked;
      drawFrame();
    });

    radiusControl.input.addEventListener("input", () => {
      visionRadius = Number(radiusControl.input.value);
      drawFrame();
    });

    resetButton.addEventListener("click", () => {
      player.x = PLAYER_SPAWN.x;
      player.y = PLAYER_SPAWN.y;
      drawFrame();
    });

    controlsHost.append(
      losControl.root,
      raysControl.root,
      radiusControl.root,
      resetButton,
    );

    const aabbCodeHost = root.querySelector<HTMLElement>("[data-code-aabb]");
    if (aabbCodeHost) {
      aabbCodeHost.append(codeBlock("ray-aabb.ts", rayAABBCode));
    }
    const circleCodeHost = root.querySelector<HTMLElement>("[data-code-circle]");
    if (circleCodeHost) {
      circleCodeHost.append(codeBlock("ray-circle.ts", rayCircleCode));
    }
    const losCodeHost = root.querySelector<HTMLElement>("[data-code-los]");
    if (losCodeHost) {
      losCodeHost.append(codeBlock("line-of-sight.ts", lineOfSightCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "用射线判断“守卫能不能看见玩家”，为什么必须把射线长度限制为守卫到玩家的距离？",
          options: [
            {
              text: "否则会把玩家身后的墙也算成遮挡，造成误判",
              correct: true,
            },
            { text: "否则射线速度太快，会在一帧里跳过墙面" },
            { text: "否则命中法线会反向，遮挡判断随之失效" },
            { text: "限制长度只是为了少算几个形状，不影响结果" },
          ],
          hint:
            "想一想：如果射线比两点之间的距离更长，它会越过玩家继续往前走，然后撞到玩家身后的东西。那一刻你想问的问题已经悄悄换掉了。",
          explanation:
            "视线检测要回答的是“守卫和玩家之间有没有遮挡”。把射线截断在玩家所在的距离，玩家身后的世界就不参与判断；不截断的话，玩家身后的墙会被当成遮挡，明明是空地也会判成看不见。限制长度同时也减少了计算，但正确性才是主要原因。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({
          slug: "tilemap",
          number: "23",
          navTitle: "瓦片地图与碰撞",
        }),
      );
    }

    drawFrame();
    const stopLoop = startLoop((dt) => {
      movePlayer(dt);
      drawFrame();
    });

    return () => {
      stopLoop();
      keyboard.destroy();
      stage.canvas.removeEventListener("pointerdown", onPointerDown);
      stage.destroy();
    };
  },
};
