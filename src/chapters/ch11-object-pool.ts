/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 11 章：对象池。把子弹预分配在池里，发射时借出、离场时归还，
 * 对比“每次新建”与“固定容量复用”两种对象生命周期。
 */
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { ObjectPool } from "../core/pool";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";
import type { Vec2 } from "../core/vec2";

const WORLD_W = 720;
const WORLD_H = 540;
const PLAYER_X = WORLD_W / 2;
const PLAYER_Y = 498;
const BULLET_SPEED = 430;
const BULLET_RADIUS = 3.2;
const TARGET_COUNT = 4;
const DEFAULT_CAPACITY = 180;
const MIN_CAPACITY = 60;
const MAX_CAPACITY = 240;
const DEFAULT_RATE = 80;
const MIN_RATE = 0;
const MAX_RATE = 180;

const COLORS = {
  bg: "#080c11",
  floor: "#0b1118",
  grid: "rgba(255,255,255,0.035)",
  aim: "rgba(240,198,116,0.34)",
  player: "#f0c674",
  playerEdge: "#ffe3a3",
  bullet: "#8fd3ff",
  bulletEdge: "#e2f5ff",
  target: "#ef8a76",
  targetEdge: "#ffb39f",
  targetCore: "#f0c674",
  panel: "rgba(8,12,17,0.86)",
  panelEdge: "rgba(255,255,255,0.12)",
  slotFree: "rgba(255,255,255,0.07)",
  slotActive: "#f0c674",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
  gold: "#f0c674",
  green: "#8fd3a3",
  alert: "#ef8a76",
} as const;

type Mode = "pool" | "naive";

interface Bullet {
  /** 池里的槽位编号；每次新建模式下为 -1。 */
  slot: number;
  /** 这个对象被借用过多少次。大于 1 就是复用。 */
  uses: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface Target {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  flash: number;
}

interface ExperimentStats {
  capacity: number;
  active: number;
  free: number;
  created: number;
  acquired: number;
  reused: number;
  dropped: number;
  hits: number;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      第 10 章用宽阶段减少了碰撞检查，但弹幕里的每一发子弹仍然可能是一次
      <code>new Bullet()</code>。发射、飞出边界、再发射，对象不断被创建又丢弃。
      这一节换成<strong>对象池</strong>：开始前先把固定数量的子弹造好，
      发射时<strong>借出</strong>，离场时<strong>归还</strong>，运行时只移动已有引用。
    </p>
    <p>
      鼠标移动准星，炮台会自动向准星方向射击。打开对象池，观察“创建对象”停在池容量，
      而“复用对象”持续增长；关闭它，“创建对象”会随着每一发子弹上涨。
      把池容量调小或射速拉高，就能看到池满时<strong>丢弃发射</strong>的代价。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 11 · 对象池与弹幕</span>
      <span class="demo-eyebrow">Canvas · preallocate → acquire → release</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      金色槽位是当前借出的对象，暗色槽位空闲。子弹击中漂移靶机或飞出边界后会归还到池里；
      池满时 <code>acquire()</code> 返回 <code>null</code>，这次发射就被丢弃。
      把池容量降到 ${MIN_CAPACITY}，或把射速拉到 ${MAX_RATE}/s，观察“丢弃发射”如何变化。
    </p>
  </div>

  <section class="lesson-section">
    <h2>把创建成本移到开始之前</h2>
    <p>
      对象池的核心不是“少写几行代码”，而是把对象的<strong>生命周期</strong>变成可预测的循环：
      预分配 → 借出 → 使用 → 归还 → 再借出。原书在优化一章里把它称为
      <strong>resource pool</strong>，并特别指出：真正昂贵的不是“有一个对象”，
      而是反复的实例化与销毁。
    </p>
    <div data-code-pool></div>
    <p>
      预分配让运行时不再为每一发子弹申请新对象。代价是池一开始就占用固定内存，
      而且容量有上限；这也是为什么加载画面适合做预分配——它允许短暂等待，
      而游戏进行中的每一帧都希望稳定。
    </p>
  </section>

  <section class="lesson-section">
    <h2>借出与归还要成对出现</h2>
    <p>
      一个可靠的对象池只需要守住两条规则：活跃对象和空闲对象加起来始终等于容量；
      同一个对象不能同时出现在两边。因此归还必须是幂等的——重复归还一个已经回收的对象，
      应该被拒绝，而不是把同一个引用塞进空闲栈两次。
    </p>
    <div data-code-release></div>
    <p>
      弹幕里最常见的泄漏不是“忘记销毁”，而是<strong>忘记归还</strong>：
      子弹飞出屏幕后仍在活跃集合里，池很快被耗尽，后面的发射全部失败。
      所以在同一个更新循环里，移动、命中、越界和回收要放在一起考虑。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>时机</th><th>每次新建</th><th>对象池</th></tr>
        </thead>
        <tbody>
          <tr><td>发射</td><td><code>new Bullet()</code>，分配新对象</td><td><code>acquire()</code> 取空闲对象并重置字段</td></tr>
          <tr><td>离场或命中</td><td>丢掉引用，等待垃圾回收</td><td><code>release()</code> 放回空闲栈</td></tr>
          <tr><td>对象上限</td><td>没有固定上限</td><td>固定容量；池空时由调用方决定丢弃或扩容</td></tr>
          <tr><td>成本位置</td><td>分散在每一发子弹</td><td>集中在重置或加载阶段</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="lesson-section">
    <h2>对象池不是免费的</h2>
    <p>
      对象池用<strong>内存</strong>换<strong>分配次数</strong>。对象很少、生命周期很长，
      或者现代 JavaScript 引擎已经能把少量分配处理得很好时，直接创建往往更简单。
      原书也提醒：在内存紧张而 CPU 充足的平台上，盲目使用资源池可能反而更糟。
      先测量，再决定是否把复杂度带进来。
    </p>
    <p>
      另外，对象池和宽阶段解决的是不同问题：宽阶段减少<strong>每帧要检查多少对</strong>，
      对象池减少<strong>对象创建与回收的频率</strong>。子弹变多时，两者可以同时使用；
      但不要因为引入了池，就以为碰撞检查也会自动变少。
    </p>
    <div class="callout">
      <p class="callout-title">池满不是错误，是一个需要设计的边界</p>
      <p>
        演示里池满时丢弃这次发射，保证帧时间稳定。也可以选择扩容、让旧子弹提前回收，
        或者降低射速。重要的不是选哪一种，而是明确“容量满了以后游戏该怎么表现”，
        并让这个行为可观察、可测试。
      </p>
    </div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const poolCode = `const pool = new ObjectPool<Bullet>({
  capacity: 180,
  create: (slot) => ({ slot, uses: 0, x: 0, y: 0, vx: 0, vy: 0 }),
});

function fire(from: Vec2, angle: number): boolean {
  const bullet = pool.acquire();
  if (!bullet) return false; // 池空：这次发射被丢弃

  bullet.x = from.x;
  bullet.y = from.y;
  bullet.vx = Math.cos(angle) * BULLET_SPEED;
  bullet.vy = Math.sin(angle) * BULLET_SPEED;
  return true;
}`;

const releaseCode = `for (const bullet of pool.activeItems) {
  bullet.x += bullet.vx * dt;
  bullet.y += bullet.vy * dt;

  if (hitsTarget(bullet) || offscreen(bullet)) {
    expired.push(bullet);
  }
}

// 先结束遍历，再统一归还，避免修改正在遍历的集合
for (const bullet of expired) {
  pool.release(bullet);
}`;

const quizCorrect = "开始前的预分配与加载阶段";

function formatCount(value: number): string {
  return value.toLocaleString("zh-CN");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function createBullet(slot: number): Bullet {
  return {
    slot,
    uses: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: BULLET_RADIUS,
  };
}

export const objectPoolChapter: Chapter = {
  slug: "object-pool",
  number: "11",
  navTitle: "对象池",
  title: "对象池：复用子弹，而不是反复创建",
  subtitle:
    "预分配固定数量的对象，在借出与归还之间循环；观察创建次数、池容量与耗尽时的取舍。",
  kicker: "第 11 章 · 性能与资源",
  summary:
    "鼠标瞄准、自动发射弹幕，对比每次新建与对象池的创建、复用和丢弃次数。",
  source: {
    path: "chapters/007_Refining/004_Optimization_Profiling/003_Optimizing.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/004_Optimization_Profiling/003_Optimizing.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });

    let mode: Mode = "pool";
    let capacity = DEFAULT_CAPACITY;
    let fireRate = DEFAULT_RATE;
    let pool: ObjectPool<Bullet> | null = null;
    let naiveBullets: Bullet[] = [];
    let naiveCreated = 0;
    let fireCarry = 0;
    let aimAngle = -Math.PI / 2;
    let targets: Target[] = [];
    let hits = 0;
    let reused = 0;
    let dropped = 0;

    const aim: Vec2 = { x: PLAYER_X, y: 120 };
    const expired: Bullet[] = [];
    const stats: ExperimentStats = {
      capacity,
      active: 0,
      free: 0,
      created: 0,
      acquired: 0,
      reused: 0,
      dropped: 0,
      hits: 0,
    };

    function randomBetween(min: number, max: number): number {
      return min + Math.random() * (max - min);
    }

    function resetTargets(): void {
      targets = [];
      for (let index = 0; index < TARGET_COUNT; index += 1) {
        const nearCenter = index === 0;
        targets.push({
          x: nearCenter
            ? PLAYER_X + randomBetween(-18, 18)
            : randomBetween(80, WORLD_W - 80),
          y: nearCenter ? 210 : randomBetween(90, 320),
          vx: randomBetween(30, 65) * (Math.random() < 0.5 ? -1 : 1),
          vy: randomBetween(18, 42) * (Math.random() < 0.5 ? -1 : 1),
          radius: randomBetween(16, 23),
          flash: 0,
        });
      }
    }

    function updateStats(): void {
      if (pool) {
        const poolStats = pool.stats;
        stats.capacity = poolStats.capacity;
        stats.active = poolStats.active;
        stats.free = poolStats.free;
        stats.created = poolStats.created;
        stats.acquired = poolStats.acquired;
      } else {
        stats.capacity = 0;
        stats.active = naiveBullets.length;
        stats.free = 0;
        stats.created = naiveCreated;
        stats.acquired = naiveCreated;
      }
      stats.reused = reused;
      stats.dropped = dropped;
      stats.hits = hits;
    }

    function resetSimulation(): void {
      pool =
        mode === "pool"
          ? new ObjectPool<Bullet>({
              capacity,
              create: createBullet,
            })
          : null;
      naiveBullets = [];
      naiveCreated = 0;
      fireCarry = 0;
      reused = 0;
      dropped = 0;
      hits = 0;
      resetTargets();
      updateStats();
      drawFrame();
      updateReadouts();
    }

    function acquireBullet(): Bullet | null {
      if (pool) {
        const bullet = pool.acquire();
        if (!bullet) {
          dropped += 1;
          return null;
        }
        if (bullet.uses > 0) reused += 1;
        bullet.uses += 1;
        return bullet;
      }

      const bullet = createBullet(-1);
      bullet.uses = 1;
      naiveBullets.push(bullet);
      naiveCreated += 1;
      return bullet;
    }

    function fireBullet(): void {
      const bullet = acquireBullet();
      if (!bullet) return;

      const cos = Math.cos(aimAngle);
      const sin = Math.sin(aimAngle);
      bullet.x = PLAYER_X + cos * 24;
      bullet.y = PLAYER_Y + sin * 24;
      bullet.vx = cos * BULLET_SPEED;
      bullet.vy = sin * BULLET_SPEED;
    }

    function recycleBullet(bullet: Bullet): void {
      if (pool) {
        pool.release(bullet);
        return;
      }
      const index = naiveBullets.indexOf(bullet);
      if (index >= 0) naiveBullets.splice(index, 1);
    }

    function updateTargets(dt: number): void {
      for (const target of targets) {
        target.x += target.vx * dt;
        target.y += target.vy * dt;
        target.flash = Math.max(0, target.flash - dt);

        if (target.x < 70) {
          target.x = 70;
          target.vx = Math.abs(target.vx);
        } else if (target.x > WORLD_W - 70) {
          target.x = WORLD_W - 70;
          target.vx = -Math.abs(target.vx);
        }
        if (target.y < 80) {
          target.y = 80;
          target.vy = Math.abs(target.vy);
        } else if (target.y > 330) {
          target.y = 330;
          target.vy = -Math.abs(target.vy);
        }
      }
    }

    function updateBullets(dt: number): void {
      expired.length = 0;
      const bullets = pool ? pool.activeItems : naiveBullets;

      for (const bullet of bullets) {
        bullet.x += bullet.vx * dt;
        bullet.y += bullet.vy * dt;

        if (
          bullet.x < -20 ||
          bullet.x > WORLD_W + 20 ||
          bullet.y < -20 ||
          bullet.y > WORLD_H + 20
        ) {
          expired.push(bullet);
          continue;
        }

        for (const target of targets) {
          const dx = bullet.x - target.x;
          const dy = bullet.y - target.y;
          const reach = bullet.radius + target.radius;
          if (dx * dx + dy * dy > reach * reach) continue;

          target.flash = 0.22;
          target.vx *= -1;
          target.vy *= -1;
          hits += 1;
          expired.push(bullet);
          break;
        }
      }

      for (const bullet of expired) recycleBullet(bullet);
    }

    function update(dt: number): void {
      updateTargets(dt);

      fireCarry += fireRate * dt;
      const shots = Math.floor(fireCarry);
      fireCarry -= shots;
      for (let shot = 0; shot < shots; shot += 1) fireBullet();

      updateBullets(dt);
      updateStats();
    }

    function panelWidthFor(width: number): number {
      return Math.min(280, Math.max(190, Math.round(width * 0.31)));
    }

    function drawTargets(ctx: CanvasRenderingContext2D): void {
      for (const target of targets) {
        ctx.save();
        ctx.fillStyle = "rgba(239,138,118,0.12)";
        ctx.strokeStyle = COLORS.targetEdge;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (target.flash > 0) {
          ctx.strokeStyle = COLORS.gold;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(
            target.x,
            target.y,
            target.radius + 5 + target.flash * 18,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }

        ctx.fillStyle = COLORS.targetCore;
        ctx.beginPath();
        ctx.arc(target.x, target.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawBullets(ctx: CanvasRenderingContext2D): void {
      const bullets = pool ? pool.activeItems : naiveBullets;
      ctx.save();
      ctx.strokeStyle = COLORS.bullet;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const bullet of bullets) {
        ctx.moveTo(bullet.x, bullet.y);
        ctx.lineTo(bullet.x - bullet.vx * 0.028, bullet.y - bullet.vy * 0.028);
      }
      ctx.stroke();

      ctx.fillStyle = COLORS.bulletEdge;
      ctx.beginPath();
      for (const bullet of bullets) {
        ctx.moveTo(bullet.x + bullet.radius, bullet.y);
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
      const cos = Math.cos(aimAngle);
      const sin = Math.sin(aimAngle);

      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = COLORS.aim;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PLAYER_X + cos * 24, PLAYER_Y + sin * 24);
      ctx.lineTo(aim.x, aim.y);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(PLAYER_X, PLAYER_Y);
      ctx.rotate(aimAngle);
      ctx.fillStyle = COLORS.player;
      ctx.fillRect(0, -4, 28, 8);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = COLORS.player;
      ctx.strokeStyle = COLORS.playerEdge;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(PLAYER_X, PLAYER_Y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = COLORS.playerEdge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(aim.x, aim.y, 9, 0, Math.PI * 2);
      ctx.moveTo(aim.x - 15, aim.y);
      ctx.lineTo(aim.x - 5, aim.y);
      ctx.moveTo(aim.x + 5, aim.y);
      ctx.lineTo(aim.x + 15, aim.y);
      ctx.moveTo(aim.x, aim.y - 15);
      ctx.lineTo(aim.x, aim.y - 5);
      ctx.moveTo(aim.x, aim.y + 5);
      ctx.lineTo(aim.x, aim.y + 15);
      ctx.stroke();
      ctx.restore();
    }

    function drawHud(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      frameStats: ExperimentStats,
    ): void {
      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x + 8, y + 8, 230, 54, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x + 8, y + 8, 230, 54, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, mode === "pool" ? "OBJECT POOL" : "NEW EVERY SHOT", x + 20, y + 26, {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        `${frameStats.active} active · ${formatCount(frameStats.reused)} reused`,
        x + 20,
        y + 43,
        {
          color: COLORS.muted,
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        mode === "pool"
          ? `capacity ${frameStats.capacity} · dropped ${frameStats.dropped}`
          : `created ${formatCount(frameStats.created)} · unbounded`,
        x + 20,
        y + 57,
        {
          color: COLORS.dim,
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawSlots(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
    ): void {
      const columns = 24;
      const rows = Math.ceil(capacity / columns);
      const gap = 2;
      const cellW = (width - gap * (columns - 1)) / columns;
      const cellH = Math.min(7.5, (height - gap * (rows - 1)) / rows);
      const gridHeight = cellH * rows + gap * (rows - 1);
      const top = y + Math.max(0, (height - gridHeight) / 2);

      if (!pool) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = COLORS.panelEdge;
        ctx.lineWidth = 1;
        roundRectPath(ctx, x, y, width, height, 6);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COLORS.muted;
        ctx.font = "bold 10px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("NO FREE LIST", x + width / 2, y + height / 2 - 7);
        ctx.fillStyle = COLORS.dim;
        ctx.font = "8px ui-monospace, Consolas, monospace";
        ctx.fillText("one object per shot", x + width / 2, y + height / 2 + 8);
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.fillStyle = COLORS.slotFree;
      for (let index = 0; index < capacity; index += 1) {
        const col = index % columns;
        const row = Math.floor(index / columns);
        ctx.fillRect(
          x + col * (cellW + gap),
          top + row * (cellH + gap),
          cellW,
          cellH,
        );
      }

      ctx.fillStyle = COLORS.slotActive;
      for (const bullet of pool.activeItems) {
        const col = bullet.slot % columns;
        const row = Math.floor(bullet.slot / columns);
        ctx.fillRect(
          x + col * (cellW + gap),
          top + row * (cellH + gap),
          cellW,
          cellH,
        );
      }
      ctx.restore();
    }

    function drawPanel(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      width: number,
      height: number,
      frameStats: ExperimentStats,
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
      const left = x + 14;
      const right = x + width - 14;

      drawLabel(ctx, mode === "pool" ? "OBJECT POOL" : "NEW EVERY SHOT", left, at(24), {
        color: COLORS.text,
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        mode === "pool" ? "preallocate · acquire · release" : "allocate · discard",
        left,
        at(40),
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );

      drawLabel(ctx, "CAPACITY", left, at(64), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, mode === "pool" ? formatCount(capacity) : "∞", right, at(64), {
        color: mode === "pool" ? COLORS.gold : COLORS.muted,
        align: "right",
        font: "bold 12px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        mode === "pool" ? "prewarmed at reset" : "no fixed capacity",
        left,
        at(80),
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );

      drawLabel(ctx, "SLOTS", left, at(104), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        mode === "pool"
          ? `${frameStats.active} active · ${frameStats.free} free`
          : `${frameStats.active} active`,
        right,
        at(104),
        {
          color: COLORS.muted,
          align: "right",
          font: "8px ui-monospace, Consolas, monospace",
        },
      );

      const slotTop = at(116);
      const slotHeight = at(194) - slotTop;
      drawSlots(ctx, left, slotTop, width - 28, slotHeight);

      const drawMetric = (
        label: string,
        value: number,
        color: string,
        rowY: number,
      ): void => {
        drawLabel(ctx, label, left, rowY, {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        });
        drawLabel(ctx, formatCount(value), right, rowY, {
          color,
          align: "right",
          font: "bold 9px ui-monospace, Consolas, monospace",
        });
      };
      drawMetric("CREATED", frameStats.created, COLORS.text, at(216));
      drawMetric("ACQUIRED", frameStats.acquired, COLORS.text, at(234));
      drawMetric("REUSED", frameStats.reused, COLORS.green, at(252));
      drawMetric(
        "DROPPED",
        frameStats.dropped,
        frameStats.dropped > 0 ? COLORS.alert : COLORS.muted,
        at(270),
      );

      ctx.save();
      ctx.fillStyle = COLORS.slotActive;
      ctx.fillRect(left, at(310), 5, 5);
      ctx.fillStyle = COLORS.slotFree;
      ctx.fillRect(left + 46, at(310), 5, 5);
      ctx.restore();
      drawLabel(ctx, "active", left + 9, at(315), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "free", left + 55, at(315), {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      drawLabel(
        ctx,
        mode === "pool" ? `hits ${formatCount(frameStats.hits)}` : "GC handles the rest",
        left,
        at(336),
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        mode === "pool" ? "empty pool → shot dropped" : "unbounded allocation",
        left,
        at(352),
        {
          color: mode === "pool" ? COLORS.muted : COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawFrame(): void {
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

      drawTargets(ctx);
      drawBullets(ctx);
      drawPlayer(ctx);
      ctx.restore();

      drawHud(ctx, worldX, worldY, stats);
      drawPanel(
        ctx,
        width - panelWidth - 12,
        12,
        panelWidth,
        height - 24,
        stats,
      );
    }

    const poolHost = root.querySelector<HTMLElement>("[data-code-pool]");
    if (poolHost) poolHost.append(codeBlock("pool-fire.ts", poolCode));
    const releaseHost = root.querySelector<HTMLElement>("[data-code-release]");
    if (releaseHost) releaseHost.append(codeBlock("pool-release.ts", releaseCode));

    const modeToggle = toggleControl("使用对象池", true);
    modeToggle.input.addEventListener("change", () => {
      mode = modeToggle.input.checked ? "pool" : "naive";
      resetSimulation();
    });

    const rateControl = rangeControl({
      label: "射速",
      min: MIN_RATE,
      max: MAX_RATE,
      step: 5,
      value: DEFAULT_RATE,
      format: (value) => `${value}/s`,
    });
    rateControl.input.addEventListener("input", () => {
      fireRate = Number(rateControl.input.value);
    });

    const capacityControl = rangeControl({
      label: "池容量",
      min: MIN_CAPACITY,
      max: MAX_CAPACITY,
      step: 20,
      value: DEFAULT_CAPACITY,
      format: (value) => String(value),
    });
    capacityControl.input.addEventListener("input", () => {
      capacity = Number(capacityControl.input.value);
      resetSimulation();
    });

    const resetButton = button("重新开始");
    resetButton.addEventListener("click", resetSimulation);

    controlsHost.append(
      modeToggle.root,
      rateControl.root,
      capacityControl.root,
      resetButton,
    );

    const activeReadout = readout("活跃子弹");
    const createdReadout = readout("创建对象");
    const reusedReadout = readout("复用对象");
    const droppedReadout = readout("丢弃发射");
    readoutsHost.append(
      activeReadout.root,
      createdReadout.root,
      reusedReadout.root,
      droppedReadout.root,
    );

    function updateReadouts(): void {
      activeReadout.value.textContent = formatCount(stats.active);
      createdReadout.value.textContent = formatCount(stats.created);
      reusedReadout.value.textContent = formatCount(stats.reused);
      droppedReadout.value.textContent = formatCount(stats.dropped);
      droppedReadout.value.classList.toggle("is-alert", stats.dropped > 0);
      reusedReadout.value.classList.toggle("is-ok", stats.reused > 0);
    }

    const onPointerMove = (event: PointerEvent): void => {
      const point = pointerToStage(stage, event);
      aim.x = clamp(point.x, 12, WORLD_W - 12);
      aim.y = clamp(point.y, 12, WORLD_H - 12);
      aimAngle = Math.atan2(aim.y - PLAYER_Y, aim.x - PLAYER_X);
    };
    stage.canvas.addEventListener("pointermove", onPointerMove);

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question: "对象池把对象的创建成本主要移到了哪里？",
          options: [
            { text: "每一帧的碰撞检测里" },
            { text: "对象离开屏幕后的垃圾回收里" },
            { text: "每次扣动扳机时的构造函数里" },
            { text: quizCorrect, correct: true },
          ],
          hint:
            "加载画面可以短暂等待，60fps 的更新循环却最不希望发生分配或等待。",
          explanation:
            "对象池在开始或重置时预分配全部对象，运行时只借出和归还已有引用。它不改变碰撞检查数量，也不能替代宽阶段；容量满时仍要明确丢弃、扩容或提前回收的策略。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({
          slug: "jump-forgiveness",
          number: "12",
          navTitle: "跳跃宽容",
        }),
      );
    }

    resetSimulation();
    const stopLoop = startLoop((dt) => {
      update(dt);
      drawFrame();
      updateReadouts();
    });

    return () => {
      stopLoop();
      stage.canvas.removeEventListener("pointermove", onPointerMove);
      stage.destroy();
    };
  },
};
