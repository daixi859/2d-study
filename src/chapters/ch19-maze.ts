/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 19 章：迷宫生成。随机只负责选择方向，结构来自算法：
 * 完美迷宫是格子图上的一棵生成树，连通、无环、任意两格恰有一条路径。
 * 同一 seed 下对比递归回溯与 Binary Tree，再用 BFS 画出解路径。
 */
import {
  generateMaze,
  mazeStats,
  solveMaze,
  type Maze,
  type MazeAlgorithm,
  type MazeStats,
} from "../core/maze";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import {
  button,
  rangeControl,
  readout,
  segmentedControl,
  toggleControl,
} from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;

const GRID_WIDTH = 27;
const GRID_HEIGHT = 15;
const TILE = 10;
const TILE_WIDTH = GRID_WIDTH * 2 + 1;
const TILE_HEIGHT = GRID_HEIGHT * 2 + 1;
const MAP_WIDTH = TILE_WIDTH * TILE;
const MAP_HEIGHT = TILE_HEIGHT * TILE;
const MAP_X = Math.round((WORLD_W - MAP_WIDTH) / 2);
const MAP_Y = 52;

const DEFAULT_SEED = 19;
const SEED_MAX = 240;

const ALGORITHM_LABELS: Record<MazeAlgorithm, string> = {
  "recursive-backtracker": "递归回溯",
  "binary-tree": "Binary Tree",
};

const ALGORITHM_TAGS: Record<MazeAlgorithm, string> = {
  "recursive-backtracker": "RECURSIVE BACKTRACKER",
  "binary-tree": "BINARY TREE",
};

const COLORS = {
  bg: "#050b0f",
  mapBg: "#0a1318",
  wall: "#101c23",
  wallAlt: "#14232b",
  floor: "#214038",
  floorAlt: "#274a41",
  floorEdge: "rgba(161,214,177,0.2)",
  solution: "#f0c674",
  solutionGlow: "rgba(240,198,116,0.16)",
  start: "#8fd3a3",
  goal: "#f0c674",
  gold: "#f0c674",
  green: "#8fd3a3",
  text: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  panel: "rgba(5,10,13,0.88)",
  panelEdge: "rgba(255,255,255,0.12)",
  mapEdge: "rgba(240,198,116,0.22)",
  hover: "rgba(255,255,255,0.34)",
} as const;

interface MazeState {
  maze: Maze;
  stats: MazeStats;
  solution: number[];
}

interface HoverInfo {
  tile: number;
  degree: number;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      原书把迷宫生成放在“其他算法”里：它不依赖复杂渲染，却能把随机数变成有结构的地图。
      随机只负责选择方向，真正的结构来自算法。一个<strong>完美迷宫</strong>里，
      任意两个格子之间恰好只有一条路径：所有格子连通，而且没有环。
      把格子看成节点、打通的相邻墙看成边，这就是一棵<strong>生成树</strong>。
    </p>
    <p>
      在同一个 seed 下切换“递归回溯”和“Binary Tree”。读数里的“通道格数”会保持不变，
      但死胡同数量和解路径长度会明显分开。打开“显示解路径”观察 BFS 找到的最短路；
      把鼠标移到通道格上，还能看出它是死胡同、走廊还是岔路。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 19 · 两种迷宫算法</span>
      <span class="demo-eyebrow">Canvas · seeded random → spanning tree → BFS</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      “重新生成”会用当前 seed 再跑一遍：迷宫结构不变，说明同一 seed 可复现。
      换算法或换 seed 才会得到另一座迷宫。通道格数相同不是巧合：两座迷宫都是生成树，
      405 个格子只需要 404 条连接（边）；死胡同与解路径才体现算法的偏置。
    </p>
  </div>

  <section class="lesson-section">
    <h2>完美迷宫是一棵生成树</h2>
    <p>
      把每一格看成一个节点。打通两格之间的墙，就在它们之间连一条边。完美迷宫要求：
      从任意一格都能走到任意另一格（连通），并且任意两格之间只有一条路（无环）。
      在图论里，连通且无环的图就是树；一棵有 <code>N</code> 个节点的树恰好有
      <code>N − 1</code> 条边。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>迷宫里的东西</th><th>图论里的对应</th><th>本例（27 × 15）</th></tr>
        </thead>
        <tbody>
          <tr><td>405 个迷宫格子</td><td>节点</td><td><code>N = 405</code></td></tr>
          <tr><td>打通的相邻墙</td><td>边</td><td><code>N − 1 = 404</code> 条</td></tr>
          <tr><td>可通行瓦片</td><td>格子 + 每条边一个连接瓦片</td><td><code>405 + 404 = 809</code></td></tr>
          <tr><td>从起点 BFS</td><td>连通性检查</td><td>全部 809 格可达</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">多打通一堵墙，就会多一个环</p>
      <p>
        在完美迷宫里再打通一堵额外的墙，就会创建一条环：原来唯一的路变成两条。
        这时迷宫仍然连通，但已经不再是树，<code>N − 1</code> 条边的公式也不再成立。
        如果系统地打通大部分死胡同，得到的就是 braid maze（编织迷宫），走起来选择更多；
        只打通一堵墙只是给树加了一个环，还称不上完整的 braid。很多游戏会故意在生成后
        打通一部分死胡同，用“无环”换更开阔的路线。
      </p>
      <p>
        “完美”描述的是拓扑性质，不是游戏性。只有唯一路径的迷宫可能很枯燥；
        先保证连通无环，再按玩法加房间、环路或捷径，是更常见的关卡流程。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>两种挖法，两种偏置</h2>
    <p>
      递归回溯就是随机化的深度优先搜索：从一格出发，随机挑一个未访问的邻居，
      打通并前进；走到死路就沿栈回退，直到所有格子都访问过。它容易写出很长的走廊
      和很深的支路，死胡同相对少。原书提醒递归版在很大的地图上可能栈溢出，
      所以核心实现使用显式栈。
    </p>
    <p>
      Binary Tree 更简单：从右下角开始，每个格子只向上或向左打通，且只选一个方向。
      顶行只能向左，左列只能向上，左上角没有父边。每个非根格子恰好有一条父边，
      所以天然得到 <code>N − 1</code> 条边，连通且无环。代价是明显的偏置：
      它没有十字路口，所有死胡同都朝上或朝左；从左上到右下，唯一路径只能向下或向右，
      长度固定在 <code>w + h − 1</code> 个格子。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>算法</th><th>结构特征</th><th>死胡同</th><th>左上 → 右下</th></tr>
        </thead>
        <tbody>
          <tr><td>递归回溯</td><td>长走廊、深支路</td><td>少</td><td>绕路，长度随 seed 变</td></tr>
          <tr><td>Binary Tree</td><td>每格向上/向左，无十字路口</td><td>多而短</td><td>只向下/向右，长度固定</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      原书还列出 Randomized Kruskal、Recursive Division 与 Eller；它们都能生成连通无环的迷宫，
      但构造方式不同：Kruskal 随机选边并合并集合，Eller 逐行维护集合并向下连接，
      Recursive Division 从整片空地递归加墙、再在墙上留缺口。它们的偏置也各不相同。
      本节选递归回溯与 Binary Tree，是因为两者的结构差异在读数上最直观。
    </p>
    <div data-code-carve></div>
    <div class="callout">
      <p class="callout-title">同一 seed 不等于同一张图</p>
      <p>
        seed 只固定伪随机序列。算法怎样使用这些随机数、把选择映射成墙，是生成器的一部分。
        所以完整的输入是“seed + 算法 + 尺寸 + 参数”；少记一项，就无法复现同一座迷宫。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>用 BFS 找解路径</h2>
    <p>
      生成之后要验证，也要能画出从起点到终点的路。通道瓦片之间的移动代价都是 1，
      所以 BFS 就够了：队列按层扩展，第一次到达终点时经过的边数最少；再用
      <code>parent</code> 数组从终点回溯，就得到解路径。第 7 章的 A* 适合有启发式的场景；
      这里的网格很小，而且没有权重差异，BFS 更直接。
    </p>
    <div data-code-solve></div>
    <p>
      读数里的“解路径长度”按瓦片数计，包含起点和终点。Binary Tree 的路径长度不随
      seed 变化，因为它的唯一路径被算法限制成单调的向下/向右；换成格子是
      <code>w + h − 1</code> 个，换成瓦片读数则是 <code>2(w + h − 1) − 1</code>。
      递归回溯的路径会绕开自己挖出的深支路，通常更长，也更随 seed 波动。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const carveCode = `// 每个格子用四位表示四面墙：N=1, E=2, S=4, W=8
const WALL = [1, 2, 4, 8];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const OPPOSITE = [2, 3, 0, 1];

// 打通 from 与相邻格之间的墙，返回相邻格索引
function carve(walls, width, from, direction) {
  const to = from + DY[direction] * width + DX[direction];
  walls[from] &= ~WALL[direction];
  walls[to] &= ~WALL[OPPOSITE[direction]];
  return to;
}

// 随机 DFS：显式栈替代递归，避免大地图把调用栈撑爆
function recursiveBacktracker(width, height, random) {
  const walls = new Uint8Array(width * height).fill(15);
  const visited = new Uint8Array(walls.length);
  const stack = [0];
  visited[0] = 1;

  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = [];
    for (let direction = 0; direction < 4; direction++) {
      const nx = (current % width) + DX[direction];
      const ny = Math.floor(current / width) + DY[direction];
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (!visited[ny * width + nx]) options.push(direction);
    }

    if (!options.length) {
      stack.pop();
      continue;
    }

    const direction = options[Math.floor(random() * options.length)];
    const next = carve(walls, width, current, direction);
    visited[next] = 1;
    stack.push(next);
  }

  return walls;
}

// Binary Tree：每格只向上或向左挖一条边
function binaryTree(width, height, random) {
  const walls = new Uint8Array(width * height).fill(15);
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const options = [];
      if (y > 0) options.push(0); // NORTH
      if (x > 0) options.push(3); // WEST
      if (!options.length) continue;
      const direction = options[Math.floor(random() * options.length)];
      carve(walls, width, y * width + x, direction);
    }
  }
  return walls;
}`;

const solveCode = `// 通道代价都是 1：BFS 第一次到达终点就是最短路径
function solveMaze(tiles, tileWidth, start, goal) {
  const parent = new Int32Array(tiles.length).fill(-1);
  const visited = new Uint8Array(tiles.length);
  const queue = [start];
  let head = 0;
  visited[start] = 1;

  while (head < queue.length) {
    const current = queue[head++];
    if (current === goal) break;

    const x = current % tileWidth;
    const y = Math.floor(current / tileWidth);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx;
      const ny = y + dy;
      const next = ny * tileWidth + nx;
      if (nx < 0 || ny < 0 || nx >= tileWidth) continue;
      if (next < 0 || next >= tiles.length) continue;
      if (!tiles[next] || visited[next]) continue;

      visited[next] = 1;
      parent[next] = current;
      queue.push(next);
    }
  }

  if (!visited[goal]) return [];

  const path = [];
  for (let node = goal; node !== -1; node = parent[node]) {
    path.push(node);
    if (node === start) break;
  }
  return path.reverse();
}`;

function formatSeed(seed: number): string {
  return `#${String(seed).padStart(4, "0")}`;
}

function buildState(seed: number, algorithm: MazeAlgorithm): MazeState {
  const maze = generateMaze({
    seed,
    width: GRID_WIDTH,
    height: GRID_HEIGHT,
    algorithm,
  });
  return {
    maze,
    stats: mazeStats(maze),
    solution: solveMaze(maze),
  };
}

function isFloorTile(tiles: Uint8Array, index: number): boolean {
  return index >= 0 && index < tiles.length && tiles[index] === 1;
}

function drawWallTile(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  seed: number,
): void {
  const px = MAP_X + tx * TILE;
  const py = MAP_Y + ty * TILE;
  const hash = (tx * 13 + ty * 29 + seed * 7) % 11;

  ctx.fillStyle = hash === 0 ? COLORS.wallAlt : COLORS.wall;
  ctx.fillRect(px, py, TILE, TILE);
  if (hash === 4) {
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(px + 3, py + 3, 2, 2);
  }
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(px, py + TILE - 1, TILE, 1);
}

function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  tiles: Uint8Array,
  tx: number,
  ty: number,
  seed: number,
): void {
  const index = ty * TILE_WIDTH + tx;
  const px = MAP_X + tx * TILE;
  const py = MAP_Y + ty * TILE;
  const hash = (tx * 37 + ty * 71 + seed * 17) % 13;

  ctx.fillStyle = hash % 4 === 0 ? COLORS.floorAlt : COLORS.floor;
  ctx.fillRect(px, py, TILE, TILE);

  // 朝向墙的边亮一点，通道的轮廓才清楚。
  ctx.fillStyle = COLORS.floorEdge;
  if (!isFloorTile(tiles, index - TILE_WIDTH)) ctx.fillRect(px, py, TILE, 1);
  if (!isFloorTile(tiles, index + TILE_WIDTH)) {
    ctx.fillRect(px, py + TILE - 1, TILE, 1);
  }
  if (!isFloorTile(tiles, index - 1)) ctx.fillRect(px, py, 1, TILE);
  if (!isFloorTile(tiles, index + 1)) {
    ctx.fillRect(px + TILE - 1, py, 1, TILE);
  }

  if (hash === 0) {
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(px + 4, py + 4, 1.5, 1.5);
  }
}

function drawEndpoint(
  ctx: CanvasRenderingContext2D,
  tile: number,
  kind: "start" | "goal",
  time: number,
): void {
  const cx = MAP_X + (tile % TILE_WIDTH) * TILE + TILE / 2;
  const cy = MAP_Y + Math.floor(tile / TILE_WIDTH) * TILE + TILE / 2;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
  const color = kind === "start" ? COLORS.start : COLORS.goal;

  ctx.save();
  ctx.fillStyle =
    kind === "start"
      ? `rgba(143,211,163,${0.14 + pulse * 0.12})`
      : `rgba(240,198,116,${0.16 + pulse * 0.12})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5 + pulse, 0, Math.PI * 2);
  ctx.fill();

  if (kind === "start") {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
    ctx.strokeStyle = "rgba(5,10,13,0.8)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-2.6, -2.6, 5.2, 5.2);
  }
  ctx.restore();
}

function traceSolution(
  ctx: CanvasRenderingContext2D,
  solution: number[],
): void {
  ctx.beginPath();
  solution.forEach((tile, index) => {
    const x = MAP_X + (tile % TILE_WIDTH) * TILE + TILE / 2;
    const y = MAP_Y + Math.floor(tile / TILE_WIDTH) * TILE + TILE / 2;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
}

function drawSolution(
  ctx: CanvasRenderingContext2D,
  solution: number[],
  time: number,
): void {
  if (solution.length === 0) return;

  ctx.save();
  ctx.fillStyle = "rgba(240,198,116,0.1)";
  for (const tile of solution) {
    const px = MAP_X + (tile % TILE_WIDTH) * TILE;
    const py = MAP_Y + Math.floor(tile / TILE_WIDTH) * TILE;
    ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
  }

  if (solution.length > 1) {
    traceSolution(ctx, solution);
    ctx.strokeStyle = COLORS.solutionGlow;
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    traceSolution(ctx, solution);
    ctx.strokeStyle = COLORS.solution;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -time * 16;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTooltip(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  tileTop: number,
): void {
  const font = "10px ui-monospace, Consolas, monospace";
  ctx.save();
  ctx.font = font;
  const padding = 6;
  const height = 18;
  const width = Math.ceil(ctx.measureText(text).width) + padding * 2;
  let left = cx - width / 2;
  left = Math.max(MAP_X, Math.min(left, MAP_X + MAP_WIDTH - width));

  let top = tileTop - height - 4;
  if (top < MAP_Y) top = tileTop + TILE + 4;
  top = Math.max(MAP_Y, Math.min(top, MAP_Y + MAP_HEIGHT - height));

  ctx.fillStyle = COLORS.panel;
  roundRectPath(ctx, left, top, width, height, 4);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  drawLabel(ctx, text, left + padding, top + height / 2 + 0.5, {
    color: COLORS.text,
    font,
    baseline: "middle",
  });
  ctx.restore();
}

function openingLabel(degree: number): string {
  if (degree === 0) return "孤立通道 · 0 个出口";
  if (degree === 1) return "死胡同 · 1 个出口";
  if (degree === 2) return "走廊 · 2 个出口";
  if (degree === 3) return "T 形岔路 · 3 个出口";
  return "十字路口 · 4 个出口";
}

function drawHover(
  ctx: CanvasRenderingContext2D,
  hover: HoverInfo,
): void {
  const px = MAP_X + (hover.tile % TILE_WIDTH) * TILE;
  const py = MAP_Y + Math.floor(hover.tile / TILE_WIDTH) * TILE;

  ctx.save();
  ctx.strokeStyle = COLORS.hover;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
  ctx.restore();

  drawTooltip(ctx, openingLabel(hover.degree), px + TILE / 2, py);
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

function drawLegend(ctx: CanvasRenderingContext2D, seed: number): void {
  const y = MAP_Y + MAP_HEIGHT + 20;
  const items: { label: string; color: string; secondColor?: string }[] = [
    { label: "WALL", color: COLORS.wallAlt },
    { label: "PASSAGE", color: COLORS.floor },
    { label: "SOLUTION", color: COLORS.solution },
    { label: "START / GOAL", color: COLORS.start, secondColor: COLORS.goal },
  ];
  const positions = [MAP_X, MAP_X + 96, MAP_X + 214, MAP_X + 346];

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

  drawLabel(ctx, `SEED ${formatSeed(seed)}`, WORLD_W - MAP_X, y, {
    color: COLORS.dim,
    font: "9px ui-monospace, Consolas, monospace",
    align: "right",
    baseline: "middle",
  });
}

function drawWorld(
  ctx: CanvasRenderingContext2D,
  state: MazeState,
  showSolution: boolean,
  hover: HoverInfo | null,
  time: number,
): void {
  const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  background.addColorStop(0, "#07121a");
  background.addColorStop(1, COLORS.bg);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  dotGrid(ctx, WORLD_W, WORLD_H, 24, "rgba(255,255,255,0.035)");

  drawLabel(ctx, "PERFECT MAZE · SPANNING TREE", 24, 17, {
    color: COLORS.gold,
    font: "10px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, "SAME SEED · DIFFERENT CARVING ORDER", 24, 33, {
    color: COLORS.muted,
    font: "9px ui-monospace, Consolas, monospace",
  });
  drawPill(
    ctx,
    ALGORITHM_TAGS[state.maze.algorithm],
    WORLD_W - 24,
    8,
    "right",
    COLORS.gold,
  );

  ctx.save();
  ctx.fillStyle = COLORS.mapBg;
  roundRectPath(ctx, MAP_X - 8, MAP_Y - 8, MAP_WIDTH + 16, MAP_HEIGHT + 16, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.mapEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  for (let ty = 0; ty < TILE_HEIGHT; ty += 1) {
    for (let tx = 0; tx < TILE_WIDTH; tx += 1) {
      const index = ty * TILE_WIDTH + tx;
      if (state.maze.tiles[index] === 1) {
        drawFloorTile(ctx, state.maze.tiles, tx, ty, state.maze.seed);
      } else {
        drawWallTile(ctx, tx, ty, state.maze.seed);
      }
    }
  }

  if (showSolution) drawSolution(ctx, state.solution, time);
  drawEndpoint(ctx, state.maze.start, "start", time);
  drawEndpoint(ctx, state.maze.goal, "goal", time);
  if (hover) drawHover(ctx, hover);

  drawLegend(ctx, state.maze.seed);
}

export const mazeChapter: Chapter = {
  slug: "maze",
  number: "19",
  navTitle: "迷宫生成",
  title: "迷宫生成：随机不等于杂乱",
  subtitle: "同一颗种子跑两种生成树算法，用读数和解路径看出随机背后的结构。",
  kicker: "第 19 章 · 程序化关卡",
  summary:
    "对比递归回溯与 Binary Tree：同一 seed 下通道数相同，死胡同与解路径却完全不同。",
  source: {
    path: "chapters/006_Advanced_Topics/004_Other_Algorithms.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/004_Other_Algorithms.md",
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
      "迷宫生成演示：同一 seed 下对比递归回溯与 Binary Tree，可显示 BFS 解路径",
    );

    let seed = DEFAULT_SEED;
    let algorithm: MazeAlgorithm = "recursive-backtracker";
    let showSolution = true;
    let state = buildState(seed, algorithm);
    let hover: HoverInfo | null = null;
    let view = { scale: 1, x: 0, y: 0 };
    let sceneTime = 0;

    const algorithmControl = segmentedControl<MazeAlgorithm>(
      "算法",
      [
        { value: "recursive-backtracker", label: ALGORITHM_LABELS["recursive-backtracker"] },
        { value: "binary-tree", label: ALGORITHM_LABELS["binary-tree"] },
      ],
      (value) => {
        algorithm = value;
        regenerate(seed);
      },
    );

    const solutionControl = toggleControl("显示解路径", true);

    const seedControl = rangeControl({
      label: "种子",
      min: 1,
      max: SEED_MAX,
      step: 1,
      value: seed,
      format: formatSeed,
    });

    const nextSeedButton = button("下一个种子");
    const regenerateButton = button("重新生成");

    const passageReadout = readout("通道格数");
    const deadEndReadout = readout("死胡同");
    const solutionReadout = readout("解路径长度");
    const connectedReadout = readout("连通性");
    readoutsHost.append(
      passageReadout.root,
      deadEndReadout.root,
      solutionReadout.root,
      connectedReadout.root,
    );

    function updateReadouts(): void {
      passageReadout.value.textContent = `${state.stats.passageTiles} 格`;
      deadEndReadout.value.textContent = `${state.stats.deadEnds} 个`;
      solutionReadout.value.textContent = `${state.stats.solutionLength} 格`;
      connectedReadout.value.textContent = state.stats.connected ? "是" : "否";
      connectedReadout.value.classList.toggle("is-ok", state.stats.connected);
      connectedReadout.value.classList.toggle("is-alert", !state.stats.connected);
    }

    function regenerate(nextSeed: number): void {
      seed = nextSeed;
      state = buildState(seed, algorithm);
      hover = null;
      updateReadouts();
      drawFrame();
    }

    seedControl.input.addEventListener("input", () => {
      regenerate(Number(seedControl.input.value));
    });

    solutionControl.input.addEventListener("change", () => {
      showSolution = solutionControl.input.checked;
      drawFrame();
    });

    nextSeedButton.addEventListener("click", () => {
      const nextSeed = (seed % SEED_MAX) + 1;
      seedControl.input.value = String(nextSeed);
      seedControl.output.textContent = formatSeed(nextSeed);
      regenerate(nextSeed);
    });

    regenerateButton.addEventListener("click", () => {
      // 同一个 seed 再跑一遍：画面与读数都不变，正好演示可复现性。
      regenerate(seed);
    });

    controlsHost.append(
      algorithmControl,
      solutionControl.root,
      seedControl.root,
      nextSeedButton,
      regenerateButton,
    );

    function stageToWorld(point: { x: number; y: number }): { x: number; y: number } {
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    function tileAt(point: { x: number; y: number }): number {
      const tx = Math.floor((point.x - MAP_X) / TILE);
      const ty = Math.floor((point.y - MAP_Y) / TILE);
      if (tx < 0 || tx >= TILE_WIDTH || ty < 0 || ty >= TILE_HEIGHT) return -1;
      return ty * TILE_WIDTH + tx;
    }

    function countOpenings(tile: number): number {
      const x = tile % TILE_WIDTH;
      const y = Math.floor(tile / TILE_WIDTH);
      let openings = 0;
      if (y > 0 && state.maze.tiles[tile - TILE_WIDTH] === 1) openings += 1;
      if (x < TILE_WIDTH - 1 && state.maze.tiles[tile + 1] === 1) openings += 1;
      if (y < TILE_HEIGHT - 1 && state.maze.tiles[tile + TILE_WIDTH] === 1) {
        openings += 1;
      }
      if (x > 0 && state.maze.tiles[tile - 1] === 1) openings += 1;
      return openings;
    }

    function onPointerMove(event: PointerEvent): void {
      const world = stageToWorld(pointerToStage(stage, event));
      const tile = tileAt(world);
      if (tile < 0 || state.maze.tiles[tile] !== 1) {
        hover = null;
        stage.canvas.style.cursor = "default";
        return;
      }
      hover = { tile, degree: countOpenings(tile) };
      stage.canvas.style.cursor = "crosshair";
    }

    function onPointerLeave(): void {
      hover = null;
      stage.canvas.style.cursor = "default";
    }

    stage.canvas.addEventListener("pointermove", onPointerMove);
    stage.canvas.addEventListener("pointerleave", onPointerLeave);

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
      drawWorld(ctx, state, showSolution, hover, sceneTime);
      ctx.restore();
    }

    const carveCodeHost = root.querySelector<HTMLElement>("[data-code-carve]");
    if (carveCodeHost) carveCodeHost.append(codeBlock("maze.ts", carveCode));

    const solveCodeHost = root.querySelector<HTMLElement>("[data-code-solve]");
    if (solveCodeHost) {
      solveCodeHost.append(codeBlock("maze.ts · BFS", solveCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "一个 12×9 的完美迷宫有 108 个格子。任意生成树算法会打通多少条相邻格子之间的通道？",
          options: [
            { text: "108 条，每个格子各打通一条" },
            {
              text: "107 条，恰好是格子数减一",
              correct: true,
            },
            { text: "54 条，大约是格子数的一半" },
            { text: "216 条，每个格子打通两条" },
          ],
          hint:
            "完美迷宫是一棵树：格子是节点，打通的相邻墙是边。一棵有 N 个节点的树有多少条边？",
          explanation:
            "一棵有 N 个节点的树恰好有 N − 1 条边；108 个格子对应 107 条通道。连通保证没有孤岛，无环保证任意两格只有一条路；这正是一棵生成树。可通行瓦片则是 108 + 107 = 215 个。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "events", number: "20", navTitle: "事件总线" }),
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
      stage.canvas.removeEventListener("pointermove", onPointerMove);
      stage.canvas.removeEventListener("pointerleave", onPointerLeave);
      stage.destroy();
    };
  },
};
