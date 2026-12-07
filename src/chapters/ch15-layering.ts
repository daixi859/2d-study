/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 15 章：分层与脚点排序。2D 没有深度缓冲，绘制顺序就是遮挡关系：
 * 先画远层与地面，再按脚点 Y 排序同一平面的角色和道具，
 * 最后画固定前景与屏幕空间 UI。
 */
import { sortForDrawing, type DepthItem } from "../core/depth";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { drawLabel, roundRectPath } from "../core/draw";
import {
  button,
  el,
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
const FOOT_MIN = 235;
const FOOT_MAX = 372;
const PLAYER_START = { x: 320, footY: 326 };

type SortMode = "foot" | "fixed";

type EntityId = "player" | "fox" | "sign" | "tree";

interface Entity extends DepthItem {
  id: EntityId;
  label: string;
  x: number;
}

const COLORS = {
  bg: "#050b0f",
  skyTop: "#071321",
  skyMid: "#172838",
  skyBottom: "#4a3c40",
  star: "rgba(214,228,235,0.72)",
  moon: "#f0c674",
  moonGlow: "rgba(240,198,116,0.18)",
  farMuted: "#2b4248",
  farVivid: "#2d6270",
  farDarkMuted: "#223a3e",
  farDarkVivid: "#244f55",
  midMuted: "#263b34",
  midVivid: "#245840",
  trunkMuted: "#3b4038",
  trunkVivid: "#403529",
  groundTop: "#12241e",
  groundBottom: "#0c1915",
  pathEdge: "#3d3026",
  path: "#66503a",
  pathLight: "#806547",
  grass: "#1c3a2d",
  grassLight: "#3c6a4b",
  fern: "#0a1d15",
  fernLight: "#2d553a",
  sign: "#9a7850",
  signDark: "#4d3825",
  signLight: "#c6a16e",
  playerCoat: "#d96c4a",
  playerCoatDark: "#8e3f2d",
  playerPack: "#4d7a95",
  playerSkin: "#e8c39e",
  playerHair: "#35251f",
  playerBoot: "#29231f",
  lantern: "#f0c674",
  lanternGlow: "rgba(240,198,116,0.2)",
  fox: "#d87942",
  foxLight: "#f2b06b",
  foxDark: "#7d3e28",
  treeTrunk: "#4b3828",
  treeTrunkLight: "#765537",
  treeCanopy: "#1b3c2b",
  treeCanopyLight: "#2f5d40",
  outline: "rgba(7,12,14,0.72)",
  text: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  green: "#8fd3a3",
  accent: "#e07a5f",
  panel: "rgba(5,10,13,0.78)",
  panelEdge: "rgba(255,255,255,0.12)",
} as const;

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      2D 游戏没有深度缓冲。谁盖住谁，不取决于“谁在三维空间更近”，
      而取决于<strong>谁后被画到 Canvas 上</strong>。这一节把画面拆成远层、地面、
      可排序的世界实体与固定前景，再用脚点 Y 决定同一平面上的遮挡。
    </p>
    <p>
      拖动探险者，或调节“角色脚点”。把角色拖到路牌上方或下方，观察它何时应该被挡住；
      再切换到“固定顺序”，看看错误的数组顺序会怎样破坏画面。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 15 · 分层与脚点排序</span>
      <span class="demo-eyebrow">Canvas · painter's algorithm → y-sort</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      脚点是角色或道具与地面接触的点，通常取包围盒底边中心。脚点 y 越小，越靠画面上方，
      也就越远，应该先画；同一条地平线上的实体才用 Y 排序，天空、地面和前景不要混进来。
    </p>
  </div>

  <section class="lesson-section">
    <h2>绘制顺序就是深度</h2>
    <p>
      画家算法的规则很简单：后画的像素会覆盖先画的像素。所以先从天空与远山开始，
      再铺地面和小路，然后画同一行走平面上的角色与道具，最后叠加固定前景和 HUD。
      每一层内部可以有自己的排序规则，但层与层之间的顺序必须固定。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>顺序</th><th>层</th><th>本例内容</th><th>如何排序</th></tr>
        </thead>
        <tbody>
          <tr><td>01</td><td>天空与远山</td><td>夜空、月亮、山脊</td><td>固定，最远先画</td></tr>
          <tr><td>02</td><td>中景</td><td>远处的树、林线</td><td>固定，不参与角色排序</td></tr>
          <tr><td>03</td><td>地面</td><td>草地、小路、石块</td><td>固定，先铺底</td></tr>
          <tr><td>04</td><td>世界实体</td><td>玩家、狐狸、路牌、大树</td><td>按脚点 Y 升序</td></tr>
          <tr><td>05</td><td>前景</td><td>画面底部的蕨叶</td><td>固定，最后覆盖角色</td></tr>
          <tr><td>06</td><td>UI</td><td>标签、读数、HUD</td><td>固定，屏幕空间最后画</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">不要把所有对象塞进一个 Y 排序</p>
      <p>
        天空的 y 比地面小，但天空不应该因为 Y 排序而跑到角色前面。
        先按层分组，再只在“共享同一地面”的实体之间比较脚点 Y，才是最稳的结构。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>同一平面：先画脚点小的</h2>
    <p>
      角色越靠画面下方，脚点 y 越大，通常离镜头越近，应该越晚绘制。
      排序键不是精灵的中心，也不是头顶，而是脚底与地面的接触点；否则高个子精灵会
      在错误的位置遮住别人。
    </p>
    <div data-code-sort></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>对象</th><th>默认脚点 y</th><th>绘制顺序</th></tr>
        </thead>
        <tbody>
          <tr><td>狐狸</td><td>274</td><td>1 · 最远</td></tr>
          <tr><td>路牌</td><td>300</td><td>2</td></tr>
          <tr><td>玩家</td><td>326</td><td>3</td></tr>
          <tr><td>大树</td><td>342</td><td>4 · 最近</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      相同脚点 y 时保持输入顺序，避免角色与路牌在同一行时每帧互相闪烁。
      现代 JavaScript 的 <code>Array.prototype.sort</code> 是稳定的，但显式加上索引兜底
      更容易读，也不依赖运行时的细节。
    </p>
  </section>

  <section class="lesson-section">
    <h2>远层降噪：饱和度、细节与运动</h2>
    <p>
      原书把分层总结成一条视觉规则：越靠近镜头的物体，颜色越饱和、越暗、细节越多，
      也越允许出现动画；远景应该更低对比、更安静。否则背景会抢走玩家的注意力，
      让人分不清平台与装饰。
    </p>
    <div data-code-layers></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>距离</th><th>饱和度 / 对比</th><th>细节</th><th>运动</th></tr>
        </thead>
        <tbody>
          <tr><td>远山、林线</td><td>最低，偏灰蓝</td><td>只保留轮廓</td><td>静止</td></tr>
          <tr><td>中景树</td><td>中等</td><td>少量明暗</td><td>尽量少</td></tr>
          <tr><td>角色与前景</td><td>最高，最暗或最亮</td><td>轮廓、装备、光影</td><td>主要动作在这里</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">层次首先服务于可读性</p>
      <p>
        分层不是为了炫技，而是让玩家一眼分清哪里能走、哪里是障碍、哪里只是背景。
        当画面开始混乱时，先降低远景的饱和度和细节，再考虑增加更多特效。
      </p>
    </div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const sortCode = `// 世界实体共享一个行走平面
const ordered = [...entities].sort(
  (a, b) => a.layer - b.layer || a.footY - b.footY,
);

for (const entity of ordered) {
  drawEntity(entity); // 脚点小的先画，近的后画
}`;

const layerCode = `// 固定层：远 → 近
drawSky();
drawFarRidge();
drawGround();

// 只在同一平面内按脚点排序
const world = [...props, ...actors];
world.sort((a, b) => a.footY - b.footY);
for (const entity of world) drawEntity(entity);

// 固定前景与屏幕空间 UI
drawForeground();
drawHud();`;

const STARS: [number, number, number][] = [
  [34, 42, 1.2],
  [92, 74, 0.9],
  [138, 34, 1],
  [215, 62, 0.8],
  [284, 28, 1.3],
  [338, 82, 0.8],
  [402, 44, 1],
  [488, 30, 1.1],
  [536, 88, 0.7],
  [676, 46, 1],
  [650, 112, 0.8],
];

function drawSky(ctx: CanvasRenderingContext2D): void {
  const sky = ctx.createLinearGradient(0, 0, 0, 250);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.62, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, 250);

  ctx.fillStyle = COLORS.star;
  for (const [x, y, r] of STARS) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const glow = ctx.createRadialGradient(612, 66, 0, 612, 66, 88);
  glow.addColorStop(0, COLORS.moonGlow);
  glow.addColorStop(1, "rgba(240,198,116,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(612, 66, 88, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.moon;
  ctx.beginPath();
  ctx.arc(612, 66, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.arc(604, 59, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawFarRidge(ctx: CanvasRenderingContext2D, muted: boolean): void {
  const far = muted ? COLORS.farMuted : COLORS.farVivid;
  const near = muted ? COLORS.farDarkMuted : COLORS.farDarkVivid;

  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, 226);
  ctx.lineTo(74, 162);
  ctx.lineTo(128, 190);
  ctx.lineTo(212, 138);
  ctx.lineTo(290, 198);
  ctx.lineTo(356, 170);
  ctx.lineTo(434, 220);
  ctx.lineTo(520, 152);
  ctx.lineTo(610, 202);
  ctx.lineTo(676, 176);
  ctx.lineTo(720, 214);
  ctx.lineTo(720, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = near;
  ctx.beginPath();
  ctx.moveTo(0, 236);
  ctx.lineTo(92, 198);
  ctx.lineTo(166, 224);
  ctx.lineTo(256, 184);
  ctx.lineTo(354, 232);
  ctx.lineTo(448, 192);
  ctx.lineTo(548, 238);
  ctx.lineTo(642, 204);
  ctx.lineTo(720, 228);
  ctx.lineTo(720, 262);
  ctx.lineTo(0, 262);
  ctx.closePath();
  ctx.fill();

  // 远处的林线只留低对比轮廓
  ctx.fillStyle = near;
  for (let x = -12; x < WORLD_W + 24; x += 28) {
    const h = 16 + ((x * 7) % 17);
    ctx.beginPath();
    ctx.moveTo(x, 252);
    ctx.lineTo(x + 10, 252 - h);
    ctx.lineTo(x + 20, 252);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround(ctx: CanvasRenderingContext2D): void {
  const ground = ctx.createLinearGradient(0, 214, 0, WORLD_H);
  ground.addColorStop(0, COLORS.groundTop);
  ground.addColorStop(1, COLORS.groundBottom);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 214, WORLD_W, WORLD_H - 214);

  // 主路
  ctx.beginPath();
  ctx.moveTo(210, WORLD_H);
  ctx.bezierCurveTo(260, 350, 312, 282, 346, 218);
  ctx.lineTo(390, 218);
  ctx.bezierCurveTo(438, 294, 500, 354, 628, WORLD_H);
  ctx.closePath();
  ctx.fillStyle = COLORS.pathEdge;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(238, WORLD_H);
  ctx.bezierCurveTo(284, 352, 326, 290, 354, 222);
  ctx.lineTo(382, 222);
  ctx.bezierCurveTo(422, 292, 478, 352, 590, WORLD_H);
  ctx.closePath();
  ctx.fillStyle = COLORS.path;
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.09)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(300, WORLD_H - 8);
  ctx.bezierCurveTo(340, 354, 360, 300, 378, 244);
  ctx.stroke();

  // 路面碎石与草丛，越近越多细节
  const stones: [number, number, number][] = [
    [316, 366, 3],
    [354, 334, 2],
    [392, 302, 2],
    [420, 362, 3],
    [456, 326, 2],
    [498, 374, 3],
    [366, 282, 2],
    [286, 386, 2],
  ];
  ctx.fillStyle = "rgba(255,255,255,0.09)";
  for (const [x, y, r] of stones) {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = COLORS.grass;
  ctx.lineWidth = 2;
  for (let i = 0; i < 52; i += 1) {
    const x = (i * 137 + 41) % WORLD_W;
    const y = 250 + ((i * 89) % 145);
    if (x > 220 && x < 620 && y > 300) continue;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 6);
    ctx.moveTo(x + 2, y);
    ctx.lineTo(x + 5, y - 5);
    ctx.stroke();
  }

  // 前景地面高光，帮助建立近处层次
  ctx.strokeStyle = COLORS.grassLight;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 18; i += 1) {
    const x = 12 + ((i * 113) % 680);
    const y = 370 + ((i * 47) % 30);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y - 10);
    ctx.stroke();
  }
}

function drawMidTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale: number,
  muted: boolean,
): void {
  const trunk = muted ? COLORS.trunkMuted : COLORS.trunkVivid;
  const canopy = muted ? COLORS.midMuted : COLORS.midVivid;

  ctx.fillStyle = trunk;
  ctx.fillRect(x - 4 * scale, baseY - 62 * scale, 8 * scale, 62 * scale);
  ctx.fillStyle = canopy;
  for (const [dx, dy, r] of [
    [-20, -67, 28],
    [0, -84, 33],
    [22, -64, 25],
    [2, -56, 27],
  ]) {
    ctx.beginPath();
    ctx.arc(x + dx * scale, baseY + dy * scale, r * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath();
  ctx.arc(x - 10 * scale, baseY - 80 * scale, 13 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackground(ctx: CanvasRenderingContext2D, muted: boolean): void {
  drawSky(ctx);
  drawFarRidge(ctx, muted);
  drawGround(ctx);
  drawMidTree(ctx, 64, 300, 1.2, muted);
  drawMidTree(ctx, 160, 274, 0.86, muted);
  drawMidTree(ctx, 606, 294, 1.1, muted);
  drawMidTree(ctx, 688, 262, 0.78, muted);
}

function drawPlayer(ctx: CanvasRenderingContext2D, entity: Entity): void {
  const { x, footY } = entity;
  ctx.save();
  ctx.translate(x, footY);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 靴子与裤腿
  ctx.fillStyle = COLORS.playerBoot;
  ctx.fillRect(-11, -17, 8, 17);
  ctx.fillRect(4, -17, 8, 17);
  ctx.fillStyle = COLORS.playerCoatDark;
  ctx.fillRect(-10, -31, 8, 15);
  ctx.fillRect(3, -31, 8, 15);

  // 背包在身体后方
  ctx.fillStyle = COLORS.playerPack;
  roundRectPath(ctx, -18, -44, 10, 21, 3);
  ctx.fill();
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 外套
  ctx.fillStyle = COLORS.playerCoat;
  roundRectPath(ctx, -14, -46, 28, 31, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.playerCoatDark;
  ctx.fillRect(-2, -45, 4, 21);
  ctx.fillStyle = COLORS.playerSkin;
  ctx.fillRect(-10, -43, 6, 6);

  // 头与帽子
  ctx.fillStyle = COLORS.playerSkin;
  ctx.beginPath();
  ctx.arc(0, -55, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.playerHair;
  ctx.beginPath();
  ctx.arc(0, -59, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-11, -60, 22, 3);
  ctx.fillStyle = COLORS.playerCoatDark;
  ctx.fillRect(-12, -60, 24, 3);

  // 朝右看的眼睛
  ctx.fillStyle = COLORS.outline;
  ctx.beginPath();
  ctx.arc(4, -54, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // 提灯与暖光
  const glow = ctx.createRadialGradient(20, -28, 0, 20, -28, 22);
  glow.addColorStop(0, COLORS.lanternGlow);
  glow.addColorStop(1, "rgba(240,198,116,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(20, -28, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.playerCoatDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, -38);
  ctx.lineTo(20, -32);
  ctx.stroke();
  ctx.fillStyle = COLORS.lantern;
  ctx.fillRect(16, -32, 8, 9);
  ctx.strokeStyle = COLORS.outline;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(16, -32, 8, 9);

  ctx.restore();
}

function drawFox(
  ctx: CanvasRenderingContext2D,
  entity: Entity,
  time: number,
): void {
  const { x, footY } = entity;
  const bob = Math.sin(time * 3.2) * 1.5;
  ctx.save();
  ctx.translate(x, footY);

  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 尾巴在身体后方
  ctx.strokeStyle = COLORS.foxDark;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-11, -16 + bob);
  ctx.quadraticCurveTo(-34, -24 + bob, -27, -38 + bob);
  ctx.stroke();
  ctx.strokeStyle = COLORS.foxLight;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-27, -38 + bob);
  ctx.lineTo(-30, -43 + bob);
  ctx.stroke();

  // 腿
  ctx.strokeStyle = COLORS.foxDark;
  ctx.lineWidth = 4;
  for (const legX of [-9, 2, 11]) {
    ctx.beginPath();
    ctx.moveTo(legX, -10 + bob);
    ctx.lineTo(legX - 1, -1 + bob);
    ctx.stroke();
  }

  // 身体与头
  ctx.fillStyle = COLORS.fox;
  ctx.beginPath();
  ctx.ellipse(-2, -17 + bob, 17, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(13, -27 + bob, 10, 0, Math.PI * 2);
  ctx.fill();

  // 耳朵与口鼻
  ctx.fillStyle = COLORS.foxDark;
  ctx.beginPath();
  ctx.moveTo(6, -33 + bob);
  ctx.lineTo(9, -43 + bob);
  ctx.lineTo(15, -34 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -33 + bob);
  ctx.lineTo(22, -40 + bob);
  ctx.lineTo(24, -31 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.foxLight;
  ctx.beginPath();
  ctx.moveTo(18, -25 + bob);
  ctx.lineTo(27, -23 + bob);
  ctx.lineTo(20, -20 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.outline;
  ctx.beginPath();
  ctx.arc(17, -29 + bob, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSign(ctx: CanvasRenderingContext2D, entity: Entity): void {
  const { x, footY } = entity;
  ctx.save();
  ctx.translate(x, footY);

  ctx.fillStyle = "rgba(0,0,0,0.24)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.signDark;
  ctx.fillRect(-4, -64, 8, 64);
  ctx.fillStyle = COLORS.sign;
  ctx.fillRect(-2, -64, 4, 62);

  ctx.fillStyle = COLORS.signDark;
  roundRectPath(ctx, -32, -82, 64, 24, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.sign;
  roundRectPath(ctx, -29, -79, 58, 18, 3);
  ctx.fill();
  ctx.fillStyle = COLORS.signLight;
  ctx.beginPath();
  ctx.moveTo(3, -75);
  ctx.lineTo(17, -70);
  ctx.lineTo(3, -65);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.signDark;
  ctx.fillRect(-21, -72, 20, 2);
  ctx.fillRect(-21, -67, 16, 2);
  ctx.fillRect(-32, -82, 64, 3);

  ctx.restore();
}

function drawTree(ctx: CanvasRenderingContext2D, entity: Entity): void {
  const { x, footY } = entity;
  ctx.save();
  ctx.translate(x, footY);

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 38, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // 树干与根部
  ctx.fillStyle = COLORS.treeTrunk;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(-8, -103);
  ctx.lineTo(8, -103);
  ctx.lineTo(13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.treeTrunkLight;
  ctx.fillRect(-3, -97, 4, 88);
  ctx.fillStyle = COLORS.treeTrunk;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-32, -5);
  ctx.lineTo(-10, -12);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(30, -8);
  ctx.lineTo(10, -12);
  ctx.fill();

  // 树冠
  ctx.fillStyle = COLORS.treeCanopy;
  for (const [dx, dy, r] of [
    [-35, -118, 38],
    [-6, -148, 46],
    [35, -130, 40],
    [42, -100, 31],
    [-32, -93, 30],
    [4, -113, 36],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.treeCanopyLight;
  for (const [dx, dy, r] of [
    [-20, -142, 12],
    [14, -154, 16],
    [30, -117, 10],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEntity(
  ctx: CanvasRenderingContext2D,
  entity: Entity,
  time: number,
): void {
  if (entity.id === "player") drawPlayer(ctx, entity);
  else if (entity.id === "fox") drawFox(ctx, entity, time);
  else if (entity.id === "sign") drawSign(ctx, entity);
  else drawTree(ctx, entity);
}

function drawForeground(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.fillStyle = COLORS.fern;
  ctx.strokeStyle = COLORS.fern;
  ctx.lineCap = "round";

  // 左右两侧的前景蕨叶，固定覆盖世界实体
  for (const side of [-1, 1]) {
    const baseX = side < 0 ? 34 : 686;
    for (let i = 0; i < 7; i += 1) {
      const offsetX = side * (i * 9 + 4);
      const height = 38 + i * 8;
      ctx.lineWidth = 8 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(baseX, WORLD_H + 2);
      ctx.quadraticCurveTo(
        baseX + offsetX,
        WORLD_H - height * 0.55,
        baseX + offsetX * 1.5,
        WORLD_H - height,
      );
      ctx.stroke();
    }
  }

  ctx.strokeStyle = COLORS.fernLight;
  ctx.lineWidth = 1.5;
  for (const x of [36, 62, 656, 682]) {
    ctx.beginPath();
    ctx.moveTo(x, WORLD_H);
    ctx.lineTo(x + 4, WORLD_H - 28);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFootBadges(
  ctx: CanvasRenderingContext2D,
  ordered: Entity[],
): void {
  ordered.forEach((entity, index) => {
    ctx.save();
    ctx.strokeStyle = "rgba(240,198,116,0.36)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(entity.x - 8, entity.footY + 0.5);
    ctx.lineTo(entity.x + 8, entity.footY + 0.5);
    ctx.stroke();

    const bx = entity.x + (entity.id === "sign" ? -33 : 17);
    const by = entity.footY - 7;
    ctx.fillStyle = "rgba(5,10,13,0.82)";
    roundRectPath(ctx, bx, by, 16, 16, 4);
    ctx.fill();
    ctx.strokeStyle = "rgba(240,198,116,0.42)";
    ctx.stroke();
    drawLabel(ctx, String(index + 1), bx + 8, by + 9, {
      color: COLORS.gold,
      font: "9px ui-monospace, Consolas, monospace",
      align: "center",
      baseline: "middle",
    });
    ctx.restore();
  });
}

function drawLayerPanel(
  ctx: CanvasRenderingContext2D,
  mode: SortMode,
  muted: boolean,
): void {
  const x = 14;
  const y = 14;
  const width = 198;
  const height = 137;
  ctx.save();
  ctx.fillStyle = COLORS.panel;
  roundRectPath(ctx, x, y, width, height, 7);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  drawLabel(ctx, "DRAW ORDER · FAR → NEAR", x + 12, y + 18, {
    color: COLORS.muted,
    font: "9px ui-monospace, Consolas, monospace",
  });

  const rows: [string, string, string][] = [
    ["01", "SKY", COLORS.skyBottom],
    ["02", "FAR RIDGE", muted ? COLORS.farMuted : COLORS.farVivid],
    ["03", "MID TREES", muted ? COLORS.midMuted : COLORS.midVivid],
    ["04", "GROUND", COLORS.path],
    ["05", mode === "foot" ? "WORLD · Y-SORT" : "WORLD · FIXED", mode === "foot" ? COLORS.gold : COLORS.accent],
    ["06", "FOREGROUND", COLORS.fernLight],
    ["07", "UI", COLORS.text],
  ];

  rows.forEach(([num, label, color], index) => {
    const rowY = y + 31 + index * 14;
    drawLabel(ctx, num, x + 12, rowY, {
      color: COLORS.dim,
      font: "9px ui-monospace, Consolas, monospace",
      baseline: "middle",
    });
    ctx.fillStyle = color;
    ctx.fillRect(x + 31, rowY - 3, 5, 5);
    drawLabel(ctx, label, x + 43, rowY, {
      color: index === 4 ? color : COLORS.text,
      font: "9px ui-monospace, Consolas, monospace",
      baseline: "middle",
    });
  });
  ctx.restore();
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
  const padX = 8;
  const height = 20;
  const width = Math.ceil(ctx.measureText(text).width) + padX * 2;
  const left = align === "right" ? x - width : x;
  ctx.fillStyle = "rgba(5,10,13,0.8)";
  roundRectPath(ctx, left, y, width, height, 5);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawLabel(ctx, text, left + padX, y + height / 2 + 0.5, {
    color,
    font,
    baseline: "middle",
  });
  ctx.restore();
}

export const layeringChapter: Chapter = {
  slug: "layering",
  number: "15",
  navTitle: "分层与排序",
  title: "分层与脚点排序：谁应该盖住谁",
  subtitle:
    "先画远层与地面，再按脚点 Y 排列同一平面上的角色和道具。",
  kicker: "第 15 章 · 层次与渲染",
  summary:
    "拖动探险者穿过路牌与大树，切换 Y 排序与远景降饱和，观察 2D 绘制顺序如何决定遮挡。",
  source: {
    path: "chapters/005_Assets/001_Making_Assets/002_Graphics/007_Layering.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/005_Assets/001_Making_Assets/002_Graphics/007_Layering.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.setAttribute("aria-label", "森林分层与脚点排序演示，可拖动探险者");

    const player: Entity = {
      id: "player",
      label: "你",
      x: PLAYER_START.x,
      footY: PLAYER_START.footY,
      layer: 1,
    };
    const fox: Entity = {
      id: "fox",
      label: "狐",
      x: 352,
      footY: 274,
      layer: 1,
    };
    const sign: Entity = {
      id: "sign",
      label: "牌",
      x: 320,
      footY: 300,
      layer: 1,
    };
    const tree: Entity = {
      id: "tree",
      label: "树",
      x: 530,
      footY: 342,
      layer: 1,
    };
    const entities: Entity[] = [player, fox, sign, tree];

    let mode: SortMode = "foot";
    let muted = true;
    let sceneTime = 0;
    let dragging = false;
    let view = { scale: 1, x: 0, y: 0 };
    let currentOrder: Entity[] = entities;

    const modeControl = segmentedControl<SortMode>(
      "遮挡顺序",
      [
        { value: "foot", label: "脚点 Y" },
        { value: "fixed", label: "固定顺序" },
      ],
      (value) => {
        mode = value;
        drawFrame();
      },
    );

    const mutedControl = toggleControl("远景去饱和", true);
    mutedControl.input.addEventListener("change", () => {
      muted = mutedControl.input.checked;
      drawFrame();
    });

    const footLabel = (value: number) => `y ${Math.round(value)}`;
    const footControl = rangeControl({
      label: "角色脚点",
      min: FOOT_MIN,
      max: FOOT_MAX,
      step: 1,
      value: PLAYER_START.footY,
      format: footLabel,
    });

    const resetButton = button("复位角色");

    const syncFootControl = () => {
      const value = Math.round(player.footY);
      footControl.input.value = String(value);
      footControl.output.textContent = footLabel(value);
    };

    footControl.input.addEventListener("input", () => {
      player.footY = Number(footControl.input.value);
      drawFrame();
    });

    resetButton.addEventListener("click", () => {
      player.x = PLAYER_START.x;
      player.footY = PLAYER_START.footY;
      syncFootControl();
      drawFrame();
    });

    controlsHost.append(
      el("div", { class: "control-full" }, modeControl),
      mutedControl.root,
      footControl.root,
      resetButton,
    );

    const footReadout = readout("角色脚点");
    const modeReadout = readout("遮挡顺序");
    const orderReadout = readout("绘制顺序");
    const mutedReadout = readout("远景");
    orderReadout.value.classList.add("is-compact");
    readoutsHost.append(
      footReadout.root,
      modeReadout.root,
      orderReadout.root,
      mutedReadout.root,
    );

    function updateReadouts(ordered: Entity[]): void {
      footReadout.value.textContent = `${Math.round(player.footY)} px`;
      modeReadout.value.textContent = mode === "foot" ? "FOOT Y" : "FIXED";
      modeReadout.value.classList.toggle("is-ok", mode === "foot");
      orderReadout.value.textContent = ordered.map((entity) => entity.label).join("→");
      mutedReadout.value.textContent = muted ? "ON" : "OFF";
    }

    function toWorld(event: PointerEvent): { x: number; y: number } {
      const point = pointerToStage(stage, event);
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    function hitPlayer(point: { x: number; y: number }): boolean {
      return (
        point.x >= player.x - 22 &&
        point.x <= player.x + 22 &&
        point.y >= player.footY - 64 &&
        point.y <= player.footY + 10
      );
    }

    function onPointerDown(event: PointerEvent): void {
      if (!hitPlayer(toWorld(event))) return;
      dragging = true;
      stage.canvas.style.cursor = "grabbing";
      event.preventDefault();
    }

    function onPointerMove(event: PointerEvent): void {
      const point = toWorld(event);
      if (!dragging) {
        const over = event.target === stage.canvas && hitPlayer(point);
        stage.canvas.style.cursor = over ? "grab" : "default";
        return;
      }

      player.x = Math.max(76, Math.min(646, point.x));
      player.footY = Math.max(FOOT_MIN, Math.min(FOOT_MAX, point.y));
      syncFootControl();
      drawFrame();
      event.preventDefault();
    }

    function onPointerUp(): void {
      if (!dragging) return;
      dragging = false;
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

    function drawFrame(): void {
      fox.x = 352 + Math.sin(sceneTime * 0.65) * 34;
      currentOrder = mode === "foot" ? sortForDrawing(entities) : entities;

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

      drawBackground(ctx, muted);
      for (const entity of currentOrder) {
        drawEntity(ctx, entity, sceneTime);
      }
      drawForeground(ctx);
      drawFootBadges(ctx, currentOrder);

      ctx.restore();

      drawLayerPanel(ctx, mode, muted);
      drawTag(
        ctx,
        mode === "foot" ? "Y-SORT · FOOT Y" : "FIXED ORDER",
        stage.width - 12,
        12,
        "right",
        mode === "foot" ? COLORS.green : COLORS.accent,
      );
      drawTag(
        ctx,
        muted ? "FAR · MUTED" : "FAR · RAW",
        stage.width - 12,
        38,
        "right",
        COLORS.muted,
      );
      drawTag(ctx, "DRAG EXPLORER", 12, stage.height - 32, "left", COLORS.muted);
      drawTag(
        ctx,
        `FOOT Y ${Math.round(player.footY)}`,
        stage.width - 12,
        stage.height - 32,
        "right",
        COLORS.gold,
      );

      updateReadouts(currentOrder);
    }

    const sortCodeHost = root.querySelector<HTMLElement>("[data-code-sort]");
    if (sortCodeHost) sortCodeHost.append(codeBlock("foot-y-sort.ts", sortCode));
    const layersCodeHost = root.querySelector<HTMLElement>("[data-code-layers]");
    if (layersCodeHost) layersCodeHost.append(codeBlock("layer-stack.ts", layerCode));

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "玩家脚点 y=320，路牌的脚点 y=300。按脚点 Y 排序，应该先画谁？",
          options: [
            { text: "先画玩家，因为玩家更重要" },
            { text: "先画玩家，因为 y 更大" },
            { text: "先画路牌，因为 y 更小", correct: true },
            { text: "同时画，Canvas 会自动决定" },
          ],
          hint:
            "脚点 y 越小，越靠画面上方，通常也越远；先画远的，近的才有机会盖住它。",
          explanation:
            "路牌的脚点 y=300，比玩家的 320 更远，所以先画路牌，再画玩家。玩家脚点更大、离镜头更近，重叠部分会盖住路牌；这与对象是否重要无关。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "procedural", number: "16", navTitle: "程序化生成" }),
      );
    }

    drawFrame();
    const stopLoop = startLoop((dt) => {
      sceneTime += dt;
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
