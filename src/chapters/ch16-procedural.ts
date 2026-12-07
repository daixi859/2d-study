/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 16 章：程序化生成。先承认它不是“纯随机”：算法、参数与 seed
 * 共同决定输出。然后用元胞自动机生成洞穴，再用 Flood Fill 检查
 * 生成结果是否真的能走通——生成成功不等于关卡可玩。
 */
import {
  countFloors,
  findCaveRegions,
  generateCave,
  type Cave,
  type CaveRegion,
} from "../core/procedural";
import { clearStage, createStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const GRID_W = 56;
const GRID_H = 28;
const CELL = 10;
const MAP_X = 80;
const MAP_Y = 66;
const MAP_W = GRID_W * CELL;
const MAP_H = GRID_H * CELL;

const SEED_MAX = 300;
const DEFAULT_SEED = 50;
const CAVE_FILL = 0.62;
const CAVE_SMOOTH_STEPS = 3;

const COLORS = {
  bg: "#050b0f",
  mapBg: "#0a1318",
  wall: "#111e25",
  wallLight: "#172a31",
  floor: "#23423a",
  floorAlt: "#284a40",
  floorEdge: "rgba(161,214,177,0.2)",
  isolated: "#3d2524",
  isolatedAlt: "#472b29",
  isolatedEdge: "rgba(224,122,95,0.4)",
  entrance: "#8fd3a3",
  exit: "#f0c674",
  exitGlow: "rgba(240,198,116,0.22)",
  text: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  green: "#8fd3a3",
  accent: "#e07a5f",
  panel: "rgba(5,10,13,0.82)",
  panelEdge: "rgba(255,255,255,0.12)",
  mapEdge: "rgba(240,198,116,0.22)",
} as const;

interface CaveState {
  cave: Cave;
  regions: CaveRegion[];
  main: CaveRegion | null;
  mainSet: Set<number>;
  entrance: number;
  exit: number;
  totalFloors: number;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      程序化生成不是“每次都换一张随机地图”。它是一条<strong>算法</strong>：
      同样的输入会得到同样的输出。把伪随机数生成器接上一个 seed，
      就能在不存整张地图的情况下，反复得到同一个世界。
    </p>
    <p>
      拖动“种子”滑块，观察洞穴怎样随 seed 改变；再关闭“只保留主连通区”，
      看看生成器留下的孤立洞窟。出口只放在主区域里，所以即使显示孤立区，
      从入口到出口仍然能走通。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 16 · 程序化洞穴</span>
      <span class="demo-eyebrow">Canvas · seed → cellular automata → flood fill</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      同一种子会得到同一张地图；修改 seed 或生成参数，才会得到另一张。
      关闭“只保留主连通区”后，红色格子是生成出来、却无法从主区域走到的洞窟；
      真正做关卡时，要么封住它们，要么凿一条隧道连进主区域。
    </p>
  </div>

  <section class="lesson-section">
    <h2>程序化 ≠ 纯随机</h2>
    <p>
      原书把两件事区分得很清楚：程序化生成强调存在一条<strong>生成过程</strong>，
      同样的输入产生同样的输出；随机生成则引入随机元素，通常每次结果不同。
      随机数生成器一旦接受 seed，随机过程也可以变成可复现的：seed 决定序列的起点，
      算法决定怎样把序列变成内容。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>方式</th><th>输入</th><th>输出</th><th>例子</th></tr>
        </thead>
        <tbody>
          <tr><td>固定程序化</td><td>规则与部件表</td><td>每次相同</td><td>按公式拼出同一把武器</td></tr>
          <tr><td>带 seed 的随机生成</td><td>seed + 规则 + 参数</td><td>同输入必同输出</td><td>本节的洞穴地图</td></tr>
          <tr><td>无 seed 的随机生成</td><td>规则 + 运行时随机源</td><td>每次不同</td><td>每次开局都换地图</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">seed 不是存档</p>
      <p>
        保存 seed 只能保证“重新生成时还是这个世界”。玩家炸掉的墙、捡走的道具、
        改过的房间，仍然需要单独保存；原书也提醒，程序化世界里的编辑要另找办法持久化。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>从噪点到洞穴：元胞自动机</h2>
    <p>
      先把每个格子按 seed 随机标成地面或墙，再反复让每个格子观察周围的 8 个邻居：
      邻居里至少 5 格是地面，它下一轮就保持/变成地面，否则变成墙。
      几轮之后，尖锐的噪点会收缩、合并成有边界的洞窟。每一步仍然只依赖 seed，
      所以整个过程可以随时重放。
    </p>
    <div data-code-seed></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>参数</th><th>本例取值</th><th>作用</th></tr>
        </thead>
        <tbody>
          <tr><td>seed</td><td>1–300，默认 50</td><td>选择伪随机序列的起点</td></tr>
          <tr><td>网格</td><td>56 × 28</td><td>决定地图的格子分辨率</td></tr>
          <tr><td>初始地面率</td><td>62%</td><td>控制洞穴的“胖瘦”</td></tr>
          <tr><td>平滑轮数</td><td>3</td><td>轮数越多，边界越规整</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="lesson-section">
    <h2>生成完还要验货：Flood Fill</h2>
    <p>
      地图画出来不代表关卡能玩。用四邻域 Flood Fill 从一块地面出发，
      能走到的格子组成一个连通区；把所有地面分成若干块后，最大的那块通常才是主区域。
      本例的入口和出口都从主区域里选，孤立洞窟只作为“生成器的副产品”显示。
    </p>
    <div data-code-connectivity></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>现象</th><th>原因</th><th>处理</th></tr>
        </thead>
        <tbody>
          <tr><td>地图上有一块走不到的洞窟</td><td>四邻域不连通</td><td>封住、凿隧道，或重掷 seed</td></tr>
          <tr><td>出口落在孤岛上</td><td>只在“地面”里随机选点</td><td>只在主连通区里放置关键对象</td></tr>
          <tr><td>同 seed 重开却不一样</td><td>参数变了，或用了无 seed 的随机源</td><td>把 seed 和全部参数一起保存</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">“能生成”与“能玩”是两件事</p>
      <p>
        原书把“生成出无法通关的世界”列为程序化生成的风险之一。
        所以生成器后面要接验证器：检查连通性、可达出口、必要资源是否落在可达区域，
        验证失败就重试或修补。验证器本身也可以做成纯函数并写测试。
      </p>
    </div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const seedCode = `// Mulberry32：同一个 seed 给出同一条伪随机序列
function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = createSeededRandom(50);
const cells = new Uint8Array(width * height);

// 初始噪点：随机决定地面，外圈留墙
for (let y = 1; y < height - 1; y++) {
  for (let x = 1; x < width - 1; x++) {
    cells[y * width + x] = random() < 0.62 ? 1 : 0;
  }
}

// 每轮看 8 邻域：至少 5 格地面才留下
for (let step = 0; step < 3; step++) {
  const next = new Uint8Array(cells.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          neighbors += cells[(y + dy) * width + x + dx];
        }
      }
      next[y * width + x] = neighbors >= 5 ? 1 : 0;
    }
  }
  cells = next;
}`;

const connectivityCode = `// 四邻域 Flood Fill：斜着相邻不算连通
function findCaveRegions(cave) {
  const { width, height, cells } = cave;
  const visited = new Uint8Array(cells.length);
  const regions = [];

  for (let start = 0; start < cells.length; start++) {
    if (!cells[start] || visited[start]) continue;

    const region = [];
    const queue = [start];
    let head = 0;
    visited[start] = 1;

    while (head < queue.length) {
      const index = queue[head++];
      region.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      const neighbors = [
        x > 0 ? index - 1 : -1,
        x < width - 1 ? index + 1 : -1,
        y > 0 ? index - width : -1,
        y < height - 1 ? index + width : -1,
      ];
      for (const n of neighbors) {
        if (n < 0 || visited[n] || cells[n] !== 1) continue;
        visited[n] = 1;
        queue.push(n);
      }
    }
    regions.push({ cells: region, size: region.length });
  }

  // 面积最大的连通区才是主区域
  return regions.sort((a, b) => b.size - a.size);
}

// 生成之后先验货：出口只能放在主区域里
const regions = findCaveRegions(cave);
const main = regions[0];
const reachable = main.size / countFloors(cave);`;

function formatSeed(seed: number): string {
  return `#${String(seed).padStart(4, "0")}`;
}

function formatPercent(ratio: number): string {
  return `${Math.round(ratio * 100)}%`;
}

function pickEndpoints(cells: readonly number[], width: number): [number, number] {
  if (cells.length === 0) return [-1, -1];
  let entrance = cells[0];
  let exit = cells[cells.length - 1];
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;

  for (const index of cells) {
    const x = index % width;
    if (x < minX) {
      minX = x;
      entrance = index;
    }
    if (x > maxX) {
      maxX = x;
      exit = index;
    }
  }

  if (entrance === exit && cells.length > 1) {
    entrance = cells[0];
    exit = cells[cells.length - 1];
  }
  return [entrance, exit];
}

function buildState(seed: number): CaveState {
  const cave = generateCave({
    seed,
    width: GRID_W,
    height: GRID_H,
    fill: CAVE_FILL,
    smoothSteps: CAVE_SMOOTH_STEPS,
  });
  const regions = findCaveRegions(cave);
  const main = regions[0] ?? null;
  const mainSet = new Set(main?.cells ?? []);
  const [entrance, exit] = pickEndpoints(main?.cells ?? [], GRID_W);
  return {
    cave,
    regions,
    main,
    mainSet,
    entrance,
    exit,
    totalFloors: countFloors(cave),
  };
}

function drawWallCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seed: number,
): void {
  const px = MAP_X + x * CELL;
  const py = MAP_Y + y * CELL;
  const hash = (x * 13 + y * 29 + seed * 7) % 11;
  ctx.fillStyle = hash === 0 ? COLORS.wallLight : COLORS.wall;
  ctx.fillRect(px, py, CELL, CELL);
  if (hash === 4) {
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(px + 3, py + 3, 2, 2);
  }
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.fillRect(px, py + CELL - 1, CELL, 1);
}

function drawFloorCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  seed: number,
  isolated: boolean,
  isFloorVisible: (index: number) => boolean,
): void {
  const index = y * GRID_W + x;
  const px = MAP_X + x * CELL;
  const py = MAP_Y + y * CELL;
  const hash = (x * 37 + y * 71 + seed * 17) % 13;

  if (isolated) {
    ctx.fillStyle = hash % 3 === 0 ? COLORS.isolatedAlt : COLORS.isolated;
  } else {
    ctx.fillStyle = hash % 4 === 0 ? COLORS.floorAlt : COLORS.floor;
  }
  ctx.fillRect(px, py, CELL, CELL);

  // 朝向墙的边亮一点，洞穴的轮廓才清楚。
  const edgeColor = isolated ? COLORS.isolatedEdge : COLORS.floorEdge;
  ctx.fillStyle = edgeColor;
  if (!isFloorVisible(index - GRID_W)) ctx.fillRect(px, py, CELL, 1);
  if (!isFloorVisible(index + GRID_W)) ctx.fillRect(px, py + CELL - 1, CELL, 1);
  if (!isFloorVisible(index - 1)) ctx.fillRect(px, py, 1, CELL);
  if (!isFloorVisible(index + 1)) ctx.fillRect(px + CELL - 1, py, 1, CELL);

  ctx.fillStyle = "rgba(0,0,0,0.13)";
  ctx.fillRect(px, py + CELL - 1, CELL, 1);

  if (isolated && (x + y) % 3 === 0) {
    ctx.strokeStyle = "rgba(224,122,95,0.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 2, py + CELL - 2);
    ctx.lineTo(px + CELL - 2, py + 2);
    ctx.stroke();
  } else if (!isolated && hash === 0) {
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(px + 4, py + 4, 1.5, 1.5);
  }
}

function drawMarkerLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
): void {
  const font = "7px ui-monospace, Consolas, monospace";
  ctx.save();
  ctx.font = font;
  const padding = 4;
  const width = Math.ceil(ctx.measureText(text).width) + padding * 2;
  const height = 11;
  ctx.fillStyle = "rgba(5,10,13,0.84)";
  roundRectPath(ctx, x - width / 2, y - height / 2, width, height, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawLabel(ctx, text, x, y + 0.5, {
    color,
    font,
    align: "center",
    baseline: "middle",
  });
  ctx.restore();
}

function drawMarker(
  ctx: CanvasRenderingContext2D,
  index: number,
  kind: "entrance" | "exit",
  time: number,
): void {
  if (index < 0) return;
  const cx = MAP_X + (index % GRID_W) * CELL + CELL / 2;
  const cy = MAP_Y + Math.floor(index / GRID_W) * CELL + CELL / 2;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.5);

  ctx.save();
  if (kind === "entrance") {
    ctx.fillStyle = `rgba(143,211,163,${0.12 + pulse * 0.08})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.entrance;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.entrance;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = `rgba(240,198,116,${0.12 + pulse * 0.1})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = COLORS.exit;
    ctx.fillRect(-2.8, -2.8, 5.6, 5.6);
    ctx.strokeStyle = "rgba(5,10,13,0.8)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-2.8, -2.8, 5.6, 5.6);
  }
  ctx.restore();

  drawMarkerLabel(
    ctx,
    kind === "entrance" ? "IN" : "OUT",
    cx,
    cy - 12,
    kind === "entrance" ? COLORS.entrance : COLORS.exit,
  );
}

function drawLegend(ctx: CanvasRenderingContext2D): void {
  const y = MAP_Y + MAP_H + 20;
  const items: { label: string; color: string; secondColor?: string }[] = [
    { label: "WALL", color: COLORS.wallLight },
    { label: "MAIN CAVE", color: COLORS.floor },
    { label: "ISOLATED", color: COLORS.isolated },
    { label: "IN / OUT", color: COLORS.entrance, secondColor: COLORS.exit },
  ];
  const positions = [MAP_X, MAP_X + 100, MAP_X + 222, MAP_X + 345];

  items.forEach((item, index) => {
    const x = positions[index];
    ctx.fillStyle = item.color;
    ctx.fillRect(x, y - 3, 6, 6);
    if (item.secondColor) {
      ctx.fillStyle = item.secondColor;
      ctx.fillRect(x + 9, y - 3, 6, 6);
    }
    drawLabel(ctx, item.label, x + (item.secondColor ? 21 : 12), y, {
      color: COLORS.muted,
      font: "9px ui-monospace, Consolas, monospace",
      baseline: "middle",
    });
  });

  drawLabel(ctx, "FLOOD FILL · 4-NEIGHBOR", MAP_X + MAP_W, y, {
    color: COLORS.dim,
    font: "9px ui-monospace, Consolas, monospace",
    align: "right",
    baseline: "middle",
  });
}

function drawWorld(
  ctx: CanvasRenderingContext2D,
  state: CaveState,
  seed: number,
  preserveMain: boolean,
  time: number,
): void {
  const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  background.addColorStop(0, "#061018");
  background.addColorStop(1, COLORS.bg);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  dotGrid(ctx, WORLD_W, WORLD_H, 24, "rgba(255,255,255,0.035)");

  ctx.save();
  ctx.fillStyle = COLORS.mapBg;
  roundRectPath(ctx, MAP_X - 8, MAP_Y - 8, MAP_W + 16, MAP_H + 16, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.mapEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const isFloorVisible = (index: number): boolean => {
    if (index < 0 || index >= state.cave.cells.length) return false;
    if (state.cave.cells[index] !== 1) return false;
    return !preserveMain || state.mainSet.has(index);
  };

  for (let y = 0; y < GRID_H; y += 1) {
    for (let x = 0; x < GRID_W; x += 1) {
      const index = y * GRID_W + x;
      const isFloor = state.cave.cells[index] === 1;
      const isMain = state.mainSet.has(index);
      if (isMain) {
        drawFloorCell(ctx, x, y, seed, false, isFloorVisible);
      } else if (isFloor && !preserveMain) {
        drawFloorCell(ctx, x, y, seed, true, isFloorVisible);
      } else {
        drawWallCell(ctx, x, y, seed);
      }
    }
  }

  drawMarker(ctx, state.entrance, "entrance", time);
  drawMarker(ctx, state.exit, "exit", time);

  drawLabel(ctx, `SEEDED CAVE · ${formatSeed(seed)}`, MAP_X, 18, {
    color: COLORS.gold,
    font: "10px ui-monospace, Consolas, monospace",
  });
  drawLabel(
    ctx,
    `${GRID_W} × ${GRID_H} · ${CAVE_SMOOTH_STEPS} SMOOTHING PASSES · SAME SEED → SAME CAVE`,
    MAP_X,
    36,
    {
      color: COLORS.muted,
      font: "9px ui-monospace, Consolas, monospace",
    },
  );

  drawLegend(ctx);
}

function drawTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: CanvasTextAlign,
  color: string,
): void {
  const font = "10px ui-monospace, Consolas, monospace";
  ctx.save();
  ctx.font = font;
  const padding = 8;
  const height = 20;
  const width = Math.ceil(ctx.measureText(text).width) + padding * 2;
  const left = align === "right" ? x - width : x;
  ctx.fillStyle = "rgba(5,10,13,0.8)";
  roundRectPath(ctx, left, y, width, height, 5);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawLabel(ctx, text, left + padding, y + height / 2 + 0.5, {
    color,
    font,
    baseline: "middle",
  });
  ctx.restore();
}

export const proceduralChapter: Chapter = {
  slug: "procedural",
  number: "16",
  navTitle: "程序化生成",
  title: "程序化洞穴：同一种子，同一个世界",
  subtitle: "用 seed 让随机生成可复现，再用 Flood Fill 检查生成结果能不能走通。",
  kicker: "第 16 章 · 生成与验证",
  summary:
    "拖动种子生成洞穴，关闭主连通区保护，观察孤立洞窟如何让关卡变得不可用。",
  source: {
    path: "chapters/006_Advanced_Topics/005_Procedural.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/005_Procedural.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.setAttribute("aria-label", "程序化洞穴演示：种子、主连通区与孤立洞窟");

    let seed = DEFAULT_SEED;
    let state = buildState(seed);
    let preserveMain = true;
    let sceneTime = 0;

    const seedControl = rangeControl({
      label: "种子",
      min: 1,
      max: SEED_MAX,
      step: 1,
      value: seed,
      format: formatSeed,
    });
    const preserveControl = toggleControl("只保留主连通区", true);
    const nextSeedButton = button("下一个种子");

    const seedReadout = readout("种子");
    const mainReadout = readout("主区域");
    const islandReadout = readout("孤立区");
    const reachableReadout = readout("可达面积");
    readoutsHost.append(
      seedReadout.root,
      mainReadout.root,
      islandReadout.root,
      reachableReadout.root,
    );

    function reachableRatio(): number {
      if (state.totalFloors === 0) return 0;
      return state.main ? state.main.size / state.totalFloors : 0;
    }

    function updateReadouts(): void {
      const mainSize = state.main?.size ?? 0;
      const islands = Math.max(0, state.regions.length - 1);
      const displayRatio = preserveMain ? (mainSize > 0 ? 1 : 0) : reachableRatio();
      seedReadout.value.textContent = formatSeed(seed);
      mainReadout.value.textContent = `${mainSize} 格`;
      islandReadout.value.textContent = `${islands} 块`;
      reachableReadout.value.textContent = formatPercent(displayRatio);
      reachableReadout.value.classList.toggle("is-ok", displayRatio === 1);
      reachableReadout.value.classList.toggle("is-alert", displayRatio < 1);
    }

    function regenerate(nextSeed: number): void {
      seed = nextSeed;
      state = buildState(seed);
      updateReadouts();
      drawFrame();
    }

    seedControl.input.addEventListener("input", () => {
      regenerate(Number(seedControl.input.value));
    });

    preserveControl.input.addEventListener("change", () => {
      preserveMain = preserveControl.input.checked;
      updateReadouts();
      drawFrame();
    });

    nextSeedButton.addEventListener("click", () => {
      const nextSeed = (seed % SEED_MAX) + 1;
      seedControl.input.value = String(nextSeed);
      seedControl.output.textContent = formatSeed(nextSeed);
      regenerate(nextSeed);
    });

    controlsHost.append(
      seedControl.root,
      preserveControl.root,
      nextSeedButton,
    );

    function drawFrame(): void {
      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = (stage.width - worldWidth) / 2;
      const worldY = (stage.height - worldHeight) / 2;
      const { ctx } = stage;

      clearStage(stage, COLORS.bg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);
      drawWorld(ctx, state, seed, preserveMain, sceneTime);
      ctx.restore();

      const displayRatio = preserveMain
        ? state.main
          ? 1
          : 0
        : reachableRatio();
      drawTag(
        ctx,
        preserveMain ? "MAIN ONLY" : "ISLANDS VISIBLE",
        stage.width - 12,
        12,
        "right",
        preserveMain ? COLORS.green : COLORS.accent,
      );
      drawTag(
        ctx,
        `REACHABLE ${formatPercent(displayRatio)}`,
        stage.width - 12,
        38,
        "right",
        displayRatio === 1 ? COLORS.gold : COLORS.accent,
      );
    }

    const seedCodeHost = root.querySelector<HTMLElement>("[data-code-seed]");
    if (seedCodeHost) seedCodeHost.append(codeBlock("seeded-cave.ts", seedCode));
    const connectivityCodeHost =
      root.querySelector<HTMLElement>("[data-code-connectivity]");
    if (connectivityCodeHost) {
      connectivityCodeHost.append(
        codeBlock("cave-connectivity.ts", connectivityCode),
      );
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "用同一个 seed 和同一组生成参数再次运行算法，应该得到什么？",
          options: [
            { text: "一张完全不同的地图，因为随机数每次重来" },
            {
              text: "同一张地图，因为伪随机序列由 seed 决定",
              correct: true,
            },
            { text: "只有墙壁数量相同，布局会变化" },
            { text: "地图会随浏览器窗口尺寸变化" },
          ],
          hint:
            "伪随机数生成器需要一个起点。seed 固定时，它产出的序列也固定；窗口尺寸只影响显示。",
          explanation:
            "同一条算法、同一组参数、同一个 seed 会得到同一条伪随机序列，因此地图完全一致。想换地图，就换 seed 或生成参数；seed 也可以被保存下来，用于重现关卡。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "sat", number: "17", navTitle: "分离轴 SAT" }),
      );
    }

    updateReadouts();
    drawFrame();
    const stopLoop = startLoop((dt) => {
      sceneTime += dt;
      drawFrame();
    });

    return () => {
      stopLoop();
      stage.destroy();
    };
  },
};
