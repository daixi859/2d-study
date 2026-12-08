/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

import { useEffect, useRef, useState } from "react";
import {
  aabbIntersection,
  aabbOverlap,
  circleDistance,
  circleOverlap,
  pointInCircle,
  pointInRect,
  type Circle,
  type Rect,
} from "../core/collision";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dashedLine, dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { Button, Readout, SegmentedControl, ToggleControl, type SegmentedItem } from "../ui/kit";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import type { Chapter } from "./types";

type Mode = "aabb" | "circle";
type BodyId = "A" | "B";

const aabbCode = `interface Rect { x: number; y: number; w: number; h: number }

export function aabbOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&        // A 的左边在 B 的右边左侧
    a.x + a.w > b.x &&        // A 的右边在 B 的左边右侧
    a.y < b.y + b.h &&        // A 的上边在 B 的下边上侧
    a.y + a.h > b.y           // A 的下边在 B 的上边下侧
  );
}
`;

const circleCode = `interface Circle { x: number; y: number; r: number }

export function circleOverlap(a: Circle, b: Circle): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const radiusSum = a.r + b.r;

  // 两边都非负，平方比较与距离比较等价，但省掉一次开方。
  return dx * dx + dy * dy < radiusSum * radiusSum;
}
`;

const MODE_ITEMS: SegmentedItem<Mode>[] = [
  { value: "aabb", label: "AABB 矩形" },
  { value: "circle", label: "圆 Circle" },
];

const quiz = {
  question: "为什么圆与圆的碰撞常比较“距离的平方”，而不是直接比较距离？",
  options: [
    { text: "平方距离更精确" },
    { text: "省掉开方，比较更快", correct: true },
    { text: "开方会把圆变成椭圆" },
    { text: "Canvas 不支持 Math.hypot" },
  ],
  hint: "距离和半径都是非负的。对两个非负数做平方，不会改变它们的大小关系。",
  explanation:
    "因为 a ≥ 0、b ≥ 0 时 a < b 等价于 a² < b²。避免 sqrt/hypot 的代价，在每帧成千上万次检测中非常可观。",
};

export function CollisionBody() {
  return (
    <>

      <section className="lesson-section">
      <p className="lead">
      碰撞检测只回答一个问题：<strong>这两个形状现在重叠了吗？</strong>
      但游戏里每帧可能要问上千次，所以答案必须便宜。原书把这类精确检测称为
      “窄相位”（narrow phase），而 AABB 与圆是其中最常用的两块积木。
      </p>
      <p>
      下面的画布上有两个可以拖动的形状。切换 AABB / 圆模式，观察红色重叠区域与
      读数如何变化。别急着背代码，先用手把两个形状推到“刚好接触”的位置。
      </p>
      </section>

      <CollisionDemo />

      <section className="lesson-section">
      <h2>AABB：四条边同时满足才算碰撞</h2>
      <p>
      AABB 是 Axis-Aligned Bounding Box 的缩写：矩形的边必须与坐标轴平行。
      它不能旋转，但换来了极低的检测成本。两个 AABB 相交，当且仅当它们在 x 轴
      和 y 轴上的投影都重叠。
      </p>
      <p>
      写成代码就是四个比较：A 的左边在 B 的右边左侧、A 的右边在 B 的左边右侧、
      A 的上边在 B 的下边上侧、A 的下边在 B 的上边下侧。四个条件同时为真，
      矩形才真正重叠。
      </p>
      <CodeBlock title="aabb.ts" code={aabbCode} />
      </section>

      <section className="lesson-section">
      <h2>圆与圆：能不开方，就不开方</h2>
      <p>
      两个圆相交，当且仅当圆心距小于半径之和。最直接的写法是
      <code>distance &lt; r1 + r2</code>，但 <code>distance</code> 需要开平方。
      由于距离和半径都是非负数，比较平方值与比较原值完全等价，因此可以写成
      <code>dx² + dy² &lt; (r1 + r2)²</code>，省掉一次 <code>sqrt</code>。
      </p>
      <CodeBlock title="circle.ts" code={circleCode} />
      <div className="callout">
      <p className="callout-title">检测不等于响应</p>
      <p>
      “重叠了”只是开始。接下来还要决定往哪个方向把物体推开、是否反弹、是否扣血。
      这一步叫碰撞响应（collision response），通常需要穿透深度与法线。高速物体
      还可能在一帧内直接穿过薄墙，需要连续碰撞检测或对速度做限制。
      </p>
      </div>
      </section>

      <section className="lesson-section">
      <h2>先粗筛，再精检</h2>
      <p>
      如果有 1000 个敌人，两两检测就是近 50 万次。实际项目会先用 broad phase
      （空间网格、四叉树、扫描线）快速排除明显不可能相撞的对象，再对剩下的候选做
      窄相位检测。原书在碰撞检测章节里专门讨论了这一层。
      </p>
      <p>
      本实验的“显示轴投影”其实就是一维 broad phase 的直觉：先看投影区间是否重叠。
      如果 x 轴投影都不重叠，就没必要继续检查 y 轴。
      </p>
      </section>

      <QuizCard config={quiz} />
    </>
  );
}

interface CollisionApi {
  reset: () => void;
  setMode: (next: Mode) => void;
  setShowProjections: (value: boolean) => void;
}

function CollisionDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<CollisionApi | null>(null);
  const [mode, setMode] = useState<Mode>("aabb");
  const [showProjections, setShowProjections] = useState(true);
  const [readouts, setReadouts] = useState<Record<string, string>>({});

  useEffect(() => {
    const stageHost = stageRef.current;
    if (!stageHost) return undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.style.touchAction = "none";

    const controller = new AbortController();
    const { signal } = controller;

    const rectA: Rect = { x: 0, y: 0, w: 168, h: 118 };
    const rectB: Rect = { x: 0, y: 0, w: 156, h: 132 };
    const circleA: Circle = { x: 0, y: 0, r: 74 };
    const circleB: Circle = { x: 0, y: 0, r: 58 };

    let modeValue: Mode = "aabb";
    let dragging: BodyId | null = null;
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let showProjectionsValue = true;

    const reset = () => {
      const w = stage.width;
      const h = stage.height;

      rectA.w = clamp(w * 0.21, 110, 210);
      rectA.h = clamp(h * 0.26, 85, 150);
      rectA.x = w * 0.27 - rectA.w / 2;
      rectA.y = h * 0.4 - rectA.h / 2;

      rectB.w = clamp(w * 0.19, 100, 195);
      rectB.h = clamp(h * 0.28, 85, 160);
      rectB.x = w * 0.44 - rectB.w / 2;
      rectB.y = h * 0.48 - rectB.h / 2;

      circleA.r = clamp(Math.min(w, h) * 0.21, 42, 92);
      circleB.r = clamp(Math.min(w, h) * 0.16, 34, 72);
      circleA.x = w * 0.36;
      circleA.y = h * 0.48;
      circleB.x = w * 0.54;
      circleB.y = h * 0.52;
    };

    reset();

    const setModeValue = (next: Mode) => {
      modeValue = next;
      dragging = null;
      setMode(next);
      if (next === "aabb" && (rectA.w < 20 || rectA.x > stage.width)) reset();
      if (next === "circle" && (circleA.r < 5 || circleA.x > stage.width)) reset();
    };

    apiRef.current = {
      reset,
      setMode: setModeValue,
      setShowProjections: (value) => {
        showProjectionsValue = value;
      },
    };

    const onPointerDown = (event: PointerEvent) => {
      const point = pointerToStage(stage, event);
      const body = hitTest(point.x, point.y);
      if (!body) return;

      dragging = body;
      if (modeValue === "aabb") {
        const rect = body === "A" ? rectA : rectB;
        dragOffsetX = point.x - rect.x;
        dragOffsetY = point.y - rect.y;
      } else {
        const circle = body === "A" ? circleA : circleB;
        dragOffsetX = point.x - circle.x;
        dragOffsetY = point.y - circle.y;
      }

      stage.canvas.setPointerCapture(event.pointerId);
      stage.canvas.style.cursor = "grabbing";
    };

    const onPointerMove = (event: PointerEvent) => {
      const point = pointerToStage(stage, event);

      if (!dragging) {
        stage.canvas.style.cursor = hitTest(point.x, point.y) ? "grab" : "default";
        return;
      }

      if (modeValue === "aabb") {
        const rect = dragging === "A" ? rectA : rectB;
        rect.x = clamp(point.x - dragOffsetX, 0, stage.width - rect.w);
        rect.y = clamp(point.y - dragOffsetY, 0, stage.height - rect.h);
      } else {
        const circle = dragging === "A" ? circleA : circleB;
        circle.x = clamp(point.x - dragOffsetX, circle.r, stage.width - circle.r);
        circle.y = clamp(point.y - dragOffsetY, circle.r, stage.height - circle.r);
      }
    };

    const endDrag = () => {
      dragging = null;
      stage.canvas.style.cursor = "default";
    };

    stage.canvas.addEventListener("pointerdown", onPointerDown, { signal });
    stage.canvas.addEventListener("pointermove", onPointerMove, { signal });
    stage.canvas.addEventListener("pointerup", endDrag, { signal });
    stage.canvas.addEventListener("pointercancel", endDrag, { signal });

    function hitTest(x: number, y: number): BodyId | null {
      if (modeValue === "aabb") {
        if (pointInRect(x, y, rectB)) return "B";
        if (pointInRect(x, y, rectA)) return "A";
      } else {
        if (pointInCircle(x, y, circleB)) return "B";
        if (pointInCircle(x, y, circleA)) return "A";
      }
      return null;
    }

    const readoutClock = createReadoutClock(100);
    let lastWidth = stage.width;
    let lastHeight = stage.height;

    function clampShapes(): void {
      rectA.x = clamp(rectA.x, 0, Math.max(0, stage.width - rectA.w));
      rectA.y = clamp(rectA.y, 0, Math.max(0, stage.height - rectA.h));
      rectB.x = clamp(rectB.x, 0, Math.max(0, stage.width - rectB.w));
      rectB.y = clamp(rectB.y, 0, Math.max(0, stage.height - rectB.h));
      circleA.x = clamp(circleA.x, circleA.r, Math.max(circleA.r, stage.width - circleA.r));
      circleA.y = clamp(circleA.y, circleA.r, Math.max(circleA.r, stage.height - circleA.r));
      circleB.x = clamp(circleB.x, circleB.r, Math.max(circleB.r, stage.width - circleB.r));
      circleB.y = clamp(circleB.y, circleB.r, Math.max(circleB.r, stage.height - circleB.r));
    }

    const stopLoop = startLoop((_dt, now) => {
      // 画布尺寸变化时把形状拉回可视区域。
      if (stage.width !== lastWidth || stage.height !== lastHeight) {
        lastWidth = stage.width;
        lastHeight = stage.height;
        clampShapes();
      }
      draw();
      readoutClock(now, updateReadouts);
    });

    function updateReadouts(): void {
      if (modeValue === "aabb") {
        const colliding = aabbOverlap(rectA, rectB);
        const overlap = aabbIntersection(rectA, rectB);
        setReadouts({
          a: `(${rectA.x.toFixed(0)}, ${rectA.y.toFixed(0)}) ${rectA.w.toFixed(0)}×${rectA.h.toFixed(0)}`,
          b: `(${rectB.x.toFixed(0)}, ${rectB.y.toFixed(0)}) ${rectB.w.toFixed(0)}×${rectB.h.toFixed(0)}`,
          metric: overlap
            ? `重叠 ${overlap.w.toFixed(0)} × ${overlap.h.toFixed(0)} px`
            : "重叠 0 × 0 px",
          result: colliding ? "碰撞" : "未碰撞",
          tone: colliding ? "alert" : "ok",
        });
      } else {
        const colliding = circleOverlap(circleA, circleB);
        const distance = circleDistance(circleA, circleB);
        const radiusSum = circleA.r + circleB.r;
        setReadouts({
          a: `圆心 (${circleA.x.toFixed(0)}, ${circleA.y.toFixed(0)}) r=${circleA.r.toFixed(0)}`,
          b: `圆心 (${circleB.x.toFixed(0)}, ${circleB.y.toFixed(0)}) r=${circleB.r.toFixed(0)}`,
          metric: `d=${distance.toFixed(1)} / r₁+r₂=${radiusSum.toFixed(1)}`,
          result: colliding ? "碰撞" : "未碰撞",
          tone: colliding ? "alert" : "ok",
        });
      }
    }

    function draw(): void {
      const { ctx, width, height } = stage;
      clearStage(stage, "#0d1117");
      dotGrid(ctx, width, height, 30);

      drawLabel(ctx, modeValue === "aabb" ? "AABB · 轴对齐包围盒" : "Circle · 圆与圆", 20, 26, {
        color: "#8798aa",
        font: "12px ui-monospace, Consolas, monospace",
      });

      if (modeValue === "aabb") {
        drawAabb(rectA, "A", "#5b9bd5", showProjectionsValue);
        drawAabb(rectB, "B", "#6fbf8a", showProjectionsValue);

        const overlap = aabbIntersection(rectA, rectB);
        if (overlap) {
          ctx.save();
          ctx.fillStyle = "rgba(216, 91, 69, 0.32)";
          ctx.fillRect(overlap.x, overlap.y, overlap.w, overlap.h);
          ctx.strokeStyle = "#e05d45";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(overlap.x, overlap.y, overlap.w, overlap.h);
          ctx.restore();
          drawLabel(
            ctx,
            `重叠 ${overlap.w.toFixed(0)}×${overlap.h.toFixed(0)}`,
            clamp(overlap.x + overlap.w + 8, 12, width - 12),
            clamp(overlap.y + overlap.h / 2, 16, height - 12),
            { color: "#e88978", font: "11px ui-monospace, Consolas, monospace" },
          );
        }
      } else {
        drawCircle(circleA, "A", "#5b9bd5");
        drawCircle(circleB, "B", "#6fbf8a");

        const colliding = circleOverlap(circleA, circleB);
        ctx.save();
        ctx.strokeStyle = colliding ? "#e05d45" : "rgba(255,255,255,0.22)";
        ctx.lineWidth = colliding ? 2 : 1;
        if (!colliding) ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(circleA.x, circleA.y);
        ctx.lineTo(circleB.x, circleB.y);
        ctx.stroke();
        ctx.restore();

        if (colliding) {
          ctx.save();
          ctx.fillStyle = "rgba(216, 91, 69, 0.16)";
          for (const circle of [circleA, circleB]) {
            ctx.beginPath();
            ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        const midX = (circleA.x + circleB.x) / 2;
        const midY = (circleA.y + circleB.y) / 2;
        drawLabel(
          ctx,
          `d=${circleDistance(circleA, circleB).toFixed(1)}`,
          midX,
          midY - 8,
          { color: colliding ? "#e88978" : "#8798aa", align: "center" },
        );
      }

      drawLabel(
        ctx,
        "拖动形状：抓住 A 或 B",
        width - 20,
        height - 18,
        { color: "#69788a", align: "right", font: "11px ui-monospace, Consolas, monospace" },
      );
    }

    function drawAabb(rect: Rect, id: BodyId, color: string, projections: boolean): void {
      const { ctx } = stage;
      if (projections) {
        dashedLine(ctx, rect.x, 40, rect.x, stage.height - 30, "rgba(91,155,213,0.14)", [3, 6]);
        dashedLine(ctx, rect.x + rect.w, 40, rect.x + rect.w, stage.height - 30, "rgba(91,155,213,0.14)", [3, 6]);
        dashedLine(ctx, 20, rect.y, stage.width - 20, rect.y, "rgba(91,155,213,0.14)", [3, 6]);
        dashedLine(ctx, 20, rect.y + rect.h, stage.width - 20, rect.y + rect.h, "rgba(91,155,213,0.14)", [3, 6]);
      }

      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.16;
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 4);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 4);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, id, rect.x + 10, rect.y + 20, {
        color,
        font: "bold 14px ui-monospace, Consolas, monospace",
      });
    }

    function drawCircle(circle: Circle, id: BodyId, color: string): void {
      const { ctx } = stage;
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, id, circle.x + circle.r * 0.55, circle.y - circle.r * 0.55, {
        color,
        font: "bold 14px ui-monospace, Consolas, monospace",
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
      <span className="demo-title">实验 03 · 拖一拖，碰一碰</span>
      <span className="demo-eyebrow">Canvas · 可拖动</span>
      </div>
      <div className="demo-stage" ref={stageRef} />
      <div className="demo-controls">
        <SegmentedControl
          label="检测形状"
          items={MODE_ITEMS}
          value={mode}
          onChange={(next) => {
            setMode(next);
            apiRef.current?.setMode(next);
          }}
        />
        {mode === "aabb" ? (
          <ToggleControl
            label="显示轴投影"
            checked={showProjections}
            onChange={(value) => {
              setShowProjections(value);
              apiRef.current?.setShowProjections(value);
            }}
          />
        ) : null}
        <Button onClick={() => apiRef.current?.reset()}>重置位置</Button>
      </div>
      <div className="demo-readouts">
        <Readout label="检测结果" value={<span className={`readout-value is-${readouts.tone ?? "ok"}`}>{readouts.result ?? "—"}</span>} />
        <Readout label="形状 A" value={readouts.a ?? "—"} />
        <Readout label="形状 B" value={readouts.b ?? "—"} />
        <Readout label="关键数值" value={readouts.metric ?? "—"} />
      </div>
      <p className="demo-hint">
      先猜一猜：两个矩形在 x 轴重叠、y 轴不重叠时算碰撞吗？拖动验证你的答案。
      AABB 模式下打开“显示轴投影”，可以把四条边投影到坐标轴上，看清四个不等式在检查什么。
      </p>
    </div>
  );
}

export const collisionChapter: Chapter = {
  slug: "collision",
  number: "03",
  navTitle: "碰撞检测",
  title: "碰撞检测：AABB 与圆",
  subtitle: "拖动两个形状，把“投影重叠”变成看得见的红色区域。",
  kicker: "第 03 章 · 游戏开发基础",
  summary: "拖动矩形与圆，观察窄相位检测、重叠区域和距离平方比较。",
  source: {
    path: "chapters/004_GameDev_Basics/002_CollisionDetection/002_Narrow_Phase/005_AABB.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/002_Narrow_Phase/005_AABB.md",
  },
  Body: CollisionBody,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
