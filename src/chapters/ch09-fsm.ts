/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 09 章：有限状态机。一个会巡逻、追击、搜索、返回的守卫，
 * 把状态、转移与 enter/exit 放在同一张可观察的状态图里。
 */
import { createKeyboard } from "../core/input";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dotGrid, drawArrow, drawLabel, roundRectPath } from "../core/draw";
import {
  canSeePlayer,
  createGuardMachine,
  GUARD_LOST_SECONDS,
  GUARD_SEARCH_MIN_SECONDS,
  GUARD_SEARCH_SECONDS,
  type GuardContext,
  type GuardMachine,
  type GuardState,
} from "../core/guard";
import { lengthSq, normalize, vec2, type Vec2 } from "../core/vec2";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 540;
const PLAYER_SPEED = 220;
const CATCH_DISTANCE = 26;
const VISION_MIN = 120;
const VISION_MAX = 280;
const VISION_DEFAULT = 190;

const SPEEDS = {
  patrol: 70,
  chase: 155,
  search: 110,
  return: 90,
};

const PATROL_POINTS: Vec2[] = [
  { x: 300, y: 150 },
  { x: 540, y: 150 },
  { x: 540, y: 390 },
  { x: 300, y: 390 },
];

const PLAYER_SPAWN: Vec2 = { x: 140, y: 460 };

const STATE_LABELS: Record<GuardState, string> = {
  patrol: "PATROL",
  chase: "CHASE",
  search: "SEARCH",
  return: "RETURN",
};

const STATE_NAMES: Record<GuardState, string> = {
  patrol: "巡逻",
  chase: "追击",
  search: "搜索",
  return: "返回",
};

const TRANSITION_RULES = [
  "PATROL · see → CHASE",
  "CHASE · lost 0.8s → SEARCH",
  "SEARCH · see → CHASE",
  "SEARCH · timeout → RETURN",
  "RETURN · home → PATROL",
  "RETURN · see → CHASE",
];

const COLORS = {
  bg: "#080c11",
  floor: "#0b1118",
  grid: "rgba(255,255,255,0.035)",
  route: "rgba(240,198,116,0.3)",
  vision: "rgba(91,155,213,0.08)",
  visionEdge: "rgba(91,155,213,0.45)",
  chase: "rgba(239,138,118,0.12)",
  chaseEdge: "rgba(239,138,118,0.55)",
  search: "rgba(224,164,88,0.12)",
  searchEdge: "rgba(224,164,88,0.55)",
  player: "#5b9bd5",
  playerInk: "#e8f1fa",
  guard: "#ef8a76",
  guardDeep: "#c9503c",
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
      第 08 章的敌人只有一个 <code>state</code> 字符串和一段追击逻辑。行为一多，
      <code>if (state === ...)</code> 会迅速变成一张网：巡逻、追击、搜索、返回各自的计时器和
      条件互相缠绕。这一节用<strong>有限状态机</strong>（finite state machine, FSM）把敌人的“想法”
      拆成有限个状态，让每个状态只负责自己的行为与转移。
    </p>
    <p>
      用 <code>WASD</code> 或方向键移动蓝色玩家。红色守卫沿虚线巡逻；进入它的视野圈会被追击；
      跑出视野后，它会去最后看见你的位置搜索，再返回巡逻路线。右侧状态图会实时标出当前状态，
      下面的读数记录状态计时、最近一次转移与被发现次数。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 09 · 有限状态机</span>
      <span class="demo-eyebrow">Canvas · WASD / 方向键</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      蓝色玩家、红色守卫、金色虚线是巡逻路线，半透明圆是视野。守卫进入 <code>CHASE</code> 后，
      会记录你的最后位置；丢失目标 ${GUARD_LOST_SECONDS} 秒后转入 <code>SEARCH</code>，
      搜索 ${GUARD_SEARCH_MIN_SECONDS} 秒或超时 ${GUARD_SEARCH_SECONDS} 秒后返回。
      被守卫碰到会重置双方位置，并记一次“被发现”。
    </p>
  </div>

  <section class="lesson-section">
    <h2>状态、转移与当前态</h2>
    <p>
      状态机只有三样东西：<strong>状态</strong>（state）描述“现在在做什么”，
      <strong>转移</strong>（transition）描述“什么条件会让它换成另一个状态”，
      <strong>当前态</strong>（current state）保证同一时刻只有一个状态在运行。
      守卫的四个状态是 <code>PATROL</code>、<code>CHASE</code>、<code>SEARCH</code>、<code>RETURN</code>。
    </p>
    <p>
      如果改用 <code>isPatrolling</code>、<code>isChasing</code>、<code>isSearching</code> 三个布尔值，
      它们可以同时为 <code>true</code>，也可以全部为 <code>false</code>；主循环必须不断判断“现在到底该听谁的”。
      状态机没有这个问题：<code>current</code> 只有一个值，进入新状态必须显式转移。
    </p>
    <div class="callout">
      <p class="callout-title">转移条件属于“离开的状态”</p>
      <p>
        “丢失目标”是追击状态才会遇到的事，所以丢失计时器放在 <code>CHASE</code> 里；
        “搜索超时”是搜索状态的事，所以倒计时放在 <code>SEARCH</code> 里。
        把条件放在错误的状态里，就会出现“巡逻时也在累计丢失时间”这类 bug。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>每个状态拥有自己的 update</h2>
    <p>
      状态机本身只做三件事：调用当前状态的 <code>update</code>、读取它返回的下一个状态、
      在转移时执行旧状态的 <code>exit</code> 和新状态的 <code>enter</code>。
      状态不需要知道别的状态怎么实现，只需要回答“我这一帧做什么”和“我该不该走”。
    </p>
    <div data-code-fsm></div>
    <p>
      <code>enter</code> 用来重置只属于这个状态的数据，例如把丢失计时器清零；
      <code>exit</code> 用来清理视觉或临时数据。外部事件也可以显式调用 <code>go(next)</code>：
      演示里守卫抓到玩家后，就是由碰撞事件直接把它送回 <code>PATROL</code>。
    </p>
  </section>

  <section class="lesson-section">
    <h2>守卫的四个状态</h2>
    <p>
      这张表就是守卫的“大脑说明书”。每个状态只关心自己的目标和离开条件，
      状态图上的箭头与表里的转移一一对应。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>状态</th><th>它做什么</th><th>何时离开</th></tr>
        </thead>
        <tbody>
          <tr><td><code>PATROL</code> 巡逻</td><td>沿四个巡逻点循环移动</td><td>看见玩家 → <code>CHASE</code></td></tr>
          <tr><td><code>CHASE</code> 追击</td><td>冲向玩家，并记录最后看见的位置</td><td>丢失 ${GUARD_LOST_SECONDS}s → <code>SEARCH</code></td></tr>
          <tr><td><code>SEARCH</code> 搜索</td><td>去最后看见的位置，原地找一会儿</td><td>看见 → <code>CHASE</code>；到达/超时 → <code>RETURN</code></td></tr>
          <tr><td><code>RETURN</code> 返回</td><td>走回巡逻起点</td><td>到达 → <code>PATROL</code>；看见 → <code>CHASE</code></td></tr>
        </tbody>
      </table>
    </div>
    <div data-code-chase></div>
    <p>
      注意 <code>CHASE</code> 在看不见玩家后，并没有继续偷看玩家的实时坐标，而是去
      <code>lastSeen</code>。这是状态机的一个常见收益：状态需要的数据被明确写进上下文，
      “敌人为什么知道玩家在哪”这种问题会立刻暴露出来。
    </p>
  </section>

  <section class="lesson-section">
    <h2>同一个模式，另一种用法</h2>
    <p>
      敌人 AI 只是状态机的一种用法。游戏流程本身也可以是状态机：
      <code>TITLE → PLAYING → PAUSED → GAME_OVER</code>，菜单系统也可以用状态或菜单栈表示。
      第 08 章的 <code>state</code> 字符串其实已经是一个很小的状态机；这一节只是把它显式化，
      让每个状态的行为、转移和清理都有固定位置。
    </p>
    <p>
      这个演示只做了半径视野，没有墙、听觉、呼叫增援或攻击；真实项目会把这些条件继续拆成状态，
      或者在状态内部再嵌入更小的行为树。边界清楚比状态数量更重要。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const fsmCode = `const transition = (next: S): void => {
  if (next === current) return;
  states[current].exit?.(context);
  current = next;
  elapsed = 0;
  states[next].enter?.(context);
};

// 状态自己的 update 只回答“下一步是谁”
const next = states[current].update(context, dt);
if (next !== null) transition(next);`;

const chaseCode = `const chase: StateDefinition<GuardState, GuardContext> = {
  enter(ctx) { ctx.lostTimer = 0; },

  update(ctx, dt) {
    if (canSeePlayer(ctx)) {
      ctx.lastSeen.x = ctx.player.x;
      ctx.lastSeen.y = ctx.player.y;
      ctx.lostTimer = 0;
      moveToward(ctx.guard, ctx.player, ctx.speeds.chase, dt);
      return null;
    }

    // 看不见玩家：去最后看见的位置，而不是实时位置
    ctx.lostTimer += dt;
    moveToward(ctx.guard, ctx.lastSeen, ctx.speeds.chase, dt);
    return ctx.lostTimer > 0.8 ? "search" : null;
  },
};`;

type GameFsm = GuardMachine;

export const fsmChapter: Chapter = {
  slug: "fsm",
  number: "09",
  navTitle: "状态机",
  title: "有限状态机：给敌人一个大脑",
  subtitle: "巡逻、追击、搜索、返回：把敌人行为拆成状态与转移，而不是一堆互相打架的 if。",
  kicker: "第 09 章 · 进阶主题",
  summary: "移动玩家触发守卫的巡逻、追击、搜索与返回，实时观察状态图和转移条件。",
  source: {
    path: "chapters/006_Advanced_Topics/002_Containers.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/002_Containers.md",
  },
  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) {
      throw new Error("第 09 章缺少舞台或控制区挂载点");
    }

    const stage = createStage(stageHost);
    const keyboard = createKeyboard();

    const player: Vec2 = { ...PLAYER_SPAWN };
    const guard: Vec2 = { ...PATROL_POINTS[0] };
    let facing = vec2(1, 0);
    let visionRadius = VISION_DEFAULT;
    let showVision = true;
    let showRoute = true;

    const context: GuardContext = {
      guard,
      player,
      patrolPoints: PATROL_POINTS,
      patrolIndex: 0,
      visionRadius,
      lastSeen: { ...PLAYER_SPAWN },
      lostTimer: 0,
      searchTimer: 0,
      speeds: SPEEDS,
    };

    let fsm: GameFsm = createGuardMachine();
    let recentTransitions: string[] = [];
    let lastTransition = "—";
    let lastTransitionLabel = "—";
    let caughtCount = 0;
    let caughtFlash = 0;

    const clamp = (value: number, min: number, max: number): number =>
      Math.min(max, Math.max(min, value));

    const stateName = (state: GuardState): string => STATE_LABELS[state];

    function recordTransition(from: GuardState, to: GuardState): void {
      if (from === to) return;
      lastTransition = `${stateName(from)} → ${stateName(to)}`;
      lastTransitionLabel = `${STATE_NAMES[from]} → ${STATE_NAMES[to]}`;
      recentTransitions.unshift(lastTransition);
      if (recentTransitions.length > 4) recentTransitions.pop();
    }

    function resetGame(): void {
      player.x = PLAYER_SPAWN.x;
      player.y = PLAYER_SPAWN.y;
      guard.x = PATROL_POINTS[0].x;
      guard.y = PATROL_POINTS[0].y;
      facing = vec2(1, 0);
      context.patrolIndex = 0;
      context.lostTimer = 0;
      context.searchTimer = 0;
      context.visionRadius = visionRadius;
      context.lastSeen.x = PLAYER_SPAWN.x;
      context.lastSeen.y = PLAYER_SPAWN.y;
      fsm = createGuardMachine();
      fsm.start(context);
      recentTransitions = [];
      lastTransition = "—";
      lastTransitionLabel = "—";
      caughtCount = 0;
      caughtFlash = 0;
    }

    function updatePlayer(dt: number): void {
      const left = keyboard.isDown("a", "arrowleft");
      const right = keyboard.isDown("d", "arrowright");
      const up = keyboard.isDown("w", "arrowup");
      const down = keyboard.isDown("s", "arrowdown");
      const input = vec2(Number(right) - Number(left), Number(down) - Number(up));
      if (lengthSq(input) === 0) return;

      const direction = normalize(input);
      facing = direction;
      player.x = clamp(
        player.x + direction.x * PLAYER_SPEED * dt,
        18,
        WORLD_W - 18,
      );
      player.y = clamp(
        player.y + direction.y * PLAYER_SPEED * dt,
        18,
        WORLD_H - 18,
      );
    }

    function updateGuard(dt: number): void {
      const before = fsm.current;
      const next = fsm.update(context, dt);
      if (next) recordTransition(before, next);

      const distance = Math.hypot(player.x - guard.x, player.y - guard.y);
      if (distance > CATCH_DISTANCE) return;

      caughtCount += 1;
      caughtFlash = 0.9;
      player.x = PLAYER_SPAWN.x;
      player.y = PLAYER_SPAWN.y;
      guard.x = PATROL_POINTS[0].x;
      guard.y = PATROL_POINTS[0].y;
      context.patrolIndex = 0;
      context.lostTimer = 0;
      context.searchTimer = 0;
      context.lastSeen.x = PLAYER_SPAWN.x;
      context.lastSeen.y = PLAYER_SPAWN.y;

      const caughtIn = fsm.current;
      if (fsm.go("patrol", context)) recordTransition(caughtIn, "patrol");
    }

    const visionControl = rangeControl({
      label: "视野半径",
      min: VISION_MIN,
      max: VISION_MAX,
      step: 10,
      value: visionRadius,
      format: (value) => `${value} px`,
    });
    visionControl.input.addEventListener("input", () => {
      visionRadius = Number(visionControl.input.value);
      context.visionRadius = visionRadius;
    });

    const visionToggle = toggleControl("显示视野", true);
    visionToggle.input.addEventListener("change", () => {
      showVision = visionToggle.input.checked;
    });

    const routeToggle = toggleControl("显示巡逻路线", true);
    routeToggle.input.addEventListener("change", () => {
      showRoute = routeToggle.input.checked;
    });

    const resetButton = button("重新开始");
    resetButton.addEventListener("click", resetGame);

    controlsHost.append(
      visionToggle.root,
      routeToggle.root,
      visionControl.root,
      resetButton,
    );

    const stateReadout = readout("当前状态");
    const elapsedReadout = readout("状态计时");
    const transitionReadout = readout("最近转移");
    const caughtReadout = readout("被发现");
    readoutsHost.append(
      stateReadout.root,
      elapsedReadout.root,
      transitionReadout.root,
      caughtReadout.root,
    );

    function updateReadouts(): void {
      stateReadout.value.textContent = STATE_LABELS[fsm.current];
      stateReadout.value.classList.toggle(
        "is-alert",
        fsm.current === "chase" || fsm.current === "search",
      );
      stateReadout.value.classList.toggle(
        "is-ok",
        fsm.current === "patrol",
      );

      elapsedReadout.value.textContent = `${fsm.elapsed.toFixed(1)} s`;
      transitionReadout.value.textContent = lastTransitionLabel;
      caughtReadout.value.textContent = String(caughtCount);
      caughtReadout.value.classList.toggle("is-alert", caughtCount > 0);
    }

    function visualStateColor(): string {
      if (fsm.current === "chase") return COLORS.guard;
      if (fsm.current === "search") return COLORS.gold;
      return COLORS.player;
    }

    function drawWorld(ctx: CanvasRenderingContext2D, now: number): void {
      ctx.fillStyle = COLORS.floor;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      dotGrid(ctx, WORLD_W, WORLD_H, 40, COLORS.grid);

      if (showRoute) {
        ctx.save();
        ctx.strokeStyle = COLORS.route;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        PATROL_POINTS.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        for (const point of PATROL_POINTS) {
          ctx.save();
          ctx.fillStyle = "rgba(240,198,116,0.55)";
          ctx.beginPath();
          ctx.arc(point.x, point.y, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (showVision) {
        ctx.save();
        ctx.fillStyle =
          fsm.current === "chase"
            ? COLORS.chase
            : fsm.current === "search"
              ? COLORS.search
              : COLORS.vision;
        ctx.strokeStyle =
          fsm.current === "chase"
            ? COLORS.chaseEdge
            : fsm.current === "search"
              ? COLORS.searchEdge
              : COLORS.visionEdge;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([9, 9]);
        ctx.beginPath();
        ctx.arc(guard.x, guard.y, context.visionRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (fsm.current === "search") {
        ctx.save();
        ctx.strokeStyle = COLORS.searchEdge;
        ctx.lineWidth = 2;
        const size = 5;
        ctx.beginPath();
        ctx.moveTo(context.lastSeen.x - size, context.lastSeen.y - size);
        ctx.lineTo(context.lastSeen.x + size, context.lastSeen.y + size);
        ctx.moveTo(context.lastSeen.x + size, context.lastSeen.y - size);
        ctx.lineTo(context.lastSeen.x - size, context.lastSeen.y + size);
        ctx.stroke();
        ctx.restore();
      }

      if (canSeePlayer(context) && fsm.current !== "patrol") {
        ctx.save();
        ctx.strokeStyle = "rgba(239,138,118,0.45)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(guard.x, guard.y);
        ctx.lineTo(player.x, player.y);
        ctx.stroke();
        ctx.restore();
      }

      // 玩家：方向由最后移动方向决定
      const playerAngle = Math.atan2(facing.y, facing.x);
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 12, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(player.x, player.y);
      ctx.rotate(playerAngle + Math.PI / 2);
      ctx.shadowColor = COLORS.player;
      ctx.shadowBlur = 14;
      ctx.fillStyle = COLORS.player;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(12, 12);
      ctx.lineTo(0, 7);
      ctx.lineTo(-12, 12);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = COLORS.playerInk;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // 守卫：菱形 + 当前状态的符号
      const pulse = 1 + Math.sin(now / 220) * 0.08;
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(guard.x, guard.y + 12, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (fsm.current === "chase" || fsm.current === "search") {
        ctx.strokeStyle =
          fsm.current === "chase" ? COLORS.chaseEdge : COLORS.searchEdge;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(guard.x, guard.y, 20 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.translate(guard.x, guard.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = COLORS.guard;
      roundRectPath(ctx, -12, -12, 24, 24, 3);
      ctx.fill();
      ctx.strokeStyle = COLORS.guardDeep;
      ctx.lineWidth = 2;
      roundRectPath(ctx, -12, -12, 24, 24, 3);
      ctx.stroke();
      ctx.restore();

      if (fsm.current === "chase" || fsm.current === "search") {
        drawLabel(
          ctx,
          fsm.current === "chase" ? "!" : "?",
          guard.x,
          guard.y - 25,
          {
            color: visualStateColor(),
            align: "center",
            font: "bold 18px ui-monospace, Consolas, monospace",
          },
        );
      }
    }

    function panelWidthFor(width: number): number {
      return Math.min(280, Math.max(190, Math.round(width * 0.31)));
    }

    function drawWorldHud(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
    ): void {
      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x + 8, y + 8, 220, 56, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x + 8, y + 8, 220, 56, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "FSM GUARD", x + 20, y + 28, {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "巡逻 · 追击 · 搜索 · 返回", x + 20, y + 44, {
        color: COLORS.muted,
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "WASD / 方向键移动", x + 20, y + 58, {
        color: COLORS.dim,
        font: "9px ui-monospace, Consolas, monospace",
      });
    }

    function drawStatePanel(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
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

      drawLabel(ctx, "STATE MACHINE", x + 14, y + 24, {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "one current state · explicit transitions", x + 14, y + 40, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      const nodeW = Math.floor(width * 0.42);
      const nodeH = 26;
      const left = x + 12;
      const right = x + width - 12 - nodeW;
      const top = y + 58;
      const bottom = y + 118;
      const nodes: Record<GuardState, { x: number; y: number }> = {
        patrol: { x: left, y: top },
        chase: { x: right, y: top },
        search: { x: right, y: bottom },
        return: { x: left, y: bottom },
      };

      const arrowColor = "rgba(255,255,255,0.24)";
      drawArrow(
        ctx,
        left + nodeW,
        top + nodeH / 2,
        right,
        top + nodeH / 2,
        arrowColor,
        1,
        5,
      );
      drawArrow(
        ctx,
        right + nodeW / 2 + 6,
        top + nodeH,
        right + nodeW / 2 + 6,
        bottom,
        arrowColor,
        1,
        5,
      );
      drawArrow(
        ctx,
        right + nodeW / 2 - 6,
        bottom,
        right + nodeW / 2 - 6,
        top + nodeH,
        arrowColor,
        1,
        5,
      );
      drawArrow(
        ctx,
        right,
        bottom + nodeH / 2,
        left + nodeW,
        bottom + nodeH / 2,
        arrowColor,
        1,
        5,
      );
      drawArrow(
        ctx,
        left + nodeW / 2,
        bottom,
        left + nodeW / 2,
        top + nodeH,
        arrowColor,
        1,
        5,
      );

      for (const state of Object.keys(nodes) as GuardState[]) {
        const node = nodes[state];
        const active = fsm.current === state;
        ctx.save();
        ctx.fillStyle = active ? COLORS.gold : "rgba(255,255,255,0.05)";
        roundRectPath(ctx, node.x, node.y, nodeW, nodeH, 4);
        ctx.fill();
        ctx.strokeStyle = active
          ? "rgba(240,198,116,0.85)"
          : "rgba(255,255,255,0.14)";
        ctx.lineWidth = 1;
        roundRectPath(ctx, node.x, node.y, nodeW, nodeH, 4);
        ctx.stroke();
        ctx.restore();

        drawLabel(
          ctx,
          STATE_LABELS[state],
          node.x + nodeW / 2,
          node.y + 17,
          {
            color: active ? "#151310" : "#aeb7c4",
            align: "center",
            font: `${active ? "bold " : ""}9px ui-monospace, Consolas, monospace`,
          },
        );
      }

      drawLabel(
        ctx,
        `current: ${STATE_LABELS[fsm.current]} · ${fsm.elapsed.toFixed(1)}s`,
        x + 14,
        y + 162,
        {
          color: visualStateColor(),
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(ctx, `transitions: ${fsm.transitions}`, x + 14, y + 176, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      drawLabel(ctx, "TRANSITIONS", x + 14, y + 198, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      const rules = height < 340 ? TRANSITION_RULES.slice(0, 4) : TRANSITION_RULES;
      rules.forEach((rule, index) => {
        drawLabel(ctx, rule, x + 14, y + 214 + index * 14, {
          color: COLORS.muted,
          font: "8px ui-monospace, Consolas, monospace",
        });
      });

      const recentY = y + height - 54;
      drawLabel(ctx, "RECENT", x + 14, recentY, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      const recent = recentTransitions.slice(0, height < 340 ? 1 : 2);
      if (recent.length === 0) {
        drawLabel(ctx, "—", x + 14, recentY + 16, {
          color: COLORS.muted,
          font: "9px ui-monospace, Consolas, monospace",
        });
      } else {
        recent.forEach((entry, index) => {
          drawLabel(ctx, entry, x + 14, recentY + 16 + index * 14, {
            color: COLORS.gold,
            font: "9px ui-monospace, Consolas, monospace",
          });
        });
      }
    }

    function drawCaughtFlash(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
    ): void {
      const alpha = Math.min(1, caughtFlash / 0.9);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = COLORS.guard;
      ctx.lineWidth = 5;
      ctx.strokeRect(x + 3, y + 3, width - 6, height - 6);
      ctx.fillStyle = "rgba(8,12,17,0.55)";
      roundRectPath(ctx, x + width / 2 - 66, y + height / 2 - 18, 132, 36, 6);
      ctx.fill();
      ctx.restore();
      drawLabel(ctx, "被发现了", x + width / 2, y + height / 2 + 5, {
        color: COLORS.guard,
        align: "center",
        font: "bold 14px ui-monospace, Consolas, monospace",
      });
    }

    function draw(now: number): void {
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
      drawWorld(ctx, now);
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

      drawWorldHud(ctx, worldX, worldY);
      drawStatePanel(
        ctx,
        width - panelWidth - 12,
        12,
        panelWidth,
        height - 24,
      );
      if (caughtFlash > 0) {
        drawCaughtFlash(ctx, worldX, worldY, worldWidth, worldHeight);
      }
    }

    const fsmCodeHost = root.querySelector<HTMLElement>("[data-code-fsm]");
    if (fsmCodeHost) {
      fsmCodeHost.append(codeBlock("fsm-transition.ts", fsmCode));
    }
    const chaseCodeHost = root.querySelector<HTMLElement>("[data-code-chase]");
    if (chaseCodeHost) {
      chaseCodeHost.append(codeBlock("guard-chase.ts", chaseCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question: "为什么敌人行为更适合用状态机，而不是三个独立的布尔值？",
          options: [
            { text: "状态机运行更快，布尔值会拖慢帧率" },
            { text: "布尔值不能保存敌人的坐标" },
            {
              text: "状态机只有一个当前状态，转移必须显式发生",
              correct: true,
            },
            { text: "状态机不需要逐帧 update" },
          ],
          hint:
            "想一想：如果 isPatrolling 和 isChasing 同时为 true，敌人该听谁的？",
          explanation:
            "三个布尔值可以组合出 8 种情况，其中很多是非法状态；状态机只有一个 current，转移要经过 exit → enter，计时器和视觉反馈也不会互相打架。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "broad-phase", number: "10", navTitle: "宽阶段" }),
      );
    }

    resetGame();
    const readoutClock = createReadoutClock(100);
    const stopLoop = startLoop((dt, now) => {
      updatePlayer(dt);
      updateGuard(dt);
      if (caughtFlash > 0) {
        caughtFlash = Math.max(0, caughtFlash - dt);
      }
      draw(now);
      readoutClock(now, updateReadouts);
    });

    return () => {
      stopLoop();
      keyboard.destroy();
      stage.destroy();
    };
  },
};
