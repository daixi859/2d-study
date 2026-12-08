/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 25 章：决策树与行为树。
 * 第 09 章用有限状态机管理守卫；这里把同一组感知交给两种树：
 * 决策树从根到叶只回答一串 yes/no，行为树用 selector / sequence
 * 按优先级组织分支，并允许动作返回 running，被更高优先级分支抢占时 reset。
 * 右栏显示的不是示意图，而是当前帧真实的求值轨迹。
 */
import {
  action,
  condition,
  createBehaviorTree,
  decide,
  leaf,
  question,
  selector,
  sequence,
  type DecisionNode,
  type DecisionResult,
  type NodeStatus,
  type TreeTickResult,
} from "../core/aiTree";
import { aabbOverlap, type Rect } from "../core/collision";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { createKeyboard } from "../core/input";
import { createReadoutClock, startLoop } from "../core/loop";
import {
  cellKey,
  findPath,
  manhattan,
  type GridMap,
  type GridPoint,
} from "../core/pathfinding";
import { lineOfSight, type LineOfSight } from "../core/raycast";
import { clearStage, createStage } from "../core/stage";
import { moveRectAcrossSolids } from "../core/tilemap";
import type { Vec2 } from "../core/vec2";
import { button, readout, segmentedControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;

const ARENA: Rect = { x: 16, y: 60, w: 440, h: 320 };
const PANEL = { x: 472, y: 14, w: 232, h: 378 };

const CELL = 20;
const COLS = 22;
const ROWS = 16;

const PLAYER_SIZE = 20;
const GUARD_SIZE = 22;
const HALF_GUARD = GUARD_SIZE / 2;
const VISION_RADIUS = 170;
const ATTACK_RANGE = 46;
const PLAYER_SPEED = 118;
const SEARCH_SECONDS = 3.2;
const NOISE_SECONDS = 6;
const NOISE_FLASH_SECONDS = 0.9;
const ARRIVE_DISTANCE = 7;
const ATTACK_COOLDOWN = 0.7;

const SPEEDS = { patrol: 52, chase: 96, search: 74 } as const;

const PLAYER_SPAWN: Vec2 = { x: 66, y: 310 };
const GUARD_SPAWN: Vec2 = { x: 406, y: 90 };

/** 四个巡逻点都落在导航网格的格心上。 */
const PATROL_POINTS: Vec2[] = [
  { x: 406, y: 90 },
  { x: 426, y: 350 },
  { x: 86, y: 350 },
  { x: 86, y: 90 },
];

const WALLS: Rect[] = [
  { x: 230, y: 118, w: 24, h: 142 },
  { x: 300, y: 256, w: 100, h: 22 },
  { x: 120, y: 196, w: 76, h: 20 },
];

const COLORS = {
  bg: "#050b0f",
  skyTop: "#07121a",
  skyBottom: "#050b0f",
  arena: "#08131a",
  arenaEdge: "rgba(255,255,255,0.10)",
  grid: "rgba(255,255,255,0.035)",
  wall: "#26333f",
  wallEdge: "rgba(255,255,255,0.16)",
  wallTop: "rgba(255,255,255,0.07)",
  ink: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  blue: "#5b9bd5",
  green: "#8fd3a3",
  red: "#e07a5f",
  purple: "#b39ddb",
  panel: "rgba(8,16,22,0.92)",
  panelEdge: "rgba(255,255,255,0.12)",
  box: "rgba(255,255,255,0.035)",
  boxEdge: "rgba(255,255,255,0.10)",
  boxActive: "rgba(240,198,116,0.10)",
  boxFail: "rgba(224,122,95,0.06)",
  boxSuccess: "rgba(143,211,163,0.07)",
  path: "rgba(240,198,116,0.36)",
  sight: "rgba(143,211,163,0.48)",
  blocked: "rgba(224,122,95,0.55)",
} as const;

type Mode = "behavior" | "decision";
type ActionName = "PATROL" | "CHASE" | "SEARCH" | "ATTACK";

const ACTION_LABEL: Record<ActionName, string> = {
  PATROL: "巡逻",
  CHASE: "追击",
  SEARCH: "搜索",
  ATTACK: "攻击",
};

interface Senses {
  canSee: boolean;
  distance: number;
  inRange: boolean;
  hasTarget: boolean;
  blocked: boolean;
  sight: LineOfSight | null;
}

interface TreeContext extends Senses {
  dt: number;
}

interface Motion {
  path: Vec2[];
  index: number;
  goal: Vec2 | null;
  repath: number;
}

interface BranchSpec {
  id: string;
  actionId: string;
  title: string;
  chips: { id: string; label: string }[];
}

const BEHAVIOR_BRANCHES: BranchSpec[] = [
  {
    id: "branch-attack",
    actionId: "act-attack",
    title: "1 攻击",
    chips: [
      { id: "canSee-atk", label: "看见" },
      { id: "inRange", label: "距离" },
      { id: "act-attack", label: "攻击" },
    ],
  },
  {
    id: "branch-chase",
    actionId: "act-chase",
    title: "2 追击",
    chips: [
      { id: "canSee-chase", label: "看见" },
      { id: "act-chase", label: "追击" },
    ],
  },
  {
    id: "branch-search",
    actionId: "act-search",
    title: "3 搜索",
    chips: [
      { id: "hasTarget", label: "目标" },
      { id: "act-search", label: "搜索" },
    ],
  },
  {
    id: "act-patrol",
    actionId: "act-patrol",
    title: "4 巡逻",
    chips: [{ id: "act-patrol", label: "巡逻" }],
  },
];

const navGrid = buildNavGrid();

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      第 09 章用有限状态机管理守卫：巡逻、追击、搜索、返回四个状态自己决定何时转移。
      状态少时这很清楚；但“看见玩家”“进入攻击距离”“听到噪音”这些条件一组合，
      状态之间的箭头就会变成一张网。决策树把判断排成一条问题链，
      行为树把条件与动作组合成可按优先级复用的分支。它们不是更“高级”的状态机，
      而是把决策结构直接写进代码。
    </p>
    <p>
      下面的守卫在四个巡逻点之间移动。用 WASD 或方向键移动蓝色玩家，靠近守卫的视野；
      按 Space 或“发出噪音”按钮，让守卫去调查声音来源。切换控制条里的
      “行为树 / 决策树”，观察右栏的树如何选择巡逻、追击、搜索或攻击。
      行为树会标出每个分支的 ✓ / ✗ / …；低优先级动作被换下时，会收到一次 reset。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 25 · 守卫的决策结构</span>
      <span class="demo-eyebrow">Canvas · selector / sequence / running</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      右栏的树是实际 tick 的结果，不是静态示意图。行为树每帧从 ROOT 重新求值，
      高优先级分支可以抢占正在 running 的低优先级动作；决策树每帧从根走到叶，
      只保留一条问题路径。墙会挡住视线，但挡不住 Space 发出的噪音。
    </p>
  </div>

  <section class="lesson-section">
    <h2>决策树：一次只回答一个问题</h2>
    <p>
      决策树只有两种节点：<strong>问题节点</strong>用 <code>test(world)</code>
      回答 yes / no，<strong>叶节点</strong>给出一个动作。求值从根开始，
      每次只回答一个问题，沿着对应出口继续，直到叶节点。一次决策只走一条路径，
      所以很容易解释“为什么现在是搜索而不是追击”。
    </p>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">问题节点</span>
        <code>test(senses) ? yes : no</code>
        <p>条件返回 boolean；两个出口互斥。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">叶节点</span>
        <code>ATTACK / CHASE / SEARCH / PATROL</code>
        <p>叶子只负责给出动作，不再提问。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">一次求值</span>
        <code>O(树高)</code>
        <p>路径唯一；树越深，问题越多。</p>
      </div>
    </div>
    <p>
      本章的决策树只有两个问题层：<code>canSee</code> 为真时继续问
      <code>inRange</code>，为假时改问 <code>hasTarget</code>。
      因此每帧固定检查 2 个问题。它的弱点是：树本身没有“动作还没做完”的状态；
      如果要跨帧追击或搜索，必须把 running 状态放在树外。
    </p>
    <div class="callout">
      <p class="callout-title">决策树不是行为树</p>
      <p>
        两者都能表达 if / else，但决策树把“选择哪个动作”作为唯一输出；
        行为树还规定了多个分支的执行顺序、running 的保持和抢占后的 reset。
        把决策树改造成行为树，通常会把问题节点换成 sequence，把叶节点换成 action。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>行为树：优先级、running 与组合</h2>
    <p>
      行为树的内部节点只有两个常用组合器，外加条件与动作叶节点。
      它们每帧都从根重新求值，孩子的顺序就是优先级。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>节点</th><th>返回 success 的条件</th><th>遇到 running</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><code>selector</code> 选择</td>
            <td>第一个 success 或 running 的孩子胜出</td>
            <td>立即返回 running；低优先级孩子本帧不再尝试</td>
          </tr>
          <tr>
            <td><code>sequence</code> 顺序</td>
            <td>所有孩子都 success</td>
            <td>立即返回 running；后面的孩子本帧不执行</td>
          </tr>
          <tr>
            <td><code>condition</code> 条件</td>
            <td>测试为真</td>
            <td>没有 running，只有 success / failure</td>
          </tr>
          <tr>
            <td><code>action</code> 动作</td>
            <td>由动作自己决定</td>
            <td>表示“还没做完，下一帧继续”</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>本章的守卫树按优先级排列：</p>
    <ol>
      <li><strong>攻击</strong>：<code>canSee</code> 且 <code>inRange</code>，执行攻击。</li>
      <li><strong>追击</strong>：<code>canSee</code>，朝玩家移动。</li>
      <li><strong>搜索</strong>：<code>hasTarget</code>，去最后看见或听到的位置。</li>
      <li><strong>巡逻</strong>：以上都不成立时的兜底动作。</li>
    </ol>
    <p>
      注意“看见”在攻击和追击两个分支里各出现一次。行为树允许这种重复：
      分支是独立的，组合起来更清楚；代价是同一帧可能重复求值同一个条件。
      如果条件很贵（例如射线检测），可以先算一份感知快照，再让条件读快照。
    </p>
    <div class="callout">
      <p class="callout-title">running 不是锁</p>
      <p>
        running 只表示这个节点本帧还没结束。下一帧仍然从根开始，按优先级重新检查；
        更高优先级的分支一旦 success 或 running，就会抢走执行权。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>被抢占时，为什么要 reset</h2>
    <p>
      假设守卫正在追击，追击动作返回 running，内部保存着当前路径。
      下一帧玩家进入攻击距离，攻击分支的条件全部成功；selector 会选择攻击，
      并调用追击分支的 <code>reset()</code>。如果不清掉旧的路径和计时器，
      等攻击结束再回到追击时，守卫可能沿着一条已经过期的路线走。
    </p>
    <p>
      本章的每个动作都把 reset 接到一个计数器上：readout 里的“分支 reset”
      就是 running 动作被换下的次数。切换模式或重置场景时计数会归零。
      这也解释了行为树的一条纪律：<strong>任何可能返回 running 的动作，
      都应该能把自己恢复到一个干净的初始状态。</strong>
    </p>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">selector</span>
        <code>按顺序找第一个 success / running</code>
        <p>高优先级分支先被求值。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">抢占</span>
        <code>新分支胜出 → 旧 running 分支 reset</code>
        <p>旧分支不会被悄悄留在后台。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">恢复</span>
        <code>重新进入时从干净状态开始</code>
        <p>不是从上次暂停的地方继续。</p>
      </div>
    </div>
  </section>

  <section class="lesson-section">
    <h2>什么时候用哪一种</h2>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>维度</th><th>决策树</th><th>行为树</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>每帧路径</td>
            <td>根到叶，只有一条</td>
            <td>从根按优先级尝试，可能访问多个失败分支</td>
          </tr>
          <tr>
            <td>跨帧状态</td>
            <td>树本身不保存</td>
            <td>running 节点保留内部进度</td>
          </tr>
          <tr>
            <td>抢占</td>
            <td>没有内建语义</td>
            <td>selector 可以用高优先级分支抢占低优先级 running</td>
          </tr>
          <tr>
            <td>可读性</td>
            <td>问题链短时非常直观</td>
            <td>分支可复用，但需要理解组合器与 reset</td>
          </tr>
          <tr>
            <td>适合</td>
            <td>一次性选择、规则稳定的 NPC</td>
            <td>持续运行、行为会互相打断的 AI</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      本章把同一套感知快照分别喂给两种结构：决策树每帧固定问 2 个问题；
      行为树在“看见但不在攻击距离”时先检查攻击分支的两个条件，失败后再在追击分支
      重新检查一次视野，所以 readout 会显示 3 次条件求值。这不是谁对谁错，
      而是结构带来的成本差异。
    </p>
  </section>

  <section class="lesson-section">
    <h2>把树写进代码</h2>
    <p>
      纯逻辑在 <code>src/core/aiTree.ts</code>：组合节点只负责调度，
      条件与动作由调用方注入。下面的代码省略了感知与移动实现，保留树的形状。
    </p>
    <div data-code-tree></div>
    <div data-code-decision></div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const TREE_CODE = `
import { action, condition, createBehaviorTree, selector, sequence } from "./aiTree";

const guard = createBehaviorTree(
  selector("root", "守卫 AI",
    sequence("branch-attack", "1 攻击",
      condition("canSee-atk", "看见玩家", (s) => s.canSee),
      condition("inRange", "进入攻击距离", (s) => s.inRange),
      action("act-attack", "攻击", (s) => attack(s.dt)),
    ),
    sequence("branch-chase", "2 追击",
      condition("canSee-chase", "看见玩家", (s) => s.canSee),
      action("act-chase", "追击", (s) => chase(s.dt)),
    ),
    sequence("branch-search", "3 搜索",
      condition("hasTarget", "有可疑目标", (s) => s.hasTarget),
      action("act-search", "搜索", (s) => search(s.dt)),
    ),
    action("act-patrol", "巡逻", (s) => patrol(s.dt)),
  ),
);

// 每帧从根重新求值；selector 负责抢占与 reset。
const result = guard.tick({ ...senses, dt });
`;

const DECISION_CODE = `
import { decide, leaf, question } from "./aiTree";

const guard = question(
  "canSee", "看见玩家？", (s) => s.canSee,
  question("inRange", "在攻击范围内？", (s) => s.inRange,
    leaf("attack", "攻击", "ATTACK"),
    leaf("chase", "追击", "CHASE"),
  ),
  question("hasTarget", "还有可疑目标？", (s) => s.hasTarget,
    leaf("search", "搜索", "SEARCH"),
    leaf("patrol", "巡逻", "PATROL"),
  ),
);

// 一次调用只走一条根到叶的路径。
const result = decide(guard, senses);
`;

export const behaviorTreeChapter: Chapter = {
  slug: "behavior-tree",
  number: "25",
  navTitle: "行为树",
  title: "决策树与行为树",
  subtitle: "把“看见、追击、攻击、搜索”写成一棵每帧重新求值的树",
  kicker: "第 25 章 · AI 与决策",
  summary:
    "用 selector / sequence / running 组织守卫 AI，并与决策树的根到叶路径对照。",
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
    const keys = createKeyboard();
    const controller = new AbortController();
    const { signal } = controller;

    let mode: Mode = "behavior";
    let playerBody: Rect = rectFromCenter(PLAYER_SPAWN, PLAYER_SIZE);
    let guardBody: Rect = rectFromCenter(GUARD_SPAWN, GUARD_SIZE);
    let patrolIndex = 0;
    let searchTarget: Vec2 | null = null;
    let searchTimer = 0;
    let attackCooldown = 0;
    let attackFlash = 0;
    let noiseTimer = 0;
    let preemptions = 0;
    let activeAction: ActionName | null = null;
    let currentSenses: Senses = emptySenses();
    let treeResult: TreeTickResult | null = null;
    let decisionResult: DecisionResult | null = null;
    let motion: Motion = { path: [], index: 0, goal: null, repath: 0 };
    let spaceWasDown = false;
    let elapsed = 0;

    const actionReadout = readout("当前动作");
    const senseReadout = readout("感知");
    const checksReadout = readout("条件求值");
    const preemptReadout = readout("分支 reset");
    for (const item of [actionReadout, senseReadout, checksReadout, preemptReadout]) {
      item.value.classList.add("is-compact");
    }
    readoutsHost.append(
      actionReadout.root,
      senseReadout.root,
      checksReadout.root,
      preemptReadout.root,
    );

    function playerCenter(): Vec2 {
      return centerOf(playerBody);
    }

    function guardCenter(): Vec2 {
      return centerOf(guardBody);
    }

    function sense(): Senses {
      const from = guardCenter();
      const to = playerCenter();
      const distance = distanceBetween(from, to);
      const sight =
        distance <= VISION_RADIUS
          ? lineOfSight(from, to, { rects: WALLS })
          : null;
      const canSee = Boolean(sight?.clear);

      if (canSee) {
        searchTarget = { x: to.x, y: to.y };
        searchTimer = SEARCH_SECONDS;
      }

      return {
        canSee,
        distance,
        inRange: canSee && distance <= ATTACK_RANGE,
        hasTarget: searchTimer > 0 && searchTarget !== null,
        blocked: distance <= VISION_RADIUS && !canSee,
        sight,
      };
    }

    function clearMotion(): void {
      motion.path = [];
      motion.index = 0;
      motion.goal = null;
      motion.repath = 0;
    }

    /** 被 selector 换下的 running 分支会调用它。 */
    function onPreempted(): void {
      preemptions += 1;
      clearMotion();
    }

    function moveGuardDirect(target: Vec2, speed: number, dt: number): void {
      const center = guardCenter();
      const dx = target.x - center.x;
      const dy = target.y - center.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.001) return;

      const step = Math.min(speed * dt, length);
      const result = moveRectAcrossSolids(
        guardBody,
        (dx / length) * step,
        (dy / length) * step,
        WALLS,
      );
      guardBody = {
        ...guardBody,
        x: clamp(result.x, ARENA.x, ARENA.x + ARENA.w - guardBody.w),
        y: clamp(result.y, ARENA.y, ARENA.y + ARENA.h - guardBody.h),
      };
    }

    function planGuardPath(goal: Vec2): void {
      const start = nearestOpenCell(cellOf(guardCenter()));
      const end = nearestOpenCell(cellOf(goal));
      const result = findPath(navGrid, start, end, manhattan);
      if (!result.path) {
        clearMotion();
        return;
      }
      motion.path = result.path
        .slice(1)
        .map((point) => cellCenter(point.x, point.y));
      motion.index = 0;
    }

    function moveGuardToward(
      goal: Vec2,
      speed: number,
      dt: number,
    ): boolean {
      if (distanceBetween(guardCenter(), goal) <= ARRIVE_DISTANCE) {
        clearMotion();
        return true;
      }

      motion.repath -= dt;
      const goalMoved =
        motion.goal === null || distanceBetween(motion.goal, goal) > 10;
      if (goalMoved || motion.repath <= 0) {
        planGuardPath(goal);
        motion.goal = { x: goal.x, y: goal.y };
        motion.repath = 0.35;
      }

      const waypoint = motion.path[motion.index];
      if (waypoint) {
        moveGuardDirect(waypoint, speed, dt);
        if (distanceBetween(guardCenter(), waypoint) <= 4) {
          motion.index += 1;
        }
      } else {
        moveGuardDirect(goal, speed, dt);
      }
      return false;
    }

    function patrolStep(dt: number): NodeStatus {
      if (moveGuardToward(PATROL_POINTS[patrolIndex], SPEEDS.patrol, dt)) {
        patrolIndex = (patrolIndex + 1) % PATROL_POINTS.length;
      }
      return "running";
    }

    function chaseStep(dt: number): NodeStatus {
      const target = currentSenses.canSee
        ? playerCenter()
        : searchTarget ?? playerCenter();
      moveGuardToward(target, SPEEDS.chase, dt);
      return "running";
    }

    function searchStep(dt: number): NodeStatus {
      if (searchTimer <= 0 || searchTarget === null) {
        searchTimer = 0;
        searchTarget = null;
        return "success";
      }

      moveGuardToward(searchTarget, SPEEDS.search, dt);
      searchTimer = Math.max(0, searchTimer - dt);
      if (searchTimer <= 0) {
        searchTarget = null;
        return "success";
      }
      return "running";
    }

    function attackStep(dt: number): NodeStatus {
      attackCooldown -= dt;
      if (attackCooldown <= 0) {
        attackCooldown = ATTACK_COOLDOWN;
        attackFlash = 1;
      }
      return "running";
    }

    function performAction(name: ActionName, dt: number): void {
      switch (name) {
        case "ATTACK":
          attackStep(dt);
          break;
        case "CHASE":
          chaseStep(dt);
          break;
        case "SEARCH":
          searchStep(dt);
          break;
        case "PATROL":
          patrolStep(dt);
          break;
      }
    }

    const behaviorTree = createBehaviorTree<TreeContext>(
      selector<TreeContext>(
        "root",
        "ROOT · selector",
        sequence<TreeContext>(
          "branch-attack",
          "1 攻击",
          condition("canSee-atk", "看见玩家", (ctx) => ctx.canSee),
          condition("inRange", "进入攻击距离", (ctx) => ctx.inRange),
          action("act-attack", "攻击", (ctx) => attackStep(ctx.dt)),
        ),
        sequence<TreeContext>(
          "branch-chase",
          "2 追击",
          condition("canSee-chase", "看见玩家", (ctx) => ctx.canSee),
          action("act-chase", "追击", (ctx) => chaseStep(ctx.dt), onPreempted),
        ),
        sequence<TreeContext>(
          "branch-search",
          "3 搜索",
          condition("hasTarget", "有可疑目标", (ctx) => ctx.hasTarget),
          action("act-search", "搜索", (ctx) => searchStep(ctx.dt), onPreempted),
        ),
        action("act-patrol", "巡逻", (ctx) => patrolStep(ctx.dt), onPreempted),
      ),
    );

    const decisionTree: DecisionNode<Senses> = question<Senses>(
      "q-canSee",
      "看见玩家？",
      (senses) => senses.canSee,
      question<Senses>(
        "q-inRange",
        "在攻击范围内？",
        (senses) => senses.inRange,
        leaf("leaf-attack", "攻击", "ATTACK"),
        leaf("leaf-chase", "追击", "CHASE"),
      ),
      question<Senses>(
        "q-hasTarget",
        "还有可疑目标？",
        (senses) => senses.hasTarget,
        leaf("leaf-search", "搜索", "SEARCH"),
        leaf("leaf-patrol", "巡逻", "PATROL"),
      ),
    );

    function actionFromTree(result: TreeTickResult): ActionName | null {
      const last = result.path[result.path.length - 1];
      if (last === "act-attack") return "ATTACK";
      if (last === "act-chase") return "CHASE";
      if (last === "act-search") return "SEARCH";
      if (last === "act-patrol") return "PATROL";
      return null;
    }

    function stepAi(dt: number): void {
      currentSenses = sense();

      if (mode === "behavior") {
        const context: TreeContext = { ...currentSenses, dt };
        treeResult = behaviorTree.tick(context);
        decisionResult = null;
        activeAction = actionFromTree(treeResult);
        return;
      }

      decisionResult = decide(decisionTree, currentSenses);
      treeResult = null;
      const action = decisionResult.action;
      activeAction =
        action === "ATTACK" ||
        action === "CHASE" ||
        action === "SEARCH" ||
        action === "PATROL"
          ? action
          : null;
      if (activeAction) performAction(activeAction, dt);
    }

    function updatePlayer(dt: number): void {
      let dx = 0;
      let dy = 0;
      if (keys.isDown("a", "arrowleft")) dx -= 1;
      if (keys.isDown("d", "arrowright")) dx += 1;
      if (keys.isDown("w", "arrowup")) dy -= 1;
      if (keys.isDown("s", "arrowdown")) dy += 1;
      if (dx === 0 && dy === 0) return;

      if (dx !== 0 && dy !== 0) {
        dx *= Math.SQRT1_2;
        dy *= Math.SQRT1_2;
      }

      const result = moveRectAcrossSolids(
        playerBody,
        dx * PLAYER_SPEED * dt,
        dy * PLAYER_SPEED * dt,
        WALLS,
      );
      playerBody = {
        ...playerBody,
        x: clamp(result.x, ARENA.x, ARENA.x + ARENA.w - playerBody.w),
        y: clamp(result.y, ARENA.y, ARENA.y + ARENA.h - playerBody.h),
      };
    }

    function updateTimers(dt: number): void {
      attackFlash = Math.max(0, attackFlash - dt * 3);
      noiseTimer = Math.max(0, noiseTimer - dt);
    }

    function emitNoise(): void {
      const point = playerCenter();
      searchTarget = { x: point.x, y: point.y };
      searchTimer = NOISE_SECONDS;
      noiseTimer = NOISE_FLASH_SECONDS;
    }

    function handleNoiseKey(): void {
      const down = keys.isDown(" ");
      if (down && !spaceWasDown) emitNoise();
      spaceWasDown = down;
    }

    function resetScene(): void {
      playerBody = rectFromCenter(PLAYER_SPAWN, PLAYER_SIZE);
      guardBody = rectFromCenter(GUARD_SPAWN, GUARD_SIZE);
      patrolIndex = 0;
      searchTarget = null;
      searchTimer = 0;
      attackCooldown = 0;
      attackFlash = 0;
      noiseTimer = 0;
      preemptions = 0;
      activeAction = null;
      treeResult = null;
      decisionResult = null;
      spaceWasDown = false;
      clearMotion();
      behaviorTree.reset();
      preemptions = 0;
      currentSenses = sense();
      // 先用 dt = 0 跑一帧，让面板和 readout 立刻反映当前结构，
      // 也让“巡逻”成为 selector 里真实的 running 孩子。
      stepAi(0);
      refreshReadouts();
    }

    function switchMode(next: Mode): void {
      if (next === mode) return;
      mode = next;
      behaviorTree.reset();
      preemptions = 0;
      clearMotion();
      treeResult = null;
      decisionResult = null;
      activeAction = null;
      stepAi(0);
      refreshReadouts();
    }

    function refreshReadouts(): void {
      actionReadout.value.textContent = activeAction
        ? `${ACTION_LABEL[activeAction]} · ${activeAction}`
        : "—";
      actionReadout.value.classList.toggle("is-alert", activeAction === "ATTACK");
      actionReadout.value.classList.toggle("is-ok", activeAction === "CHASE");

      const senses = currentSenses;
      senseReadout.value.textContent = senses.canSee
        ? `看见 · ${Math.round(senses.distance)}px`
        : senses.blocked
          ? `墙后 · ${Math.round(senses.distance)}px`
          : `视野外 · ${Math.round(senses.distance)}px`;
      senseReadout.value.classList.toggle("is-ok", senses.canSee);
      senseReadout.value.classList.toggle("is-alert", senses.blocked);

      const checks =
        mode === "behavior" ? treeResult?.checks : decisionResult?.checks;
      checksReadout.value.textContent =
        checks === undefined ? "—" : `${checks} 次`;
      checksReadout.value.classList.remove("is-alert", "is-ok");

      preemptReadout.value.textContent =
        mode === "behavior" ? `${preemptions} 次` : "不适用";
      preemptReadout.value.classList.remove("is-alert", "is-ok");
    }

    const modeControl = segmentedControl<Mode>(
      "AI 结构",
      [
        { value: "behavior", label: "行为树" },
        { value: "decision", label: "决策树" },
      ],
      (value) => switchMode(value),
    );
    const noiseButton = button("发出噪音 · Space");
    const resetButton = button("重置场景");
    controlsHost.append(modeControl, noiseButton, resetButton);

    noiseButton.addEventListener("click", emitNoise, { signal });
    resetButton.addEventListener("click", resetScene, { signal });

    const treeCodeHost = root.querySelector<HTMLElement>("[data-code-tree]");
    if (treeCodeHost) treeCodeHost.append(codeBlock("guard-tree.ts", TREE_CODE));
    const decisionCodeHost = root.querySelector<HTMLElement>(
      "[data-code-decision]",
    );
    if (decisionCodeHost) {
      decisionCodeHost.append(codeBlock("guard-decision.ts", DECISION_CODE));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "行为树里，低优先级动作正在返回 running，此时高优先级分支的条件变成成功。下一 tick 会发生什么？",
          options: [
            { text: "低优先级动作继续运行，直到自己返回 success" },
            {
              text: "高优先级分支被选中，低优先级动作收到 reset",
              correct: true,
            },
            { text: "整棵树暂停，等待低优先级动作完成" },
            { text: "两个动作同时运行，结果取平均" },
          ],
          hint:
            "selector 每 tick 都从第一个孩子重新求值；running 只表示“还没做完”，不是锁。再想想被换下的分支需要清理什么。",
          explanation:
            "selector 按优先级重新检查，高优先级分支一旦 success 或 running 就胜出；此前 running 的低优先级孩子会收到 reset，清掉内部进度，避免下次恢复时沿用旧状态。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({
          slug: "hit-feedback",
          number: "26",
          navTitle: "受击反馈",
        }),
      );
    }

    function drawWorld(ctx: CanvasRenderingContext2D): void {
      const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      background.addColorStop(0, COLORS.skyTop);
      background.addColorStop(1, COLORS.skyBottom);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      drawArena(ctx);
      drawPanel(ctx);
    }

    function drawArena(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      ctx.clip();

      ctx.fillStyle = COLORS.arena;
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      dotGrid(ctx, ARENA.x + ARENA.w, ARENA.y + ARENA.h, 20, COLORS.grid);

      const guard = guardCenter();
      const player = playerCenter();

      // 视野与攻击范围画在墙下面，墙会自然形成遮挡。
      ctx.fillStyle = "rgba(240,198,116,0.045)";
      ctx.beginPath();
      ctx.arc(guard.x, guard.y, VISION_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.strokeStyle = "rgba(240,198,116,0.16)";
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(guard.x, guard.y, VISION_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = "rgba(224,122,95,0.14)";
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.arc(guard.x, guard.y, ATTACK_RANGE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 巡逻路线：虚线只表示顺序，真正移动仍由 A* 绕墙。
      ctx.save();
      ctx.strokeStyle = "rgba(91,155,213,0.16)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      PATROL_POINTS.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      PATROL_POINTS.forEach((point, index) => {
        const active = activeAction === "PATROL" && index === patrolIndex;
        ctx.save();
        ctx.fillStyle = active ? COLORS.gold : "rgba(91,155,213,0.38)";
        ctx.beginPath();
        ctx.arc(point.x, point.y, active ? 3.2 : 2.4, 0, Math.PI * 2);
        ctx.fill();
        if (active) {
          ctx.strokeStyle = "rgba(240,198,116,0.55)";
          ctx.beginPath();
          ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        drawLabel(ctx, String(index + 1), point.x + 5, point.y - 4, {
          color: active ? COLORS.gold : COLORS.dim,
          font: "7px ui-monospace, Consolas, monospace",
        });
      });

      // 守卫当前路径。
      if (motion.path.length > 0) {
        ctx.save();
        ctx.strokeStyle = COLORS.path;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(guard.x, guard.y);
        for (let i = motion.index; i < motion.path.length; i += 1) {
          const point = motion.path[i];
          ctx.lineTo(point.x, point.y);
        }
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.fillStyle = COLORS.path;
        for (let i = motion.index; i < motion.path.length; i += 1) {
          const point = motion.path[i];
          ctx.beginPath();
          ctx.arc(point.x, point.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 视线：细白线表示距离，绿/红覆盖表示当前判定。
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.07)";
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(guard.x, guard.y);
      ctx.lineTo(player.x, player.y);
      ctx.stroke();
      ctx.restore();

      if (currentSenses.sight) {
        ctx.save();
        if (currentSenses.canSee) {
          ctx.strokeStyle = COLORS.sight;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(guard.x, guard.y);
          ctx.lineTo(player.x, player.y);
          ctx.stroke();
        } else {
          const hit = currentSenses.sight.hit;
          if (hit?.hit) {
            ctx.strokeStyle = COLORS.blocked;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(guard.x, guard.y);
            ctx.lineTo(hit.point.x, hit.point.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(hit.point.x, hit.point.y, 3, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 搜索目标：最后看见或听到的位置。噪音波纹还在时先让波纹说话，避免标签重叠。
      if (!currentSenses.canSee && searchTarget && noiseTimer <= 0.35) {
        const pulse = 0.55 + Math.sin(elapsed * 5) * 0.15;
        ctx.save();
        ctx.strokeStyle = `rgba(240,198,116,${pulse})`;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(searchTarget.x, searchTarget.y, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawLabel(ctx, "?", searchTarget.x, searchTarget.y + 3, {
          color: COLORS.gold,
          align: "center",
          font: "bold 10px ui-monospace, Consolas, monospace",
        });
        drawLabel(ctx, "目标位置", searchTarget.x, searchTarget.y + 21, {
          color: COLORS.dim,
          align: "center",
          font: "8px ui-monospace, Consolas, monospace",
        });
      }

      ctx.restore();

      drawWalls(ctx);
      drawActors(ctx);

      ctx.save();
      ctx.strokeStyle = COLORS.arenaEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      ctx.restore();

      drawLabel(ctx, "ARENA · 守卫 AI", ARENA.x, 40, {
        color: COLORS.dim,
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        `视野 ${VISION_RADIUS} · 攻击 ${ATTACK_RANGE}`,
        ARENA.x + ARENA.w,
        40,
        {
          color: COLORS.dim,
          align: "right",
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawWalls(ctx: CanvasRenderingContext2D): void {
      for (const wall of WALLS) {
        ctx.save();
        roundRectPath(ctx, wall.x, wall.y, wall.w, wall.h, 3);
        ctx.fillStyle = COLORS.wall;
        ctx.fill();
        ctx.strokeStyle = COLORS.wallEdge;
        ctx.lineWidth = 1;
        ctx.stroke();

        roundRectPath(ctx, wall.x, wall.y, wall.w, wall.h, 3);
        ctx.clip();
        ctx.fillStyle = COLORS.wallTop;
        ctx.fillRect(wall.x + 2, wall.y + 2, Math.max(0, wall.w - 4), 2);
        ctx.restore();
      }
    }

    function drawActors(ctx: CanvasRenderingContext2D): void {
      const player = playerCenter();
      const guard = guardCenter();

      if (noiseTimer > 0) {
        const progress = 1 - noiseTimer / NOISE_FLASH_SECONDS;
        ctx.save();
        for (let ring = 0; ring < 3; ring += 1) {
          const wave = (progress + ring / 3) % 1;
          ctx.strokeStyle = `rgba(91,155,213,${(1 - wave) * 0.4})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(player.x, player.y, 12 + wave * 34, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        drawLabel(ctx, "NOISE", player.x, player.y + 31, {
          color: COLORS.blue,
          align: "center",
          font: "bold 8px ui-monospace, Consolas, monospace",
        });
      }

      ctx.save();
      ctx.fillStyle = "rgba(91,155,213,0.22)";
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.blue;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawTag(ctx, "YOU", player.x, player.y - 17, COLORS.blue);

      const color = actionColor(activeAction);
      ctx.save();
      if (attackFlash > 0 || activeAction === "ATTACK") {
        ctx.shadowColor = COLORS.red;
        ctx.shadowBlur = 10 + attackFlash * 14;
      }
      ctx.fillStyle = "rgba(8,16,22,0.9)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(guard.x, guard.y, GUARD_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const facing = guardFacing();
      if (facing) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(guard.x, guard.y);
        ctx.lineTo(guard.x + facing.x * 8, guard.y + facing.y * 8);
        ctx.stroke();
        ctx.restore();
      }

      if (attackFlash > 0) {
        const wave = 1 - attackFlash;
        ctx.save();
        ctx.strokeStyle = `rgba(224,122,95,${attackFlash})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(guard.x, guard.y, 14 + wave * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      drawTag(
        ctx,
        `守卫 · ${ACTION_LABEL[activeAction ?? "PATROL"]}`,
        guard.x,
        guard.y - 19,
        color,
      );
    }

    function guardFacing(): Vec2 | null {
      let target: Vec2 | null = null;
      if (activeAction === "ATTACK" || activeAction === "CHASE") {
        target = playerCenter();
      } else if (activeAction === "SEARCH") {
        target = searchTarget;
      } else {
        target = PATROL_POINTS[patrolIndex];
      }
      if (!target) return null;

      const guard = guardCenter();
      const dx = target.x - guard.x;
      const dy = target.y - guard.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.001) return null;
      return { x: dx / length, y: dy / length };
    }

    function drawPanel(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      roundRectPath(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 6);
      ctx.fillStyle = COLORS.panel;
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(PANEL.x + 12, PANEL.y + 1, 34, 2);
      ctx.restore();

      drawLabel(
        ctx,
        mode === "behavior"
          ? "行为树 · 每帧从根求值"
          : "决策树 · 根到叶一次求值",
        PANEL.x + 12,
        PANEL.y + 22,
        {
          color: COLORS.ink,
          font: "bold 10px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        mode === "behavior"
          ? "selector 按 1 → 4 的优先级尝试"
          : "每个问题只回答 yes / no",
        PANEL.x + 12,
        PANEL.y + 38,
        {
          color: COLORS.muted,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );

      if (mode === "behavior") drawBehaviorPanel(ctx);
      else drawDecisionPanel(ctx);
    }

    function drawBehaviorPanel(ctx: CanvasRenderingContext2D): void {
      const statusById = new Map<string, NodeStatus>();
      if (treeResult) {
        for (const entry of treeResult.entries) {
          statusById.set(entry.id, entry.status);
        }
      }
      const path = new Set(treeResult?.path ?? []);
      const statusOf = (id: string): NodeStatus | undefined =>
        statusById.get(id);

      const root = {
        x: PANEL.x + 20,
        y: PANEL.y + 46,
        w: PANEL.w - 32,
        h: 30,
      };
      drawPanelBox(ctx, root, treeResult?.status, true);
      drawLabel(ctx, "ROOT · selector", root.x + 8, root.y + 19, {
        color: COLORS.gold,
        font: "bold 9px ui-monospace, Consolas, monospace",
      });
      drawBadge(
        ctx,
        statusShort(treeResult?.status),
        root.x + root.w - 7,
        root.y + 15,
        statusColor(treeResult?.status),
      );

      const trunkX = PANEL.x + 24;
      const branchX = PANEL.x + 38;
      const branchW = PANEL.w - 50;
      const branchY = PANEL.y + 88;
      const branchH = 48;
      const gap = 8;

      ctx.save();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      const lastCenter =
        branchY + (BEHAVIOR_BRANCHES.length - 1) * (branchH + gap) + branchH / 2;
      ctx.beginPath();
      ctx.moveTo(trunkX, root.y + root.h);
      ctx.lineTo(trunkX, lastCenter);
      ctx.stroke();
      for (let index = 0; index < BEHAVIOR_BRANCHES.length; index += 1) {
        const y = branchY + index * (branchH + gap);
        ctx.beginPath();
        ctx.moveTo(trunkX, y + branchH / 2);
        ctx.lineTo(branchX, y + branchH / 2);
        ctx.stroke();
      }
      ctx.restore();

      BEHAVIOR_BRANCHES.forEach((branch, index) => {
        const box = {
          x: branchX,
          y: branchY + index * (branchH + gap),
          w: branchW,
          h: branchH,
        };
        const status = statusOf(branch.id) ?? statusOf(branch.actionId);
        const active = path.has(branch.id) || path.has(branch.actionId);
        drawPanelBox(ctx, box, status, active);

        drawLabel(ctx, branch.title, box.x + 8, box.y + 16, {
          color: active ? COLORS.gold : COLORS.ink,
          font: `bold 9px ui-monospace, Consolas, monospace`,
        });
        drawBadge(
          ctx,
          statusShort(status),
          box.x + box.w - 7,
          box.y + 12,
          statusColor(status),
        );
        drawChips(
          ctx,
          branch.chips,
          box.x + 8,
          box.y + 34,
          box.w - 16,
          statusById,
        );
      });

      drawStatusLegend(ctx, PANEL.x + 16, PANEL.y + 318);
      drawLabel(
        ctx,
        "优先级从上到下 · 换下 running 会 reset",
        PANEL.x + 16,
        PANEL.y + 338,
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        `本轮条件求值: ${treeResult?.checks ?? 0} 次`,
        PANEL.x + 16,
        PANEL.y + 354,
        {
          color: COLORS.muted,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawDecisionPanel(ctx: CanvasRenderingContext2D): void {
      const path = new Set(decisionResult?.path ?? []);
      const answers = new Map<string, boolean | null>();
      if (decisionResult) {
        for (const entry of decisionResult.entries) {
          answers.set(entry.id, entry.answer);
        }
      }
      const answerOf = (id: string): boolean | null =>
        answers.get(id) ?? null;

      const root = {
        x: PANEL.x + 16,
        y: PANEL.y + 50,
        w: PANEL.w - 32,
        h: 34,
      };
      const qLeft = {
        x: PANEL.x + 16,
        y: PANEL.y + 108,
        w: 96,
        h: 34,
      };
      const qRight = {
        x: PANEL.x + 120,
        y: PANEL.y + 108,
        w: 96,
        h: 34,
      };
      const leafY = PANEL.y + 170;
      const leafW = 46;
      const leafH = 30;
      const leafGap = 4;
      const leafX = PANEL.x + 16;

      drawDecisionEdge(
        ctx,
        root.x + root.w / 2,
        root.y + root.h,
        qLeft.x + qLeft.w / 2,
        qLeft.y,
        path.has("q-inRange"),
        "YES",
      );
      drawDecisionEdge(
        ctx,
        root.x + root.w / 2,
        root.y + root.h,
        qRight.x + qRight.w / 2,
        qRight.y,
        path.has("q-hasTarget"),
        "NO",
      );
      drawDecisionEdge(
        ctx,
        qLeft.x + qLeft.w / 2,
        qLeft.y + qLeft.h,
        leafX + leafW / 2,
        leafY,
        path.has("leaf-attack"),
      );
      drawDecisionEdge(
        ctx,
        qLeft.x + qLeft.w / 2,
        qLeft.y + qLeft.h,
        leafX + leafW + leafGap + leafW / 2,
        leafY,
        path.has("leaf-chase"),
      );
      drawDecisionEdge(
        ctx,
        qRight.x + qRight.w / 2,
        qRight.y + qRight.h,
        leafX + (leafW + leafGap) * 2 + leafW / 2,
        leafY,
        path.has("leaf-search"),
      );
      drawDecisionEdge(
        ctx,
        qRight.x + qRight.w / 2,
        qRight.y + qRight.h,
        leafX + (leafW + leafGap) * 3 + leafW / 2,
        leafY,
        path.has("leaf-patrol"),
      );

      drawQuestionBox(
        ctx,
        root,
        "看见玩家？",
        answerOf("q-canSee"),
        path.has("q-canSee"),
      );
      drawQuestionBox(
        ctx,
        qLeft,
        "在攻击范围内？",
        answerOf("q-inRange"),
        path.has("q-inRange"),
      );
      drawQuestionBox(
        ctx,
        qRight,
        "还有可疑目标？",
        answerOf("q-hasTarget"),
        path.has("q-hasTarget"),
      );

      const leaves = [
        { id: "leaf-attack", label: "攻击", action: "ATTACK" },
        { id: "leaf-chase", label: "追击", action: "CHASE" },
        { id: "leaf-search", label: "搜索", action: "SEARCH" },
        { id: "leaf-patrol", label: "巡逻", action: "PATROL" },
      ];
      leaves.forEach((item, index) => {
        const box = {
          x: leafX + index * (leafW + leafGap),
          y: leafY,
          w: leafW,
          h: leafH,
        };
        const active = path.has(item.id);
        drawPanelBox(ctx, box, active ? "success" : undefined, active);
        drawLabel(ctx, item.label, box.x + box.w / 2, box.y + 13, {
          color: active ? COLORS.gold : COLORS.ink,
          align: "center",
          font: "bold 9px ui-monospace, Consolas, monospace",
        });
        drawLabel(ctx, item.action, box.x + box.w / 2, box.y + 24, {
          color: active ? COLORS.gold : COLORS.dim,
          align: "center",
          font: "7px ui-monospace, Consolas, monospace",
        });
      });

      const resultBox = {
        x: PANEL.x + 16,
        y: PANEL.y + 218,
        w: PANEL.w - 32,
        h: 40,
      };
      drawPanelBox(
        ctx,
        resultBox,
        decisionResult ? "success" : undefined,
        Boolean(decisionResult),
      );
      drawLabel(ctx, "本次动作", resultBox.x + 8, resultBox.y + 14, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        decisionResult
          ? `${ACTION_LABEL[decisionResult.action as ActionName] ?? ""} · ${decisionResult.action}`
          : "—",
        resultBox.x + 8,
        resultBox.y + 29,
        {
          color: COLORS.gold,
          font: "bold 9px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        `${decisionResult?.checks ?? 0} 次提问`,
        resultBox.x + resultBox.w - 8,
        resultBox.y + 29,
        {
          color: COLORS.muted,
          align: "right",
          font: "8px ui-monospace, Consolas, monospace",
        },
      );

      drawLabel(ctx, "每帧从根重新提问", PANEL.x + 16, PANEL.y + 282, {
        color: COLORS.muted,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        "只走一条路径，树本身不保存 running",
        PANEL.x + 16,
        PANEL.y + 298,
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        "同样的条件在多个问题里要重复写",
        PANEL.x + 16,
        PANEL.y + 314,
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawFrame(): void {
      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const width = WORLD_W * scale;
      const height = WORLD_H * scale;
      const offsetX = (stage.width - width) / 2;
      const offsetY = (stage.height - height) / 2;

      clearStage(stage, COLORS.bg);
      const { ctx } = stage;
      ctx.save();
      ctx.beginPath();
      ctx.rect(offsetX, offsetY, width, height);
      ctx.clip();
      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);
      drawWorld(ctx);
      ctx.restore();
    }

    resetScene();

    const readoutClock = createReadoutClock(100);
    const stopLoop = startLoop((dt, now) => {
      elapsed += dt;
      updateTimers(dt);
      updatePlayer(dt);
      handleNoiseKey();
      stepAi(dt);
      drawFrame();
      readoutClock(now, refreshReadouts);
    });

    return () => {
      stopLoop();
      controller.abort();
      keys.destroy();
      stage.destroy();
    };
  },
};

// ---------------------------------------------------------------------------
// 纯几何与绘制辅助
// ---------------------------------------------------------------------------

function emptySenses(): Senses {
  return {
    canSee: false,
    distance: 0,
    inRange: false,
    hasTarget: false,
    blocked: false,
    sight: null,
  };
}

function rectFromCenter(center: Vec2, size: number): Rect {
  return {
    x: center.x - size / 2,
    y: center.y - size / 2,
    w: size,
    h: size,
  };
}

function centerOf(rect: Rect): Vec2 {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function cellOf(point: Vec2): GridPoint {
  return {
    x: clamp(Math.floor((point.x - ARENA.x) / CELL), 0, COLS - 1),
    y: clamp(Math.floor((point.y - ARENA.y) / CELL), 0, ROWS - 1),
  };
}

function cellCenter(tx: number, ty: number): Vec2 {
  return {
    x: ARENA.x + (tx + 0.5) * CELL,
    y: ARENA.y + (ty + 0.5) * CELL,
  };
}

function nearestOpenCell(cell: GridPoint): GridPoint {
  const startX = clamp(cell.x, 0, COLS - 1);
  const startY = clamp(cell.y, 0, ROWS - 1);
  if (!navGrid.blocked.has(cellKey(startX, startY))) {
    return { x: startX, y: startY };
  }

  let best: GridPoint = { x: startX, y: startY };
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (navGrid.blocked.has(cellKey(x, y))) continue;
      const distance = (x - startX) ** 2 + (y - startY) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x, y };
      }
    }
  }
  return best;
}

/** 把守卫的身体尺寸膨胀进阻挡格，避免路径贴墙卡住。 */
function buildNavGrid(): GridMap {
  const blocked = new Set<string>();
  for (let ty = 0; ty < ROWS; ty += 1) {
    for (let tx = 0; tx < COLS; tx += 1) {
      const center = cellCenter(tx, ty);
      const body: Rect = {
        x: center.x - HALF_GUARD,
        y: center.y - HALF_GUARD,
        w: GUARD_SIZE,
        h: GUARD_SIZE,
      };
      if (WALLS.some((wall) => aabbOverlap(body, wall))) {
        blocked.add(cellKey(tx, ty));
      }
    }
  }
  return { cols: COLS, rows: ROWS, blocked };
}

function actionColor(actionName: ActionName | null): string {
  switch (actionName) {
    case "ATTACK":
      return COLORS.red;
    case "CHASE":
      return COLORS.gold;
    case "SEARCH":
      return COLORS.purple;
    case "PATROL":
      return COLORS.blue;
    default:
      return COLORS.muted;
  }
}

function statusColor(status: NodeStatus | undefined): string {
  switch (status) {
    case "success":
      return COLORS.green;
    case "failure":
      return COLORS.red;
    case "running":
      return COLORS.gold;
    default:
      return COLORS.dim;
  }
}

function statusMark(status: NodeStatus | undefined): string {
  switch (status) {
    case "success":
      return "✓";
    case "failure":
      return "✗";
    case "running":
      return "…";
    default:
      return "·";
  }
}

function statusShort(status: NodeStatus | undefined): string {
  switch (status) {
    case "success":
      return "OK";
    case "failure":
      return "FAIL";
    case "running":
      return "RUN";
    default:
      return "—";
  }
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function drawPanelBox(
  ctx: CanvasRenderingContext2D,
  box: Box,
  status: NodeStatus | undefined,
  active: boolean,
): void {
  const fill = active
    ? COLORS.boxActive
    : status === "failure"
      ? COLORS.boxFail
      : status === "success"
        ? COLORS.boxSuccess
        : COLORS.box;
  const edge = active
    ? COLORS.gold
    : status === "failure"
      ? "rgba(224,122,95,0.45)"
      : status === "success"
        ? "rgba(143,211,163,0.45)"
        : COLORS.boxEdge;

  ctx.save();
  roundRectPath(ctx, box.x, box.y, box.w, box.h, 4);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = active ? 1.4 : 1;
  ctx.stroke();
  ctx.restore();
}

function drawBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  rightX: number,
  centerY: number,
  color: string,
): void {
  ctx.save();
  ctx.font = "bold 7px ui-monospace, Consolas, monospace";
  const width = ctx.measureText(text).width + 8;
  const x = rightX - width;
  roundRectPath(ctx, x, centerY - 7, width, 14, 3);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + width / 2, centerY + 0.5);
  ctx.restore();
}

function drawChips(
  ctx: CanvasRenderingContext2D,
  chips: { id: string; label: string }[],
  x: number,
  y: number,
  maxWidth: number,
  statusById: Map<string, NodeStatus>,
): void {
  ctx.save();
  ctx.font = "8px ui-monospace, Consolas, monospace";
  ctx.textBaseline = "middle";
  let cursor = x;
  for (const chip of chips) {
    const status = statusById.get(chip.id);
    const text = `${chip.label}${statusMark(status)}`;
    const width = ctx.measureText(text).width;
    if (cursor + width > x + maxWidth) break;
    ctx.fillStyle = statusColor(status);
    ctx.fillText(text, cursor, y);
    cursor += width + 7;
  }
  ctx.restore();
}

function drawStatusLegend(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  const items = [
    { mark: "✓", label: "成功", color: COLORS.green },
    { mark: "✗", label: "失败", color: COLORS.red },
    { mark: "…", label: "运行", color: COLORS.gold },
    { mark: "·", label: "未访问", color: COLORS.dim },
  ];

  ctx.save();
  ctx.font = "8px ui-monospace, Consolas, monospace";
  ctx.textBaseline = "middle";
  let cursor = x;
  for (const item of items) {
    ctx.fillStyle = item.color;
    ctx.fillText(item.mark, cursor, y);
    cursor += ctx.measureText(item.mark).width + 2;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(item.label, cursor, y);
    cursor += ctx.measureText(item.label).width + 9;
  }
  ctx.restore();
}

function drawDecisionEdge(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  active: boolean,
  label?: string,
): void {
  ctx.save();
  ctx.strokeStyle = active ? COLORS.gold : "rgba(255,255,255,0.12)";
  ctx.lineWidth = active ? 1.5 : 1;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  if (label) {
    drawLabel(ctx, label, (x1 + x2) / 2 + 4, (y1 + y2) / 2 - 2, {
      color: active ? COLORS.gold : COLORS.dim,
      font: "7px ui-monospace, Consolas, monospace",
    });
  }
  ctx.restore();
}

function drawQuestionBox(
  ctx: CanvasRenderingContext2D,
  box: Box,
  title: string,
  answer: boolean | null,
  active: boolean,
): void {
  drawPanelBox(ctx, box, active ? "success" : undefined, active);
  drawLabel(ctx, title, box.x + 8, box.y + 14, {
    color: active ? COLORS.ink : COLORS.muted,
    font: "8px ui-monospace, Consolas, monospace",
  });
  drawLabel(
    ctx,
    answer === null ? "—" : answer ? "YES" : "NO",
    box.x + 8,
    box.y + 27,
    {
      color:
        answer === null
          ? COLORS.dim
          : answer
            ? COLORS.green
            : COLORS.red,
      font: "bold 7px ui-monospace, Consolas, monospace",
    },
  );
}

function drawTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  color: string,
): void {
  ctx.save();
  ctx.font = "bold 8px ui-monospace, Consolas, monospace";
  const width = ctx.measureText(text).width + 10;
  roundRectPath(ctx, centerX - width / 2, centerY - 7, width, 14, 3);
  ctx.fillStyle = "rgba(4,9,13,0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, centerX - width / 2, centerY - 7, width, 14, 3);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, centerX, centerY + 0.5);
  ctx.restore();
}
