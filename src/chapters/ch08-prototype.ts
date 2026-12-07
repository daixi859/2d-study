/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 08 章：最小可玩原型。把主循环、向量移动、AABB 碰撞、分轴响应、
 * 摄像机与 A* 追击放进同一个可通关的小实验，练习“系统之间的接缝”。
 */
import { aabbOverlap, resolveRectOnAxis, type Rect } from "../core/collision";
import { createKeyboard } from "../core/input";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { cellKey, findPath, manhattan, type GridPoint } from "../core/pathfinding";
import {
  ARENA_CELL,
  ARENA_WORLD,
  cellCenter,
  createArenaLayout,
  worldToCell,
} from "../core/arena";
import { lengthSq, normalize, vec2, type Vec2 } from "../core/vec2";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const PLAYER_SIZE = 26;
const PLAYER_SPEED = 220;
const ENEMY_SIZE = 24;
const PICKUP_SIZE = 22;
const ENEMY_REPATH_SECONDS = 0.35;

const COLORS = {
  bg: "#080c11",
  floor: "#0b1118",
  wall: "#1a2632",
  wallEdge: "#31475a",
  player: "#5b9bd5",
  playerInk: "#e8f1fa",
  enemy: "#ef8a76",
  enemyDeep: "#c9503c",
  pickup: "#f0c674",
  path: "rgba(239, 138, 118, 0.5)",
  muted: "#69788a",
} as const;

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      前七章各练一块：循环、向量、碰撞、摄像机、响应、场景树、寻路。
      真正的小游戏不是把这些代码堆在一起，而是让它们<strong>在同一帧里按固定顺序协作</strong>。
      这一节用一个可通关的小实验，把七块拼成最小可玩原型。
    </p>
    <p>
      用 <code>WASD</code> 或方向键移动蓝色角色，收集 3 枚金色核心；红色敌人会每隔
      <code>0.35</code> 秒用 A* 重算一条追击路径。被抓到就点击“重新开始”。
      先别急着通关，先观察：敌人怎么绕过墙？摄像机什么时候开始移动？
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 08 · 最小可玩原型</span>
      <span class="demo-eyebrow">Canvas · WASD / 方向键</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      金色核心是目标，红色菱形是敌人，虚线是它当前的 A* 路径。右下角小地图同时显示整张地图、
      敌人位置与摄像机视口；关掉“敌人追击”可以安全地观察路径。
    </p>
  </div>

  <section class="lesson-section">
    <h2>一帧里的固定顺序</h2>
    <p>
      游戏循环不是“把所有系统都调用一遍”这么简单。顺序会影响结果：先读输入再移动，先解算碰撞再更新摄像机，
      最后才绘制。如果先画再更新，你看到的世界永远慢一帧；如果先移动摄像机再看玩家位置，画面会抖。
    </p>
    <ol class="step-list">
      <li><strong>Process input</strong>：把按键变成方向向量，归一化，确保斜向不会更快。</li>
      <li><strong>Update player</strong>：先移动 x 并解算 x，再移动 y 并解算 y；撞墙后仍能沿墙滑动。</li>
      <li><strong>Update enemy</strong>：玩家换格子或计时器到期时，重算 A* 路径，再沿路径中心前进。</li>
      <li><strong>Update camera</strong>：用玩家位置计算目标，平滑跟随并夹在世界边界内。</li>
      <li><strong>Draw</strong>：清屏，平移摄像机，按远到近绘制地图、核心、敌人、玩家，最后画 HUD。</li>
    </ol>
    <div data-code-frame></div>
  </section>

  <section class="lesson-section">
    <h2>每块系统只负责一件事</h2>
    <p>
      拼装的关键不是写更多代码，而是守住边界：输入只产生意图，移动只改变位置，碰撞只回答“能不能过去”，
      摄像机只决定“看哪里”，A* 只回答“往哪走”。这样每一块都能单独替换、单独测试。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>系统</th><th>它负责的一件事</th><th>来自</th></tr>
        </thead>
        <tbody>
          <tr><td>主循环</td><td>按固定顺序调用 update / draw，并封顶 dt</td><td>第 01 章</td></tr>
          <tr><td>向量</td><td>把按键变成归一化方向，斜向不加速</td><td>第 02 章</td></tr>
          <tr><td>碰撞检测</td><td>AABB 判断玩家与核心、敌人是否重叠</td><td>第 03 章</td></tr>
          <tr><td>摄像机</td><td>世界坐标减 camera，平滑跟随并夹在世界边界</td><td>第 04 章</td></tr>
          <tr><td>碰撞响应</td><td>分轴推出，让玩家沿墙滑动</td><td>第 05 章</td></tr>
          <tr><td>场景树</td><td>这一版先用平铺实体；附件与层级留给更大的项目</td><td>第 06 章</td></tr>
          <tr><td>A*</td><td>敌人绕开墙，沿格子中心追击</td><td>第 07 章</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">为什么不给玩家也用 A*？</p>
      <p>
        玩家的意图是连续方向，直接向量移动手感最好；敌人没有“输入”，它需要的是从当前位置绕开墙到玩家的离散路径。
        两种移动方式解决的是不同问题，可以在同一个循环里共存。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>敌人的路径：重算与跟随</h2>
    <p>
      每帧都跑 A* 既浪费又会让路径抖动。这里采用两个触发器：玩家换到新格子时立即重算；否则每
      <code>0.35</code> 秒重算一次。路径是一串格子中心，敌人只需朝下一个中心前进，到达后切换到下一个。
      进入玩家所在格后，敌人改为直接朝玩家中心逼近——否则它会停在格子中心，差一点抓不到贴着边缘的玩家。
    </p>
    <div data-code-enemy></div>
    <p>
      真实项目还会加入转向平滑、路径点预取、局部避让和不同体型的代价；但“离散路径 + 连续移动”的组合，
      已经是大多数 2D 追击 AI 的骨架。
    </p>
  </section>

  <section class="lesson-section">
    <h2>原型的边界</h2>
    <p>
      这个原型故意省略了动画、音效、存档、菜单和美术资产；它只验证“这些系统能否在同一帧里稳定协作”。
      接下来你可以把它当作起点：换一张地图、加一个巡逻状态、让敌人也使用向量避让，
      或者把玩家与敌人挂到场景树上。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const frameCode = `function frame(dt: number): void {
  if (state === "playing") {
    movePlayer(dt);      // 输入 → 归一化 → 分轴碰撞
    moveEnemy(dt);       // A* 重算 + 沿路径前进
    collectPickups();    // AABB 重叠
    checkCaught();       // 敌人碰到玩家
  }
  followCamera(dt);      // 摄像机只关心玩家位置
  draw();                // 最后才绘制
}`;

const enemyCode = `// 玩家换格子，或 0.35s 计时器到期时重算
if (repathTimer <= 0 || playerCellKey !== lastPlayerCell) {
  const result = findPath(map, enemyCell, playerCell, manhattan);
  path = result.path ?? [];
  waypointIndex = path.length > 1 ? 1 : 0;
  repathTimer = 0.35;
  lastPlayerCell = playerCellKey;
}

// 朝下一个格子中心前进，到了就切换 waypoint
const target = cellCenter(path[waypointIndex]);
const center = enemyCenter();
const dir = normalize(vec2(
  target.x - center.x,
  target.y - center.y,
));
enemy.x += dir.x * enemySpeed * dt;
enemy.y += dir.y * enemySpeed * dt;`;

type GameState = "playing" | "caught" | "won";

export const prototypeChapter: Chapter = {
  slug: "prototype",
  number: "08",
  navTitle: "最小原型",
  title: "最小可玩原型：把七章接成一个游戏",
  subtitle: "主循环、向量移动、碰撞响应、摄像机与 A* 追击，在一个可通关的小实验里合流。",
  kicker: "第 08 章 · 综合实践",
  summary: "收集 3 枚核心，躲开用 A* 追击的敌人；观察各系统如何在同一帧里协作。",
  source: {
    path: "chapters/004_GameDev_Basics/001_GameLoop.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/001_GameLoop.md",
  },
  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) {
      throw new Error("第 08 章缺少舞台或控制区挂载点");
    }

    const stage = createStage(stageHost);
    const keyboard = createKeyboard();
    const layout = createArenaLayout();

    const player: Rect = { x: 0, y: 0, w: PLAYER_SIZE, h: PLAYER_SIZE };
    const enemy: Rect = { x: 0, y: 0, w: ENEMY_SIZE, h: ENEMY_SIZE };
    const camera: Vec2 = vec2(0, 0);

    let facing: Vec2 = vec2(1, 0);
    let state: GameState = "playing";
    let aiEnabled = true;
    let showPath = true;
    let enemySpeed = 120;

    const collected = new Set<number>();
    let path: GridPoint[] = [];
    let waypointIndex = 0;
    let repathTimer = 0;
    let lastPlayerCell = "";
    let pathSteps = 0;

    const clamp = (value: number, min: number, max: number): number =>
      Math.min(max, Math.max(min, value));

    const playerCenter = (): Vec2 =>
      vec2(player.x + player.w / 2, player.y + player.h / 2);

    const enemyCenter = (): Vec2 =>
      vec2(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2);

    function cameraTarget(): Vec2 {
      return vec2(
        clamp(
          player.x + player.w / 2 - stage.width / 2,
          0,
          Math.max(0, ARENA_WORLD.w - stage.width),
        ),
        clamp(
          player.y + player.h / 2 - stage.height / 2,
          0,
          Math.max(0, ARENA_WORLD.h - stage.height),
        ),
      );
    }

    function snapCamera(): void {
      const target = cameraTarget();
      camera.x = target.x;
      camera.y = target.y;
    }

    function updateCamera(dt: number): void {
      const target = cameraTarget();
      const follow = 1 - Math.exp(-7 * dt);
      camera.x += (target.x - camera.x) * follow;
      camera.y += (target.y - camera.y) * follow;
    }

    function reset(): void {
      const playerStart = cellCenter(layout.playerStart);
      player.x = playerStart.x - player.w / 2;
      player.y = playerStart.y - player.h / 2;

      const enemyStart = cellCenter(layout.enemyStart);
      enemy.x = enemyStart.x - enemy.w / 2;
      enemy.y = enemyStart.y - enemy.h / 2;

      facing = vec2(1, 0);
      state = "playing";
      collected.clear();
      path = [];
      waypointIndex = 0;
      repathTimer = 0;
      lastPlayerCell = "";
      pathSteps = 0;
      snapCamera();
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
      const dx = direction.x * PLAYER_SPEED * dt;
      const dy = direction.y * PLAYER_SPEED * dt;

      // 先 x 后 y：每一轴单独移动、单独解算，撞墙时仍可沿另一轴滑动。
      player.x += dx;
      for (const solid of layout.solids) {
        const resolution = resolveRectOnAxis(player, solid, "x", dx);
        if (resolution) {
          player.x = resolution.position;
          break;
        }
      }

      player.y += dy;
      for (const solid of layout.solids) {
        const resolution = resolveRectOnAxis(player, solid, "y", dy);
        if (resolution) {
          player.y = resolution.position;
          break;
        }
      }

      player.x = clamp(player.x, 0, ARENA_WORLD.w - player.w);
      player.y = clamp(player.y, 0, ARENA_WORLD.h - player.h);
    }

    function updateEnemy(dt: number): void {
      if (!aiEnabled || state !== "playing") return;

      const enemyCell = worldToCell(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2);
      const playerCell = worldToCell(player.x + player.w / 2, player.y + player.h / 2);
      const playerCellKey = cellKey(playerCell.x, playerCell.y);
      repathTimer -= dt;

      // 进入同一格后，格子中心不再够用：直接朝玩家中心逼近，
      // 否则玩家贴着格子边缘站着，敌人会停在中心“差一点”抓不到。
      if (enemyCell.x === playerCell.x && enemyCell.y === playerCell.y) {
        path = [playerCell];
        waypointIndex = 0;
        pathSteps = 1;
        repathTimer = ENEMY_REPATH_SECONDS;
        lastPlayerCell = playerCellKey;

        const target = playerCenter();
        const center = enemyCenter();
        const dx = target.x - center.x;
        const dy = target.y - center.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0.001) {
          const step = Math.min(enemySpeed * dt, distance);
          enemy.x += (dx / distance) * step;
          enemy.y += (dy / distance) * step;
        }
        return;
      }

      if (repathTimer <= 0 || playerCellKey !== lastPlayerCell) {
        const result = findPath(layout.map, enemyCell, playerCell, manhattan);
        path = result.path ?? [];
        waypointIndex = path.length > 1 ? 1 : 0;
        pathSteps = path.length;
        repathTimer = ENEMY_REPATH_SECONDS;
        lastPlayerCell = playerCellKey;
      }

      if (path.length === 0) return;

      let remaining = enemySpeed * dt;
      while (remaining > 0 && waypointIndex < path.length) {
        const target = cellCenter(path[waypointIndex]);
        const center = enemyCenter();
        const dx = target.x - center.x;
        const dy = target.y - center.y;
        const distance = Math.hypot(dx, dy);

        if (distance < 0.001) {
          waypointIndex += 1;
          continue;
        }

        if (distance <= remaining) {
          enemy.x = target.x - enemy.w / 2;
          enemy.y = target.y - enemy.h / 2;
          remaining -= distance;
          waypointIndex += 1;
        } else {
          enemy.x += (dx / distance) * remaining;
          enemy.y += (dy / distance) * remaining;
          remaining = 0;
        }
      }
    }

    function updatePickups(): void {
      layout.pickupCells.forEach((cell, index) => {
        if (collected.has(index)) return;
        const center = cellCenter(cell);
        const pickup: Rect = {
          x: center.x - PICKUP_SIZE / 2,
          y: center.y - PICKUP_SIZE / 2,
          w: PICKUP_SIZE,
          h: PICKUP_SIZE,
        };
        if (aabbOverlap(player, pickup)) collected.add(index);
      });

      if (collected.size === layout.pickupCells.length) {
        state = "won";
        path = [];
        pathSteps = 0;
      }
    }

    function checkCaught(): void {
      if (!aabbOverlap(player, enemy)) return;
      state = "caught";
      path = [];
      pathSteps = 0;
    }

    const aiToggle = toggleControl("敌人追击", true);
    aiEnabled = aiToggle.input.checked;
    aiToggle.input.addEventListener("change", () => {
      aiEnabled = aiToggle.input.checked;
      if (aiEnabled) {
        repathTimer = 0;
      } else {
        path = [];
        waypointIndex = 0;
        pathSteps = 0;
      }
    });

    const pathToggle = toggleControl("显示 A* 路径", true);
    showPath = pathToggle.input.checked;
    pathToggle.input.addEventListener("change", () => {
      showPath = pathToggle.input.checked;
    });

    const speedControl = rangeControl({
      label: "敌人速度",
      min: 60,
      max: 220,
      step: 10,
      value: enemySpeed,
      format: (value) => `${value} px/s`,
    });
    speedControl.input.addEventListener("input", () => {
      enemySpeed = Number(speedControl.input.value);
    });

    const resetButton = button("重新开始");
    resetButton.addEventListener("click", reset);

    controlsHost.append(
      aiToggle.root,
      pathToggle.root,
      speedControl.root,
      resetButton,
    );

    const statusReadout = readout("状态");
    const coresReadout = readout("核心");
    const distanceReadout = readout("敌人距离");
    const pathReadout = readout("路径长度");
    readoutsHost.append(
      statusReadout.root,
      coresReadout.root,
      distanceReadout.root,
      pathReadout.root,
    );

    function updateReadouts(): void {
      statusReadout.value.textContent =
        state === "won"
          ? "通关"
          : state === "caught"
            ? "被抓到"
            : aiEnabled
              ? "探索中"
              : "敌人暂停";
      statusReadout.value.classList.toggle("is-alert", state === "caught");
      statusReadout.value.classList.toggle("is-ok", state === "won");

      coresReadout.value.textContent = `${collected.size} / ${layout.pickupCells.length}`;
      coresReadout.value.classList.toggle(
        "is-ok",
        collected.size === layout.pickupCells.length,
      );

      const playerPoint = playerCenter();
      const enemyPoint = enemyCenter();
      distanceReadout.value.textContent = `${Math.hypot(
        enemyPoint.x - playerPoint.x,
        enemyPoint.y - playerPoint.y,
      ).toFixed(0)} px`;

      if (!aiEnabled) {
        pathReadout.value.textContent = "暂停";
      } else if (pathSteps === 0) {
        pathReadout.value.textContent = state === "playing" ? "无路径" : "—";
      } else {
        pathReadout.value.textContent = `${Math.max(0, pathSteps - 1)} 步`;
      }
      pathReadout.value.classList.toggle(
        "is-alert",
        aiEnabled && state === "playing" && pathSteps === 0,
      );
    }

    function drawWalls(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      ctx.fillStyle = COLORS.wall;
      for (const cell of layout.blockedCells) {
        ctx.fillRect(cell.x * ARENA_CELL, cell.y * ARENA_CELL, ARENA_CELL, ARENA_CELL);
      }
      ctx.strokeStyle = COLORS.wallEdge;
      ctx.lineWidth = 1;
      for (const cell of layout.blockedCells) {
        ctx.strokeRect(
          cell.x * ARENA_CELL + 0.5,
          cell.y * ARENA_CELL + 0.5,
          ARENA_CELL - 1,
          ARENA_CELL - 1,
        );
      }
      ctx.restore();
    }

    function drawEnemyPath(ctx: CanvasRenderingContext2D): void {
      if (!showPath || path.length === 0) return;
      const start = enemyCenter();
      ctx.save();
      ctx.strokeStyle = COLORS.path;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      if (path.length === 1) {
        const target = playerCenter();
        ctx.lineTo(target.x, target.y);
      } else {
        for (let index = waypointIndex; index < path.length; index += 1) {
          const point = cellCenter(path[index]);
          ctx.lineTo(point.x, point.y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawPickups(ctx: CanvasRenderingContext2D, now: number): void {
      layout.pickupCells.forEach((cell, index) => {
        if (collected.has(index)) return;
        const center = cellCenter(cell);
        const pulse = 1 + Math.sin(now / 260 + index * 1.7) * 0.14;

        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = COLORS.pickup;
        ctx.beginPath();
        ctx.arc(center.x, center.y, 24 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.fillStyle = COLORS.pickup;
        ctx.beginPath();
        ctx.arc(center.x, center.y, 7 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(240,198,116,0.75)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(center.x, center.y, 13 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
      const center = playerCenter();
      const angle = Math.atan2(facing.y, facing.x);

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(center.x, center.y + 12, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(center.x, center.y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.shadowColor = COLORS.player;
      ctx.shadowBlur = 16;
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
    }

    function drawEnemy(ctx: CanvasRenderingContext2D, now: number): void {
      const center = enemyCenter();
      const pulse = 1 + Math.sin(now / 220) * 0.08;

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(center.x, center.y + 12, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (aiEnabled && state === "playing") {
        ctx.strokeStyle = "rgba(239,138,118,0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(center.x, center.y, 20 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.translate(center.x, center.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = COLORS.enemy;
      roundRectPath(ctx, -10, -10, 20, 20, 3);
      ctx.fill();
      ctx.strokeStyle = COLORS.enemyDeep;
      ctx.lineWidth = 2;
      roundRectPath(ctx, -10, -10, 20, 20, 3);
      ctx.stroke();
      ctx.restore();
    }

    function drawHud(
      ctx: CanvasRenderingContext2D,
      width: number,
    ): void {
      const compact = width < 560;
      const panelWidth = compact ? Math.min(240, width - 32) : 300;
      const panelHeight = compact ? 78 : 82;

      ctx.save();
      ctx.fillStyle = "rgba(8,12,17,0.82)";
      roundRectPath(ctx, 16, 16, panelWidth, panelHeight, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, 16, 16, panelWidth, panelHeight, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "MINI PROTOTYPE", 28, 38, {
        color: "#c8d2de",
        font: "bold 11px ui-monospace, Consolas, monospace",
      });

      if (compact) {
        drawLabel(
          ctx,
          `核心 ${collected.size}/${layout.pickupCells.length} · ${
            state === "won" ? "完成" : state === "caught" ? "被抓到" : aiEnabled ? "追击中" : "暂停"
          }`,
          28,
          58,
          {
            color: COLORS.pickup,
            font: "10px ui-monospace, Consolas, monospace",
          },
        );
        drawLabel(ctx, "WASD / 方向键移动", 28, 78, {
          color: COLORS.muted,
          font: "10px ui-monospace, Consolas, monospace",
        });
        return;
      }

      drawLabel(ctx, "收集 3 枚核心 · 躲开 A* 追击", 28, 56, {
        color: "#8798aa",
        font: "10px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "WASD / 方向键移动", 28, 74, {
        color: "#647686",
        font: "10px ui-monospace, Consolas, monospace",
      });

      const statusLabel =
        state === "won"
          ? "完成"
          : state === "caught"
            ? "被抓到"
            : aiEnabled
              ? "追击中"
              : "追击暂停";
      drawLabel(
        ctx,
        `核心 ${collected.size}/${layout.pickupCells.length}`,
        width - 18,
        36,
        {
          color: COLORS.pickup,
          align: "right",
          font: "bold 12px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(ctx, statusLabel, width - 18, 56, {
        color:
          state === "caught"
            ? COLORS.enemy
            : state === "won"
              ? "#8fd3a3"
              : "#8798aa",
        align: "right",
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    function drawMinimap(
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
    ): void {
      const mapWidth = 148;
      const mapHeight = Math.round(
        mapWidth * (ARENA_WORLD.h / ARENA_WORLD.w),
      );
      const x = width - mapWidth - 16;
      const y = height - mapHeight - 16;
      const scaleX = mapWidth / ARENA_WORLD.w;
      const scaleY = mapHeight / ARENA_WORLD.h;

      ctx.save();
      ctx.fillStyle = "rgba(8,12,17,0.86)";
      roundRectPath(ctx, x - 8, y - 22, mapWidth + 16, mapHeight + 30, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, x - 8, y - 22, mapWidth + 16, mapHeight + 30, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "MAP", x, y - 8, {
        color: "#647686",
        font: "10px ui-monospace, Consolas, monospace",
      });

      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.10)";
      for (const cell of layout.blockedCells) {
        ctx.fillRect(
          x + cell.x * ARENA_CELL * scaleX,
          y + cell.y * ARENA_CELL * scaleY,
          ARENA_CELL * scaleX,
          ARENA_CELL * scaleY,
        );
      }

      layout.pickupCells.forEach((cell, index) => {
        if (collected.has(index)) return;
        const center = cellCenter(cell);
        ctx.fillStyle = COLORS.pickup;
        ctx.beginPath();
        ctx.arc(
          x + center.x * scaleX,
          y + center.y * scaleY,
          2.5,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      });

      ctx.strokeStyle = "rgba(240,198,116,0.65)";
      ctx.lineWidth = 1;
      ctx.strokeRect(
        x + camera.x * scaleX,
        y + camera.y * scaleY,
        stage.width * scaleX,
        stage.height * scaleY,
      );

      const enemyPoint = enemyCenter();
      const playerPoint = playerCenter();
      ctx.fillStyle = COLORS.enemy;
      ctx.beginPath();
      ctx.arc(
        x + enemyPoint.x * scaleX,
        y + enemyPoint.y * scaleY,
        3,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.fillStyle = COLORS.player;
      ctx.beginPath();
      ctx.arc(
        x + playerPoint.x * scaleX,
        y + playerPoint.y * scaleY,
        3,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }

    function drawBanner(
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
    ): void {
      if (state === "playing") return;
      const won = state === "won";
      const panelWidth = Math.min(320, width - 40);
      const panelHeight = 92;
      const x = (width - panelWidth) / 2;
      const y = (height - panelHeight) / 2;

      ctx.save();
      ctx.fillStyle = "rgba(8,12,17,0.9)";
      roundRectPath(ctx, x, y, panelWidth, panelHeight, 8);
      ctx.fill();
      ctx.strokeStyle = won ? "#8fd3a3" : COLORS.enemy;
      ctx.lineWidth = 1.5;
      roundRectPath(ctx, x, y, panelWidth, panelHeight, 8);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, won ? "原型通关" : "被抓到了", width / 2, y + 38, {
        color: won ? "#8fd3a3" : COLORS.enemy,
        align: "center",
        font: "bold 16px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        won ? "3 枚核心全部收集" : "点击下方「重新开始」再试一次",
        width / 2,
        y + 64,
        {
          color: "#aeb7c4",
          align: "center",
          font: "11px ui-monospace, Consolas, monospace",
        },
      );
    }

    function draw(now: number): void {
      const { ctx, width, height } = stage;
      clearStage(stage, COLORS.bg);

      ctx.save();
      ctx.translate(-camera.x, -camera.y);
      ctx.fillStyle = COLORS.floor;
      ctx.fillRect(0, 0, ARENA_WORLD.w, ARENA_WORLD.h);
      dotGrid(ctx, ARENA_WORLD.w, ARENA_WORLD.h, ARENA_CELL, "rgba(255,255,255,0.035)");
      drawWalls(ctx);
      drawEnemyPath(ctx);
      drawPickups(ctx, now);
      drawEnemy(ctx, now);
      drawPlayer(ctx);
      ctx.restore();

      drawHud(ctx, width);
      if (width >= 620) drawMinimap(ctx, width, height);
      drawBanner(ctx, width, height);
    }

    const codeFrameHost = root.querySelector<HTMLElement>("[data-code-frame]");
    if (codeFrameHost) {
      codeFrameHost.append(codeBlock("每帧的胶水顺序", frameCode));
    }
    const codeEnemyHost = root.querySelector<HTMLElement>("[data-code-enemy]");
    if (codeEnemyHost) {
      codeEnemyHost.append(codeBlock("重算路径，再跟随 waypoint", enemyCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question: "这个原型里，为什么玩家用归一化方向移动，而敌人用 A* 路径？",
          options: [
            { text: "玩家需要绕墙，敌人不需要" },
            { text: "玩家有连续输入，敌人需要离散绕行", correct: true },
            { text: "A* 只能用于敌人之间的追逐" },
            { text: "归一化会让玩家的移动变慢" },
          ],
          hint:
            "想一想：玩家的“意图”来自键盘，敌人的“意图”来自哪里？敌人又没有方向键。",
          explanation:
            "玩家有连续的方向输入，直接向量移动最跟手；敌人没有输入，需要从当前格子绕开墙走到玩家，A* 给出的路径正好提供离散的 waypoint。两者可以在同一帧里共存。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "fsm", number: "09", navTitle: "状态机" }),
      );
    }

    reset();
    const readoutClock = createReadoutClock(100);
    const stopLoop = startLoop((dt, now) => {
      if (state === "playing") {
        updatePlayer(dt);
        updateEnemy(dt);
        updatePickups();
        if (state === "playing") checkCaught();
      }
      updateCamera(dt);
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
