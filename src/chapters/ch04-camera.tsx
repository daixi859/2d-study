/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

import { useEffect, useRef, useState } from "react";
import {
  formatVec,
  lengthSq,
  normalize,
  sub,
  vec2,
  type Vec2,
} from "../core/vec2";
import { createKeyboard } from "../core/input";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { drawLabel, roundRectPath } from "../core/draw";
import { Button, RangeControl, Readout, ToggleControl } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

interface Landmark {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  label: string;
}

interface Star {
  x: number;
  y: number;
  depth: number;
  size: number;
  alpha: number;
}

const WORLD = { w: 2400, h: 1600 };
const PLAYER_SPEED = 290;

const LANDMARKS: Landmark[] = [
  { x: 260, y: 240, w: 260, h: 180, color: "#5b9bd5", label: "A" },
  { x: 760, y: 520, w: 300, h: 200, color: "#6fbf8a", label: "B" },
  { x: 1450, y: 240, w: 280, h: 260, color: "#b58fd9", label: "C" },
  { x: 1840, y: 760, w: 340, h: 220, color: "#e0a458", label: "D" },
  { x: 420, y: 1080, w: 320, h: 220, color: "#6fc4c0", label: "E" },
  { x: 1240, y: 1160, w: 260, h: 200, color: "#d98f9a", label: "F" },
];

const convertCode = `// 世界坐标 → 屏幕坐标
const screenX = worldX - camera.x;
const screenY = worldY - camera.y;

// 屏幕坐标 → 世界坐标（鼠标点击时）
const worldX = screenX + camera.x;
const worldY = screenY + camera.y;

// 绘制世界时，直接平移画布
ctx.save();
ctx.translate(-camera.x, -camera.y);
drawWorld();
ctx.restore(); // 之后绘制的 UI 不再受摄像机影响
`;

const cameraCode = `function updateCamera(dt: number) {
  // 默认把角色放在屏幕正中
  let targetX = player.x - viewport.width / 2;
  let targetY = player.y - viewport.height / 2;

  if (deadzone) {
    const sx = player.x - camera.x;
    const sy = player.y - camera.y;

    // 只有越过中央死区时才推动摄像机
    if (sx < marginX) targetX = player.x - marginX;
    if (sx > viewport.width - marginX) targetX = player.x - (viewport.width - marginX);
    if (sy < marginY) targetY = player.y - marginY;
    if (sy > viewport.height - marginY) targetY = player.y - (viewport.height - marginY);
  }

  // 帧率无关的平滑
  const t = 1 - Math.exp(-followSpeed * dt);
  camera.x += (targetX - camera.x) * t;
  camera.y += (targetY - camera.y) * t;
}
`;

const quiz = {
  question: "玩家世界坐标 (500, 300)，摄像机位置 (200, 100)，玩家在屏幕上的坐标是？",
  options: [
    { text: "(700, 400)" },
    { text: "(300, 200)", correct: true },
    { text: "(200, 100)" },
    { text: "(500, 300)" },
  ],
  hint: "屏幕坐标 = 世界坐标 − 摄像机坐标。把数字代进去算一次。",
  explanation:
    "(500 − 200, 300 − 100) = (300, 200)。记住方向：世界坐标减摄像机，而不是加。",
};

export function CameraBody() {
  return (
    <>

      <section className="lesson-section">
      <p className="lead">
      地图比屏幕大，是 2D 游戏的常态。摄像机（camera / viewport）不是“移动地图”，
      而是决定<strong>世界的哪一块被翻译到屏幕上</strong>。理解这一点，你就能解释
      角色为什么在屏幕中央不动、背景为什么移动得更慢，以及点击屏幕时坐标要怎么换算。
      </p>
      <p>
      下面是一片 2400 × 1600 的世界。用 WASD 或方向键移动黄色角色，或者直接点击
      画布让它走过去。开关“死区跟随”，观察摄像机何时开始追、何时保持不动。
      </p>
      </section>

      <CameraDemo />

      <section className="lesson-section">
      <h2>屏幕空间与世界空间</h2>
      <p>
      同一个点有两套坐标：<strong>世界坐标</strong>以整张地图的左上角为原点，
      <strong>屏幕坐标</strong>以当前视口的左上角为原点。摄像机的 (x, y) 就是
      视口左上角在世界里的位置，因此换算只需要加减：
      </p>
      <div className="formula-grid">
      <div className="formula-card">
      <span className="formula-name">世界 → 屏幕</span>
      <code>screen = world − camera</code>
      <p>绘制时把整个世界平移 −camera。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">屏幕 → 世界</span>
      <code>world = screen + camera</code>
      <p>鼠标点击、触摸转成世界坐标时使用。</p>
      </div>
      </div>
      <CodeBlock title="spaces.ts" code={convertCode} />
      <div className="callout">
      <p className="callout-title">先画世界，再画 UI</p>
      <p>
      最常见的实现是：<code>ctx.save()</code> → <code>ctx.translate(-camera.x, -camera.y)</code>
      → 画地图与角色 → <code>ctx.restore()</code> → 画血条、小地图与菜单。
      这样 UI 不会被摄像机带着跑，世界坐标也能直接用于绘制。
      </p>
      </div>
      </section>

      <section className="lesson-section">
      <h2>跟随、平滑与死区</h2>
      <p>
      最简单的跟随是把角色放在屏幕正中：<code>camera = player − viewport / 2</code>。
      但角色每次微小的移动都会带动整个画面，容易让人眩晕。于是有了“死区”：
      在屏幕中央画一个不可见的矩形，角色在矩形内时摄像机不动，越过边界才追上去。
      这就是原书里的 camera trap。
      </p>
      <p>
      平滑跟随则用指数插值：<code>camera += (target − camera) × (1 − e^(−k·dt))</code>。
      相比固定的 <code>lerp(camera, target, 0.1)</code>，这个写法在不同帧率下表现一致。
      </p>
      <CodeBlock title="follow-camera.ts" code={cameraCode} />
      </section>

      <section className="lesson-section">
      <h2>视差：让远处走得慢一点</h2>
      <p>
      视差（parallax）不是物理，而是视觉技巧：越远的层，随摄像机移动得越慢。
      代码上只需要把背景层的偏移乘以一个小于 1 的深度系数，再对屏幕尺寸取模循环。
      实验里的“视差星层”就是按 0.1–0.45 的系数移动的。
      </p>
      <p>
      注意：世界坐标、摄像机坐标、屏幕坐标三者不要混用。调试时把摄像机视口画出来、
      把小地图打开，往往比盯着角色位置更快定位问题。
      </p>
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

interface CameraApi {
  reset: () => void;
  setDeadzone: (value: boolean) => void;
  setFollowSpeed: (value: number) => void;
  setParallax: (value: boolean) => void;
  setShowMinimap: (value: boolean) => void;
}

function CameraDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<CameraApi | null>(null);
  const [deadzone, setDeadzone] = useState(true);
  const [followSpeed, setFollowSpeed] = useState(7);
  const [parallax, setParallax] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);
  const [readouts, setReadouts] = useState<Record<string, string>>({});

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.style.touchAction = "none";

    const controller = new AbortController();
    const { signal } = controller;

    const keyboard = createKeyboard();

    const player: Vec2 = vec2(WORLD.w / 2, WORLD.h / 2);
    const camera: Vec2 = vec2(0, 0);
    let facing: Vec2 = vec2(0, 1);
    let moveTarget: Vec2 | null = null;
    let deadzoneValue = true;
    let followSpeedValue = 7;
    let parallaxValue = true;
    let showMinimapValue = true;

    const stars = createStars(90);

    function reset(): void {
      player.x = WORLD.w / 2;
      player.y = WORLD.h / 2;
      facing = vec2(0, 1);
      moveTarget = null;
      camera.x = clamp(player.x - stage.width / 2, 0, Math.max(0, WORLD.w - stage.width));
      camera.y = clamp(player.y - stage.height / 2, 0, Math.max(0, WORLD.h - stage.height));
    }

    reset();

    apiRef.current = {
      reset,
      setDeadzone: (value) => {
        deadzoneValue = value;
      },
      setFollowSpeed: (value) => {
        followSpeedValue = value;
      },
      setParallax: (value) => {
        parallaxValue = value;
      },
      setShowMinimap: (value) => {
        showMinimapValue = value;
      },
    };

    const onPointerDown = (event: PointerEvent) => {
      const point = pointerToStage(stage, event);

      // 点击小地图时不要顺带把角色派到地图角落。
      if (showMinimapValue && isInsideMinimap(point.x, point.y)) return;

      const worldX = point.x + camera.x;
      const worldY = point.y + camera.y;
      if (worldX < 0 || worldY < 0 || worldX > WORLD.w || worldY > WORLD.h) return;
      moveTarget = vec2(worldX, worldY);
    };

    stage.canvas.addEventListener("pointerdown", onPointerDown, { signal });

    const readoutClock = createReadoutClock(100);

    const stopLoop = startLoop((dt, now) => {
      update(dt);
      draw(now);
      readoutClock(now, updateReadouts);
    });

    function update(dt: number): void {
      const direction = keyboardDirection();
      if (lengthSq(direction) > 0) {
        const dir = normalize(direction);
        moveTarget = null;
        facing = dir;
        player.x += dir.x * PLAYER_SPEED * dt;
        player.y += dir.y * PLAYER_SPEED * dt;
      } else if (moveTarget) {
        const desired = sub(moveTarget, player);
        if (lengthSq(desired) <= 36) {
          moveTarget = null;
        } else {
          const dir = normalize(desired);
          facing = dir;
          player.x += dir.x * PLAYER_SPEED * dt;
          player.y += dir.y * PLAYER_SPEED * dt;
        }
      }

      player.x = clamp(player.x, 28, WORLD.w - 28);
      player.y = clamp(player.y, 28, WORLD.h - 28);

      updateCamera(dt);
    }

    function keyboardDirection(): Vec2 {
      const left = keyboard.isDown("a", "arrowleft");
      const right = keyboard.isDown("d", "arrowright");
      const up = keyboard.isDown("w", "arrowup");
      const down = keyboard.isDown("s", "arrowdown");
      return vec2(Number(right) - Number(left), Number(down) - Number(up));
    }

    function updateCamera(dt: number): void {
      const margins = deadzoneMargins();
      let targetX = player.x - stage.width / 2;
      let targetY = player.y - stage.height / 2;

      if (deadzoneValue) {
        // 默认保持摄像机不动，只有角色越过死区边界时才把目标推出边界。
        targetX = camera.x;
        targetY = camera.y;

        const screenX = player.x - camera.x;
        const screenY = player.y - camera.y;

        if (screenX < margins.x) targetX = player.x - margins.x;
        else if (screenX > stage.width - margins.x) targetX = player.x - (stage.width - margins.x);

        if (screenY < margins.y) targetY = player.y - margins.y;
        else if (screenY > stage.height - margins.y) targetY = player.y - (stage.height - margins.y);
      }

      targetX = clamp(targetX, 0, Math.max(0, WORLD.w - stage.width));
      targetY = clamp(targetY, 0, Math.max(0, WORLD.h - stage.height));

      // 帧率无关的指数平滑：k 越大追得越快。
      const t = 1 - Math.exp(-followSpeedValue * dt);
      camera.x += (targetX - camera.x) * t;
      camera.y += (targetY - camera.y) * t;
    }

    function updateReadouts(): void {
      setReadouts({
        world: formatVec(player, 0),
        screen: formatVec(vec2(player.x - camera.x, player.y - camera.y), 0),
        camera: formatVec(camera, 0),
        viewport: `${stage.width.toFixed(0)} × ${stage.height.toFixed(0)}`,
      });
    }

    function draw(now: number): void {
      const { ctx, width, height } = stage;
      const compact = width < 560;
      clearStage(stage, "#080c11");

      ctx.save();
      ctx.translate(-camera.x, -camera.y);

      // 世界底色与道路。
      ctx.fillStyle = "#111a24";
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
      ctx.fillStyle = "rgba(240, 198, 116, 0.045)";
      ctx.fillRect(0, 780, WORLD.w, 56);
      ctx.fillRect(1170, 0, 60, WORLD.h);

      drawWorldGrid(ctx, width, height);
      drawRoadMarkings(ctx);

      // 视差星层：世界之上的“空气感”粒子，按深度系数反向偏移。
      if (parallaxValue) {
        for (const star of stars) {
          const x = positiveMod(star.x * width - camera.x * star.depth, width);
          const y = positiveMod(star.y * height - camera.y * star.depth, height);
          ctx.globalAlpha = star.alpha;
          ctx.fillStyle = "#cfe0f0";
          ctx.beginPath();
          ctx.arc(x + camera.x, y + camera.y, star.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      for (const landmark of LANDMARKS) {
        drawLandmark(ctx, landmark);
      }

      if (moveTarget) {
        drawMoveTarget(ctx, moveTarget, now);
      }

      drawPlayer(ctx);

      // 世界边界。
      ctx.strokeStyle = "rgba(240, 198, 116, 0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, WORLD.w, WORLD.h);
      ctx.restore();

      // 屏幕空间：死区、小地图、提示。
      if (deadzoneValue) {
        const margins = deadzoneMargins();
        ctx.save();
        ctx.strokeStyle = "rgba(240, 198, 116, 0.5)";
        ctx.lineWidth = 1;
        ctx.setLineDash([7, 7]);
        ctx.strokeRect(
          margins.x,
          margins.y,
          stage.width - margins.x * 2,
          stage.height - margins.y * 2,
        );
        ctx.restore();
        drawLabel(ctx, "camera trap", stage.width - margins.x - 8, margins.y + 16, {
          color: "rgba(240,198,116,0.65)",
          align: "right",
          font: "11px ui-monospace, Consolas, monospace",
        });
      }

      if (parallaxValue && !compact) {
        drawLabel(ctx, "视差星层 · parallax", 18, height - 18, {
          color: "#69788a",
          font: "11px ui-monospace, Consolas, monospace",
        });
      }

      drawHud(ctx, width);
      if (showMinimapValue) {
        drawMinimap(ctx, width, height);
      } else if (!compact) {
        drawLabel(ctx, "WASD / 方向键移动 · 点击画布走向该点", width - 18, height - 18, {
          color: "#69788a",
          align: "right",
          font: "11px ui-monospace, Consolas, monospace",
        });
      }
    }

    function drawWorldGrid(ctx: CanvasRenderingContext2D, viewWidth: number, viewHeight: number): void {
      const step = 80;
      const startX = Math.floor(camera.x / step) * step;
      const endX = Math.min(WORLD.w, camera.x + viewWidth);
      const startY = Math.floor(camera.y / step) * step;
      const endY = Math.min(WORLD.h, camera.y + viewHeight);

      ctx.save();
      for (let x = startX; x <= endX; x += step) {
        ctx.strokeStyle = x % 400 === 0 ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.035)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, Math.max(0, camera.y));
        ctx.lineTo(x, endY);
        ctx.stroke();
      }
      for (let y = startY; y <= endY; y += step) {
        ctx.strokeStyle = y % 400 === 0 ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.035)";
        ctx.beginPath();
        ctx.moveTo(Math.max(0, camera.x), y);
        ctx.lineTo(endX, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawRoadMarkings(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      ctx.strokeStyle = "rgba(240,198,116,0.16)";
      ctx.lineWidth = 2;
      ctx.setLineDash([24, 26]);
      ctx.beginPath();
      ctx.moveTo(0, 808);
      ctx.lineTo(WORLD.w, 808);
      ctx.moveTo(1200, 0);
      ctx.lineTo(1200, WORLD.h);
      ctx.stroke();
      ctx.restore();
    }

    function drawLandmark(ctx: CanvasRenderingContext2D, landmark: Landmark): void {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      roundRectPath(ctx, landmark.x + 8, landmark.y + 10, landmark.w, landmark.h, 10);
      ctx.fill();

      ctx.globalAlpha = 0.15;
      ctx.fillStyle = landmark.color;
      roundRectPath(ctx, landmark.x, landmark.y, landmark.w, landmark.h, 10);
      ctx.fill();

      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = landmark.color;
      ctx.lineWidth = 2;
      roundRectPath(ctx, landmark.x, landmark.y, landmark.w, landmark.h, 10);
      ctx.stroke();

      ctx.globalAlpha = 0.28;
      drawLabel(ctx, landmark.label, landmark.x + landmark.w / 2, landmark.y + landmark.h / 2 + 18, {
        color: landmark.color,
        align: "center",
        font: "bold 56px Georgia, 'Times New Roman', serif",
      });
      ctx.restore();
    }

    function drawMoveTarget(ctx: CanvasRenderingContext2D, target: Vec2, now: number): void {
      const pulse = 1 + Math.sin(now / 220) * 0.18;
      ctx.save();
      ctx.strokeStyle = "#f0c674";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, 14 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(target.x, target.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#f0c674";
      ctx.fill();
      ctx.restore();
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      // 影子。
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 16, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // 朝向三角形。
      const angle = Math.atan2(facing.y, facing.x);
      ctx.translate(player.x, player.y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.shadowColor = "#f0c674";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#f0c674";
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(13, 14);
      ctx.lineTo(0, 7);
      ctx.lineTo(-13, 14);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#10151c";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    function drawHud(ctx: CanvasRenderingContext2D, width: number): void {
      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 17, 0.76)";
      roundRectPath(ctx, 16, 16, Math.min(250, width * 0.45), 64, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, 16, 16, Math.min(250, width * 0.45), 64, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "WORLD 2400 × 1600", 28, 40, {
        color: "#c8d2de",
        font: "11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, `camera ${camera.x.toFixed(0)}, ${camera.y.toFixed(0)}`, 28, 60, {
        color: "#8798aa",
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    function drawMinimap(ctx: CanvasRenderingContext2D, width: number, height: number): void {
      const mapWidth = Math.min(190, width * 0.26);
      const mapHeight = mapWidth * (WORLD.h / WORLD.w);
      const x = width - mapWidth - 16;
      const y = height - mapHeight - 16;
      const scale = mapWidth / WORLD.w;

      ctx.save();
      ctx.fillStyle = "rgba(7, 10, 15, 0.84)";
      roundRectPath(ctx, x, y, mapWidth, mapHeight, 5);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, x, y, mapWidth, mapHeight, 5);
      ctx.stroke();

      // 地标缩略图。
      for (const landmark of LANDMARKS) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = landmark.color;
        ctx.fillRect(
          x + landmark.x * scale,
          y + landmark.y * scale,
          Math.max(2, landmark.w * scale),
          Math.max(2, landmark.h * scale),
        );
      }
      ctx.globalAlpha = 1;

      // 当前摄像机视口。
      ctx.strokeStyle = "#f0c674";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        x + camera.x * scale,
        y + camera.y * scale,
        Math.max(4, stage.width * scale),
        Math.max(3, stage.height * scale),
      );

      // 角色。
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x + player.x * scale, y + player.y * scale, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawLabel(ctx, "MAP", x + 8, y + 15, {
        color: "#8798aa",
        font: "10px ui-monospace, Consolas, monospace",
      });
    }

    function deadzoneMargins(): { x: number; y: number } {
      return {
        x: Math.min(120, stage.width * 0.2),
        y: Math.min(90, stage.height * 0.2),
      };
    }

    function isInsideMinimap(x: number, y: number): boolean {
      const mapWidth = Math.min(190, stage.width * 0.26);
      const mapHeight = mapWidth * (WORLD.h / WORLD.w);
      const mapX = stage.width - mapWidth - 16;
      const mapY = stage.height - mapHeight - 16;
      return x >= mapX && x <= mapX + mapWidth && y >= mapY && y <= mapY + mapHeight;
    }

    return () => {
      stopLoop();
      keyboard.destroy();
      controller.abort();
      stage.destroy();
      apiRef.current = null;
    };
  }, []);

  return (
    <div className="demo-card">
      <div className="demo-head">
      <span className="demo-title">实验 04 · 摄像机与视差</span>
      <span className="demo-eyebrow">Canvas · WASD / 点击</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <ToggleControl
          label="死区跟随（camera trap）"
          checked={deadzone}
          onChange={(value) => {
            setDeadzone(value);
            apiRef.current?.setDeadzone(value);
          }}
        />
        <RangeControl
          label="跟随平滑"
          min={0}
          max={16}
          step={1}
          value={followSpeed}
          format={(value) => `${value} /s`}
          onChange={(value) => {
            setFollowSpeed(value);
            apiRef.current?.setFollowSpeed(value);
          }}
        />
        <ToggleControl
          label="视差星层"
          checked={parallax}
          onChange={(value) => {
            setParallax(value);
            apiRef.current?.setParallax(value);
          }}
        />
        <ToggleControl
          label="小地图"
          checked={showMinimap}
          onChange={(value) => {
            setShowMinimap(value);
            apiRef.current?.setShowMinimap(value);
          }}
        />
        <Button onClick={() => apiRef.current?.reset()}>回到中心</Button>
      </div>
      <div className="demo-readouts">
        <Readout label="世界坐标" value={readouts.world ?? "—"} />
        <Readout label="屏幕坐标" value={readouts.screen ?? "—"} />
        <Readout label="摄像机" value={readouts.camera ?? "—"} />
        <Readout label="视口尺寸" value={readouts.viewport ?? "—"} />
      </div>
      <p className="demo-hint">
      黄色虚线框是“死区”（camera trap）：角色在框内移动时摄像机不动，越过边框才追。
      右下角小地图同时显示摄像机视口与角色位置。
      </p>
    </div>
  );
}

export const cameraChapter: Chapter = {
  slug: "camera",
  number: "04",
  navTitle: "摄像机",
  title: "摄像机：屏幕只是世界的一扇窗",
  subtitle: "世界空间、屏幕空间、死区跟随与视差，在一块可漫游的地图上打通。",
  kicker: "第 04 章 · 游戏开发基础",
  summary: "用 WASD 漫游 2400×1600 的世界，观察死区、平滑跟随、视差与小地图。",
  source: {
    path: "chapters/004_GameDev_Basics/004_Camera.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/004_Camera.md",
  },
  Body: CameraBody,
};

function createStars(count: number): Star[] {
  let seed = 20261204;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  return Array.from({ length: count }, () => ({
    x: random(),
    y: random(),
    depth: 0.1 + random() * 0.35,
    size: 0.8 + random() * 1.6,
    alpha: 0.12 + random() * 0.35,
  }));
}

function positiveMod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
