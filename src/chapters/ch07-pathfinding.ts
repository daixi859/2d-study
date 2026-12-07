/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import {
  cellKey,
  findPath,
  manhattan,
  zeroHeuristic,
  type GridMap,
  type GridPoint,
  type Heuristic,
  type PathResult,
} from "../core/pathfinding";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { drawLabel, roundRectPath } from "../core/draw";
import { button, rangeControl, readout, segmentedControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const COLS = 26;
const ROWS = 14;
const START: GridPoint = { x: 1, y: 7 };
const GOAL: GridPoint = { x: COLS - 2, y: 7 };
const TOP_INSET = 104;

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      敌人怎么知道该往哪走？把地图切成网格后，寻路就变成“在图上找一条代价最小的路径”。
      <strong>A*</strong> 不是盲目搜索：它用 <code>g</code>（从起点走来的实际代价）和
      <code>h</code>（到终点的估计代价）相加得到 <code>f</code>，优先展开最有希望的格子。
    </p>
    <p>
      下面是一张 26 × 14 的网格。按住鼠标拖动来画墙或擦墙；点“运行”看搜索过程，
      点“单步”一次展开一个节点。切换 A* 与 Dijkstra（<code>h = 0</code>），比较访问节点数。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 07 · A* 寻路</span>
      <span class="demo-eyebrow">Canvas · 拖动鼠标画墙</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      蓝色是已经访问（closed）的格子，橙色是开放集（frontier），金色是最终路径。
      A* 用曼哈顿距离做启发式；Dijkstra 把 h 设为 0，因此会向四周均匀扩散。
    </p>
  </div>

  <section class="lesson-section">
    <h2>把世界变成图</h2>
    <p>
      寻路算法通常不直接理解“墙”和“地板”，而是理解<strong>节点</strong>与<strong>边</strong>。
      最简单的表示是二维网格：每个格子是一个节点，上下左右相邻的格子之间有一条代价为 1 的边。
      墙就是把节点从图里删掉。
    </p>
    <p>
      网格之外还有两种常见表示：路径节点图（path nodes）把可行走区域抽象成一张图；
      导航网格（navigation mesh）用凸多边形覆盖安全区域，适合开放地图。它们的共同点是：
      先把连续世界变成离散图，再用图算法搜索。
    </p>
  </section>

  <section class="lesson-section">
    <h2>启发式：h 是估计，不是事实</h2>
    <p>
      启发式函数 <code>h(n)</code> 估计“从节点 n 到终点还要走多少步”。四邻域移动下，
      曼哈顿距离 <code>|dx| + |dy|</code> 正好等于最少步数，而且永远不会高估，所以是
      <strong>admissible</strong>（可采纳）的。允许斜向移动时，欧几里得距离更自然。
    </p>
    <p>
      如果 <code>h = 0</code>，A* 就退化成 Dijkstra：它只按已经走过的代价 <code>g</code> 排序，
      会像水波一样向四周扩散。启发式越接近真实剩余代价，搜索越集中；但如果高估了，
      A* 可能错过最短路径。
    </p>
    <div data-code-heuristic></div>
  </section>

  <section class="lesson-section">
    <h2>A* 主循环</h2>
    <p>
      A* 维护两个集合：<strong>开放集</strong>（待考察的节点）和<strong>关闭集</strong>
      （已经展开的节点）。每次从开放集取出 <code>f = g + h</code> 最小的节点，
      如果它就是终点就结束；否则把它的邻居加入开放集，并记录“我是从哪个节点来的”。
    </p>
    <div data-code-astar></div>
    <p>
      教学版为了清楚，用数组保存开放集并线性扫描最小值；网格只有几百个节点时完全够用。
      真实项目通常用二叉堆（priority queue），并用哈希表保存每个节点的当前最优
      <code>g</code> 值，避免重复节点把开放集撑大。
    </p>
  </section>

  <section class="lesson-section">
    <h2>重建路径与常见坑</h2>
    <p>
      搜索结束时，终点记录着父节点；沿着父节点一路往回走，再反转，就是路径。
      如果终点从未被展开，说明目标不可达，应该返回 <code>null</code>，而不是空数组——
      空数组会被误认为“起点就是终点”。
    </p>
    <div data-code-reconstruct></div>
    <p>
      <strong>斜向移动 + 曼哈顿距离</strong>会高估剩余代价，破坏可采纳性；
      <strong>浮点代价</strong>会让相等判断变得不可靠；<strong>网格太粗</strong>则会让角色贴着墙角走。
      调试时把 visited / frontier 画出来，通常比盯着最终路径更容易发现问题。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

export const pathfindingChapter: Chapter = {
  slug: "pathfinding",
  number: "07",
  navTitle: "A* 寻路",
  title: "A* 寻路：让角色找到路",
  subtitle: "网格、启发式、开放集与路径重建，用一张可画墙的地图把搜索过程跑起来。",
  kicker: "第 07 章 · 进阶主题",
  summary: "在网格上画墙，单步观察 A* 如何展开；切换 Dijkstra 对比访问节点数。",
  source: {
    path: "chapters/006_Advanced_Topics/003_AI.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/003_AI.md",
  },
  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.style.touchAction = "none";

    const blocked = new Set<string>();
    let mode: "astar" | "dijkstra" = "astar";
    let result: PathResult | null = null;
    let revealed = 0;
    let running = false;
    let speed = 14;
    let painting = false;
    let paintWall = true;
    let lastPaintedKey = "";

    const algorithmControl = segmentedControl<"astar" | "dijkstra">(
      "算法",
      [
        { value: "astar", label: "A*（曼哈顿）" },
        { value: "dijkstra", label: "Dijkstra（h = 0）" },
      ],
      (value) => {
        mode = value;
        resetSearch();
      },
    );

    const runBtn = button("运行", "btn btn-accent");
    runBtn.addEventListener("click", () => {
      if (running) {
        running = false;
        syncRunLabel();
        return;
      }

      if (result && revealed >= result.visited.length) {
        result = null;
        revealed = 0;
      }
      ensureResult();
      running = true;
      syncRunLabel();
    });

    const stepBtn = button("单步");
    stepBtn.addEventListener("click", () => {
      running = false;
      const current = ensureResult();
      if (revealed < current.visited.length) {
        revealed = Math.min(current.visited.length, Math.floor(revealed) + 1);
      }
      syncRunLabel();
    });

    const resetSearchBtn = button("重置搜索");
    resetSearchBtn.addEventListener("click", resetSearch);

    const clearWallsBtn = button("清空墙体");
    clearWallsBtn.addEventListener("click", () => {
      blocked.clear();
      resetSearch();
    });

    const speedControl = rangeControl({
      label: "展开速度",
      min: 2,
      max: 40,
      step: 1,
      value: speed,
      format: (value) => `${value}/s`,
    });
    speedControl.input.addEventListener("input", () => {
      speed = Number(speedControl.input.value);
    });

    controlsHost.append(
      algorithmControl,
      runBtn,
      stepBtn,
      resetSearchBtn,
      clearWallsBtn,
      speedControl.root,
    );

    const visitedReadout = readout("已访问");
    const frontierReadout = readout("开放集");
    const pathReadout = readout("路径代价");
    const heuristicReadout = readout("启发式");
    readoutsHost.append(
      visitedReadout.root,
      frontierReadout.root,
      pathReadout.root,
      heuristicReadout.root,
    );

    stage.canvas.addEventListener("pointerdown", (event) => {
      const cell = cellAt(event);
      if (!cell || isEndpoint(cell)) return;
      event.preventDefault();
      stage.canvas.setPointerCapture(event.pointerId);
      painting = true;
      paintWall = !blocked.has(cellKey(cell.x, cell.y));
      lastPaintedKey = "";
      paintAt(cell);
    });

    stage.canvas.addEventListener("pointermove", (event) => {
      if (!painting) return;
      const cell = cellAt(event);
      if (!cell) return;
      paintAt(cell);
    });

    const stopPainting = () => {
      painting = false;
      lastPaintedKey = "";
    };
    stage.canvas.addEventListener("pointerup", stopPainting);
    stage.canvas.addEventListener("pointercancel", stopPainting);
    stage.canvas.addEventListener("lostpointercapture", stopPainting);

    const readoutClock = createReadoutClock(100);
    const stopLoop = startLoop((dt, now) => {
      update(dt);
      draw();
      readoutClock(now, updateReadouts);
    });

    function update(dt: number): void {
      if (!running || !result) return;
      revealed = Math.min(result.visited.length, revealed + speed * dt);
      if (revealed >= result.visited.length) {
        running = false;
        syncRunLabel();
      }
    }

    function ensureResult(): PathResult {
      if (!result) {
        const heuristic: Heuristic = mode === "astar" ? manhattan : zeroHeuristic;
        const map: GridMap = { cols: COLS, rows: ROWS, blocked };
        result = findPath(map, START, GOAL, heuristic);
        revealed = 0;
      }
      return result;
    }

    function resetSearch(): void {
      result = null;
      revealed = 0;
      running = false;
      syncRunLabel();
    }

    function syncRunLabel(): void {
      if (running) {
        runBtn.textContent = "暂停";
      } else if (result && revealed >= result.visited.length) {
        runBtn.textContent = "重跑";
      } else if (result && revealed > 0) {
        runBtn.textContent = "继续";
      } else {
        runBtn.textContent = "运行";
      }
    }

    function paintAt(cell: GridPoint): void {
      if (isEndpoint(cell)) return;
      const key = cellKey(cell.x, cell.y);
      if (key === lastPaintedKey) return;
      lastPaintedKey = key;

      if (paintWall) {
        blocked.add(key);
      } else {
        blocked.delete(key);
      }
      resetSearch();
    }

    function updateReadouts(): void {
      const count = result ? Math.min(result.visited.length, Math.floor(revealed)) : 0;
      visitedReadout.value.textContent = result
        ? `${count} / ${result.visited.length}`
        : "—";

      if (!result) {
        frontierReadout.value.textContent = "—";
      } else if (count === 0) {
        frontierReadout.value.textContent = "0";
      } else {
        const index = Math.min(count - 1, result.openSizes.length - 1);
        frontierReadout.value.textContent = String(result.openSizes[index] ?? 0);
      }

      const finished = result !== null && count >= result.visited.length;
      if (!result) {
        pathReadout.value.textContent = "—";
      } else if (!finished) {
        pathReadout.value.textContent = "搜索中";
      } else {
        pathReadout.value.textContent = result.path ? `${result.cost} 步` : "无路径";
      }
      pathReadout.value.classList.toggle(
        "is-alert",
        finished && result !== null && result.path === null,
      );

      heuristicReadout.value.textContent = mode === "astar" ? "Manhattan" : "h = 0";
    }

    function draw(): void {
      const { ctx, width } = stage;
      clearStage(stage, "#080c11");
      const metrics = gridMetrics();
      const { cellSize, originX, originY } = metrics;
      const gridWidth = cellSize * COLS;
      const gridHeight = cellSize * ROWS;

      for (let y = 0; y < ROWS; y += 1) {
        for (let x = 0; x < COLS; x += 1) {
          const px = originX + x * cellSize;
          const py = originY + y * cellSize;
          const wall = blocked.has(cellKey(x, y));
          ctx.fillStyle = wall ? "#1a2632" : "#0c1219";
          ctx.fillRect(px + 0.5, py + 0.5, cellSize - 1, cellSize - 1);
          if (wall) {
            ctx.strokeStyle = "rgba(255,255,255,0.08)";
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 2.5, py + 2.5, cellSize - 5, cellSize - 5);
          }
        }
      }

      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.045)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= COLS; x += 1) {
        ctx.beginPath();
        ctx.moveTo(originX + x * cellSize, originY);
        ctx.lineTo(originX + x * cellSize, originY + gridHeight);
        ctx.stroke();
      }
      for (let y = 0; y <= ROWS; y += 1) {
        ctx.beginPath();
        ctx.moveTo(originX, originY + y * cellSize);
        ctx.lineTo(originX + gridWidth, originY + y * cellSize);
        ctx.stroke();
      }
      ctx.restore();

      const count = result ? Math.min(result.visited.length, Math.floor(revealed)) : 0;

      if (result && count > 0) {
        for (let i = 0; i < count; i += 1) {
          const point = result.visited[i];
          fillCell(ctx, point, "rgba(91, 155, 213, 0.2)");
        }

        const frontier = result.frontier[Math.min(count - 1, result.frontier.length - 1)] ?? [];
        for (const point of frontier) {
          if (!blocked.has(cellKey(point.x, point.y))) {
            fillCell(ctx, point, "rgba(224, 164, 88, 0.42)");
          }
        }

        const current = result.visited[count - 1];
        const currentX = originX + current.x * cellSize;
        const currentY = originY + current.y * cellSize;
        ctx.save();
        ctx.strokeStyle = "#e8edf3";
        ctx.lineWidth = 2;
        ctx.strokeRect(currentX + 2, currentY + 2, cellSize - 4, cellSize - 4);
        ctx.restore();
      }

      const finished = result !== null && count >= result.visited.length;
      const finishedPath = finished && result ? result.path : null;
      if (finishedPath) {
        ctx.save();
        ctx.strokeStyle = "#f0c674";
        ctx.lineWidth = Math.max(2, cellSize * 0.12);
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i < finishedPath.length; i += 1) {
          const point = finishedPath[i];
          const centerX = originX + (point.x + 0.5) * cellSize;
          const centerY = originY + (point.y + 0.5) * cellSize;
          if (i === 0) ctx.moveTo(centerX, centerY);
          else ctx.lineTo(centerX, centerY);
        }
        ctx.stroke();
        ctx.restore();

        for (const point of finishedPath) {
          fillCell(ctx, point, "rgba(240, 198, 116, 0.28)");
        }
      }

      drawEndpoint(ctx, START, "S", "#8fd3a3");
      drawEndpoint(ctx, GOAL, "G", "#ef8a76");
      drawHud(ctx, finished);

      if (finished && result && result.path === null) {
        drawLabel(ctx, "NO PATH", width / 2, 42, {
          color: "#ef8a76",
          align: "center",
          font: "bold 12px ui-monospace, Consolas, monospace",
        });
      }
    }

    function drawHud(ctx: CanvasRenderingContext2D, finished: boolean): void {
      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 17, 0.82)";
      roundRectPath(ctx, 16, 16, 304, 82, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, 16, 16, 304, 82, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "A* PATHFINDING", 28, 38, {
        color: "#c8d2de",
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        mode === "astar" ? "f = g + h · Manhattan" : "f = g + 0 · Dijkstra",
        28,
        56,
        {
          color: "#8798aa",
          font: "10px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(ctx, "拖动鼠标画墙 · 运行 / 单步", 28, 74, {
        color: "#647686",
        font: "10px ui-monospace, Consolas, monospace",
      });

      drawLabel(ctx, "蓝 已访问", 28, 91, {
        color: "#5b9bd5",
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "橙 开放集", 112, 91, {
        color: "#e0a458",
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "金 路径", 196, 91, {
        color: "#f0c674",
        font: "9px ui-monospace, Consolas, monospace",
      });
      if (finished) {
        drawLabel(ctx, "完成", 296, 91, {
          color: "#8fd3a3",
          align: "right",
          font: "9px ui-monospace, Consolas, monospace",
        });
      }
    }

    function fillCell(
      ctx: CanvasRenderingContext2D,
      point: GridPoint,
      color: string,
    ): void {
      const metrics = gridMetrics();
      const px = metrics.originX + point.x * metrics.cellSize;
      const py = metrics.originY + point.y * metrics.cellSize;
      ctx.fillStyle = color;
      ctx.fillRect(px + 2, py + 2, metrics.cellSize - 4, metrics.cellSize - 4);
    }

    function drawEndpoint(
      ctx: CanvasRenderingContext2D,
      point: GridPoint,
      label: string,
      color: string,
    ): void {
      const metrics = gridMetrics();
      const px = metrics.originX + (point.x + 0.5) * metrics.cellSize;
      const py = metrics.originY + (point.y + 0.5) * metrics.cellSize;
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(px, py, metrics.cellSize * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, metrics.cellSize * 0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawLabel(ctx, label, px, py + 3.5, {
        color,
        align: "center",
        font: "bold 10px ui-monospace, Consolas, monospace",
      });
    }

    function gridMetrics(): {
      cellSize: number;
      originX: number;
      originY: number;
    } {
      const bottomInset = 16;
      const sideInset = 24;
      const cellSize = Math.max(
        10,
        Math.floor(
          Math.min(
            (stage.width - sideInset * 2) / COLS,
            (stage.height - TOP_INSET - bottomInset) / ROWS,
          ),
        ),
      );
      const gridWidth = cellSize * COLS;
      const gridHeight = cellSize * ROWS;
      const availableHeight = stage.height - TOP_INSET - bottomInset;
      return {
        cellSize,
        originX: (stage.width - gridWidth) / 2,
        originY: TOP_INSET + Math.max(0, (availableHeight - gridHeight) / 2),
      };
    }

    function cellAt(event: PointerEvent): GridPoint | null {
      const point = pointerToStage(stage, event);
      const metrics = gridMetrics();
      const x = Math.floor((point.x - metrics.originX) / metrics.cellSize);
      const y = Math.floor((point.y - metrics.originY) / metrics.cellSize);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
      return { x, y };
    }

    function isEndpoint(point: GridPoint): boolean {
      return (
        (point.x === START.x && point.y === START.y) ||
        (point.x === GOAL.x && point.y === GOAL.y)
      );
    }

    const heuristicCodeSlot = root.querySelector<HTMLElement>("[data-code-heuristic]");
    if (heuristicCodeSlot) {
      heuristicCodeSlot.append(
        codeBlock(
          "heuristic.ts",
          `// 四邻域移动：曼哈顿距离不会高估剩余步数
function manhattan(a: GridPoint, b: GridPoint): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// 允许斜向移动时，欧几里得距离更自然
function euclidean(a: GridPoint, b: GridPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// h = 0 时，A* 退化成 Dijkstra
const heuristic = (a: GridPoint, goal: GridPoint) => manhattan(a, goal);
const f = g + heuristic(neighbor, goal);`,
        ),
      );
    }

    const astarCodeSlot = root.querySelector<HTMLElement>("[data-code-astar]");
    if (astarCodeSlot) {
      astarCodeSlot.append(
        codeBlock(
          "astar.ts",
          `const open = [startRecord];
const closed = new Set<string>();
const gScore = new Map<string, number>([[key(start), 0]]);
const cameFrom = new Map<string, GridPoint>();

while (open.length > 0) {
  // 教学版：线性找 f 最小的节点；生产版用二叉堆
  open.sort((a, b) => a.f - b.f);
  const current = open.shift()!;
  if (closed.has(key(current.point))) continue;
  closed.add(key(current.point));

  if (samePoint(current.point, goal)) break;

  for (const neighbor of neighbors(current.point)) {
    if (blocked.has(key(neighbor))) continue;

    const tentativeG = current.g + 1;
    if (tentativeG >= (gScore.get(key(neighbor)) ?? Infinity)) continue;

    gScore.set(key(neighbor), tentativeG);
    cameFrom.set(key(neighbor), current.point);

    const h = heuristic(neighbor, goal);
    open.push({
      point: neighbor,
      g: tentativeG,
      h,
      f: tentativeG + h,
    });
  }
}`,
        ),
      );
    }

    const reconstructCodeSlot = root.querySelector<HTMLElement>("[data-code-reconstruct]");
    if (reconstructCodeSlot) {
      reconstructCodeSlot.append(
        codeBlock(
          "reconstruct.ts",
          `// 从终点沿父节点一路往回走，再反转
function reconstruct(
  cameFrom: Map<string, GridPoint>,
  start: GridPoint,
  goal: GridPoint,
): GridPoint[] | null {
  const path: GridPoint[] = [goal];
  let current = goal;

  while (key(current) !== key(start)) {
    const parent = cameFrom.get(key(current));
    if (!parent) return null; // 目标不可达
    path.push(parent);
    current = parent;
  }

  path.reverse();
  return path;
}`,
        ),
      );
    }

    const quizSlot = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizSlot) {
      quizSlot.append(
        quizCard({
          question: "在四邻域网格上，从 (2, 3) 到 (7, 1) 的曼哈顿距离是多少？",
          options: [
            { text: "5" },
            { text: "6" },
            { text: "7", correct: true },
            { text: "8" },
          ],
          hint: "曼哈顿距离是两条轴上距离的绝对值之和。",
          explanation:
            "|7 − 2| + |1 − 3| = 5 + 2 = 7。四邻域每走一步只能改变一条轴，所以 7 也是最少步数。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({
          slug: "prototype",
          number: "08",
          navTitle: "最小原型",
        }),
      );
    }

    return () => {
      stopLoop();
      stage.destroy();
    };
  },
};
