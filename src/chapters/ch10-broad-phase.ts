/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 10 章：宽阶段碰撞检测。用四叉树把大量对象的 AABB 分组，
 * 只把少量候选对交给窄阶段，直观看到 O(n²) 与空间分区的差距。
 */
import { clearStage, createStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawArrow, drawLabel, roundRectPath } from "../core/draw";
import {
  circleOverlap,
  type Circle,
} from "../core/collision";
import {
  buildQuadTree,
  collectPairs,
  countNodes,
  treeDepth,
  type Aabb,
  type QuadItem,
  type QuadNode,
  type QuadPair,
} from "../core/quadtree";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 540;
const DEFAULT_BODIES = 120;
const MIN_BODIES = 40;
const MAX_BODIES = 300;
const QUAD_CAPACITY = 4;
const QUAD_MAX_DEPTH = 5;

const WORLD_BOUNDS: Aabb = {
  x: 0,
  y: 0,
  w: WORLD_W,
  h: WORLD_H,
};

const COLORS = {
  bg: "#080c11",
  floor: "#0b1118",
  grid: "rgba(255,255,255,0.035)",
  tree: "rgba(91,155,213,0.16)",
  candidate: "rgba(156,200,237,0.14)",
  body: "#5b9bd5",
  bodyEdge: "#a8cef0",
  contact: "#f0c674",
  contactEdge: "#ffe3a3",
  panel: "rgba(8,12,17,0.86)",
  panelEdge: "rgba(255,255,255,0.12)",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
  gold: "#f0c674",
  green: "#8fd3a3",
} as const;

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      第 03 章只做了<strong>窄阶段</strong>（narrow phase）：给定两个形状，判断它们是否重叠。
      但世界里的对象一多，两两检查会迅速爆炸——${DEFAULT_BODIES} 个对象就要检查
      ${((DEFAULT_BODIES * (DEFAULT_BODIES - 1)) / 2).toLocaleString("zh-CN")} 次。
      这一节加上<strong>宽阶段</strong>（broad phase）：先用便宜的 AABB 和四叉树排除大多数
      “根本不可能相撞”的组合，只把少量候选交给窄阶段。
    </p>
    <p>
      圆会在边界反弹，但彼此不会弹开：这一节只做<strong>检测</strong>，不处理碰撞响应。
      开启四叉树后观察候选对如何远少于两两组合；关闭它，就能看到暴力法的完整检查量。
      右侧面板把“所有对 → 候选对 → 真正接触”的漏斗画出来。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 10 · 宽阶段与四叉树</span>
      <span class="demo-eyebrow">Canvas · AABB → quadtree → circle</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      蓝色圆在移动，金色圆表示当前帧真正相交。细线是 AABB 相交的候选对，浅蓝网格是四叉树
      分区。四叉树只负责把对象分组，<code>circleOverlap</code> 才回答“圆是否真的重叠”。
      交叉分界线的对象会留在父节点，避免在两个子树里重复保存。
    </p>
  </div>

  <section class="lesson-section">
    <h2>宽阶段先回答一个更便宜的问题</h2>
    <p>
      精确碰撞检测往往要比较距离、投影或分离轴；对每一对对象都做一遍，代价很高。
      宽阶段先给每个对象算一个<strong>轴对齐包围盒</strong>（AABB）：圆就装进它外接的矩形。
      两个 AABB 不相交，内部的形状一定不可能相交；两个 AABB 相交，内部形状<strong>可能</strong>相交。
    </p>
    <p>
      这是一种刻意保守的过滤：它允许<strong>假阳性</strong>（AABB 相交但圆不相交），
      但绝不允许假阴性（真实碰撞被排除）。所以宽阶段的结果只是“候选对”，
      不是最终接触。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>阶段</th><th>输入</th><th>输出</th><th>允许漏掉真实碰撞吗</th></tr>
        </thead>
        <tbody>
          <tr><td>宽阶段</td><td>所有对象</td><td>少量候选对</td><td>不可以；可以保留假阳性</td></tr>
          <tr><td>窄阶段</td><td>候选对</td><td>真正的接触</td><td>精确判断，不再需要过滤</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="lesson-section">
    <h2>四叉树：把空间切成四块</h2>
    <p>
      暴力法不知道“哪些对象离得近”，只能把每一对都试一遍。四叉树把世界递归地切成四个象限：
      一个节点里的对象太多，就继续细分；一个对象如果能完整放进某个子象限，就下放到那里；
      如果它跨过了分界线，就留在父节点。这样，相距很远的对象根本不会进入同一组。
    </p>
    <ul class="step-list">
      <li><strong>分裂</strong>：节点直接保存的对象超过容量时，分成 NW、NE、SW、SE 四个子节点。</li>
      <li><strong>下放</strong>：对象完整落在一个子节点的范围内，才继续往下放。</li>
      <li><strong>留在父节点</strong>：跨过分界线的对象不重复保存，避免同一对候选被枚举多次。</li>
      <li><strong>枚举候选</strong>：父节点对象与整个子树中的对象配对，只保留 AABB 相交的对。</li>
    </ul>
    <div data-code-insert></div>
    <p>
      这里每帧重建整棵树，因为圆一直在移动，上一帧的分区很快失效。真实项目可以增量更新，
      或者换成均匀网格；但“先用空间结构缩小候选集”的思路是一样的。
    </p>
  </section>

  <section class="lesson-section">
    <h2>候选对不是碰撞</h2>
    <p>
      四叉树只处理 AABB，不处理圆。两个圆被分到同一组，或者它们的包围盒相交，
      仍然可能只是“擦肩而过”。所以宽阶段用 AABB 相交筛出候选对之后，还要对每个候选对
      做一次 <code>circleOverlap</code>；这一步才产生最终接触。
    </p>
    <div data-code-pipeline></div>
    <p>
      这也是为什么宽阶段不能“顺便”替代窄阶段：它追求的是便宜和保守，不是精确。
      当所有对象都挤在同一小块区域时，四叉树会不断细分，候选对仍可能接近
      <code>n²</code>；空间分区不是魔法，只是把常见情况变快。
    </p>
    <div class="callout">
      <p class="callout-title">暴力法也有自己的位置</p>
      <p>
        对象很少时，遍历所有对比维护四叉树更简单，甚至更快。原书引用 Rob Pike 的话：
        “花哨的算法在 n 很小时很慢，而 n 通常很小。”先测量，再决定是否引入空间结构。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>边界与代价</h2>
    <p>
      这一节只检测、不响应：圆会互相穿过，不会像第 05 章那样被推开。检测之后如何解算，
      仍然沿用分轴推出或沿法线清零速度。四叉树的容量、最大深度和每帧重建策略也会影响结果；
      对象尺寸差异很大时，AABB 树或均匀网格可能更合适。
    </p>
    <p>
      下一章可以把这个宽阶段接到第 08 章的原型里：当敌人、子弹和拾取物同时变多时，
      先让空间结构筛掉远处的对象，再让窄阶段处理真正靠近的少数。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const insertCode = `function insert(node: Node, item: Item): void {
  // 能完整放进一个子象限，就继续下放
  const child = childContaining(node, item.bounds);
  if (child) return insert(child, item);

  // 跨过分界线，或该节点已经分裂：留在当前节点
  if (node.children) {
    node.items.push(item);
    return;
  }

  // 超过容量才分裂，然后把已有对象重新分配
  if (node.items.length >= CAPACITY && node.depth < MAX_DEPTH) {
    subdivide(node);
    const existing = node.items;
    node.items = [];
    for (const old of existing) {
      const target = childContaining(node, old.bounds);
      if (target) insert(target, old);
      else node.items.push(old);
    }
    return insert(node, item);
  }

  node.items.push(item);
}`;

const pipelineCode = `const tree = buildQuadTree(items, world, {
  capacity: ${QUAD_CAPACITY},
  maxDepth: ${QUAD_MAX_DEPTH},
});

// 宽阶段：四叉树分组 + AABB 相交，得到少量候选对
const candidates = collectPairs(tree);

// 窄阶段：圆与圆的精确判断
const contacts = candidates.filter(({ a, b }) =>
  circleOverlap(circleOf(a.value), circleOf(b.value)),
);

// 对比暴力法
const allPairs = (items.length * (items.length - 1)) / 2;`;

interface Body {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface Contact {
  a: Body;
  b: Body;
}

interface FrameStats {
  allPairs: number;
  candidates: number;
  contacts: number;
  nodes: number;
  depth: number;
  savings: number;
}

interface Frame {
  tree: QuadNode<Body>;
  pairs: QuadPair<Body>[];
  contacts: Contact[];
  contactIds: Set<number>;
  stats: FrameStats;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function formatCount(value: number): string {
  return value.toLocaleString("zh-CN");
}

function bodyBounds(body: Body): Aabb {
  return {
    x: body.x - body.radius,
    y: body.y - body.radius,
    w: body.radius * 2,
    h: body.radius * 2,
  };
}

function bodyCircle(body: Body): Circle {
  return { x: body.x, y: body.y, r: body.radius };
}

export const broadPhaseChapter: Chapter = {
  slug: "broad-phase",
  number: "10",
  navTitle: "宽阶段",
  title: "宽阶段：先排除不可能相撞的对象",
  subtitle: "用 AABB 与四叉树把 O(n²) 的两两检查缩小成少量候选对，再交给窄阶段精检。",
  kicker: "第 10 章 · 碰撞检测",
  summary: "移动大量圆，对比暴力法与四叉树宽阶段的候选对数量，观察空间分区如何减少检查。",
  source: {
    path: "chapters/004_GameDev_Basics/002_CollisionDetection/003_Broad_Phase.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/003_Broad_Phase.md",
  },
  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) {
      throw new Error("第 10 章缺少舞台或控制区挂载点");
    }

    const stage = createStage(stageHost);

    let bodies: Body[] = [];
    let nextId = 1;
    let bodyCount = DEFAULT_BODIES;
    let useQuadtree = true;
    let showTree = true;
    let latestStats: FrameStats = {
      allPairs: 0,
      candidates: 0,
      contacts: 0,
      nodes: 0,
      depth: 0,
      savings: 0,
    };

    const spawnBody = (): Body => {
      const radius = 7 + Math.random() * 6;
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 70;
      return {
        id: nextId++,
        x: radius + Math.random() * (WORLD_W - radius * 2),
        y: radius + Math.random() * (WORLD_H - radius * 2),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius,
      };
    };

    function initializeBodies(count: number): void {
      bodyCount = clamp(Math.round(count), MIN_BODIES, MAX_BODIES);
      bodies = [];
      nextId = 1;
      for (let i = 0; i < bodyCount; i += 1) bodies.push(spawnBody());
    }

    function setBodyCount(nextCount: number): void {
      bodyCount = clamp(Math.round(nextCount), MIN_BODIES, MAX_BODIES);
      if (bodies.length > bodyCount) {
        bodies.length = bodyCount;
        return;
      }
      while (bodies.length < bodyCount) bodies.push(spawnBody());
    }

    function updateBodies(dt: number): void {
      for (const body of bodies) {
        body.x += body.vx * dt;
        body.y += body.vy * dt;

        if (body.x - body.radius < 0) {
          body.x = body.radius;
          body.vx = Math.abs(body.vx);
        } else if (body.x + body.radius > WORLD_W) {
          body.x = WORLD_W - body.radius;
          body.vx = -Math.abs(body.vx);
        }

        if (body.y - body.radius < 0) {
          body.y = body.radius;
          body.vy = Math.abs(body.vy);
        } else if (body.y + body.radius > WORLD_H) {
          body.y = WORLD_H - body.radius;
          body.vy = -Math.abs(body.vy);
        }
      }
    }

    function brutePairs(items: QuadItem<Body>[]): QuadPair<Body>[] {
      const pairs: QuadPair<Body>[] = [];
      for (let i = 0; i < items.length; i += 1) {
        for (let j = i + 1; j < items.length; j += 1) {
          pairs.push({ a: items[i], b: items[j] });
        }
      }
      return pairs;
    }

    function computeFrame(): Frame {
      const items: QuadItem<Body>[] = bodies.map((body) => ({
        id: body.id,
        bounds: bodyBounds(body),
        value: body,
      }));
      const tree = buildQuadTree(items, WORLD_BOUNDS, {
        capacity: QUAD_CAPACITY,
        maxDepth: QUAD_MAX_DEPTH,
      });
      const pairs = useQuadtree ? collectPairs(tree) : brutePairs(items);
      const contacts: Contact[] = [];
      const contactIds = new Set<number>();

      for (const pair of pairs) {
        if (!circleOverlap(bodyCircle(pair.a.value), bodyCircle(pair.b.value))) {
          continue;
        }
        contacts.push({ a: pair.a.value, b: pair.b.value });
        contactIds.add(pair.a.value.id);
        contactIds.add(pair.b.value.id);
      }

      const allPairs = (items.length * (items.length - 1)) / 2;
      const stats: FrameStats = {
        allPairs,
        candidates: pairs.length,
        contacts: contacts.length,
        nodes: countNodes(tree),
        depth: treeDepth(tree),
        savings: allPairs > 0 ? 1 - pairs.length / allPairs : 0,
      };

      return { tree, pairs, contacts, contactIds, stats };
    }

    function drawTree(
      ctx: CanvasRenderingContext2D,
      node: QuadNode<Body>,
    ): void {
      if (node.depth > 0) {
        ctx.strokeStyle = `rgba(91,155,213,${0.06 + node.depth * 0.025})`;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(node.bounds.x, node.bounds.y, node.bounds.w, node.bounds.h);
      }
      if (node.children) {
        for (const child of node.children) drawTree(ctx, child);
      }
    }

    function panelWidthFor(width: number): number {
      return Math.min(280, Math.max(190, Math.round(width * 0.31)));
    }

    function drawWorldHud(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      stats: FrameStats,
    ): void {
      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x + 8, y + 8, 238, 56, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x + 8, y + 8, 238, 56, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "BROAD PHASE", x + 20, y + 28, {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        `${formatCount(bodies.length)} circles · ${formatCount(stats.candidates)} candidates`,
        x + 20,
        y + 44,
        {
          color: COLORS.muted,
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(ctx, "AABB → quadtree → circle", x + 20, y + 58, {
        color: COLORS.dim,
        font: "9px ui-monospace, Consolas, monospace",
      });
    }

    function drawPanel(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
      stats: FrameStats,
    ): void {
      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x, y, width, height, 8);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x, y, width, height, 8);
      ctx.stroke();
      ctx.restore();

      const sy = height / 370;
      const at = (offset: number): number => y + offset * sy;

      drawLabel(ctx, "BROAD PHASE", x + 14, at(24), {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "cheap AABB first · exact circle later", x + 14, at(40), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      const left = x + 14;
      const right = x + width - 14;
      const downArrow = (fromY: number, toY: number): void => {
        drawArrow(
          ctx,
          x + width / 2,
          fromY,
          x + width / 2,
          toY,
          "rgba(255,255,255,0.22)",
          1,
          5,
        );
      };

      drawLabel(ctx, "ALL PAIRS", left, at(64), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, formatCount(stats.allPairs), right, at(86), {
        color: COLORS.text,
        align: "right",
        font: "bold 15px ui-monospace, Consolas, monospace",
      });
      downArrow(at(94), at(110));

      drawLabel(
        ctx,
        useQuadtree ? "QUADTREE CANDIDATES" : "BRUTE FORCE PAIRS",
        left,
        at(124),
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(ctx, formatCount(stats.candidates), right, at(146), {
        color: useQuadtree ? COLORS.gold : COLORS.contact,
        align: "right",
        font: "bold 15px ui-monospace, Consolas, monospace",
      });
      downArrow(at(154), at(170));

      drawLabel(ctx, "CONTACTS", left, at(184), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, formatCount(stats.contacts), right, at(206), {
        color: COLORS.contact,
        align: "right",
        font: "bold 15px ui-monospace, Consolas, monospace",
      });

      drawLabel(ctx, "NARROW TESTS AVOIDED", left, at(230), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, `${(stats.savings * 100).toFixed(1)}%`, left, at(256), {
        color: stats.savings > 0.5 ? COLORS.green : COLORS.muted,
        font: "bold 18px ui-monospace, Consolas, monospace",
      });

      const barX = left;
      const barW = width - 28;
      const barH = 4;
      drawLabel(ctx, "BRUTE FORCE", barX, at(274), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, formatCount(stats.allPairs), right, at(274), {
        color: COLORS.dim,
        align: "right",
        font: "8px ui-monospace, Consolas, monospace",
      });
      ctx.fillStyle = "rgba(239,138,118,0.25)";
      ctx.fillRect(barX, at(280), barW, barH);

      drawLabel(ctx, "NARROW TESTS", barX, at(296), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, formatCount(stats.candidates), right, at(296), {
        color: COLORS.muted,
        align: "right",
        font: "8px ui-monospace, Consolas, monospace",
      });
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(barX, at(302), barW, barH);
      if (stats.allPairs > 0) {
        ctx.fillStyle = useQuadtree ? COLORS.gold : COLORS.contact;
        ctx.fillRect(
          barX,
          at(302),
          Math.max(1, barW * (stats.candidates / stats.allPairs)),
          barH,
        );
      }

      drawLabel(
        ctx,
        useQuadtree
          ? `nodes ${formatCount(stats.nodes)} · depth ${stats.depth}`
          : "quadtree off · brute force",
        left,
        at(326),
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(ctx, "候选对允许假阳性", left, at(344), {
        color: COLORS.muted,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "圆是否相交由窄阶段判断", left, at(358), {
        color: COLORS.muted,
        font: "8px ui-monospace, Consolas, monospace",
      });
    }

    function drawFrame(frame: Frame): void {
      const { ctx, width, height } = stage;
      clearStage(stage, COLORS.bg);

      const panelWidth = panelWidthFor(width);
      const worldAreaWidth = width - panelWidth - 36;
      const scale = Math.max(
        0.1,
        Math.min(worldAreaWidth / WORLD_W, (height - 24) / WORLD_H),
      );
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = 12 + Math.max(0, (worldAreaWidth - worldWidth) / 2);
      const worldY = 12 + Math.max(0, (height - 24 - worldHeight) / 2);

      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);

      ctx.fillStyle = COLORS.floor;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      dotGrid(ctx, WORLD_W, WORLD_H, 40, COLORS.grid);

      if (showTree) drawTree(ctx, frame.tree);

      // 候选对已经通过 AABB 相交过滤，可以直接画出来。
      if (frame.pairs.length <= 2500) {
        ctx.save();
        ctx.strokeStyle = COLORS.candidate;
        ctx.lineWidth = 0.8;
        for (const pair of frame.pairs) {
          ctx.beginPath();
          ctx.moveTo(pair.a.value.x, pair.a.value.y);
          ctx.lineTo(pair.b.value.x, pair.b.value.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 真正接触的连线与包围盒
      ctx.save();
      ctx.strokeStyle = "rgba(240,198,116,0.55)";
      ctx.lineWidth = 1.2;
      for (const contact of frame.contacts) {
        ctx.beginPath();
        ctx.moveTo(contact.a.x, contact.a.y);
        ctx.lineTo(contact.b.x, contact.b.y);
        ctx.stroke();
      }
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(240,198,116,0.34)";
      ctx.lineWidth = 0.8;
      for (const body of bodies) {
        if (!frame.contactIds.has(body.id)) continue;
        const bounds = bodyBounds(body);
        ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
      }
      ctx.restore();

      for (const body of bodies) {
        const inContact = frame.contactIds.has(body.id);
        ctx.save();
        ctx.fillStyle = inContact ? COLORS.contact : COLORS.body;
        ctx.strokeStyle = inContact ? COLORS.contactEdge : COLORS.bodyEdge;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.stroke();
        ctx.restore();
      }

      if (frame.contacts.length > 0) {
        ctx.save();
        ctx.strokeStyle = "rgba(240,198,116,0.7)";
        ctx.lineWidth = 2;
        for (const contact of frame.contacts) {
          ctx.beginPath();
          ctx.arc(contact.a.x, contact.a.y, contact.a.radius + 3, 0, Math.PI * 2);
          ctx.arc(contact.b.x, contact.b.y, contact.b.radius + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();

      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth = 1;
      ctx.strokeRect(
        worldX - 1.5,
        worldY - 1.5,
        worldWidth + 3,
        worldHeight + 3,
      );
      ctx.restore();

      drawWorldHud(ctx, worldX, worldY, frame.stats);
      drawPanel(
        ctx,
        width - panelWidth - 12,
        12,
        panelWidth,
        height - 24,
        frame.stats,
      );
    }

    const countControl = rangeControl({
      label: "对象数量",
      min: MIN_BODIES,
      max: MAX_BODIES,
      step: 10,
      value: bodyCount,
      format: (value) => String(value),
    });
    countControl.input.addEventListener("input", () => {
      setBodyCount(Number(countControl.input.value));
    });

    const quadtreeToggle = toggleControl("使用四叉树", true);
    quadtreeToggle.input.addEventListener("change", () => {
      useQuadtree = quadtreeToggle.input.checked;
    });

    const treeToggle = toggleControl("显示分区", true);
    treeToggle.input.addEventListener("change", () => {
      showTree = treeToggle.input.checked;
    });

    const resetButton = button("重新分布");
    resetButton.addEventListener("click", () => {
      initializeBodies(bodyCount);
    });

    controlsHost.append(
      quadtreeToggle.root,
      treeToggle.root,
      countControl.root,
      resetButton,
    );

    const objectsReadout = readout("对象");
    const candidatesReadout = readout("候选对");
    const contactsReadout = readout("实际碰撞");
    const savingsReadout = readout("节省窄阶段");
    readoutsHost.append(
      objectsReadout.root,
      candidatesReadout.root,
      contactsReadout.root,
      savingsReadout.root,
    );

    function updateReadouts(): void {
      objectsReadout.value.textContent = String(bodies.length);
      candidatesReadout.value.textContent = formatCount(latestStats.candidates);
      contactsReadout.value.textContent = formatCount(latestStats.contacts);
      contactsReadout.value.classList.toggle(
        "is-alert",
        latestStats.contacts > 0,
      );
      savingsReadout.value.textContent = `${(
        latestStats.savings * 100
      ).toFixed(1)}%`;
      savingsReadout.value.classList.toggle(
        "is-ok",
        latestStats.savings > 0.5,
      );
    }

    const insertHost = root.querySelector<HTMLElement>("[data-code-insert]");
    if (insertHost) {
      insertHost.append(codeBlock("quadtree-insert.ts", insertCode));
    }
    const pipelineHost = root.querySelector<HTMLElement>("[data-code-pipeline]");
    if (pipelineHost) {
      pipelineHost.append(codeBlock("broad-phase.ts", pipelineCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "宽阶段已经用 AABB 排除了大部分对象，为什么还需要窄阶段？",
          options: [
            {
              text: "AABB 是保守包围盒，矩形相交不代表圆相交",
              correct: true,
            },
            { text: "四叉树只能处理矩形，圆需要另一套结构" },
            { text: "窄阶段负责把重叠的圆推开" },
            { text: "宽阶段会漏掉所有真实碰撞" },
          ],
          hint:
            "把圆装进它的外接矩形：两个矩形叠在一起时，两个圆一定也叠在一起吗？",
          explanation:
            "宽阶段允许假阳性，目标是绝不能漏掉候选；AABB 相交只说明“可能”，圆与圆的距离检测由窄阶段完成，碰撞响应再交给第 05 章的方法。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "object-pool", number: "11", navTitle: "对象池" }),
      );
    }

    initializeBodies(DEFAULT_BODIES);
    const stopLoop = startLoop((dt) => {
      updateBodies(dt);
      const frame = computeFrame();
      latestStats = frame.stats;
      drawFrame(frame);
      // 画布面板与下方读数显示同一帧的统计，避免节流造成数值错位。
      updateReadouts();
    });

    return () => {
      stopLoop();
      stage.destroy();
    };
  },
};
