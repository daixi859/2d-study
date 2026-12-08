/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 《闭馆之后》的绘制层：只读 GameState，不改任何规则数据。
 * 视野多边形直接来自 senses.viewPolygon，与守卫的实际判定共用同一套
 * 扇形 + 瓦片射线，所以“看见的锥形”就是“真正会触发警报的范围”。
 */
import { drawLabel, roundRectPath } from "../core/draw";
import { viewPolygon } from "../core/senses";
import { clearStage, type Stage } from "../core/stage";

import { guardSensor } from "./agents";
import type { GameState } from "./sim";
import { cellCenter, MUSEUM_WORLD, type MuseumLayout } from "./layout";

// 配色表：深蓝底 + 冷灰石墙 + 金色藏品 + 暖红守卫。
// 所有绘制只用这里的颜色，改色调只需要改这一块。
const COLOR = {
  bg: "#080c11",
  floor: "#0c141b",
  floorAlt: "#0e1822",
  grid: "rgba(120, 160, 190, 0.10)",
  room: "rgba(91, 155, 213, 0.045)",
  wall: "#1a2a38",
  wallTop: "#2d4559",
  wallEdge: "rgba(0, 0, 0, 0.45)",
  stone: "#223544",
  stoneTop: "#395369",
  pedestal: "#2a3d4d",
  pedestalTop: "#456174",
  gold: "#f0c674",
  goldDeep: "#a8822f",
  exit: "#6fbf8a",
  exitDim: "#b0685c",
  player: "#5b9bd5",
  playerCore: "#d6ecff",
  guard: "#ef8a76",
  guardAlert: "#ff7a5c",
  guardChase: "#ff4d3d",
  ink: "#dbe7f2",
  muted: "#8798aa",
  inkDim: "#5f7386",
  shadow: "rgba(0, 0, 0, 0.38)",
} as const;

const TILE = 40;

/** 两个教学开关：视野扇面与 A* 路径，都只影响绘制，不影响规则。 */
export interface RenderOptions {
  showVision: boolean;
  showPaths: boolean;
}

/**
 * 画一帧。分两段：
 * 1) 世界空间：平移镜头后按画家算法从远到近画地图与角色；
 * 2) 屏幕空间：暗角、警戒红晕、吐司、小地图等项目 UI。
 * 全程只读 state，不修改任何规则数据。
 */
export function drawGame(
  stage: Stage,
  state: GameState,
  layout: MuseumLayout,
  options: RenderOptions,
): void {
  clearStage(stage, COLOR.bg);
  const ctx = stage.ctx;
  const camera = state.camera;
  const time = state.elapsed;

  // 屏幕空间的点阵只负责“屏幕”这一层的质感，世界坐标另有一层网格。
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
  for (let x = 24; x < stage.width; x += 32) {
    for (let y = 24; y < stage.height; y += 32) {
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.restore();

  // 以下全部在“世界坐标”里画：平移 -camera 后，世界点就直接落到屏幕。
  // 取整是为了避免半像素导致的接缝。
  ctx.save();
  ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

  // 画家算法：从远到近。地板 → 展厅底色 → 墙 → 出口 → 道具 → 痕迹 →
  // 声音 → 视野 → 角色 → 调试路径。
  drawFloor(ctx, state, layout, camera);
  drawRooms(ctx, layout);
  drawWalls(ctx, layout, camera);
  drawExit(ctx, state, layout);
  drawProps(ctx, state, layout, time);
  drawFootprints(ctx, state);
  drawNoises(ctx, state);
  if (options.showVision) drawVision(ctx, state, layout);
  drawActors(ctx, state, options);
  if (options.showPaths) drawPaths(ctx, state);

  ctx.restore();

  // 之后都是屏幕空间叠加层：暗角、警戒红晕、吐司、小地图、目标提示。
  drawVignette(ctx, stage);
  drawAlarmVignette(ctx, state, stage);
  drawToast(ctx, state, stage);
  drawMinimap(ctx, state, layout, stage);
  drawObjective(ctx, state, layout.relics.length);
}

function drawFloor(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  layout: MuseumLayout,
  camera: GameState["camera"],
): void {
  // 只遍历镜头看得见的格子：整个世界 40×24 不一定每帧都要画。
  const minX = Math.max(0, Math.floor(camera.x / TILE));
  const maxX = Math.min(layout.map.width, Math.ceil((camera.x + camera.width) / TILE));
  const minY = Math.max(0, Math.floor(camera.y / TILE));
  const maxY = Math.min(layout.map.height, Math.ceil((camera.y + camera.height) / TILE));

  ctx.fillStyle = COLOR.floor;
  ctx.fillRect(0, 0, MUSEUM_WORLD.width, MUSEUM_WORLD.height);

  // 棋盘格地板：隔一格换一次颜色，玩家移动时能感知速度。
  for (let y = minY; y < maxY; y += 1) {
    for (let x = minX; x < maxX; x += 1) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = COLOR.floorAlt;
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
  }

  // 网格线用 +0.5 对齐像素中心，否则 1px 线会发虚。
  ctx.strokeStyle = COLOR.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = minX; x <= maxX; x += 1) {
    ctx.moveTo(x * TILE + 0.5, minY * TILE);
    ctx.lineTo(x * TILE + 0.5, maxY * TILE);
  }
  for (let y = minY; y <= maxY; y += 1) {
    ctx.moveTo(minX * TILE, y * TILE + 0.5);
    ctx.lineTo(maxX * TILE, y * TILE + 0.5);
  }
  ctx.stroke();

  // 一束来自天花板的冷光，帮助玩家辨认展厅边界。
  const glow = ctx.createRadialGradient(
    state.player.pos.x,
    state.player.pos.y,
    30,
    state.player.pos.x,
    state.player.pos.y,
    220,
  );
  glow.addColorStop(0, "rgba(91, 155, 213, 0.10)");
  glow.addColorStop(1, "rgba(91, 155, 213, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, MUSEUM_WORLD.width, MUSEUM_WORLD.height);
}

/** 展厅的淡色区块与名字：纯装饰，不参与碰撞。 */
function drawRooms(ctx: CanvasRenderingContext2D, layout: MuseumLayout): void {
  for (const room of layout.rooms) {
    ctx.fillStyle = COLOR.room;
    roundRectPath(ctx, room.rect.x, room.rect.y, room.rect.w, room.rect.h, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(91, 155, 213, 0.10)";
    ctx.lineWidth = 1;
    roundRectPath(ctx, room.rect.x, room.rect.y, room.rect.w, room.rect.h, 10);
    ctx.stroke();

    drawLabel(ctx, room.name, room.rect.x + 14, room.rect.y + room.rect.h - 14, {
      color: "rgba(135, 152, 170, 0.55)",
      font: "10px ui-monospace, Consolas, monospace",
    });
  }
}

/**
 * 出口：颜色本身就是状态——带齐藏品变绿、写 EXIT；未带齐偏红、写 LOCKED。
 * 墙上另外画三个门格，让玩家在远处也能定位方向。
 */
function drawExit(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  layout: MuseumLayout,
): void {
  const unlocked = state.relics.length >= layout.relics.length;
  const color = unlocked ? COLOR.exit : COLOR.exitDim;
  const { x, y, w, h } = layout.exit;

  ctx.fillStyle = unlocked ? "rgba(111, 191, 138, 0.15)" : "rgba(176, 104, 92, 0.08)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.setLineDash([]);

  drawLabel(ctx, unlocked ? "EXIT" : "LOCKED", x + w / 2, y + h / 2 + 4, {
    color,
    align: "center",
    font: "11px ui-monospace, Consolas, monospace",
  });

  // 墙上的门：即使出口锁着，玩家也能看懂该往哪走。
  const doorY = (layout.map.height - 1) * TILE;
  for (let i = 0; i < layout.exitCells.length; i += 1) {
    const doorX = (layout.exitCells[i].x) * TILE;
    ctx.fillStyle = "rgba(111, 191, 138, 0.16)";
    ctx.fillRect(doorX + 2, doorY + 8, TILE - 4, TILE - 12);
    ctx.fillStyle = color;
    ctx.fillRect(doorX + TILE / 2 - 1, doorY + 10, 2, TILE - 16);
  }
}

/** 墙：只画镜头内的 `#` 格子，每块 = 本体 + 顶部亮边 + 描边。 */
function drawWalls(
  ctx: CanvasRenderingContext2D,
  layout: MuseumLayout,
  camera: GameState["camera"],
): void {
  const minX = Math.max(0, Math.floor(camera.x / TILE));
  const maxX = Math.min(layout.map.width, Math.ceil((camera.x + camera.width) / TILE));
  const minY = Math.max(0, Math.floor(camera.y / TILE));
  const maxY = Math.min(layout.map.height, Math.ceil((camera.y + camera.height) / TILE));

  for (let y = minY; y < maxY; y += 1) {
    for (let x = minX; x < maxX; x += 1) {
      if (layout.rows[y][x] !== "#") continue;
      const px = x * TILE;
      const py = y * TILE;
      ctx.fillStyle = COLOR.wall;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = COLOR.wallTop;
      ctx.fillRect(px, py, TILE, 5);
      ctx.strokeStyle = COLOR.wallEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

/** 道具层：中央雕塑（含三根自发光铜柱）与所有 `blocks`（展台/柱子）。 */
function drawProps(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  layout: MuseumLayout,
  time: number,
): void {
  // 中央雕塑：一整块平台加三根抽象铜柱，比六块独立方块更像“展馆”。
  const s = layout.sculpture;
  ctx.fillStyle = COLOR.stone;
  roundRectPath(ctx, s.x + 6, s.y + 8, s.w - 12, s.h - 12, 8);
  ctx.fill();
  ctx.fillStyle = COLOR.stoneTop;
  ctx.fillRect(s.x + 10, s.y + 10, s.w - 20, 6);
  ctx.strokeStyle = "rgba(240, 198, 116, 0.22)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, s.x + 6, s.y + 8, s.w - 12, s.h - 12, 8);
  ctx.stroke();

  for (let i = 0; i < 3; i += 1) {
    const cx = s.x + 30 + i * 22;
    const height = 26 + Math.sin(time * 0.6 + i) * 3;
    ctx.fillStyle = COLOR.goldDeep;
    ctx.fillRect(cx - 3, s.y + 18, 6, height);
    ctx.fillStyle = COLOR.gold;
    ctx.beginPath();
    ctx.arc(cx, s.y + 18 + height, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const block of layout.blocks) {
    const { rect } = block;
    // 展台单独走一支画笔：它要画藏品与光晕。
    if (block.kind === "pedestal") {
      drawPedestal(ctx, state, layout, block.cell, rect, time);
      continue;
    }
    ctx.fillStyle = COLOR.shadow;
    roundRectPath(ctx, rect.x + 3, rect.y + 6, TILE - 6, TILE - 8, 4);
    ctx.fill();
    ctx.fillStyle = COLOR.stone;
    roundRectPath(ctx, rect.x + 4, rect.y + 3, TILE - 8, TILE - 7, 4);
    ctx.fill();
    ctx.fillStyle = COLOR.stoneTop;
    ctx.fillRect(rect.x + 6, rect.y + 5, TILE - 12, 4);
  }
}

/**
 * 展台 + 其上的藏品。藏品未被拾取时上下浮动并带一圈金色光晕；
 * 已拾取则只剩空展台。判定只看 state.relics，不看动画进度。
 */
function drawPedestal(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  layout: MuseumLayout,
  cell: { x: number; y: number },
  rect: { x: number; y: number },
  time: number,
): void {
  const collected = layout.relics.some(
    (relic) =>
      relic.cell.x === cell.x &&
      relic.cell.y === cell.y &&
      state.relics.includes(relic.id),
  );

  ctx.fillStyle = COLOR.shadow;
  roundRectPath(ctx, rect.x + 4, rect.y + 8, TILE - 8, TILE - 10, 4);
  ctx.fill();
  ctx.fillStyle = COLOR.pedestal;
  roundRectPath(ctx, rect.x + 5, rect.y + 5, TILE - 10, TILE - 10, 4);
  ctx.fill();
  ctx.fillStyle = COLOR.pedestalTop;
  ctx.fillRect(rect.x + 7, rect.y + 7, TILE - 14, 5);
  ctx.strokeStyle = "rgba(240, 198, 116, 0.35)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, rect.x + 5, rect.y + 5, TILE - 10, TILE - 10, 4);
  ctx.stroke();

  if (collected) return;

  // 浮动：sin(时间 + 格子 x) 让三件藏品的相位错开，不会齐步上升。
  const centerX = rect.x + TILE / 2;
  const centerY = rect.y + TILE / 2 - 6 - Math.sin(time * 1.6 + cell.x) * 2;
  const glow = ctx.createRadialGradient(centerX, centerY, 2, centerX, centerY, 26);
  glow.addColorStop(0, "rgba(240, 198, 116, 0.35)");
  glow.addColorStop(1, "rgba(240, 198, 116, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(centerX - 28, centerY - 28, 56, 56);

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = COLOR.gold;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeStyle = "rgba(255, 244, 214, 0.9)";
  ctx.lineWidth = 1;
  ctx.strokeRect(-6, -6, 12, 12);
  ctx.restore();
}

/** 脚印：alpha 随剩余寿命线性淡出，只是给“跑步有声音”一个视觉提示。 */
function drawFootprints(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const print of state.footprints) {
    ctx.fillStyle = "rgba(120, 160, 190, " + (print.ttl / print.maxTtl) * 0.18 + ")";
    ctx.beginPath();
    ctx.ellipse(print.x, print.y, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 声音脉冲：一个随时间向外扩散的圆环，圆环中心就是守卫会去的位置。 */
function drawNoises(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const noise of state.noises) {
    const progress = 1 - noise.ttl / noise.maxTtl;
    const radius = 12 + progress * 70;
    ctx.strokeStyle = "rgba(240, 198, 116, " + noise.ttl / noise.maxTtl + ")";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(noise.x, noise.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/**
 * 视野扇面。polygon 来自 viewPolygon，和守卫判定用的是同一套
 * “扇形 + 瓦片射线”，所以描出来的形状不会骗人；追捕时换成警戒红。
 */
function drawVision(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  layout: MuseumLayout,
): void {
  for (const guard of state.guards) {
    const sensor = guardSensor(guard, state.player.crouch);
    const polygon = viewPolygon(sensor, layout.map, 20);
    const chasing = guard.state === "chase";
    const color = chasing ? "255, 77, 61" : "239, 138, 118";

    ctx.beginPath();
    ctx.moveTo(polygon[0].x, polygon[0].y);
    for (let i = 1; i < polygon.length; i += 1) {
      ctx.lineTo(polygon[i].x, polygon[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(" + color + ", " + (chasing ? 0.2 : 0.12) + ")";
    ctx.fill();
    ctx.strokeStyle = "rgba(" + color + ", " + (chasing ? 0.85 : 0.5) + ")";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/**
 * 角色层：守卫和玩家按脚底 y 排序后再画（第 06 / 15 章的深度排序）。
 * 这样站在展台上方的人会被展台遮住下半身，站在下方则挡住展台。
 */
function drawActors(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  options: RenderOptions,
): void {
  const actors: Array<{ y: number; draw: () => void }> = [];
  for (const guard of state.guards) {
    actors.push({ y: guard.pos.y, draw: () => drawGuard(ctx, guard) });
  }
  actors.push({ y: state.player.pos.y, draw: () => drawPlayer(ctx, state) });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();

  // 帮玩家定位：视野关闭时，守卫脚下仍有一小段朝向。
  if (!options.showVision) {
    ctx.strokeStyle = "rgba(239, 138, 118, 0.4)";
    ctx.lineWidth = 1;
    for (const guard of state.guards) {
      ctx.beginPath();
      ctx.moveTo(guard.pos.x, guard.pos.y);
      ctx.lineTo(
        guard.pos.x + guard.facing.x * 20,
        guard.pos.y + guard.facing.y * 20,
      );
      ctx.stroke();
    }
  }

  // 关卡内的提示文字，浮在演员与地面之上。
  if (state.player.crouch && state.phase === "playing") {
    drawLabel(ctx, "低姿态", state.player.pos.x, state.player.pos.y - 22, {
      color: COLOR.muted,
      align: "center",
      font: "10px ui-monospace, Consolas, monospace",
    });
  }
}

/** 守卫：菱形身体 + 朝向短线 + 状态符号（? / !）。颜色随警戒升级。 */
function drawGuard(
  ctx: CanvasRenderingContext2D,
  guard: GameState["guards"][number],
): void {
  const chasing = guard.state === "chase";
  const alerted = guard.state === "suspicious" || chasing;
  const color = chasing ? COLOR.guardChase : alerted ? COLOR.guardAlert : COLOR.guard;

  ctx.fillStyle = COLOR.shadow;
  ctx.beginPath();
  ctx.ellipse(guard.pos.x, guard.pos.y + 9, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(guard.pos.x, guard.pos.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.fillRect(-8, -8, 16, 16);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
  ctx.lineWidth = 1;
  ctx.strokeRect(-8, -8, 16, 16);
  ctx.restore();

  // 朝向：从身体中心伸出的短线。
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(guard.pos.x, guard.pos.y);
  ctx.lineTo(
    guard.pos.x + guard.facing.x * 14,
    guard.pos.y + guard.facing.y * 14,
  );
  ctx.stroke();

  const icon =
    guard.state === "suspicious"
      ? "?"
      : chasing
        ? "!"
        : guard.state === "search"
          ? "?"
          : null;
  if (icon) {
    drawLabel(ctx, icon, guard.pos.x, guard.pos.y - 18, {
      color: chasing ? COLOR.guardChase : COLOR.gold,
      align: "center",
      font: "bold 15px ui-monospace, Consolas, monospace",
    });
  }
}

/** 玩家：蓝色圆角方块，蹲伏时变小并加一圈虚线圈。 */
function drawPlayer(ctx: CanvasRenderingContext2D, state: GameState): void {
  const player = state.player;
  const size = player.crouch ? 16 : 20;

  ctx.fillStyle = COLOR.shadow;
  ctx.beginPath();
  ctx.ellipse(player.pos.x, player.pos.y + 8, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = player.crouch ? "rgba(91, 155, 213, 0.85)" : COLOR.player;
  roundRectPath(
    ctx,
    player.pos.x - size / 2,
    player.pos.y - size / 2,
    size,
    size,
    5,
  );
  ctx.fill();
  ctx.strokeStyle = COLOR.playerCore;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = COLOR.playerCore;
  ctx.beginPath();
  ctx.arc(
    player.pos.x + player.facing.x * 4,
    player.pos.y + player.facing.y * 4,
    3,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  if (player.crouch) {
    ctx.strokeStyle = "rgba(214, 236, 255, 0.35)";
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(player.pos.x, player.pos.y, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/**
 * 调试用路径：虚线是固定巡逻路线，黄点是 A* 剩余路径，
 * 从守卫身体到 target 的直线表示它当前真正想去的点。
 */
function drawPaths(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.lineWidth = 1;
  for (const guard of state.guards) {
    if (!guard.path || guard.path.length === 0) continue;
    // 巡逻路线本身用虚线，A* 路径用点。
    ctx.strokeStyle = "rgba(91, 155, 213, 0.28)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    for (let i = 0; i < guard.route.length; i += 1) {
      const point = guard.route[i];
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(240, 198, 116, 0.55)";
    for (let i = guard.pathIndex; i < guard.path.length; i += 1) {
      const point = cellCenter(guard.path[i]);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(240, 198, 116, 0.5)";
    ctx.beginPath();
    ctx.moveTo(guard.pos.x, guard.pos.y);
    ctx.lineTo(guard.target.x, guard.target.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** 警戒值 ≥ 25 时在屏幕边缘叠一层脉动的红晕；越高越浓。 */
function drawAlarmVignette(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  stage: Stage,
): void {
  const intensity = state.alarm / 100;
  if (intensity < 0.25) return;
  const pulse = 0.85 + Math.sin(state.elapsed * 8) * 0.15;
  const gradient = ctx.createRadialGradient(
    stage.width / 2,
    stage.height / 2,
    Math.min(stage.width, stage.height) * 0.35,
    stage.width / 2,
    stage.height / 2,
    Math.max(stage.width, stage.height) * 0.75,
  );
  gradient.addColorStop(0, "rgba(255, 77, 61, 0)");
  gradient.addColorStop(1, "rgba(255, 77, 61, " + (intensity * 0.32 * pulse).toFixed(3) + ")");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, stage.width, stage.height);
}

/** 底部吐司：黑色的胶囊条，文本来自 state.toast，宽度跟随文字。 */
function drawToast(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  stage: Stage,
): void {
  if (!state.toast) return;
  const text = state.toast.text;
  ctx.save();
  ctx.font = "12px ui-monospace, Consolas, monospace";
  const width = Math.min(
    stage.width - 32,
    Math.max(180, ctx.measureText(text).width + 40),
  );
  ctx.restore();
  const x = (stage.width - width) / 2;
  const y = stage.height - 42;

  ctx.save();
  ctx.globalAlpha = Math.min(1, state.toast.ttl / 0.4);
  ctx.fillStyle = "rgba(8, 12, 17, 0.82)";
  roundRectPath(ctx, x, y, width, 26, 13);
  ctx.fill();
  ctx.strokeStyle = "rgba(240, 198, 116, 0.35)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, width, 26, 13);
  ctx.stroke();
  ctx.restore();

  drawLabel(ctx, text, stage.width / 2, y + 17, {
    color: COLOR.gold,
    align: "center",
    font: "12px ui-monospace, Consolas, monospace",
  });
}


/** 暗角：只压四角、不压中心，把注意力留在画布中央。 */
function drawVignette(ctx: CanvasRenderingContext2D, stage: Stage): void {
  const radius = Math.max(stage.width, stage.height) * 0.78;
  const gradient = ctx.createRadialGradient(
    stage.width / 2,
    stage.height / 2,
    Math.min(stage.width, stage.height) * 0.42,
    stage.width / 2,
    stage.height / 2,
    radius,
  );
  gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0.34)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, stage.width, stage.height);
}

/** 开局目标提示（拿完第一件藏品或 1.2 秒淡入后消失）。 */
function drawObjective(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  relicCount: number,
): void {
  if (state.relics.length > 0 || relicCount === 0) return;
  const fade = Math.min(1, state.elapsed / 1.2);
  const text = "带走 " + relicCount + " 件藏品，从东南出口离开";
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = "10px ui-monospace, Consolas, monospace";
  const textWidth = ctx.measureText(text).width;
  const width = textWidth + 34;
  const x = 14;
  const y = 14;
  ctx.fillStyle = "rgba(8, 12, 17, 0.72)";
  roundRectPath(ctx, x, y, width, 26, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(240, 198, 116, 0.28)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, width, 26, 4);
  ctx.stroke();
  ctx.fillStyle = COLOR.gold;
  ctx.beginPath();
  ctx.arc(x + 14, y + 13, 2.5, 0, Math.PI * 2);
  ctx.fill();
  drawLabel(ctx, text, x + 24, y + 17, {
    color: COLOR.ink,
    font: "10px ui-monospace, Consolas, monospace",
  });
  ctx.restore();
}


/**
 * 小地图：右上角，尺寸随画布缩放。依次画：底色 → 展厅 → 墙 → 出口 →
 * 藏品 → 当前镜头框 → 玩家点与朝向。
 */
function drawMinimap(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  layout: MuseumLayout,
  stage: Stage,
): void {
  const width = Math.min(176, Math.max(132, stage.width * 0.22));
  const height = Math.round(width * 0.62);
  const x = stage.width - width - 14;
  const y = 14;
  const pad = 7;
  const header = 14;
  const mapW = width - pad * 2;
  const mapH = height - pad * 2 - header;
  // 等比缩放，保证小地图不变形；瓦片边长单独钳到 ≥1px，否则会消失。
  const scale = Math.min(mapW / MUSEUM_WORLD.width, mapH / MUSEUM_WORLD.height);
  const mapX = x + pad + (mapW - MUSEUM_WORLD.width * scale) / 2;
  const mapY = y + header + pad;
  const cell = Math.max(1, TILE * scale);

  ctx.save();
  ctx.fillStyle = "rgba(8, 12, 17, 0.82)";
  roundRectPath(ctx, x, y, width, height, 5);
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 160, 190, 0.24)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, width, height, 5);
  ctx.stroke();

  drawLabel(ctx, "MAP", x + pad, y + 11, {
    color: COLOR.inkDim,
    font: "9px ui-monospace, Consolas, monospace",
  });

  ctx.fillStyle = "rgba(10, 16, 23, 0.95)";
  ctx.fillRect(mapX, mapY, MUSEUM_WORLD.width * scale, MUSEUM_WORLD.height * scale);

  for (const room of layout.rooms) {
    ctx.fillStyle = "rgba(91, 155, 213, 0.10)";
    ctx.fillRect(
      mapX + room.rect.x * scale,
      mapY + room.rect.y * scale,
      room.rect.w * scale,
      room.rect.h * scale,
    );
  }

  // 墙是这张图里最容易读的形状：每一块实心瓦片都画成一个小方块。
  ctx.fillStyle = "rgba(45, 69, 89, 0.95)";
  for (let row = 0; row < layout.map.height; row += 1) {
    const cells = layout.rows[row];
    for (let col = 0; col < layout.map.width; col += 1) {
      if (cells[col] !== "#") continue;
      ctx.fillRect(
        mapX + col * cell,
        mapY + row * cell,
        cell + 0.5,
        cell + 0.5,
      );
    }
  }

  // 出口：上锁时偏红，解锁后变绿。
  const exitColor = state.relics.length >= layout.relics.length
    ? "rgba(111, 191, 138, 0.95)"
    : "rgba(176, 104, 92, 0.7)";
  for (const exitCell of layout.exitCells) {
    ctx.fillStyle = exitColor;
    ctx.fillRect(
      mapX + exitCell.x * cell,
      mapY + exitCell.y * cell,
      cell + 1,
      cell + 1,
    );
  }

  for (const relic of layout.relics) {
    const point = cellCenter(relic.cell);
    const collected = state.relics.includes(relic.id);
    ctx.fillStyle = collected ? "rgba(240, 198, 116, 0.3)" : COLOR.gold;
    ctx.beginPath();
    ctx.arc(
      mapX + point.x * scale,
      mapY + point.y * scale,
      collected ? 1.6 : 2.2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(233, 227, 213, 0.18)";
  ctx.lineWidth = 1;
  ctx.strokeRect(
    mapX + state.camera.x * scale,
    mapY + state.camera.y * scale,
    state.camera.width * scale,
    state.camera.height * scale,
  );

  const playerX = mapX + state.player.pos.x * scale;
  const playerY = mapY + state.player.pos.y * scale;
  ctx.fillStyle = COLOR.playerCore;
  ctx.beginPath();
  ctx.arc(playerX, playerY, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLOR.player;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(playerX, playerY);
  ctx.lineTo(
    playerX + state.player.facing.x * 7,
    playerY + state.player.facing.y * 7,
  );
  ctx.stroke();
  ctx.restore();
}
