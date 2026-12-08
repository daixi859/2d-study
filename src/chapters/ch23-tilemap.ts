/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 23 章：瓦片地图与瓦片碰撞。第 08 章把每个阻挡格当成一个独立的 AABB，
 * 每帧遍历整张墙列表；这里把地图变成二维数组，先换算玩家压在哪几格，
 * 只查询这几格，再用第 05 章的分轴推出完成响应。
 */
import { createKeyboard } from "../core/input";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { aabbOverlap, type Rect } from "../core/collision";
import {
  TILE_EMPTY,
  TILE_SOLID,
  collectSolidTileRects,
  countSolidTiles,
  createTileMap,
  isSolidAt,
  moveRectAcrossSolids,
  moveRectThroughTiles,
  tileRect,
  worldToTile,
  type RectMoveResult,
  type TileRef,
} from "../core/tilemap";
import type { Vec2 } from "../core/vec2";
import { button, readout, segmentedControl, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const TILE_SIZE = 32;
const MAP_ORIGIN = { x: 8, y: 10 };

/**
 * 22 × 12 的练习场：整条地面、三级台阶和右侧一堵两格高的墙。
 * 地面在最后一行；平台依次在 row 9、7、5，跳高约 2.8 格。
 */
const MAP_ROWS = [
  "......................",
  "......................",
  "......................",
  "......................",
  "......................",
  "............###.......",
  "......................",
  "........###...........",
  "......................",
  "....###...........##..",
  "..................##..",
  "######################",
] as const;

const MAP_OPTIONS = {
  tileWidth: TILE_SIZE,
  tileHeight: TILE_SIZE,
  originX: MAP_ORIGIN.x,
  originY: MAP_ORIGIN.y,
};

const PLAYER_W = 20;
const PLAYER_H = 28;
const MOVE_SPEED = 165;
const JUMP_SPEED = 520;
const GRAVITY = 1500;
const MAX_FALL = 620;
/** 单帧物理步长上限：保证单轴位移小于一块 32px 的瓦片。 */
const PHYSICS_STEP = 1 / 30;

const SPAWN: Vec2 = {
  x: MAP_ORIGIN.x + 1.5 * TILE_SIZE,
  y: MAP_ORIGIN.y + 11 * TILE_SIZE - PLAYER_H - 0.5,
};

const GOAL_TILE = { tx: 13, ty: 5 };

const COLORS = {
  bg: "#050b0f",
  skyTop: "#07121a",
  skyBottom: "#050b0f",
  map: "rgba(7,15,20,0.92)",
  mapEdge: "rgba(240,198,116,0.22)",
  grid: "rgba(255,255,255,0.035)",
  tile: "#1a2530",
  tileAlt: "#1c2935",
  tileAlt2: "#182430",
  tileEdge: "rgba(90,116,140,0.34)",
  tileHighlight: "rgba(255,255,255,0.07)",
  tileShadow: "rgba(0,0,0,0.22)",
  grass: "rgba(143,211,163,0.5)",
  player: "#5b9bd5",
  playerInk: "#e8f1fa",
  gold: "#f0c674",
  green: "#8fd3a3",
  accent: "#e07a5f",
  muted: "#9aabb4",
  queryFill: "rgba(240,198,116,0.08)",
  querySolid: "rgba(240,198,116,0.18)",
  queryEdge: "rgba(240,198,116,0.5)",
  scanEdge: "rgba(224,122,95,0.42)",
} as const;

type QueryMode = "tile" | "scan";

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      第 08 章的竞技场把每个阻挡格都展开成一个 80×80 的 AABB，每帧遍历整张墙列表。
      地图变大时，这个列表跟着变长，碰撞查询也就从“看角色”变成了“看全世界”。
      瓦片地图把画地图和碰撞地图压成同一份数据：每格只存一个编号，
      编号上带一个 <code>solid</code> 属性。碰撞时先问“角色压在哪几格”，
      再只检查这几格——地图可以很大，每次查询的格子数却只由角色大小决定。
    </p>
    <p>
      用 <code>A</code> / <code>D</code> 或方向键移动，<code>W</code> / 空格跳跃。
      默认是“瓦片查询”：脚下的金色高亮就是玩家 AABB 覆盖的候选格；
      切到“全图扫描”，每一块阻挡格都会被描边检查。打开“点击编辑瓦片”，
      可以在画布上点出一堵墙或拆掉一块地面，观察查询数与碰撞结果怎样跟着地图数据变化。
      金色菱形是终点，沿三级台阶跳上右侧高台即可抵达。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 23 · 瓦片查询与碰撞</span>
      <span class="demo-eyebrow">Canvas · pixel → tile → AABB → axis resolve</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      每帧只把玩家 AABB 覆盖的瓦片取出来，再用第 05 章的分轴推出解算。
      “本帧检查”包含空格：瓦片查询也要先看格子里是不是墙，对比的是检查次数，
      不是最终碰撞结果。玩家所在的格子不会被新墙封住；贴着平台下方起跳时，
      头顶的瓦片也会参与查询，所以会被挡住。物理步长封顶在 1/30 秒，
      保证单轴位移不超过一块砖；更大的位移应该交给第 18 章的扫掠检测，
      而不是让瓦片查询硬扛。
    </p>
  </div>

  <section class="lesson-section">
    <h2>瓦片地图是数据，不是一张大图</h2>
    <p>
      原书把瓦片地图形容成 Flyweight Pattern：整张地图只重复引用一小张
      tileset，每个格子保存“用哪一块”的编号，而不是把每个像素都存一遍。
      一个 22×12 的地图只有 264 个字节（这里用 <code>Uint8Array</code>），
      真正占内存的是那张被反复绘制的 tileset。编号除了选图，还能带属性：
      是否阻挡、是否伤害、是否是水、移动代价多少。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>表示</th><th>保存什么</th><th>碰撞时怎么用</th></tr>
        </thead>
        <tbody>
          <tr><td>像素图</td><td>每个像素的颜色</td><td>没有格子语义，只能另建碰撞数据</td></tr>
          <tr><td>矩形墙列表</td><td>每堵墙的 x/y/w/h</td><td>遍历全部墙，数量随地图增长</td></tr>
          <tr><td>瓦片地图</td><td>每格一个编号 + 编号属性</td><td>先换算格子范围，只查覆盖的格子</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      像素坐标与瓦片坐标之间只差一次除法和取整。Canvas 的 y 轴向下，
      所以“行号变大”在屏幕上是往下走。这里用 <code>Math.floor</code> 而不是四舍五入：
      坐标 31.9 仍然属于第 0 格，32.0 才进入第 1 格；格线归入正方向那一格。
    </p>
    <div data-code-world></div>
    <p>
      原书在“Other Collision Detection Methods”一节里还给了另一种用法：
      角色下落时只取脚底两个点换算成瓦片，再对这些瓦片做 AABB。
      对矩形角色来说，直接查询整个 AABB 覆盖的范围更通用：它同时覆盖脚底、头顶和两侧，
      角色比一格宽或同时贴着两面墙时也不会漏。
    </p>
  </section>

  <section class="lesson-section">
    <h2>只查角色压到的格子</h2>
    <p>
      把角色 AABB 的左、上、右、下边界分别除以瓦片尺寸，就得到候选格子的闭区间。
      右边界和下边界要用 <code>ceil(right / tile) - 1</code>：
      如果角色的右边缘恰好落在格线上，它并没有真正压到右边那一格，
      直接把 <code>right / tile</code> 向下取整会多查一列。
    </p>
    <div data-code-query></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>做法</th><th>每次检查的候选数</th><th>地图变大时</th></tr>
        </thead>
        <tbody>
          <tr><td>全图扫描</td><td>所有阻挡格</td><td>线性增长：墙越多越慢</td></tr>
          <tr><td>瓦片查询</td><td>角色覆盖的格子，约 2–9 格</td><td>近似常数：只随角色尺寸变化</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      查询出来的空格仍然算一次检查：程序必须先读到这个格子的编号，
      才知道它不是墙。真正的节省来自“不遍历整张地图”，而不是“只读实体格”。
      这也是宽阶段与窄阶段的分工：瓦片范围先给出少量候选，
      再做 AABB 重叠与分轴推出。
    </p>
  </section>

  <section class="lesson-section">
    <h2>响应还是分轴推出</h2>
    <p>
      瓦片只改变了“碰撞对象从哪里来”，没有改变响应方式。仍然先移动 x、
      查询并解算 x，再移动 y、查询并解算 y；撞到 x 方向的墙就把
      <code>vx</code> 清零，向下撞到地面就把 <code>vy</code> 清零并标记
      <code>grounded</code>。同一轴上重叠多个瓦片时，要取最靠外的修正位置，
      否则先处理哪一格会改变结果。
    </p>
    <div data-code-move></div>
    <div class="callout">
      <p class="callout-title">别让查询变成隧穿</p>
      <p>
        瓦片查询的候选范围通常只覆盖角色当前 AABB，它本身不解决高速穿透。
        本实验把物理步长封顶在 1/30 秒，让每轴位移小于一块 32px 的瓦片；
        如果速度再高，应该改用第 18 章的扫掠 AABB，或者把一帧拆成多个子步。
        这不是瓦片地图的缺陷，而是所有离散碰撞都要面对的采样问题。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>Tile + Offset：另一种移动方式</h2>
    <p>
      如果游戏本来就是格子移动——Roguelike、战棋、推箱子——原书还给了一个更简单的做法：
      角色只保存当前格与一个 0 到 1 的偏移量。按下方向键时先检查目标格，
      是墙就拒绝，不是墙就更新当前格，再用偏移量在两格之间做补间。
      它不需要每帧查询 AABB，也不需要重力；碰撞判断退化成一次
      <code>isSolidAt(map, next.x, next.y)</code>。
    </p>
    <div data-code-step></div>
    <p>
      两条路共用同一份地图数据，区别在移动模型：连续平台跳跃用 AABB + 分轴解算，
      格子移动用“目标格 + 偏移量”。如果格子移动允许斜向，还要额外检查两个相邻格，
      决定能不能从墙角斜穿过去；原书的 Tile + Offset 示例只处理四个正方向。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const worldToTileCode = `// 世界像素 → 瓦片坐标（origin 是地图左上角）
const tx = Math.floor((worldX - map.originX) / map.tileWidth);
const ty = Math.floor((worldY - map.originY) / map.tileHeight);

// 瓦片坐标 → 该格左上角
const worldX = map.originX + tx * map.tileWidth;
const worldY = map.originY + ty * map.tileHeight;

// 行优先索引；阻挡是编号上的属性，不是另一份墙列表
const index = ty * map.width + tx;
const solid = map.tiles[index] === TILE_SOLID;`;

const queryTilesCode = `function queryTiles(map, rect) {
  const minX = Math.floor((rect.x - map.originX) / map.tileWidth);
  const minY = Math.floor((rect.y - map.originY) / map.tileHeight);

  // 右/下边界恰好在格线上时，不要带进下一格
  const maxX = Math.ceil(
    (rect.x + rect.w - map.originX) / map.tileWidth - 1e-9,
  ) - 1;
  const maxY = Math.ceil(
    (rect.y + rect.h - map.originY) / map.tileHeight - 1e-9,
  ) - 1;

  for (let ty = minY; ty <= maxY; ty += 1) {
    for (let tx = minX; tx <= maxX; tx += 1) {
      if (tx < 0 || tx >= map.width) continue;
      if (ty < 0 || ty >= map.height) continue;

      // 空格也要查，只是不参与碰撞响应
      const value = map.tiles[ty * map.width + tx];
      if (value === TILE_SOLID) {
        // 把 (tx, ty) 交给窄阶段
      }
    }
  }
}`;

const moveCode = `// 先 x 后 y，和平台跳跃的分轴解算一致
player.x += vx * dt;
const xSolids = solidTilesInRect(map, playerRect)
  .map((tile) => tileRect(map, tile.tx, tile.ty));

for (const solid of xSolids) {
  if (!aabbOverlap(playerRect, solid)) continue;
  // 这一轴重叠多个瓦片时，取最靠外的修正位置
  if (vx > 0) player.x = Math.min(player.x, solid.x - player.w);
  if (vx < 0) player.x = Math.max(player.x, solid.x + solid.w);
  vx = 0;
}

player.y += vy * dt;
const ySolids = solidTilesInRect(map, playerRect)
  .map((tile) => tileRect(map, tile.tx, tile.ty));

for (const solid of ySolids) {
  if (!aabbOverlap(playerRect, solid)) continue;
  if (vy > 0) {
    player.y = Math.min(player.y, solid.y - player.h);
    grounded = true;
  }
  if (vy < 0) {
    player.y = Math.max(player.y, solid.y + solid.h);
  }
  vy = 0;
}`;

const tileStepCode = `// 格子移动：只检查目标格，不查询 AABB
const next = {
  x: player.tileX + directionX,
  y: player.tileY + directionY,
};

if (isSolidAt(map, next.x, next.y)) return; // 撞墙，拒绝这一步

player.fromX = player.tileX;
player.fromY = player.tileY;
player.tileX = next.x;
player.tileY = next.y;
player.offset = 0;

// 每帧推进偏移量，再在两格之间插值绘制位置
player.offset = Math.min(1, player.offset + stepSpeed * dt);
const from = tileToWorld(map, player.fromX, player.fromY);
const to = tileToWorld(map, player.tileX, player.tileY);
player.drawX = from.x + (to.x - from.x) * ease(player.offset);
player.drawY = from.y + (to.y - from.y) * ease(player.offset);`;

function playerRectAt(x: number, y: number): Rect {
  return { x, y, w: PLAYER_W, h: PLAYER_H };
}

function circleTouchesRect(
  cx: number,
  cy: number,
  radius: number,
  rect: Rect,
): boolean {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy <= radius * radius;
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

export const tilemapChapter: Chapter = {
  slug: "tilemap",
  number: "23",
  navTitle: "瓦片地图与碰撞",
  title: "瓦片地图：先问角色压在哪几格",
  subtitle:
    "把地图变成二维数组，用像素到瓦片的换算只查询角色覆盖的格子，再用分轴解算完成响应。",
  kicker: "第 23 章 · 关卡结构",
  summary:
    "在瓦片平台上移动、跳跃并编辑地图，对比只查重叠瓦片与全图扫描的检查次数。",
  source: {
    path: "chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: WORLD_W / WORLD_H });
    stage.canvas.setAttribute(
      "aria-label",
      "瓦片地图演示：移动玩家、切换碰撞查询方式，观察候选瓦片与检查次数",
    );

    const map = createTileMap(MAP_ROWS, MAP_OPTIONS);
    const originalTiles = map.tiles.slice();
    let solidRects = collectSolidTileRects(map);
    let solidCount = countSolidTiles(map);

    const goal = {
      x: map.originX + GOAL_TILE.tx * TILE_SIZE + TILE_SIZE / 2,
      y: map.originY + GOAL_TILE.ty * TILE_SIZE - 14,
    };

    const keyboard = createKeyboard();
    const player: Vec2 = { ...SPAWN };
    let vx = 0;
    let vy = 0;
    let grounded = false;
    let jumpQueued = false;
    let jumpWasDown = false;
    let facing = 1;
    let reached = false;
    let elapsed = 0;

    let mode: QueryMode = "tile";
    let editing = false;
    let frameChecks = 0;
    let frameCandidates: TileRef[] = [];
    let hoverTile: { x: number; y: number } | null = null;
    let view = { scale: 1, x: 0, y: 0 };

    const modeControl = segmentedControl<QueryMode>(
      "碰撞查询",
      [
        { value: "tile", label: "瓦片查询" },
        { value: "scan", label: "全图扫描" },
      ],
      (value) => {
        mode = value;
        frameCandidates = [];
        frameChecks = 0;
        drawFrame();
      },
    );

    const editControl = toggleControl("点击编辑瓦片", false);
    const resetButton = button("重置关卡");

    const playerTileReadout = readout("玩家瓦片");
    const checksReadout = readout("本帧检查");
    const solidReadout = readout("地图阻挡");
    const hoverReadout = readout("指针瓦片");
    readoutsHost.append(
      playerTileReadout.root,
      checksReadout.root,
      solidReadout.root,
      hoverReadout.root,
    );

    function playerRect(): Rect {
      return playerRectAt(player.x, player.y);
    }

    function resetPlayer(): void {
      player.x = SPAWN.x;
      player.y = SPAWN.y;
      vx = 0;
      vy = 0;
      grounded = false;
      jumpQueued = false;
      jumpWasDown = false;
      reached = false;
      frameChecks = 0;
      frameCandidates = [];
    }

    function resetLevel(): void {
      map.tiles.set(originalTiles);
      solidRects = collectSolidTileRects(map);
      solidCount = countSolidTiles(map);
      resetPlayer();
    }

    function updateReadouts(): void {
      const center = worldToTile(
        map,
        player.x + PLAYER_W / 2,
        player.y + PLAYER_H / 2,
      );
      playerTileReadout.value.textContent = `(${center.x}, ${center.y})`;

      checksReadout.value.textContent = `${frameChecks} 次`;
      checksReadout.value.classList.toggle("is-ok", mode === "tile");
      checksReadout.value.classList.toggle("is-alert", mode === "scan");

      solidReadout.value.textContent = `${solidCount}`;
      hoverReadout.value.textContent = hoverTile
        ? `(${hoverTile.x}, ${hoverTile.y})`
        : "—";
    }

    function drawSolidTile(
      ctx: CanvasRenderingContext2D,
      tx: number,
      ty: number,
    ): void {
      const rect = tileRect(map, tx, ty);
      const tone = (tx * 3 + ty * 5) % 3;
      ctx.fillStyle =
        tone === 0 ? COLORS.tile : tone === 1 ? COLORS.tileAlt : COLORS.tileAlt2;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

      ctx.fillStyle = COLORS.tileHighlight;
      ctx.fillRect(rect.x, rect.y, rect.w, 2);
      ctx.fillStyle = COLORS.tileShadow;
      ctx.fillRect(rect.x, rect.y + rect.h - 3, rect.w, 3);

      if ((tx + ty * 2) % 5 === 0) {
        ctx.strokeStyle = "rgba(5,10,13,0.28)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rect.x + 7, rect.y + 9);
        ctx.lineTo(rect.x + 12, rect.y + 14);
        ctx.lineTo(rect.x + 9, rect.y + 21);
        ctx.stroke();
      }

      ctx.strokeStyle = COLORS.tileEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);

      // 只有上方是空格的实体格才画草边，让可站立面一眼可见。
      if (!isSolidAt(map, tx, ty - 1)) {
        ctx.fillStyle = COLORS.grass;
        ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, 2);
      }
    }

    function drawMap(ctx: CanvasRenderingContext2D): void {
      const mapWidth = map.width * map.tileWidth;
      const mapHeight = map.height * map.tileHeight;

      ctx.fillStyle = COLORS.map;
      ctx.fillRect(map.originX, map.originY, mapWidth, mapHeight);

      // 空格的棋盘底色让网格不至于完全消失。
      for (let ty = 0; ty < map.height; ty += 1) {
        for (let tx = 0; tx < map.width; tx += 1) {
          if (map.tiles[ty * map.width + tx] === TILE_SOLID) continue;
          if ((tx + ty) % 2 !== 0) continue;
          const rect = tileRect(map, tx, ty);
          ctx.fillStyle = "rgba(255,255,255,0.012)";
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        }
      }

      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let tx = 0; tx <= map.width; tx += 1) {
        const x = map.originX + tx * map.tileWidth + 0.5;
        ctx.moveTo(x, map.originY);
        ctx.lineTo(x, map.originY + mapHeight);
      }
      for (let ty = 0; ty <= map.height; ty += 1) {
        const y = map.originY + ty * map.tileHeight + 0.5;
        ctx.moveTo(map.originX, y);
        ctx.lineTo(map.originX + mapWidth, y);
      }
      ctx.stroke();

      for (let ty = 0; ty < map.height; ty += 1) {
        for (let tx = 0; tx < map.width; tx += 1) {
          if (map.tiles[ty * map.width + tx] !== TILE_SOLID) continue;
          drawSolidTile(ctx, tx, ty);
        }
      }

      ctx.strokeStyle = COLORS.mapEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        map.originX + 0.5,
        map.originY + 0.5,
        mapWidth - 1,
        mapHeight - 1,
      );
    }

    function drawQueryOverlay(ctx: CanvasRenderingContext2D): void {
      if (mode === "tile") {
        for (const tile of frameCandidates) {
          const rect = tileRect(map, tile.tx, tile.ty);
          ctx.fillStyle =
            tile.value === TILE_SOLID ? COLORS.querySolid : COLORS.queryFill;
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
          ctx.strokeStyle = COLORS.queryEdge;
          ctx.lineWidth = 1;
          ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
        }
        return;
      }

      // 全图扫描：所有阻挡格都被描边，视觉上就是“每块墙都要看”。
      ctx.strokeStyle = COLORS.scanEdge;
      ctx.lineWidth = 1;
      for (let ty = 0; ty < map.height; ty += 1) {
        for (let tx = 0; tx < map.width; tx += 1) {
          if (map.tiles[ty * map.width + tx] !== TILE_SOLID) continue;
          const rect = tileRect(map, tx, ty);
          ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
        }
      }
    }

    function drawGoal(ctx: CanvasRenderingContext2D): void {
      const bob = Math.sin(elapsed * 3) * 2;
      ctx.save();
      ctx.translate(goal.x, goal.y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.shadowColor = reached ? COLORS.green : COLORS.gold;
      ctx.shadowBlur = 14;
      ctx.fillStyle = reached ? "rgba(143,211,163,0.72)" : COLORS.gold;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();

      drawTag(
        ctx,
        reached ? "REACHED" : "GOAL",
        goal.x + 14,
        goal.y - 9 + bob,
        "left",
        reached ? COLORS.green : COLORS.gold,
      );
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
      const body = playerRect();

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(240,198,116,0.72)";
      ctx.lineWidth = 1;
      ctx.strokeRect(body.x + 0.5, body.y + 0.5, body.w - 1, body.h - 1);
      ctx.restore();

      ctx.save();
      ctx.shadowColor = "rgba(91,155,213,0.55)";
      ctx.shadowBlur = 12;
      ctx.fillStyle = COLORS.player;
      roundRectPath(ctx, player.x, player.y, PLAYER_W, PLAYER_H, 5);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = COLORS.playerInk;
      const eyeX = facing > 0 ? player.x + PLAYER_W - 8 : player.x + 3;
      ctx.fillRect(eyeX, player.y + 7, 5, 4);
      ctx.fillStyle = "rgba(5,10,13,0.35)";
      ctx.fillRect(player.x + 3, player.y + PLAYER_H - 8, PLAYER_W - 6, 2);
      ctx.restore();
    }

    function drawHover(ctx: CanvasRenderingContext2D): void {
      if (!hoverTile) return;
      const rect = tileRect(map, hoverTile.x, hoverTile.y);
      const solid = isSolidAt(map, hoverTile.x, hoverTile.y);

      ctx.save();
      ctx.fillStyle = "rgba(240,198,116,0.12)";
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
      ctx.restore();

      const label = `(${hoverTile.x}, ${hoverTile.y}) ${solid ? "SOLID" : "EMPTY"}`;
      const rightX = rect.x + rect.w + 8;
      const onRight = rightX + 120 < WORLD_W;
      const tagX = onRight ? rightX : rect.x - 8;
      const tagY = rect.y - 24 < 4 ? rect.y + rect.h + 6 : rect.y - 24;
      drawTag(
        ctx,
        label,
        tagX,
        tagY,
        onRight ? "left" : "right",
        solid ? COLORS.accent : COLORS.green,
      );
    }

    function drawWorld(ctx: CanvasRenderingContext2D): void {
      const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      background.addColorStop(0, COLORS.skyTop);
      background.addColorStop(1, COLORS.skyBottom);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      dotGrid(ctx, WORLD_W, WORLD_H, 24, "rgba(255,255,255,0.025)");

      drawMap(ctx);
      drawQueryOverlay(ctx);
      drawGoal(ctx);
      drawPlayer(ctx);
      drawHover(ctx);

      drawTag(
        ctx,
        "TILEMAP · 22 × 12 · 32 PX",
        map.originX + 6,
        14,
        "left",
        COLORS.gold,
      );
      drawTag(
        ctx,
        "PIXEL → TILE → QUERY → SOLID",
        map.originX + 6,
        36,
        "left",
        COLORS.muted,
      );
      drawTag(
        ctx,
        mode === "tile"
          ? `QUERY ${frameCandidates.length} TILES`
          : `SCAN ${solidCount} SOLIDS`,
        map.originX + map.width * map.tileWidth - 6,
        14,
        "right",
        mode === "tile" ? COLORS.green : COLORS.accent,
      );
    }

    function drawFrame(): void {
      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const width = WORLD_W * scale;
      const height = WORLD_H * scale;
      const x = (stage.width - width) / 2;
      const y = (stage.height - height) / 2;
      view = { scale, x, y };

      const { ctx } = stage;
      clearStage(stage, COLORS.bg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      drawWorld(ctx);
      ctx.restore();
      updateReadouts();
    }

    function step(dt: number): void {
      const jumpDown = keyboard.isDown("w", "arrowup", " ");
      if (jumpDown && !jumpWasDown) jumpQueued = true;
      jumpWasDown = jumpDown;

      const left = keyboard.isDown("a", "arrowleft");
      const right = keyboard.isDown("d", "arrowright");
      const direction = (right ? 1 : 0) - (left ? 1 : 0);
      if (direction !== 0) facing = direction;
      vx = direction * MOVE_SPEED;

      if (jumpQueued) {
        if (grounded) {
          vy = -JUMP_SPEED;
          grounded = false;
        }
        jumpQueued = false;
      }

      vy = Math.min(vy + GRAVITY * dt, MAX_FALL);
      const dx = vx * dt;
      const dy = vy * dt;
      const body = playerRect();
      let result: RectMoveResult;

      if (mode === "tile") {
        const moved = moveRectThroughTiles(map, body, dx, dy);
        result = moved;
        frameChecks = moved.checks;
        frameCandidates = moved.candidates;
      } else {
        result = moveRectAcrossSolids(body, dx, dy, solidRects);
        const axes = (dx !== 0 ? 1 : 0) + (dy !== 0 ? 1 : 0);
        frameChecks = solidRects.length * axes;
        frameCandidates = [];
      }

      player.x = result.x;
      player.y = result.y;

      if (result.hitX) vx = 0;
      if (result.hitY) {
        if (dy > 0) grounded = true;
        vy = 0;
      } else if (dy > 0) {
        grounded = false;
      }

      // 地图左右边界当作不可见的墙，避免走出地图后一路下落。
      const minX = map.originX;
      const maxX = map.originX + map.width * map.tileWidth - PLAYER_W;
      if (player.x < minX) {
        player.x = minX;
        vx = 0;
      } else if (player.x > maxX) {
        player.x = maxX;
        vx = 0;
      }

      if (player.y > WORLD_H + 80) resetLevel();

      if (!reached && circleTouchesRect(goal.x, goal.y, 9, playerRect())) {
        reached = true;
      }
    }

    function stageToWorld(point: Vec2): Vec2 {
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    function tileUnderPointer(event: PointerEvent): { x: number; y: number } | null {
      const world = stageToWorld(pointerToStage(stage, event));
      const tile = worldToTile(map, world.x, world.y);
      if (
        tile.x < 0 ||
        tile.x >= map.width ||
        tile.y < 0 ||
        tile.y >= map.height
      ) {
        return null;
      }
      return tile;
    }

    const controller = new AbortController();
    const { signal } = controller;

    function onPointerMove(event: PointerEvent): void {
      hoverTile = tileUnderPointer(event);
    }

    function onPointerLeave(): void {
      hoverTile = null;
    }

    function onPointerDown(event: PointerEvent): void {
      if (!editing) return;
      const tile = tileUnderPointer(event);
      if (!tile) return;

      const solid = isSolidAt(map, tile.x, tile.y);
      if (!solid && aabbOverlap(playerRect(), tileRect(map, tile.x, tile.y))) {
        // 不把玩家封进刚点出来的墙里。
        return;
      }

      map.tiles[tile.y * map.width + tile.x] = solid ? TILE_EMPTY : TILE_SOLID;
      solidRects = collectSolidTileRects(map);
      solidCount = countSolidTiles(map);
      frameCandidates = [];
      frameChecks = 0;
      drawFrame();
      event.preventDefault();
    }

    stage.canvas.addEventListener("pointermove", onPointerMove, { signal });
    stage.canvas.addEventListener("pointerleave", onPointerLeave, { signal });
    stage.canvas.addEventListener("pointerdown", onPointerDown, { signal });

    editControl.input.addEventListener(
      "change",
      () => {
        editing = editControl.input.checked;
      },
      { signal },
    );

    resetButton.addEventListener(
      "click",
      () => {
        resetLevel();
        drawFrame();
      },
      { signal },
    );

    controlsHost.append(modeControl, editControl.root, resetButton);

    const worldCodeHost = root.querySelector<HTMLElement>("[data-code-world]");
    if (worldCodeHost) {
      worldCodeHost.append(codeBlock("world-to-tile.ts", worldToTileCode));
    }
    const queryCodeHost = root.querySelector<HTMLElement>("[data-code-query]");
    if (queryCodeHost) {
      queryCodeHost.append(codeBlock("query-tiles.ts", queryTilesCode));
    }
    const moveCodeHost = root.querySelector<HTMLElement>("[data-code-move]");
    if (moveCodeHost) {
      moveCodeHost.append(codeBlock("tile-collision.ts", moveCode));
    }
    const stepCodeHost = root.querySelector<HTMLElement>("[data-code-step]");
    if (stepCodeHost) {
      stepCodeHost.append(codeBlock("tile-offset.ts", tileStepCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "地图从 22×12 扩到 220×120 后，为什么瓦片查询不会像全图扫描那样线性变慢？",
          options: [
            { text: "因为大地图会自动改用四叉树来分组瓦片" },
            {
              text:
                "因为查询只覆盖角色 AABB 压到的少数格子，数量由角色尺寸决定",
              correct: true,
            },
            { text: "因为每个瓦片只占一个字节，读取成本可以忽略" },
            { text: "因为全图扫描只在小地图上才是合法的碰撞做法" },
          ],
          hint:
            "问自己两个问题：检查次数是跟“地图里有多少堵墙”走，还是跟“角色压到几格”走？地图变大以后，玩家身体会跟着变大吗？",
          explanation:
            "瓦片查询的候选范围由角色 AABB 与瓦片尺寸共同决定，通常是 2–9 格；地图变大只增加数据量，不增加每次查询的格子数。全图扫描要遍历所有阻挡格，墙越多越慢。瓦片查询仍然会读取范围里的空格，所以它不是“零成本”，但它把成本从地图规模上解耦了。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "matrices", number: "24", navTitle: "变换矩阵" }),
      );
    }

    drawFrame();
    const stopLoop = startLoop((dt) => {
      elapsed += dt;
      step(Math.min(dt, PHYSICS_STEP));
      drawFrame();
    });

    return () => {
      stopLoop();
      controller.abort();
      keyboard.destroy();
      stage.destroy();
    };
  },
};
