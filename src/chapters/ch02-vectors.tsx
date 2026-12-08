/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

import { useEffect, useRef, useState } from "react";
import {
  add,
  clampLength,
  formatVec,
  length,
  normalize,
  scale,
  sub,
  vec2,
  type Vec2,
} from "../core/vec2";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dashedLine, dotGrid, drawArrow, drawLabel } from "../core/draw";
import { Button, RangeControl, Readout, ToggleControl } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

const steeringCode = `const desired = sub(target, position);   // 指向目标
const direction = normalize(desired);     // 只保留方向
const distance = length(desired);         // 还需要多远

if (distance > 4) {
  velocity = add(velocity, scale(direction, acceleration * dt));
}

velocity = clampLength(velocity, maxSpeed); // 给速度封顶
position = add(position, scale(velocity, dt)); // 累积到位置
`;

const quiz = {
  question: "无论原向量有多长，normalize(v) 之后的长度总是多少？",
  options: [
    { text: "长度 0" },
    { text: "长度 0.5" },
    { text: "长度 1", correct: true },
    { text: "长度 √2" },
  ],
  hint: "归一化就是 v / ‖v‖。用 (3, 4) 试一试：先算长度，再除以它。",
  explanation:
    "归一化把向量除以自身长度，因此结果长度恒为 1。零向量没有方向，所以代码里要单独约定返回值，避免除以零。",
};

export function VectorsBody() {
  return (
    <>

      <section className="lesson-section">
      <p className="lead">
      向量不是数学课上的箭头，而是游戏里最常用的一种“打包”：把两个数
      <code>(x, y)</code> 放在一起，让位置、速度、加速度共用同一套加减法。
      一旦你会用向量表达“往哪走、走多快”，角色移动就不再是一堆 if。
      </p>
      <p>
      下面的实验里，蓝色虚线是“目标 − 当前位置”，绿色箭头是它的单位向量，
      橙色箭头是速度。把鼠标移到画布上，物体会不断调整方向去追你。
      </p>
      </section>

      <VectorsDemo />

      <section className="lesson-section">
      <h2>四个操作，覆盖大多数 2D 运动</h2>
      <p>
      原书把向量简化成一对数值，这个简化非常适合游戏代码。你不需要先学完线性代数，
      只要记住下面几个操作，就能写出追踪、逃跑、跳跃、击退、镜头跟随。
      </p>
      <div className="formula-grid">
      <div className="formula-card">
      <span className="formula-name">加法</span>
      <code>v + u = (vx+ux, vy+uy)</code>
      <p>把两个位移接在一起，得到总位移。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">减法</span>
      <code>target − pos</code>
      <p>得到“从当前位置指向目标”的向量。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">缩放</span>
      <code>k · v = (k·vx, k·vy)</code>
      <p>改变长度，不改变方向；负数会反向。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">长度</span>
      <code>‖v‖ = √(vx² + vy²)</code>
      <p>也就是两点之间的距离。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">归一化</span>
      <code>v̂ = v / ‖v‖</code>
      <p>只保留方向，结果长度恒为 1。</p>
      </div>
      <div className="formula-card">
      <span className="formula-name">限长</span>
      <code>min(‖v‖, max) · v̂</code>
      <p>保留方向，把长度压到上限以内。</p>
      </div>
      </div>
      <div className="callout">
      <p className="callout-title">Canvas 的 y 轴朝下</p>
      <p>
      数学课本里的 y 轴朝上，Canvas 的 y 轴朝下。向量的加减、长度、归一化完全不受
      影响，只是“正 y”在屏幕上看起来是向下。写角度相关代码时要记得这一点，
      例如 <code>Math.atan2(dy, dx)</code> 的正方向会是顺时针。
      </p>
      </div>
      </section>

      <section className="lesson-section">
      <h2>转向（steering）的最小实现</h2>
      <p>
      每帧先算“想去哪”，再把这个方向转成加速度，累积到速度，最后累积到位置。
      <code>normalize</code> 负责去掉距离对加速度的影响：无论目标多远，加速能力都一样；
      <code>clampLength</code> 负责给速度封顶，避免物体越追越快。
      </p>
      <CodeBlock title="steering.ts" code={steeringCode} />
      <p>
      真实游戏通常还会加上“到达减速”（arrive）与“转向速率限制”，否则物体会在目标
      附近绕圈。这个实验故意保留绕圈，让你能清楚看到速度与方向的持续变化。
      </p>
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

interface VectorsApi {
  reset: () => void;
  togglePause: () => void;
  setMaxSpeed: (value: number) => void;
  setAcceleration: (value: number) => void;
  setShowUnit: (value: boolean) => void;
  setShowComponents: (value: boolean) => void;
}

function VectorsDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<VectorsApi | null>(null);
  const [maxSpeed, setMaxSpeed] = useState(320);
  const [acceleration, setAcceleration] = useState(1000);
  const [showUnit, setShowUnit] = useState(true);
  const [showComponents, setShowComponents] = useState(false);
  const [paused, setPaused] = useState(false);
  const [readouts, setReadouts] = useState<Record<string, string>>({});

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.style.touchAction = "none";

    const controller = new AbortController();
    const { signal } = controller;

    const position: Vec2 = vec2(stage.width * 0.35, stage.height * 0.6);
    let velocity: Vec2 = vec2(0, 0);
    const target: Vec2 = vec2(stage.width * 0.7, stage.height * 0.35);
    const trail: Vec2[] = [];

    let maxSpeedValue = 320;
    let accelerationValue = 1000;
    let showUnitValue = true;
    let showComponentsValue = false;
    let pausedValue = false;

    const reset = () => {
      position.x = stage.width * 0.35;
      position.y = stage.height * 0.6;
      velocity = vec2(0, 0);
      target.x = stage.width * 0.7;
      target.y = stage.height * 0.35;
      trail.length = 0;
    };

    const togglePause = () => {
      pausedValue = !pausedValue;
      setPaused(pausedValue);
    };

    apiRef.current = {
      reset,
      togglePause,
      setMaxSpeed: (value) => {
        maxSpeedValue = value;
      },
      setAcceleration: (value) => {
        accelerationValue = value;
      },
      setShowUnit: (value) => {
        showUnitValue = value;
      },
      setShowComponents: (value) => {
        showComponentsValue = value;
      },
    };

    const setTargetFromEvent = (event: PointerEvent) => {
      const point = pointerToStage(stage, event);
      target.x = clamp(point.x, 16, stage.width - 16);
      target.y = clamp(point.y, 16, stage.height - 16);
    };

    stage.canvas.addEventListener("pointermove", setTargetFromEvent, { signal });
    stage.canvas.addEventListener("pointerdown", setTargetFromEvent, { signal });

    const readoutClock = createReadoutClock(100);

    const stopLoop = startLoop((dt, now) => {
      if (!pausedValue) {
        step(dt);
      }
      draw();
      readoutClock(now, updateReadouts);
    });

    function step(dt: number): void {
      const desired = sub(target, position);
      const distance = length(desired);
      const direction = normalize(desired);

      // 距离足够近时不再加速，避免在目标点上抖动。
      if (distance > 4) {
        velocity = add(velocity, scale(direction, accelerationValue * dt));
      }

      // 轻微阻尼，让轨迹更容易观察。
      velocity = scale(velocity, Math.max(0, 1 - 0.35 * dt));
      velocity = clampLength(velocity, maxSpeedValue);
      position.x += velocity.x * dt;
      position.y += velocity.y * dt;

      // 撞到画布边缘时把该方向的速度归零，保持演示在视野内。
      const margin = 14;
      if (position.x < margin) {
        position.x = margin;
        velocity.x = Math.abs(velocity.x);
      } else if (position.x > stage.width - margin) {
        position.x = stage.width - margin;
        velocity.x = -Math.abs(velocity.x);
      }
      if (position.y < margin) {
        position.y = margin;
        velocity.y = Math.abs(velocity.y);
      } else if (position.y > stage.height - margin) {
        position.y = stage.height - margin;
        velocity.y = -Math.abs(velocity.y);
      }

      const last = trail[trail.length - 1];
      if (!last || Math.hypot(position.x - last.x, position.y - last.y) > 2.5) {
        trail.push({ x: position.x, y: position.y });
        if (trail.length > 110) trail.shift();
      }
    }

    function updateReadouts(): void {
      setReadouts({
        pos: formatVec(position),
        vel: formatVec(velocity, 0),
        speed: `${length(velocity).toFixed(0)} px/s`,
        dist: `${length(sub(target, position)).toFixed(0)} px`,
      });
    }

    function draw(): void {
      const { ctx, width, height } = stage;
      clearStage(stage, "#0d1117");
      dotGrid(ctx, width, height, 30);

      // 轨迹：越旧越淡。
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const alpha = (i / trail.length) * 0.45;
          ctx.strokeStyle = `rgba(224, 164, 88, ${alpha})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
      }

      const vectorScale = 0.3;
      const desired = sub(target, position);
      const desiredLength = length(desired);
      const direction = normalize(desired);

      // 目标：十字准星 + 外圈。
      ctx.save();
      ctx.strokeStyle = "#5b9bd5";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(target.x, target.y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(target.x - 16, target.y);
      ctx.lineTo(target.x + 16, target.y);
      ctx.moveTo(target.x, target.y - 16);
      ctx.lineTo(target.x, target.y + 16);
      ctx.stroke();
      ctx.restore();
      const targetLabelX = clamp(target.x + 18, 12, width - 12);
      const targetLabelY = clamp(target.y + 26, 16, height - 12);
      drawLabel(ctx, "target", targetLabelX, targetLabelY, { color: "#5b9bd5" });

      // 目标向量：target - position。
      if (desiredLength > 2) {
        dashedLine(ctx, position.x, position.y, target.x, target.y, "rgba(91,155,213,0.55)", [5, 5]);
      }

      // 归一化方向：长度恒定为 1，这里为了可见性画成 72px。
      if (showUnitValue && desiredLength > 1) {
        drawArrow(
          ctx,
          position.x,
          position.y,
          position.x + direction.x * 72,
          position.y + direction.y * 72,
          "#6fbf8a",
          2.5,
          10,
        );
      }

      // 速度向量（按 0.3 倍缩放，否则箭头会冲出画布）。
      const velocityTip = {
        x: position.x + velocity.x * vectorScale,
        y: position.y + velocity.y * vectorScale,
      };
      if (length(velocity) > 2) {
        drawArrow(ctx, position.x, position.y, velocityTip.x, velocityTip.y, "#e0a458", 2.5, 11);
      }

      // 速度分量：vx / vy 的分解。
      if (showComponentsValue) {
        const componentX = { x: position.x + velocity.x * vectorScale, y: position.y };
        const componentY = { x: position.x, y: position.y + velocity.y * vectorScale };
        dashedLine(ctx, componentX.x, componentX.y, velocityTip.x, velocityTip.y, "rgba(224,164,88,0.35)", [3, 4]);
        dashedLine(ctx, componentY.x, componentY.y, velocityTip.x, velocityTip.y, "rgba(224,164,88,0.35)", [3, 4]);
        drawArrow(ctx, position.x, position.y, componentX.x, componentX.y, "#d98f9a", 1.5, 8);
        drawArrow(ctx, position.x, position.y, componentY.x, componentY.y, "#8fb9d9", 1.5, 8);
      }

      // 物体本体。
      ctx.save();
      ctx.shadowColor = "#f0c674";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "#f0c674";
      ctx.beginPath();
      ctx.arc(position.x, position.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#0d1117";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(position.x, position.y, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 图例放在左上角，避免箭头靠近时标签互相遮挡。
      drawLegendItem(ctx, 22, "#5b9bd5", "target − pos（指向目标）", true);
      drawLegendItem(ctx, 44, "#6fbf8a", "v̂（单位向量，长度 1）", false);
      drawLegendItem(ctx, 66, "#e0a458", "v × 0.3（速度，缩放显示）", false);

      if (showComponentsValue) {
        drawLegendItem(ctx, 88, "#d98f9a", `vx = ${velocity.x.toFixed(0)} px/s`, false);
        drawLegendItem(ctx, 110, "#8fb9d9", `vy = ${velocity.y.toFixed(0)} px/s`, false);
      }

      drawLabel(
        ctx,
        "移动鼠标 / 拖动手指，改变蓝色目标点",
        width - 18,
        height - 18,
        { color: "#69788a", align: "right", font: "11px ui-monospace, Consolas, monospace" },
      );
    }

    function drawLegendItem(
      ctx: CanvasRenderingContext2D,
      y: number,
      color: string,
      text: string,
      dashed: boolean,
    ): void {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      if (dashed) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(18, y);
      ctx.lineTo(38, y);
      ctx.stroke();
      ctx.restore();
      drawLabel(ctx, text, 46, y + 4, {
        color: "#9fb0c2",
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    return () => {
      stopLoop();
      controller.abort();
      stage.destroy();
      apiRef.current = null;
    };
  }, []);

  return (
    <div className="demo-card">
      <div className="demo-head">
      <span className="demo-title">实验 02 · 向量转向</span>
      <span className="demo-eyebrow">Canvas · 移动鼠标</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <RangeControl
          label="最大速度"
          min={80}
          max={640}
          step={10}
          value={maxSpeed}
          format={(value) => `${value} px/s`}
          onChange={(value) => {
            setMaxSpeed(value);
            apiRef.current?.setMaxSpeed(value);
          }}
        />
        <RangeControl
          label="加速度"
          min={200}
          max={2400}
          step={50}
          value={acceleration}
          format={(value) => `${value} px/s²`}
          onChange={(value) => {
            setAcceleration(value);
            apiRef.current?.setAcceleration(value);
          }}
        />
        <ToggleControl
          label="显示归一化方向"
          checked={showUnit}
          onChange={(value) => {
            setShowUnit(value);
            apiRef.current?.setShowUnit(value);
          }}
        />
        <ToggleControl
          label="显示速度分量"
          checked={showComponents}
          onChange={(value) => {
            setShowComponents(value);
            apiRef.current?.setShowComponents(value);
          }}
        />
        <Button onClick={() => apiRef.current?.togglePause()}>{paused ? "继续" : "暂停"}</Button>
        <Button onClick={() => apiRef.current?.reset()}>重置</Button>
      </div>
      <div className="demo-readouts">
        <Readout label="位置" value={readouts.pos ?? "—"} />
        <Readout label="速度" value={readouts.vel ?? "—"} />
        <Readout label="速率 ‖v‖" value={readouts.speed ?? "—"} />
        <Readout label="与目标距离" value={readouts.dist ?? "—"} />
      </div>
      <p className="demo-hint">
      橙色轨迹是物体走过的路径。打开“速度分量”可以看到速度如何拆成 vx 与 vy；
      把“最大速度”调低，物体会更早进入绕圈状态。
      </p>
    </div>
  );
}

export const vectorsChapter: Chapter = {
  slug: "vectors",
  number: "02",
  navTitle: "向量与运动",
  title: "向量与运动：让物体知道往哪走",
  subtitle: "用 (x, y)、归一化和限长，把“追目标”写成四行可读的代码。",
  kicker: "第 02 章 · 数学基础",
  summary: "移动鼠标操控目标，观察方向、速度、加速度与绕圈行为如何从向量中长出来。",
  source: {
    path: "chapters/002_Basics/001_Maths/002_Vectors.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/002_Basics/001_Maths/002_Vectors.md",
  },
  Body: VectorsBody,
};

/** 本地小工具：把数值限制在 [min, max]。 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
