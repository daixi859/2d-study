/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

import { useEffect, useRef, useState } from "react";
import { resolveRectOnAxis, type Rect } from "../core/collision";
import { createKeyboard } from "../core/input";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dotGrid, drawArrow, drawLabel, roundRectPath } from "../core/draw";
import { Button, RangeControl, Readout, ToggleControl } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

interface Contact {
  axis: "x" | "y";
  depth: number;
  normalX: number;
  normalY: number;
  solid: Rect;
}

const MOVE_SPEED = 240;
const JUMP_SPEED = 580;
const MAX_FALL = 1400;

const resolveCode = `// 每一帧：先 x 后 y，移动一次、解算一次
player.x += velocity.x * dt;
resolveAxis("x");

player.y += velocity.y * dt;
resolveAxis("y");

function resolveAxis(axis: "x" | "y") {
  for (const solid of solids) {
    if (!aabbOverlap(player, solid)) continue;

    if (axis === "x") {
      if (velocity.x > 0) player.x = solid.x - player.w;
      else if (velocity.x < 0) player.x = solid.x + solid.w;
      velocity.x = 0;
    } else {
      if (velocity.y > 0) player.y = solid.y - player.h; // 落到平台上
      else if (velocity.y < 0) player.y = solid.y + solid.h; // 撞到天花板
      velocity.y = 0;
    }
    break; // 本章的关卡里，一条轴最多处理一个接触
  }
}
`;

const velocityCode = `// 法线方向的速度分量：小于 0 表示正在往墙里挤
const normalSpeed = velocity.x * normal.x + velocity.y * normal.y;

if (normalSpeed < 0) {
  // 只减掉法线分量，切线分量保留：角色会沿着墙滑动
  velocity.x -= normal.x * normalSpeed;
  velocity.y -= normal.y * normalSpeed;
}

// 想反弹时，改成：vₙ' = -restitution * vₙ
`;

const movingCode = `// 两个都会动的物体：先看相对速度是否在靠近
const delta = sub(b.position, a.position);
const normal = normalize(delta);
const relative = sub(b.velocity, a.velocity);
const s = dot(normal, relative); // 原书里的接近速度

if (s < 0) {
  // 等质量、完全弹性：沿法线交换速度（简化版）
  const impulse = scale(normal, s);
  a.velocity = add(a.velocity, impulse);
  b.velocity = sub(b.velocity, impulse);
}
`;

const quiz = {
  question:
    "平台跳跃为什么常用“先移动 x、解算 x，再移动 y、解算 y”，而不是一次移动两轴再统一推出？",
  options: [
    { text: "可以让角色跑得更快" },
    { text: "避免墙角选错推出方向", correct: true },
    { text: "能自动获得跳跃能力" },
    { text: "减少碰撞检测次数" },
  ],
  hint: "想象角色同时碰到墙和地面：统一推出时，你很难知道该先修哪条轴。",
  explanation:
    "分轴把二维重叠拆成两个一维问题，每个轴上的移动方向是明确的，所以不会在墙角因为“哪条轴更浅”而把角色推到错误的一侧。",
};

export function ResponseBody() {
  return (
    <>

      <section className="lesson-section">
      <p className="lead">
      上一章的 AABB 只回答“重叠了吗”。但角色不能停在墙里：如果检测到地面却不修正位置，
      下一帧它仍会继续下落，直到穿过整块地板。<strong>碰撞响应（collision response）</strong>
      就是检测之后的第二步——决定角色被推到哪里，以及速度要怎么改。
      </p>
      <p>
      下面是一个迷你平台关卡。用方向键或 A / D 左右移动，空格、W 或 ↑ 跳跃。
      先正常玩一次，观察落地时闪过的红色法线；再关闭“碰撞响应”，看看角色如何直接穿过平台。
      </p>
      </section>

      <ResponseDemo />

      <section className="lesson-section">
      <h2>HitBox 与 HurtBox：先分清谁在挡路</h2>
      <p>
      原书把参与碰撞的矩形分成两类：<strong>HitBox</strong> 是“会挡住别人”的实体区域，
      <strong>HurtBox</strong> 是“会被击中”的受击区域。平台、墙壁、地面通常是 HitBox；
      角色身上可以同时挂一个较小的 HurtBox，用来判定受伤，而不必让整个角色都成为受击目标。
      </p>
      <p>
      把“检测”和“响应”分成两步，是让代码保持清楚的关键：检测函数只回答是否重叠、重叠多深；
      响应函数拿到这些信息后，才去修改位置和速度。这样你可以替换检测方式（AABB、圆、胶囊），
      而不必重写整套移动逻辑。
      </p>
      </section>

      <section className="lesson-section">
      <h2>先移动，再沿轴推回去</h2>
      <p>
      最直接的响应是：这一帧先把两个轴都移动完，发现重叠后，选择重叠较浅的那条轴把角色推出去，
      也就是上一章的最小平移向量（MTV）。它在简单场景里很好用，但角色同时碰到地面和墙壁时，
      “哪条轴更浅”并不总能代表“角色是从哪边来的”，于是可能被推到错误的一侧。
      </p>
      <p>
      平台跳跃更常用的是<strong>分轴移动、分轴解算</strong>：先只移动 x，检查并修正 x；
      再只移动 y，检查并修正 y。二维的重叠被拆成两个一维问题，而每个一维问题里的方向是明确的：
      向右走就贴到平台左边，向下落就贴到平台上边。
      </p>
      <CodeBlock title="resolve.ts" code={resolveCode} />
      <div className="callout">
      <p className="callout-title">推出之后，别忘了速度</p>
      <p>
      只改位置、不改速度，下一帧角色仍会带着“撞向平台”的速度继续重叠，然后再次被推出。
      画面会抖动，角色也可能慢慢陷进地里。位置修正和速度修正必须一起做。
      </p>
      </div>
      <p>
      原书还介绍了 shallow-axis（浅轴优先）和 snapshot（先记录再统一解算）等做法。
      本章选择互锁式，是因为它最直观，也最适合平台跳跃：x 和 y 的接触可以分别处理，
      墙角不会因为一次比较而选错推出方向。
      </p>
      </section>

      <section className="lesson-section">
      <h2>速度：去掉法线分量，保留切线分量</h2>
      <p>
      碰撞法线（normal）是从平台指向角色、把角色推离接触面的单位向量。落地时它朝上，
      撞到右侧墙壁时它朝左。把速度投影到法线上，就得到“往墙里挤”的分量；
      把这个分量减掉，角色就只剩下沿着墙面滑动的速度。
      </p>
      <CodeBlock title="remove-normal.ts" code={velocityCode} />
      <p>
      如果想做反弹，就把法线分量取反并乘上恢复系数 <code>e</code>：
      <code>vₙ' = −e · vₙ</code>。<code>e = 0</code> 是完全非弹性（停下），
      <code>e = 1</code> 是完全弹性（原速弹回）。本章的角色用 <code>e = 0</code>，
      所以落地后不会弹跳，而是稳稳站住。
      </p>
      </section>

      <section className="lesson-section">
      <h2>两个都会动的物体</h2>
      <p>
      平台是静态的，所以“角色撞平台”只需要改角色。两个角色相撞时，双方都要改速度。
      这时先把问题换到<strong>相对速度</strong>上：用碰撞法线与相对速度做点积，
      得到接近速度 <code>s</code>。只有当 <code>s &lt; 0</code>（正在靠近）时才需要响应；
      如果已经在分离，再施加冲量反而会把它们推回去。
      </p>
      <CodeBlock title="moving-collision.ts" code={movingCode} />
      <p>
      下面是原书伪代码的简化版本，假设质量相等、完全弹性。真实项目还要引入质量、
      恢复系数、摩擦与旋转；但“先判断是否靠近，再沿法线交换冲量”的思路是一样的。
      </p>
      </section>

      <section className="lesson-section">
      <h2>三个常见坑</h2>
      <p>
      <strong>穿透（tunneling）。</strong>速度太快或平台太薄时，角色在一帧内从平台一侧跳到另一侧，
      两帧的采样都没有重叠，检测就会漏掉。解决办法是细分时间步（substeps）、使用扫掠 AABB
      （swept AABB）或对运动路径做射线检测。子弹是最典型的例子。
      </p>
      <p>
      <strong>抖动与下陷。</strong>如果每帧先加重力、再解算，站在地面上的角色会反复“下沉一点、被推回”，
      读数会在 0 附近跳动。用稳定的 grounded 标记、只解算一次、并给比较加一个很小的 epsilon，
      可以让地面手感稳定下来。
      </p>
      <p>
      <strong>单向平台。</strong>从下往上跳时应该穿过，从上往下落时才应该站住。实现时不能只看向量方向，
      还要比较“上一帧的脚底”和“平台顶部”：只有上一帧在平台上方、这一帧穿到下方，才把角色放上去。
      这就是很多平台游戏里可以跳上去、却不能从下面顶住的天花板。
      </p>
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

interface ResponseApi {
  resetPlayer: () => void;
  setResponseEnabled: (value: boolean) => void;
  setShowContact: (value: boolean) => void;
  setGravity: (value: number) => void;
  setTouchLeft: (down: boolean) => void;
  setTouchRight: (down: boolean) => void;
  queueJump: () => void;
}

function ResponseDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ResponseApi | null>(null);
  const [responseEnabled, setResponseEnabled] = useState(true);
  const [showContact, setShowContact] = useState(true);
  const [gravity, setGravity] = useState(1600);
  const [readouts, setReadouts] = useState<Record<string, string>>({});

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.style.touchAction = "none";

    const keyboard = createKeyboard();

    const player: Rect = { x: 0, y: 0, w: 34, h: 44 };
    let velocityX = 0;
    let velocityY = 0;
    let grounded = false;
    let jumpWasDown = false;
    let jumpQueued = false;
    let facing = 1;
    let responseEnabledValue = true;
    let showContactValue = true;
    let gravityValue = 1600;
    let solids: Rect[] = [];
    let contacts: Contact[] = [];
    let displayContacts: Contact[] = [];
    let contactTimer = 0;
    let ghost: Rect | null = null;
    let touchLeft = false;
    let touchRight = false;
    let levelWidth = 0;
    let levelHeight = 0;

    apiRef.current = {
      resetPlayer,
      setResponseEnabled: (value) => {
        responseEnabledValue = value;
        if (responseEnabledValue) {
          resetPlayer();
        } else {
          contacts = [];
          displayContacts = [];
          ghost = null;
          contactTimer = 0;
        }
      },
      setShowContact: (value) => {
        showContactValue = value;
      },
      setGravity: (value) => {
        gravityValue = value;
      },
      setTouchLeft: (down) => {
        touchLeft = down;
      },
      setTouchRight: (down) => {
        touchRight = down;
      },
      queueJump: () => {
        jumpQueued = true;
      },
    };

    buildLevel();

    const readoutClock = createReadoutClock(100);

    const stopLoop = startLoop((dt, now) => {
      update(dt);
      draw();
      readoutClock(now, updateReadouts);
    });

    function buildLevel(): void {
      const width = stage.width;
      const height = stage.height;
      const floorY = height - 30;
      const leftHeight = clamp(height * 0.25, 55, 90);
      const rightHeight = clamp(height * 0.45, 110, 170);

      player.w = clamp(width * 0.045, 26, 38);
      player.h = clamp(height * 0.09, 34, 46);

      solids = [
        { x: 0, y: floorY, w: width, h: 30 },
        { x: width * 0.12, y: floorY - leftHeight, w: width * 0.2, h: 14 },
        { x: width * 0.58, y: floorY - rightHeight, w: width * 0.24, h: 14 },
        { x: width * 0.4, y: floorY - 44, w: Math.min(70, width * 0.16), h: 44 },
      ];

      levelWidth = width;
      levelHeight = height;
      resetPlayer();
    }

    function resetPlayer(): void {
      // 出生点放在右侧平台之外：手机上百叶窗式 HUD 在左上角，
      // 如果从 0.52w 落下，角色会正好站在 HUD 后面。
      player.x = clamp(stage.width * 0.86, 0, Math.max(0, stage.width - player.w));
      player.y = Math.max(16, stage.height - 30 - player.h - 120);
      velocityX = 0;
      velocityY = 0;
      grounded = false;
      jumpQueued = false;
      contacts = [];
      displayContacts = [];
      contactTimer = 0;
      ghost = null;
    }

    function update(dt: number): void {
      if (stage.width !== levelWidth || stage.height !== levelHeight) buildLevel();

      const left = keyboard.isDown("a", "arrowleft") || touchLeft;
      const right = keyboard.isDown("d", "arrowright") || touchRight;
      const direction = Number(right) - Number(left);
      if (direction !== 0) facing = direction;

      velocityX = direction * MOVE_SPEED;

      const jumpDown = keyboard.isDown(" ", "arrowup", "w");
      if ((jumpDown && !jumpWasDown) || jumpQueued) {
        if (grounded) {
          velocityY = -JUMP_SPEED;
          grounded = false;
        }
        jumpQueued = false;
      }
      jumpWasDown = jumpDown;

      velocityY = Math.min(velocityY + gravityValue * dt, MAX_FALL);

      const rawX = player.x + velocityX * dt;
      const rawY = player.y + velocityY * dt;
      ghost = responseEnabledValue ? { x: rawX, y: rawY, w: player.w, h: player.h } : null;

      const frameContacts: Contact[] = [];
      grounded = false;

      // 关键顺序：解算 x 时，y 还停在上一帧的位置。
      // 如果先把 y 也移动进地面，整块地板会在 x 轴上被当成墙，
      // 把角色水平推到地图另一侧，然后从地面边缘掉下去。
      player.x = rawX;
      if (responseEnabledValue) {
        for (const solid of solids) {
          const resolution = resolveRectOnAxis(player, solid, "x", velocityX);
          if (!resolution) continue;
          player.x = resolution.position;
          velocityX = 0;
          frameContacts.push({
            axis: "x",
            depth: resolution.depth,
            normalX: resolution.normalX,
            normalY: resolution.normalY,
            solid,
          });
          break;
        }
      }

      player.y = rawY;
      if (responseEnabledValue) {
        for (const solid of solids) {
          const resolution = resolveRectOnAxis(player, solid, "y", velocityY);
          if (!resolution) continue;
          player.y = resolution.position;
          if (velocityY > 0) grounded = true;
          velocityY = 0;
          frameContacts.push({
            axis: "y",
            depth: resolution.depth,
            normalX: resolution.normalX,
            normalY: resolution.normalY,
            solid,
          });
          break;
        }
      }

      player.x = clamp(player.x, 0, Math.max(0, stage.width - player.w));

      if (player.y > stage.height + 140) resetPlayer();

      contacts = frameContacts;

      // 只有“有意义的穿透”才刷新提示，避免站立时 0.x 像素的接触让箭头常驻。
      const significant = frameContacts.some((contact) => contact.depth > 1);
      if (significant) {
        displayContacts = frameContacts;
        contactTimer = 0.35;
      } else if (contactTimer > 0) {
        contactTimer -= dt;
        if (contactTimer <= 0) displayContacts = [];
      }
    }

    function updateReadouts(): void {
      const axes = contacts.map((contact) => contact.axis.toUpperCase()).join("+");
      const depth = contacts.length > 0 ? Math.max(...contacts.map((contact) => contact.depth)) : 0;
      setReadouts({
        status: !responseEnabledValue
          ? "响应关闭"
          : grounded
            ? "站在地面"
            : contacts.length > 0
              ? "碰到平台"
              : "空中",
        statusTone: !responseEnabledValue ? "alert" : grounded ? "ok" : "",
        velocity: `${velocityX.toFixed(0)}, ${velocityY.toFixed(0)}`,
        position: `${player.x.toFixed(0)}, ${player.y.toFixed(0)}`,
        contact: contacts.length === 0 ? "—" : `${axes} 轴 · ${depth.toFixed(1)}px`,
      });
    }

    function draw(): void {
      const { ctx, width, height } = stage;
      const compact = width < 560;
      clearStage(stage, "#080c11");
      dotGrid(ctx, width, height, 28, "rgba(255,255,255,0.045)");

      for (const solid of solids) drawSolid(ctx, solid);

      if (showContactValue && ghost && displayContacts.length > 0) {
        drawGhost(ctx, ghost);
      }
      if (showContactValue) drawContacts(ctx);

      drawPlayer(ctx);
      drawHud(ctx, width, compact);

      if (!compact) {
        drawLabel(ctx, "空格跳跃 · 试试关闭碰撞响应", width - 14, height - 12, {
          color: "#69788a",
          align: "right",
          font: "11px ui-monospace, Consolas, monospace",
        });
      }

      if (!responseEnabledValue) {
        ctx.save();
        ctx.strokeStyle = "rgba(224, 93, 69, 0.6)";
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, width - 2, height - 2);
        ctx.restore();
      }
    }

    function drawSolid(ctx: CanvasRenderingContext2D, solid: Rect): void {
      const isFloor = solid.w > stage.width * 0.8;
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      roundRectPath(ctx, solid.x + 4, solid.y + 6, solid.w, solid.h, 5);
      ctx.fill();

      ctx.fillStyle = isFloor ? "#1a2632" : "#1d2a36";
      roundRectPath(ctx, solid.x, solid.y, solid.w, solid.h, 5);
      ctx.fill();

      ctx.strokeStyle = "#3b5266";
      ctx.lineWidth = 1;
      roundRectPath(ctx, solid.x, solid.y, solid.w, solid.h, 5);
      ctx.stroke();

      ctx.strokeStyle = isFloor ? "#e0a458" : "#6fbf8a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(solid.x + 6, solid.y + 1);
      ctx.lineTo(solid.x + solid.w - 6, solid.y + 1);
      ctx.stroke();
      ctx.restore();
    }

    function drawGhost(ctx: CanvasRenderingContext2D, rect: Rect): void {
      ctx.save();
      ctx.fillStyle = "rgba(224, 93, 69, 0.08)";
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = "rgba(224, 93, 69, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.restore();

      drawLabel(ctx, "未解算位置", rect.x, Math.max(14, rect.y - 6), {
        color: "rgba(239, 138, 118, 0.85)",
        font: "10px ui-monospace, Consolas, monospace",
      });
    }

    function drawContacts(ctx: CanvasRenderingContext2D): void {
      const centerX = player.x + player.w / 2;
      const centerY = player.y + player.h / 2;

      for (const contact of displayContacts) {
        ctx.save();
        ctx.strokeStyle = "rgba(224, 93, 69, 0.9)";
        ctx.lineWidth = 2;
        ctx.strokeRect(contact.solid.x, contact.solid.y, contact.solid.w, contact.solid.h);
        ctx.restore();

        const length = Math.min(78, 34 + contact.depth);
        const targetX = centerX + contact.normalX * length;
        const targetY = centerY + contact.normalY * length;
        drawArrow(ctx, centerX, centerY, targetX, targetY, "#e05d45", 2, 8);

        const labelX = clamp(targetX + contact.normalX * 8, 8, stage.width - 8);
        const labelY = clamp(targetY + contact.normalY * 8, 16, stage.height - 8);
        drawLabel(ctx, `${contact.axis.toUpperCase()} · 穿透 ${contact.depth.toFixed(1)}px`, labelX, labelY, {
          color: "rgba(239, 138, 118, 0.95)",
          align: contact.normalX < 0 ? "right" : "left",
          font: "10px ui-monospace, Consolas, monospace",
        });
      }
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
      const { x, y, w, h } = player;
      ctx.save();

      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h + 2, w * 0.46, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = "#f0c674";
      ctx.shadowBlur = grounded ? 16 : 6;
      ctx.fillStyle = "#f0c674";
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = "#10151c";
      ctx.lineWidth = 2;
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.stroke();

      const eyeOffset = facing * 2.5;
      ctx.fillStyle = "#10151c";
      ctx.beginPath();
      ctx.arc(x + w * 0.36 + eyeOffset, y + h * 0.34, 2.2, 0, Math.PI * 2);
      ctx.arc(x + w * 0.64 + eyeOffset, y + h * 0.34, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(16, 21, 28, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.4 + eyeOffset, y + h * 0.58);
      ctx.lineTo(x + w * 0.6 + eyeOffset, y + h * 0.58);
      ctx.stroke();

      if (grounded) {
        ctx.fillStyle = "#8fd3a3";
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h + 6, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawHud(ctx: CanvasRenderingContext2D, width: number, compact: boolean): void {
      const panelWidth = Math.min(compact ? 190 : 235, width - 24);
      const panelHeight = compact ? 50 : 58;
      ctx.save();
      ctx.fillStyle = responseEnabledValue ? "rgba(8, 12, 17, 0.8)" : "rgba(60, 18, 15, 0.84)";
      roundRectPath(ctx, 12, 12, panelWidth, panelHeight, 6);
      ctx.fill();
      ctx.strokeStyle = responseEnabledValue ? "rgba(255,255,255,0.12)" : "rgba(224, 93, 69, 0.75)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, 12, 12, panelWidth, panelHeight, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, responseEnabledValue ? "碰撞响应 ON" : "碰撞响应 OFF", 24, compact ? 32 : 34, {
        color: responseEnabledValue ? "#8fd3a3" : "#ef8a76",
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, compact ? "← → 移动 · 跳" : "WASD / ←→ 移动 · 空格跳跃", 24, compact ? 48 : 52, {
        color: "#8798aa",
        font: "10px ui-monospace, Consolas, monospace",
      });
    }

    return () => {
      stopLoop();
      keyboard.destroy();
      stage.destroy();
      apiRef.current = null;
    };
  }, []);

  return (
    <div className="demo-card">
      <div className="demo-head">
      <span className="demo-title">实验 05 · 分轴碰撞响应</span>
      <span className="demo-eyebrow">Canvas · 方向键 + 空格</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <ToggleControl
          label="碰撞响应"
          checked={responseEnabled}
          onChange={(value) => {
            setResponseEnabled(value);
            apiRef.current?.setResponseEnabled(value);
          }}
        />
        <ToggleControl
          label="显示穿透与法线"
          checked={showContact}
          onChange={(value) => {
            setShowContact(value);
            apiRef.current?.setShowContact(value);
          }}
        />
        <RangeControl
          label="重力"
          min={600}
          max={2600}
          step={100}
          value={gravity}
          format={(value) => `${value} px/s²`}
          onChange={(value) => {
            setGravity(value);
            apiRef.current?.setGravity(value);
          }}
        />
        <Button onClick={() => apiRef.current?.resetPlayer()}>重置角色</Button>
        <div className="key-row">
          <span className="key-caption">触屏</span>
          <Button
            className="btn-key"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              apiRef.current?.setTouchLeft(true);
            }}
            onPointerUp={() => apiRef.current?.setTouchLeft(false)}
            onPointerCancel={() => apiRef.current?.setTouchLeft(false)}
            onLostPointerCapture={() => apiRef.current?.setTouchLeft(false)}
          >
            ←
          </Button>
          <Button
            className="btn-key"
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              apiRef.current?.setTouchRight(true);
            }}
            onPointerUp={() => apiRef.current?.setTouchRight(false)}
            onPointerCancel={() => apiRef.current?.setTouchRight(false)}
            onLostPointerCapture={() => apiRef.current?.setTouchRight(false)}
          >
            →
          </Button>
          <Button
            className="btn-key"
            onPointerDown={(event) => {
              event.preventDefault();
              apiRef.current?.queueJump();
            }}
          >
            跳
          </Button>
        </div>
      </div>
      <div className="demo-readouts">
        <Readout
          label="状态"
          value={
            <span className={`readout-value${readouts.statusTone ? " is-" + readouts.statusTone : ""}`}>
              {readouts.status ?? "—"}
            </span>
          }
        />
        <Readout label="速度 px/s" value={readouts.velocity ?? "—"} />
        <Readout label="位置" value={readouts.position ?? "—"} />
        <Readout label="最近接触" value={readouts.contact ?? "—"} />
      </div>
      <p className="demo-hint">
      红色虚线框是“如果没有响应，角色本会到达的位置”；红色箭头是把它推离平台的解算方向。
      站在地面上时，法线方向的速度会被清零，所以角色不会继续往下陷。
      </p>
    </div>
  );
}

export const responseChapter: Chapter = {
  slug: "response",
  number: "05",
  navTitle: "碰撞响应",
  title: "碰撞响应：让角色真正站在地面上",
  subtitle: "从 HitBox 到分轴推出、速度修正与穿透问题，用一个迷你平台关卡把检测变成手感。",
  kicker: "第 05 章 · 游戏开发基础",
  summary: "操控角色在平台间跳跃，观察穿透深度、解算轴与速度归零；关闭响应看看会怎样。",
  source: {
    path: "chapters/004_GameDev_Basics/002_CollisionDetection/005_Reaction.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/005_Reaction.md",
  },
  Body: ResponseBody,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
