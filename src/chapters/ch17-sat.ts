/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 17 章：分离轴定理。旋转矩形没有轴对齐的边，AABB 会把角落的空白
 * 也算进包围盒。SAT 检查每条边的法线：只要有一条轴上的投影不重叠，
 * 两个凸多边形就一定没有碰撞。
 */
import {
  boundsIntersection,
  boundsOverlap,
  orientedRectangle,
  pointInPolygon,
  polygonBounds,
  satTest,
  type Bounds,
  type SatResult,
} from "../core/sat";
import type { Vec2 } from "../core/vec2";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const ARENA = { x: 24, y: 42, width: 672, height: 214 };
const PANEL = { x: 24, y: 264, width: 672, height: 128 };

const DEFAULT_A = {
  center: { x: 300, y: 115 },
  width: 160,
  height: 72,
  angleDeg: -22,
};
const DEFAULT_B = {
  center: { x: 440, y: 185 },
  width: 140,
  height: 60,
  angleDeg: 30,
};

const COLORS = {
  bg: "#050b0f",
  arena: "rgba(7,15,20,0.8)",
  arenaEdge: "rgba(240,198,116,0.2)",
  text: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  green: "#8fd3a3",
  accent: "#e07a5f",
  a: "#e0a15a",
  b: "#6fb3c0",
  aabb: "rgba(125,170,208,0.65)",
  falsePositive: "rgba(224,122,95,0.13)",
  panel: "rgba(10,20,27,0.9)",
  panelEdge: "rgba(255,255,255,0.11)",
  panelRow: "rgba(255,255,255,0.075)",
} as const;

interface Shape {
  center: Vec2;
  width: number;
  height: number;
  angle: number;
}

interface Evaluated {
  polyA: Vec2[];
  polyB: Vec2[];
  boundsA: Bounds;
  boundsB: Bounds;
  sat: SatResult;
  aabbHit: boolean;
  intersection: Bounds | null;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      AABB 只认识屏幕的 x、y 轴。把矩形旋转以后，AABB 仍然是轴对齐的，
      它的四角会包住形状外面的空白；两个形状明明没有接触，AABB 也可能报告重叠。
      分离轴定理（SAT）换了一组轴：沿每条边的法线把形状压成一维区间，
      只要找到一条区间不相交的轴，就证明它们没有碰撞。
    </p>
    <p>
      拖动 A 或 B 改变位置，用两个角度滑块旋转它们。下方的投影面板会列出所有候选轴：
      金色和青色分别是两个矩形在轴上的投影，出现红色的 <code>SEP</code> 就找到了分离轴。
      再观察虚线 AABB：它重叠时，SAT 仍然可以正确判定为未碰撞。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 17 · 分离轴定理</span>
      <span class="demo-eyebrow">Canvas · edge normals → projections → separation</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      两个滑块控制旋转，拖动矩形改变位置。SAT 只检查候选轴上的投影是否重叠；
      红色阴影是 AABB 重叠、SAT 却能分开的“误报区”。找到一条分离轴就可以立即结束检测。
    </p>
  </div>

  <section class="lesson-section">
    <h2>AABB 的盲区</h2>
    <p>
      第三章的 AABB 用四条轴对齐的边做快速检查，适合粗筛和轴对齐物体。
      但物体一旦旋转，轴对齐包围盒会膨胀：它包住了形状，也包住了形状外面的空白。
      在斜角处，两个 AABB 可能重叠，真正接触的矩形却还隔着一段距离。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>检测方式</th><th>它回答的问题</th><th>旋转后</th></tr>
        </thead>
        <tbody>
          <tr><td>AABB</td><td>两个轴对齐盒子是否重叠</td><td>保守，可能误报</td></tr>
          <tr><td>SAT</td><td>是否存在一条能分开两个凸形的轴</td><td>精确到凸多边形本身</td></tr>
          <tr><td>响应</td><td>该沿什么方向、推多远</td><td>还需要接触方向与穿透深度</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="lesson-section">
    <h2>SAT：找一条分开它们的轴</h2>
    <p>
      定理的表述很直接：如果两个凸物体没有相互穿透，就必然存在一条轴，
      使两个物体在这条轴上的投影不重叠。反过来，如果检查完所有候选轴都重叠，
      它们就发生了碰撞。候选轴不需要无限多——只需要检查多边形每条边的法线。
      矩形有四个方向，但相反方向的法线代表同一条轴，去重后两个矩形最多四条独立轴。
    </p>
    <div data-code-sat-axes></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>步骤</th><th>做法</th><th>本实验中的读数</th></tr>
        </thead>
        <tbody>
          <tr><td>收集轴</td><td>每条边的法线，归一化并去掉平行重复</td><td>面板中的 AXIS 1–4</td></tr>
          <tr><td>投影</td><td>对每个顶点做 <code>dot(vertex, axis)</code></td><td>金色/青色区间</td></tr>
          <tr><td>求重叠</td><td><code>min(maxA, maxB) − max(minA, minB)</code></td><td>区间条之间的重叠长度</td></tr>
          <tr><td>下结论</td><td>任一重叠 ≤ 0 → 分离；全部 > 0 → 碰撞</td><td><code>SEP</code> / <code>OK</code></td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">只适用于凸多边形</p>
      <p>
        凹多边形可能没有一条能直接画过去的分离线，SAT 会漏判。
        实际做法是先把凹多边形拆成多个凸多边形，再分别检查。
        圆也可以处理，但候选轴需要额外加入“圆心连线”，本实验先专注于凸多边形。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>投影面板怎么读</h2>
    <p>
      面板每一行对应一条候选轴：金色条是 A 的投影，青色条是 B 的投影。
      只要两条区间之间出现空隙，这一行就会标成红色的 <code>SEP</code>，
      SAT 立即可以判定“不相交”，无需再看后面的轴。如果所有行都是 <code>OK</code>，
      说明每条轴上的投影都重叠，两个凸形发生了碰撞。教学面板仍会算完并列出全部候选轴，
      方便逐行对照；实际代码可以在第一条 <code>SEP</code> 处提前返回。
    </p>
    <div data-code-sat-test></div>
    <p>
      碰撞时，重叠最短的那条轴常被当作 MTV（最小平移向量）的方向候选；
      但它还不是完整的碰撞响应：要真正把物体推开，还需要确定方向、接触点，
      并在位移后重新检查其他碰撞。SAT 的核心职责是“是否重叠”和“哪条轴最短”，
      不是自动帮你完成物理模拟。
    </p>
    <div class="callout">
      <p class="callout-title">先用 AABB 粗筛，再用 SAT 精检</p>
      <p>
        候选物体很多时，没有必要对每一对都跑 SAT。先用 AABB 或空间分区排除明显不相交的组合，
        再对可能接触的凸多边形做 SAT；这与第三章的 broad phase / narrow phase 分工一致。
      </p>
    </div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const satAxesCode = `// 候选轴 = 每条边的法线；相反方向只保留一次
function polygonAxes(polygon) {
  const axes = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const edge = { x: b.x - a.x, y: b.y - a.y };
    const axis = normalize({ x: -edge.y, y: edge.x });
    const duplicate = axes.some(
      (other) => Math.abs(dot(other, axis)) > 1 - 1e-9,
    );
    if (!duplicate) axes.push(axis);
  }
  return axes;
}

// 投影：所有顶点在轴上的最小/最大值
function project(polygon, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const point of polygon) {
    const value = dot(point, axis);
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return { min, max };
}`;

const satTestCode = `let shortest = Infinity;
let mtvAxis = null;

for (const axis of collectAxes(a, b)) {
  const pa = project(a, axis);
  const pb = project(b, axis);
  const overlap =
    Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);

  // 任一轴分开 → 没有碰撞，可以提前结束
  if (overlap <= 0) {
    return { colliding: false, axis };
  }

  // 全部轴都重叠时，最短重叠可作为 MTV 的方向候选
  if (overlap < shortest) {
    shortest = overlap;
    mtvAxis = axis;
  }
}

return { colliding: true, depth: shortest, axis: mtvAxis };`;

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function degrees(radians: number): number {
  return (radians * 180) / Math.PI;
}

function makeShape(spec: typeof DEFAULT_A): Shape {
  return {
    center: { ...spec.center },
    width: spec.width,
    height: spec.height,
    angle: radians(spec.angleDeg),
  };
}

function polygonOf(shape: Shape): Vec2[] {
  return orientedRectangle(shape.center, shape.width, shape.height, shape.angle);
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  polygon: Vec2[],
  color: string,
  label: string,
  center: Vec2,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(polygon[0].x, polygon[0].y);
  for (let i = 1; i < polygon.length; i += 1) {
    ctx.lineTo(polygon[i].x, polygon[i].y);
  }
  ctx.closePath();

  ctx.globalAlpha = 0.16;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = color;
  for (const point of polygon) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "rgba(5,10,13,0.84)";
  ctx.beginPath();
  ctx.arc(center.x, center.y, 10, 0, Math.PI * 2);
  ctx.fill();
  drawLabel(ctx, label, center.x, center.y + 0.5, {
    color,
    font: "10px ui-monospace, Consolas, monospace",
    align: "center",
    baseline: "middle",
  });
  ctx.restore();
}

function drawBoundsBox(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  label: string,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(
    bounds.minX,
    bounds.minY,
    bounds.maxX - bounds.minX,
    bounds.maxY - bounds.minY,
  );
  drawLabel(ctx, label, bounds.minX + 2, bounds.minY - 4, {
    color,
    font: "8px ui-monospace, Consolas, monospace",
  });
  ctx.restore();
}

function drawPill(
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

function drawProjectionPanel(
  ctx: CanvasRenderingContext2D,
  sat: SatResult,
  selectedIndex: number,
): void {
  ctx.save();
  ctx.fillStyle = COLORS.panel;
  roundRectPath(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  drawLabel(ctx, "AXIS PROJECTIONS", PANEL.x + 12, PANEL.y + 18, {
    color: COLORS.muted,
    font: "9px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, "EDGE NORMALS → 1D INTERVALS", PANEL.x + 132, PANEL.y + 18, {
    color: COLORS.dim,
    font: "8px ui-monospace, Consolas, monospace",
  });
  ctx.fillStyle = COLORS.a;
  ctx.fillRect(PANEL.x + PANEL.width - 95, PANEL.y + 13, 5, 5);
  drawLabel(ctx, "A", PANEL.x + PANEL.width - 85, PANEL.y + 18, {
    color: COLORS.a,
    font: "8px ui-monospace, Consolas, monospace",
  });
  ctx.fillStyle = COLORS.b;
  ctx.fillRect(PANEL.x + PANEL.width - 60, PANEL.y + 13, 5, 5);
  drawLabel(ctx, "B", PANEL.x + PANEL.width - 50, PANEL.y + 18, {
    color: COLORS.b,
    font: "8px ui-monospace, Consolas, monospace",
  });

  const labelX = PANEL.x + 12;
  const angleX = labelX + 62;
  const trackX = PANEL.x + 150;
  const trackWidth = PANEL.width - 240;
  const statusX = PANEL.x + PANEL.width - 12;

  sat.axes.forEach((test, index) => {
    const rowY = PANEL.y + 38 + index * 22;
    const selected = index === selectedIndex;
    if (selected) {
      ctx.fillStyle = test.separated
        ? "rgba(224,122,95,0.08)"
        : "rgba(240,198,116,0.06)";
      ctx.fillRect(PANEL.x + 1, rowY - 8, PANEL.width - 2, 18);
      ctx.fillStyle = test.separated ? COLORS.accent : COLORS.gold;
      ctx.fillRect(PANEL.x + 1, rowY - 8, 2, 18);
    }

    const angle = Math.atan2(test.axis.y, test.axis.x);
    let angleDeg = degrees(angle);
    if (angleDeg > 90) angleDeg -= 180;
    if (angleDeg <= -90) angleDeg += 180;

    drawLabel(ctx, `AXIS ${index + 1}`, labelX, rowY, {
      color: selected ? (test.separated ? COLORS.accent : COLORS.gold) : COLORS.muted,
      font: "8px ui-monospace, Consolas, monospace",
      baseline: "middle",
    });
    drawLabel(ctx, `${angleDeg.toFixed(0)}°`, angleX, rowY, {
      color: COLORS.dim,
      font: "8px ui-monospace, Consolas, monospace",
      baseline: "middle",
    });

    ctx.fillStyle = COLORS.panelRow;
    ctx.fillRect(trackX, rowY - 1, trackWidth, 1);

    const low = Math.min(test.a.min, test.b.min);
    const high = Math.max(test.a.max, test.b.max);
    const span = Math.max(high - low, 0.001);
    const map = (value: number): number =>
      trackX + 5 + ((value - low) / span) * (trackWidth - 10);

    const aLeft = map(test.a.min);
    const aRight = map(test.a.max);
    const bLeft = map(test.b.min);
    const bRight = map(test.b.max);
    ctx.fillStyle = COLORS.a;
    ctx.fillRect(aLeft, rowY - 5, Math.max(2, aRight - aLeft), 4);
    ctx.fillStyle = COLORS.b;
    ctx.fillRect(bLeft, rowY + 1, Math.max(2, bRight - bLeft), 4);

    drawLabel(ctx, test.separated ? "SEP" : "OK", statusX, rowY, {
      color: test.separated ? COLORS.accent : COLORS.green,
      font: "8px ui-monospace, Consolas, monospace",
      align: "right",
      baseline: "middle",
    });
  });

  ctx.restore();
}

function drawWorld(
  ctx: CanvasRenderingContext2D,
  evaluated: Evaluated,
  showAabb: boolean,
  selectedIndex: number,
): void {
  const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  background.addColorStop(0, "#07121a");
  background.addColorStop(1, COLORS.bg);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  dotGrid(ctx, WORLD_W, WORLD_H, 24, "rgba(255,255,255,0.035)");

  drawLabel(ctx, "SAT · SEPARATING AXIS THEOREM", ARENA.x, 18, {
    color: COLORS.gold,
    font: "10px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, "EDGE NORMALS → PROJECTION INTERVALS → SEPARATION", ARENA.x, 34, {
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

  if (showAabb) {
    drawBoundsBox(ctx, evaluated.boundsA, "AABB A", COLORS.aabb);
    drawBoundsBox(ctx, evaluated.boundsB, "AABB B", COLORS.aabb);
  }

  if (evaluated.aabbHit && !evaluated.sat.colliding && evaluated.intersection) {
    const { minX, minY, maxX, maxY } = evaluated.intersection;
    ctx.fillStyle = COLORS.falsePositive;
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
    ctx.strokeStyle = "rgba(224,122,95,0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
    ctx.setLineDash([]);
  }

  const selected = evaluated.sat.axes[selectedIndex];
  if (selected) {
    const centerA = {
      x: (evaluated.polyA[0].x + evaluated.polyA[2].x) / 2,
      y: (evaluated.polyA[0].y + evaluated.polyA[2].y) / 2,
    };
    const centerB = {
      x: (evaluated.polyB[0].x + evaluated.polyB[2].x) / 2,
      y: (evaluated.polyB[0].y + evaluated.polyB[2].y) / 2,
    };
    const center = {
      x: (centerA.x + centerB.x) / 2,
      y: (centerA.y + centerB.y) / 2,
    };
    const halfLength = 280;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.x, ARENA.y, ARENA.width, ARENA.height);
    ctx.clip();
    ctx.strokeStyle = selected.separated ? "rgba(224,122,95,0.7)" : "rgba(240,198,116,0.55)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(
      center.x - selected.axis.x * halfLength,
      center.y - selected.axis.y * halfLength,
    );
    ctx.lineTo(
      center.x + selected.axis.x * halfLength,
      center.y + selected.axis.y * halfLength,
    );
    ctx.stroke();
    ctx.restore();
  }

  drawPolygon(ctx, evaluated.polyA, COLORS.a, "A", {
    x: (evaluated.polyA[0].x + evaluated.polyA[2].x) / 2,
    y: (evaluated.polyA[0].y + evaluated.polyA[2].y) / 2,
  });
  drawPolygon(ctx, evaluated.polyB, COLORS.b, "B", {
    x: (evaluated.polyB[0].x + evaluated.polyB[2].x) / 2,
    y: (evaluated.polyB[0].y + evaluated.polyB[2].y) / 2,
  });

  if (evaluated.aabbHit && !evaluated.sat.colliding) {
    drawPill(ctx, "AABB FALSE POSITIVE", ARENA.x + 10, ARENA.y + 10, "left", COLORS.accent);
  }
  drawPill(
    ctx,
    evaluated.sat.colliding ? "SAT HIT" : "SAT MISS",
    ARENA.x + ARENA.width - 10,
    ARENA.y + 10,
    "right",
    evaluated.sat.colliding ? COLORS.accent : COLORS.green,
  );
  drawPill(
    ctx,
    evaluated.aabbHit ? "AABB HIT" : "AABB MISS",
    ARENA.x + ARENA.width - 10,
    ARENA.y + 30,
    "right",
    evaluated.aabbHit && !evaluated.sat.colliding ? COLORS.accent : COLORS.muted,
  );

  drawProjectionPanel(ctx, evaluated.sat, selectedIndex);
}

export const satChapter: Chapter = {
  slug: "sat",
  number: "17",
  navTitle: "分离轴 SAT",
  title: "分离轴定理：旋转矩形怎么碰",
  subtitle: "用每条边的法线把凸多边形投影成一维区间，找到能分开它们的轴。",
  kicker: "第 17 章 · 碰撞进阶",
  summary:
    "拖动并旋转两个矩形，对照 AABB 的误报与 SAT 的分离轴，读懂投影区间面板。",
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
      "分离轴定理演示：拖动和旋转两个矩形，观察 AABB 与 SAT 的差异",
    );

    let shapeA = makeShape(DEFAULT_A);
    let shapeB = makeShape(DEFAULT_B);
    let showAabb = true;
    let view = { scale: 1, x: 0, y: 0 };
    let dragging: "a" | "b" | null = null;
    let dragOffset: Vec2 = { x: 0, y: 0 };

    const angleAControl = rangeControl({
      label: "A 角度",
      min: -90,
      max: 90,
      step: 1,
      value: DEFAULT_A.angleDeg,
      format: (value) => `${Math.round(value)}°`,
    });
    const angleBControl = rangeControl({
      label: "B 角度",
      min: -90,
      max: 90,
      step: 1,
      value: DEFAULT_B.angleDeg,
      format: (value) => `${Math.round(value)}°`,
    });
    const aabbControl = toggleControl("显示 AABB", true);
    const resetButton = button("复位示例");

    const satReadout = readout("SAT 检测");
    const aabbReadout = readout("AABB 粗筛");
    const axisReadout = readout("分离轴");
    const depthReadout = readout("最小重叠");
    readoutsHost.append(
      satReadout.root,
      aabbReadout.root,
      axisReadout.root,
      depthReadout.root,
    );

    function evaluate(): Evaluated {
      const polyA = polygonOf(shapeA);
      const polyB = polygonOf(shapeB);
      const boundsA = polygonBounds(polyA);
      const boundsB = polygonBounds(polyB);
      const sat = satTest(polyA, polyB);
      const aabbHit = boundsOverlap(boundsA, boundsB);
      return {
        polyA,
        polyB,
        boundsA,
        boundsB,
        sat,
        aabbHit,
        intersection: aabbHit ? boundsIntersection(boundsA, boundsB) : null,
      };
    }

    let evaluated = evaluate();

    function selectedAxisIndex(): number {
      const selected = evaluated.sat.minimumAxis ?? evaluated.sat.separatingAxis;
      return selected ? evaluated.sat.axes.indexOf(selected) : -1;
    }

    function updateReadouts(): void {
      const { sat, aabbHit } = evaluated;
      const axisIndex = selectedAxisIndex();

      satReadout.value.textContent = sat.colliding ? "HIT" : "MISS";
      satReadout.value.classList.toggle("is-alert", sat.colliding);
      satReadout.value.classList.toggle("is-ok", !sat.colliding);

      aabbReadout.value.textContent = aabbHit ? "HIT" : "MISS";
      aabbReadout.value.classList.toggle("is-alert", aabbHit && !sat.colliding);
      aabbReadout.value.classList.toggle("is-ok", !aabbHit);

      axisReadout.value.textContent =
        axisIndex >= 0 ? `${axisIndex + 1} / ${sat.axes.length}` : "—";
      axisReadout.value.classList.toggle("is-ok", !sat.colliding);
      const axisLabel = axisReadout.root.querySelector(".readout-label");
      if (axisLabel) {
        axisLabel.textContent = sat.colliding ? "最短重叠轴" : "分离轴";
      }

      depthReadout.value.textContent = sat.colliding ? `${sat.depth.toFixed(1)} px` : "—";
      depthReadout.value.classList.toggle("is-alert", sat.colliding);
    }

    function drawFrame(): void {
      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = (stage.width - worldWidth) / 2;
      const worldY = (stage.height - worldHeight) / 2;
      view = { scale, x: worldX, y: worldY };

      const { ctx } = stage;
      clearStage(stage, COLORS.bg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);
      drawWorld(ctx, evaluated, showAabb, selectedAxisIndex());
      ctx.restore();
    }

    function refresh(): void {
      evaluated = evaluate();
      updateReadouts();
      drawFrame();
    }

    function keepShapeInside(shape: Shape): void {
      const bounds = polygonBounds(polygonOf(shape));
      const padding = 8;
      let dx = 0;
      let dy = 0;
      if (bounds.minX < ARENA.x + padding) dx = ARENA.x + padding - bounds.minX;
      else if (bounds.maxX > ARENA.x + ARENA.width - padding) {
        dx = ARENA.x + ARENA.width - padding - bounds.maxX;
      }
      if (bounds.minY < ARENA.y + padding) dy = ARENA.y + padding - bounds.minY;
      else if (bounds.maxY > ARENA.y + ARENA.height - padding) {
        dy = ARENA.y + ARENA.height - padding - bounds.maxY;
      }
      shape.center.x += dx;
      shape.center.y += dy;
    }

    function toWorld(event: PointerEvent): Vec2 {
      const point = pointerToStage(stage, event);
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    function hitShape(point: Vec2): "a" | "b" | null {
      if (pointInPolygon(point, polygonOf(shapeB))) return "b";
      if (pointInPolygon(point, polygonOf(shapeA))) return "a";
      return null;
    }

    function onPointerDown(event: PointerEvent): void {
      const point = toWorld(event);
      const hit = hitShape(point);
      if (!hit) return;
      const shape = hit === "a" ? shapeA : shapeB;
      dragging = hit;
      dragOffset = { x: point.x - shape.center.x, y: point.y - shape.center.y };
      stage.canvas.style.cursor = "grabbing";
      event.preventDefault();
    }

    function onPointerMove(event: PointerEvent): void {
      const point = toWorld(event);
      if (!dragging) {
        const hovered = event.target === stage.canvas && hitShape(point) !== null;
        stage.canvas.style.cursor = hovered ? "grab" : "default";
        return;
      }

      const shape = dragging === "a" ? shapeA : shapeB;
      shape.center = { x: point.x - dragOffset.x, y: point.y - dragOffset.y };
      keepShapeInside(shape);
      refresh();
      event.preventDefault();
    }

    function onPointerUp(): void {
      if (!dragging) return;
      dragging = null;
      stage.canvas.style.cursor = "grab";
    }

    function onPointerLeave(): void {
      if (!dragging) stage.canvas.style.cursor = "default";
    }

    stage.canvas.addEventListener("pointerdown", onPointerDown);
    stage.canvas.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    angleAControl.input.addEventListener("input", () => {
      shapeA.angle = radians(Number(angleAControl.input.value));
      refresh();
    });
    angleBControl.input.addEventListener("input", () => {
      shapeB.angle = radians(Number(angleBControl.input.value));
      refresh();
    });

    aabbControl.input.addEventListener("change", () => {
      showAabb = aabbControl.input.checked;
      drawFrame();
    });

    resetButton.addEventListener("click", () => {
      shapeA = makeShape(DEFAULT_A);
      shapeB = makeShape(DEFAULT_B);
      angleAControl.input.value = String(DEFAULT_A.angleDeg);
      angleAControl.output.textContent = `${DEFAULT_A.angleDeg}°`;
      angleBControl.input.value = String(DEFAULT_B.angleDeg);
      angleBControl.output.textContent = `${DEFAULT_B.angleDeg}°`;
      refresh();
    });

    controlsHost.append(
      angleAControl.root,
      angleBControl.root,
      aabbControl.root,
      resetButton,
    );

    const satAxesCodeHost = root.querySelector<HTMLElement>("[data-code-sat-axes]");
    if (satAxesCodeHost) {
      satAxesCodeHost.append(codeBlock("sat-axes.ts", satAxesCode));
    }
    const satTestCodeHost = root.querySelector<HTMLElement>("[data-code-sat-test]");
    if (satTestCodeHost) {
      satTestCodeHost.append(codeBlock("sat-test.ts", satTestCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "两个凸多边形在某条候选轴上的投影区间完全不重叠，说明什么？",
          options: [
            { text: "它们一定会发生碰撞，需要继续推开" },
            { text: "需要先检查 AABB，才能确定是否碰撞" },
            {
              text: "它们在这条轴上存在分离间隙，因此没有碰撞",
              correct: true,
            },
            { text: "只有圆形物体才会出现这种情况" },
          ],
          hint:
            "SAT 的目标不是找到重叠，而是尝试找一条能把两个形状分开的轴。投影之间有空隙，就说明这条轴做到了。",
          explanation:
            "这条轴上的投影没有交集，说明沿这个方向可以把两个凸形分开，因此它们没有碰撞。SAT 一旦找到分离轴就可以提前结束；只有所有候选轴的投影都重叠，才判定碰撞。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({
          slug: "continuous-collision",
          number: "18",
          navTitle: "连续碰撞",
        }),
      );
    }

    updateReadouts();
    drawFrame();
    const stopLoop = startLoop(() => {
      drawFrame();
    });

    return () => {
      stopLoop();
      stage.canvas.removeEventListener("pointerdown", onPointerDown);
      stage.canvas.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      stage.destroy();
    };
  },
};
