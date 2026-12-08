/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 24 章：变换矩阵与逆变换。第 06 章把平移、旋转与均匀缩放写成了
 * 分开的字段和手写公式；这里把它们统一成一个 3×3 仿射矩阵。
 * 正向矩阵把局部坐标送到世界，逆矩阵把世界坐标送回局部——
 * 这就是鼠标拾取、编辑器选中与“点在不在卡片里”的共同做法。
 */
import {
  applyMatrix,
  composeMatrices,
  determinant,
  invertMatrix,
  rotationMatrix,
  scalingMatrix,
  shearMatrix,
  translationMatrix,
  type Mat3,
} from "../core/matrix";
import { pointInRect, type Rect } from "../core/collision";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dotGrid, drawArrow, drawLabel, roundRectPath } from "../core/draw";
import type { Vec2 } from "../core/vec2";
import { button, rangeControl, readout } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;

/** 卡片在局部空间里的原始矩形：以原点为中心，200 × 120。 */
const LOCAL_RECT: Rect = { x: -100, y: -60, w: 200, h: 120 };

const MATRIX_PANEL = { x: 492, y: 14, w: 214, h: 152 };
const LOCAL_PANEL = { x: 492, y: 176, w: 214, h: 150 };
const INSET_SCALE = 0.5;

const DEFAULT = {
  x: 255,
  y: 205,
  angleDeg: -18,
  scaleX: 1.2,
  scaleY: 0.85,
  shearX: 0.24,
};

const COLORS = {
  bg: "#050b0f",
  skyTop: "#07121a",
  skyBottom: "#050b0f",
  grid: "rgba(255,255,255,0.03)",
  ink: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  blue: "#5b9bd5",
  green: "#8fd3a3",
  red: "#e07a5f",
  cardFill: "rgba(91,155,213,0.18)",
  cardGrid: "rgba(255,255,255,0.12)",
  cardEdge: "rgba(91,155,213,0.9)",
  footprint: "rgba(240,198,116,0.2)",
  panel: "rgba(8,16,22,0.9)",
  panelEdge: "rgba(255,255,255,0.12)",
  panelCell: "rgba(255,255,255,0.035)",
  panelCellEdge: "rgba(255,255,255,0.08)",
  localFill: "rgba(240,198,116,0.1)",
  localEdge: "rgba(240,198,116,0.72)",
  localPoint: "#f0c674",
} as const;

interface View {
  scale: number;
  x: number;
  y: number;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      第 06 章用 x、y、rotation、scale 四个字段描述父节点，再手写三角函数把局部坐标送到世界。
      这套写法够用，但每新增一种变换——非等比缩放、剪切、绕任意点旋转——都要再写一份公式。
      矩阵把线性变换收进同一张表：平移、旋转、缩放、剪切都只是 3×3 矩阵里的几个数字，
      连续变换也只需要把矩阵相乘。更有用的是它的逆矩阵：知道世界坐标，就能反推出局部坐标。
    </p>
    <p>
      下面是一张带坐标网格的卡片。拖动卡片改变平移；用滑块调整旋转、缩放与剪切。
      把鼠标移到卡片上：右侧 “LOCAL SPACE” 里的黄点，就是逆矩阵把指针送回局部空间后的位置。
      局部坐标落在原始 200×120 矩形内时，拾取读数为 <code>HIT</code>。
      把缩放 X 拉到 0，观察行列式与逆矩阵会发生什么。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 24 · 矩阵与逆矩阵拾取</span>
      <span class="demo-eyebrow">Canvas · M = T · R · Sh · S</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      世界空间里的卡片被矩阵 M 变换；局部空间里的卡片始终是轴对齐的 200×120 矩形。
      拾取时不需要把四个角变换到世界再做多边形测试，只要用 M⁻¹ 把指针变回局部，
      再做一次普通的矩形包含判断。行列式为 0 时图形被压扁，逆矩阵不存在。
    </p>
  </div>

  <section class="lesson-section">
    <h2>为什么是 3×3，而不是 2×2</h2>
    <p>
      缩放、旋转和剪切都是线性的：它们可以写成 2×2 矩阵，但平移不是。
      矩阵乘法永远把原点映射到原点，而平移需要把原点搬走。解决办法是给点增加一个
      固定的第三维 <code>w = 1</code>，把平移放进第三列：
    </p>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">点与矩阵</span>
        <code>[x′, y′, 1]ᵀ = M · [x, y, 1]ᵀ</code>
        <p>列向量约定；矩阵作用在点的左边。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">仿射矩阵</span>
        <code>M = [a c e; b d f; 0 0 1]</code>
        <p>a、b、c、d 管线性部分，e、f 管平移。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">Canvas 参数</span>
        <code>ctx.transform(a, b, c, d, e, f)</code>
        <p>Canvas 的六个参数正好对应上面六个位置。</p>
      </div>
    </div>
    <p>
      展开第一行就是 <code>x′ = a·x + c·y + e</code>，第二行是
      <code>y′ = b·x + d·y + f</code>。第三行 <code>0·x + 0·y + 1</code> 永远等于 1，
      所以二维仿射变换只需要存六个有意义的数字；但把它想成 3×3，乘法和求逆才有一致的规则。
    </p>
  </section>

  <section class="lesson-section">
    <h2>三种基本变换</h2>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">缩放 / 拉伸</span>
        <code>diag(sx, sy, 1)</code>
        <p>x 乘 sx，y 乘 sy；两者相等就是等比缩放。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">旋转</span>
        <code>[cosθ −sinθ 0; sinθ cosθ 0; 0 0 1]</code>
        <p>Canvas 的 y 向下，所以正 θ 在屏幕上看起来是顺时针。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">剪切</span>
        <code>[1 kx 0; ky 1 0; 0 0 1]</code>
        <p>kx 让 y 推动 x；ky 让 x 推动 y。矩形会变成平行四边形。</p>
      </div>
    </div>
    <p>
      原书的旋转矩阵默认 y 轴向上；在 Canvas 里把 y 轴翻下来以后，旋转方向也跟着反过来。
      本章统一使用屏幕坐标：x 向右、y 向下，正角度顺时针。这样矩阵与
      <code>ctx.rotate()</code> 的视觉效果一致，不需要在绘制时再取反。
    </p>
    <div class="callout">
      <p class="callout-title">剪切不是旋转</p>
      <p>
        旋转保持角度和长度，剪切只保持平行关系：原本的直角会变成斜角，面积也可能改变。
        把剪切和旋转混为一谈，是“精灵为什么被拉斜”的常见来源。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>组合顺序：从右往左作用</h2>
    <p>
      矩阵乘法不满足交换律。若 <code>M = T · R · Sh · S</code>，作用到点上时顺序正好相反：
      先做 <code>S</code>，再做 <code>Sh</code>，再做 <code>R</code>，最后做 <code>T</code>。
      这就是常见的 TRS 顺序：先在自己的局部空间里缩放，再旋转，最后搬到世界位置。
      如果先平移再旋转，卡片会绕着世界原点转，而不是绕自己转。
    </p>
    <div data-code-compose></div>
    <p>
      第 06 章的 <code>transformPoint()</code> 手写了同样的顺序：
      <code>parent.x + R(θ) · local · scale</code>。写成矩阵以后，父子层级也只是继续左乘：
      <code>world = parentMatrix · localMatrix</code>，不需要为每一层重新推导三角函数。
    </p>
  </section>

  <section class="lesson-section">
    <h2>逆矩阵：把世界坐标送回局部</h2>
    <p>
      正向矩阵回答“局部点画到哪里”，逆矩阵回答“这个世界点来自哪个局部点”。
      对二维仿射矩阵 <code>M = [a c e; b d f; 0 0 1]</code>，线性部分的面积倍率是
      <code>det = a·d − b·c</code>。只要 <code>det ≠ 0</code>，就有：
    </p>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">逆矩阵</span>
        <code>M⁻¹ = 1/det · [d −c cf−de; −b a be−af; 0 0 1]</code>
        <p>先求 2×2 线性部分的逆，再把平移反向搬回去。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">鼠标拾取</span>
        <code>local = M⁻¹ · world</code>
        <p>把世界指针变回局部，再用局部矩形做包含判断。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">不可逆</span>
        <code>det = 0</code>
        <p>图形被压扁到一条线或一个点，世界点无法唯一还原。</p>
      </div>
    </div>
    <div data-code-inverse></div>
    <div class="callout">
      <p class="callout-title">相机也要一起逆</p>
      <p>
        如果绘制时还叠加了相机或父节点变换，拾取要逆的是“从局部到屏幕”的完整矩阵链，
        而不只是物体自己的模型矩阵。本章为了看清主角，省略了相机，世界坐标就是屏幕坐标。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>三个容易踩的坑</h2>
    <p>
      <strong>行列向量约定。</strong>本章把点写成列向量、矩阵在左。若改用行向量，
      矩阵要转置，平移会跑到最后一行。两种约定都对，但不能混用。
      <strong>Canvas 的参数顺序。</strong><code>ctx.transform(a, b, c, d, e, f)</code>
      是按列优先的六元组，不是把 3×3 按行念下来；从矩阵抄参数时最容易在这里错位。
    </p>
    <p>
      <strong>非等比缩放与旋转的顺序。</strong>先缩放再旋转，和先旋转再缩放，
      对非等比缩放的结果不同；剪切插在中间又会改变结果。固定一种顺序并写进注释，
      比每次凭感觉排列更可靠。本章固定为 <code>T · R · Sh · S</code>。
    </p>
    <p>
      <strong>用逆矩阵做拾取，而不是用包围盒。</strong>旋转后的 AABB 会包住四个角外的空白，
      点击角落的空白也可能误判为选中。逆矩阵把问题变回“点是否在轴对齐矩形里”，
      既准确又便宜；这也是编辑器和游戏里选中旋转物体的常用做法。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const composeCode = `// 列向量约定：world = M · local
// 组合顺序 T · R · Sh · S：先缩放，再剪切、旋转，最后平移
const model = composeMatrices(
  translationMatrix(anchor.x, anchor.y),
  rotationMatrix(angle),
  shearMatrix(shearX, 0),
  scalingMatrix(scaleX, scaleY),
);

// 局部点 → 世界点
const world = applyMatrix(model, { x: 40, y: -20 });

// 矩阵乘法不满足交换律：
// composeMatrices(T, R) ≠ composeMatrices(R, T)`;

const inverseCode = `// 世界点 → 局部点：鼠标拾取的关键一步
const inverse = invertMatrix(model);

if (!inverse) {
  // det = 0：图形被压扁，无法从世界坐标唯一还原
  return;
}

const local = applyMatrix(inverse, pointerWorld);
const picked = pointInRect(local.x, local.y, {
  x: -100,
  y: -60,
  w: 200,
  h: 120,
});

// 比“把四个角变换到世界再做多边形测试”更直接，
// 而且天然支持旋转、非等比缩放与剪切。`;

export const matricesChapter: Chapter = {
  slug: "matrices",
  number: "24",
  navTitle: "变换矩阵",
  title: "变换矩阵：用一个 3×3 统一所有变换",
  subtitle: "平移、旋转、缩放、剪切与逆矩阵，用鼠标拾取把世界坐标还原成局部坐标。",
  kicker: "第 24 章 · 数学基础",
  summary:
    "拖动卡片并调整旋转、缩放与剪切，观察矩阵如何变形，以及逆矩阵如何把鼠标点还原到局部空间。",
  source: {
    path: "chapters/002_Basics/001_Maths/006_Transformation_Matrices.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/002_Basics/001_Maths/006_Transformation_Matrices.md",
  },
  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });

    let anchor: Vec2 = { x: DEFAULT.x, y: DEFAULT.y };
    let angleDeg = DEFAULT.angleDeg;
    let scaleX = DEFAULT.scaleX;
    let scaleY = DEFAULT.scaleY;
    let shearX = DEFAULT.shearX;

    let matrix: Mat3 = composeMatrices();
    let inverse: Mat3 | null = null;
    let pointerWorld: Vec2 | null = null;
    let pointerLocal: Vec2 | null = null;
    let det = 1;
    let hit = false;

    let dragging = false;
    let dragOffset: Vec2 = { x: 0, y: 0 };
    let view: View = { scale: 1, x: 0, y: 0 };
    let elapsed = 0;

    const rotationControl = rangeControl({
      label: "旋转",
      min: -180,
      max: 180,
      step: 1,
      value: angleDeg,
      format: (value) => `${value}°`,
    });
    const scaleXControl = rangeControl({
      label: "缩放 X",
      min: 0,
      max: 1.8,
      step: 0.05,
      value: scaleX,
      format: (value) => `${value.toFixed(2)}×`,
    });
    const scaleYControl = rangeControl({
      label: "缩放 Y",
      min: 0,
      max: 1.8,
      step: 0.05,
      value: scaleY,
      format: (value) => `${value.toFixed(2)}×`,
    });
    const shearControl = rangeControl({
      label: "剪切 X",
      min: -0.8,
      max: 0.8,
      step: 0.02,
      value: shearX,
      format: (value) => value.toFixed(2),
    });
    const resetButton = button("重置卡片");

    controlsHost.append(
      rotationControl.root,
      scaleXControl.root,
      scaleYControl.root,
      shearControl.root,
      resetButton,
    );

    const detReadout = readout("行列式 / 面积");
    const worldReadout = readout("指针 · 世界");
    const localReadout = readout("指针 · 局部");
    const pickReadout = readout("拾取");
    for (const item of [detReadout, worldReadout, localReadout]) {
      item.value.classList.add("is-compact");
    }
    readoutsHost.append(
      detReadout.root,
      worldReadout.root,
      localReadout.root,
      pickReadout.root,
    );

    function buildMatrix(): Mat3 {
      return composeMatrices(
        translationMatrix(anchor.x, anchor.y),
        rotationMatrix(radians(angleDeg)),
        shearMatrix(shearX, 0),
        scalingMatrix(scaleX, scaleY),
      );
    }

    function evaluate(): void {
      matrix = buildMatrix();
      det = determinant(matrix);
      inverse = invertMatrix(matrix);
      pointerLocal =
        inverse && pointerWorld ? applyMatrix(inverse, pointerWorld) : null;
      hit = pointerLocal
        ? pointInRect(pointerLocal.x, pointerLocal.y, LOCAL_RECT)
        : false;
    }

    function reset(): void {
      anchor = { x: DEFAULT.x, y: DEFAULT.y };
      angleDeg = DEFAULT.angleDeg;
      scaleX = DEFAULT.scaleX;
      scaleY = DEFAULT.scaleY;
      shearX = DEFAULT.shearX;
      pointerWorld = null;
      dragging = false;

      rotationControl.input.value = String(angleDeg);
      rotationControl.output.textContent = `${angleDeg}°`;
      scaleXControl.input.value = scaleX.toFixed(2);
      scaleXControl.output.textContent = `${scaleX.toFixed(2)}×`;
      scaleYControl.input.value = scaleY.toFixed(2);
      scaleYControl.output.textContent = `${scaleY.toFixed(2)}×`;
      shearControl.input.value = shearX.toFixed(2);
      shearControl.output.textContent = shearX.toFixed(2);
      stage.canvas.style.cursor = "default";
      refresh();
    }

    function refresh(): void {
      drawFrame();
      updateReadouts();
    }

    function updateReadouts(): void {
      detReadout.value.textContent = inverse
        ? `${det.toFixed(2)} ×${Math.abs(det).toFixed(2)}`
        : `${det.toFixed(2)} 不可逆`;
      detReadout.value.classList.toggle("is-alert", !inverse);
      detReadout.value.classList.toggle("is-ok", Boolean(inverse));

      worldReadout.value.textContent = pointerWorld
        ? formatPoint(pointerWorld)
        : "—";
      localReadout.value.textContent = pointerLocal
        ? formatPoint(pointerLocal)
        : "—";
      localReadout.value.classList.toggle(
        "is-alert",
        Boolean(pointerWorld && !pointerLocal),
      );

      pickReadout.value.textContent = pointerWorld
        ? pointerLocal
          ? hit
            ? "HIT"
            : "MISS"
          : "—"
        : "—";
      pickReadout.value.classList.toggle("is-ok", Boolean(pointerLocal && hit));
      pickReadout.value.classList.toggle(
        "is-alert",
        Boolean(pointerLocal && !hit),
      );
    }

    function drawFrame(): void {
      evaluate();

      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const width = WORLD_W * scale;
      const height = WORLD_H * scale;
      view = {
        scale,
        x: (stage.width - width) / 2,
        y: (stage.height - height) / 2,
      };

      const { ctx } = stage;
      clearStage(stage, COLORS.bg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(view.x, view.y, width, height);
      ctx.clip();
      ctx.translate(view.x, view.y);
      ctx.scale(scale, scale);
      drawWorld(ctx);
      ctx.restore();
    }

    function drawWorld(ctx: CanvasRenderingContext2D): void {
      const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      background.addColorStop(0, COLORS.skyTop);
      background.addColorStop(1, COLORS.skyBottom);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      dotGrid(ctx, WORLD_W, WORLD_H, 24, COLORS.grid);

      drawWorldAxes(ctx);
      drawIdentityFootprint(ctx);
      drawCard(ctx);
      drawPointer(ctx);
      drawMatrixPanel(ctx);
      drawLocalPanel(ctx);
    }

    function drawWorldAxes(ctx: CanvasRenderingContext2D): void {
      const ox = 38;
      const oy = 352;
      drawArrow(ctx, ox, oy, ox + 56, oy, COLORS.red, 1.5, 6);
      drawArrow(ctx, ox, oy, ox, oy - 56, COLORS.green, 1.5, 6);
      drawLabel(ctx, "x", ox + 62, oy + 4, {
        color: COLORS.red,
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "y", ox + 4, oy - 64, {
        color: COLORS.green,
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "WORLD SPACE", ox, oy + 22, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });
    }

    function drawIdentityFootprint(ctx: CanvasRenderingContext2D): void {
      ctx.save();
      ctx.strokeStyle = COLORS.footprint;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.strokeRect(
        anchor.x + LOCAL_RECT.x,
        anchor.y + LOCAL_RECT.y,
        LOCAL_RECT.w,
        LOCAL_RECT.h,
      );
      ctx.restore();

      drawLabel(
        ctx,
        "未变换的局部矩形",
        anchor.x + LOCAL_RECT.x,
        anchor.y + LOCAL_RECT.y - 8,
        {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawCard(ctx: CanvasRenderingContext2D): void {
      const corners = localCorners().map((point) => applyMatrix(matrix, point));

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      polygonPath(
        ctx,
        corners.map((point) => ({ x: point.x + 5, y: point.y + 7 })),
      );
      ctx.fill();
      ctx.restore();

      const bounds = pointsBounds(corners);
      const gradient = ctx.createLinearGradient(
        bounds.minX,
        bounds.minY,
        bounds.maxX,
        bounds.maxY,
      );
      gradient.addColorStop(
        0,
        hit ? "rgba(240,198,116,0.26)" : "rgba(91,155,213,0.2)",
      );
      gradient.addColorStop(1, "rgba(91,155,213,0.07)");

      ctx.save();
      polygonPath(ctx, corners);
      ctx.fillStyle = gradient;
      ctx.fill();

      // 局部网格：先裁进卡片，再把局部线段变换到世界。
      ctx.clip();
      ctx.strokeStyle = COLORS.cardGrid;
      ctx.lineWidth = 1;
      for (let x = LOCAL_RECT.x; x <= LOCAL_RECT.x + LOCAL_RECT.w; x += 25) {
        drawLocalSegment(ctx, { x, y: LOCAL_RECT.y }, {
          x,
          y: LOCAL_RECT.y + LOCAL_RECT.h,
        });
      }
      for (let y = LOCAL_RECT.y; y <= LOCAL_RECT.y + LOCAL_RECT.h; y += 30) {
        drawLocalSegment(ctx, { x: LOCAL_RECT.x, y }, {
          x: LOCAL_RECT.x + LOCAL_RECT.w,
          y,
        });
      }
      ctx.restore();

      ctx.save();
      polygonPath(ctx, corners);
      if (hit) {
        ctx.shadowColor = COLORS.gold;
        ctx.shadowBlur = 12 + Math.sin(elapsed * 4) * 4;
      }
      ctx.strokeStyle = hit ? COLORS.gold : COLORS.cardEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = COLORS.gold;
      for (const corner of corners) {
        ctx.beginPath();
        ctx.arc(corner.x, corner.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const origin = applyMatrix(matrix, { x: 0, y: 0 });
      const xTip = applyMatrix(matrix, { x: 90, y: 0 });
      const yTip = applyMatrix(matrix, { x: 0, y: 72 });
      drawArrow(ctx, origin.x, origin.y, xTip.x, xTip.y, COLORS.red, 1.6, 6);
      drawArrow(ctx, origin.x, origin.y, yTip.x, yTip.y, COLORS.green, 1.6, 6);
      drawLabel(ctx, "x", xTip.x + 4, xTip.y + 4, {
        color: COLORS.red,
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "y", yTip.x + 4, yTip.y + 4, {
        color: COLORS.green,
        font: "9px ui-monospace, Consolas, monospace",
      });

      ctx.save();
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawLocalSegment(
      ctx: CanvasRenderingContext2D,
      from: Vec2,
      to: Vec2,
    ): void {
      const a = applyMatrix(matrix, from);
      const b = applyMatrix(matrix, to);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    function drawPointer(ctx: CanvasRenderingContext2D): void {
      if (!pointerWorld) return;
      const p = pointerWorld;
      const color = pointerLocal
        ? hit
          ? COLORS.gold
          : COLORS.muted
        : COLORS.red;

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - 8, p.y);
      ctx.lineTo(p.x + 8, p.y);
      ctx.moveTo(p.x, p.y - 8);
      ctx.lineTo(p.x, p.y + 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const label = pointerLocal ? (hit ? "HIT" : "MISS") : "NO INVERSE";
      const tagX = p.x + 12 + 78 < WORLD_W ? p.x + 12 : p.x - 12;
      const tagY = Math.min(Math.max(p.y - 12, 14), WORLD_H - 16);
      drawTag(
        ctx,
        label,
        tagX,
        tagY,
        color,
        tagX > p.x ? "left" : "right",
      );
    }

    function drawMatrixPanel(ctx: CanvasRenderingContext2D): void {
      const { x, y, w, h } = MATRIX_PANEL;
      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "MODEL MATRIX", x + 12, y + 20, {
        color: COLORS.gold,
        font: "bold 9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "world = M · local", x + 12, y + 36, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      const values = [
        matrix[0],
        matrix[1],
        matrix[2],
        matrix[3],
        matrix[4],
        matrix[5],
        0,
        0,
        1,
      ];
      const cellW = 58;
      const cellH = 22;
      const startX = x + 18;
      const startY = y + 48;

      ctx.save();
      ctx.strokeStyle = "rgba(240,198,116,0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX - 4, startY - 4);
      ctx.lineTo(startX - 4, startY + cellH * 3 + 4);
      ctx.moveTo(startX + cellW * 3 + 4, startY - 4);
      ctx.lineTo(startX + cellW * 3 + 4, startY + cellH * 3 + 4);
      ctx.stroke();
      ctx.restore();

      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 3; col += 1) {
          const index = row * 3 + col;
          const value = values[index];
          const cellX = startX + col * cellW;
          const cellY = startY + row * cellH;

          ctx.save();
          ctx.fillStyle = COLORS.panelCell;
          ctx.fillRect(cellX, cellY, cellW - 2, cellH - 2);
          ctx.strokeStyle = COLORS.panelCellEdge;
          ctx.lineWidth = 1;
          ctx.strokeRect(cellX + 0.5, cellY + 0.5, cellW - 3, cellH - 3);
          ctx.restore();

          drawLabel(
            ctx,
            formatMatrixValue(value),
            cellX + cellW / 2,
            cellY + 15,
            {
              color: row === 2 ? COLORS.dim : COLORS.ink,
              align: "center",
              font: "9px ui-monospace, Consolas, monospace",
            },
          );
        }
      }

      drawLabel(
        ctx,
        `det = ${det.toFixed(3)}`,
        x + 12,
        y + 142,
        {
          color: inverse ? COLORS.green : COLORS.red,
          font: "bold 9px ui-monospace, Consolas, monospace",
        },
      );
      drawLabel(
        ctx,
        inverse ? "可逆" : "不可逆",
        x + w - 12,
        y + 142,
        {
          color: inverse ? COLORS.green : COLORS.red,
          align: "right",
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawLocalPanel(ctx: CanvasRenderingContext2D): void {
      const { x, y, w, h } = LOCAL_PANEL;
      const cx = x + w / 2;
      const cy = y + 86;

      ctx.save();
      ctx.fillStyle = COLORS.panel;
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      roundRectPath(ctx, x, y, w, h, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "LOCAL SPACE · M⁻¹", x + 12, y + 20, {
        color: COLORS.gold,
        font: "bold 9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "local = M⁻¹ · world", x + 12, y + 36, {
        color: COLORS.dim,
        font: "8px ui-monospace, Consolas, monospace",
      });

      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      for (let gx = -150; gx <= 150; gx += 25) {
        const px = cx + gx * INSET_SCALE;
        if (px < x + 8 || px > x + w - 8) continue;
        ctx.beginPath();
        ctx.moveTo(px, y + 46);
        ctx.lineTo(px, y + h - 22);
        ctx.stroke();
      }
      for (let gy = -70; gy <= 70; gy += 20) {
        const py = cy + gy * INSET_SCALE;
        if (py < y + 46 || py > y + h - 22) continue;
        ctx.beginPath();
        ctx.moveTo(x + 8, py);
        ctx.lineTo(x + w - 8, py);
        ctx.stroke();
      }
      ctx.restore();

      const rectX = cx + LOCAL_RECT.x * INSET_SCALE;
      const rectY = cy + LOCAL_RECT.y * INSET_SCALE;
      const rectW = LOCAL_RECT.w * INSET_SCALE;
      const rectH = LOCAL_RECT.h * INSET_SCALE;

      ctx.save();
      ctx.fillStyle = COLORS.localFill;
      ctx.fillRect(rectX, rectY, rectW, rectH);
      ctx.strokeStyle = COLORS.localEdge;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rectX + 0.5, rectY + 0.5, rectW - 1, rectH - 1);
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      for (let gx = -50; gx <= 50; gx += 50) {
        const px = cx + gx * INSET_SCALE;
        ctx.beginPath();
        ctx.moveTo(px, rectY);
        ctx.lineTo(px, rectY + rectH);
        ctx.stroke();
      }
      for (let gy = -30; gy <= 30; gy += 30) {
        const py = cy + gy * INSET_SCALE;
        ctx.beginPath();
        ctx.moveTo(rectX, py);
        ctx.lineTo(rectX + rectW, py);
        ctx.stroke();
      }
      ctx.restore();

      drawArrow(
        ctx,
        cx,
        cy,
        cx + 58 * INSET_SCALE,
        cy,
        COLORS.red,
        1.4,
        5,
      );
      drawArrow(
        ctx,
        cx,
        cy,
        cx,
        cy + 52 * INSET_SCALE,
        COLORS.green,
        1.4,
        5,
      );
      drawLabel(ctx, "x", cx + 58 * INSET_SCALE + 3, cy + 3, {
        color: COLORS.red,
        font: "8px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "y", cx + 3, cy + 52 * INSET_SCALE + 8, {
        color: COLORS.green,
        font: "8px ui-monospace, Consolas, monospace",
      });

      if (inverse && pointerLocal) {
        drawLocalProbe(ctx, pointerLocal, cx, cy, x, y, w, h);
      } else if (!inverse) {
        ctx.save();
        ctx.fillStyle = "rgba(5,10,14,0.82)";
        roundRectPath(ctx, x + 8, y + 42, w - 16, h - 54, 4);
        ctx.fill();
        ctx.restore();
        drawLabel(ctx, "det = 0 · 无逆矩阵", cx, cy, {
          color: COLORS.red,
          align: "center",
          font: "bold 9px ui-monospace, Consolas, monospace",
        });
        drawLabel(ctx, "世界点无法唯一还原", cx, cy + 18, {
          color: COLORS.dim,
          align: "center",
          font: "8px ui-monospace, Consolas, monospace",
        });
      }

      drawLabel(
        ctx,
        `LOCAL RECT · ${LOCAL_RECT.w} × ${LOCAL_RECT.h}`,
        cx,
        y + h - 10,
        {
          color: COLORS.dim,
          align: "center",
          font: "8px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawLocalProbe(
      ctx: CanvasRenderingContext2D,
      local: Vec2,
      cx: number,
      cy: number,
      panelX: number,
      panelY: number,
      panelW: number,
      panelH: number,
    ): void {
      const rawX = cx + local.x * INSET_SCALE;
      const rawY = cy + local.y * INSET_SCALE;
      const minX = panelX + 10;
      const maxX = panelX + panelW - 10;
      const minY = panelY + 46;
      const maxY = panelY + panelH - 22;
      const px = clamp(rawX, minX, maxX);
      const py = clamp(rawY, minY, maxY);
      const clamped = px !== rawX || py !== rawY;

      ctx.save();
      if (!clamped) {
        ctx.shadowColor = COLORS.localPoint;
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = clamped ? "rgba(240,198,116,0.35)" : COLORS.localPoint;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (clamped) {
        ctx.save();
        ctx.strokeStyle = COLORS.gold;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawLabel(ctx, "outside", px + 8, py + 3, {
          color: COLORS.dim,
          font: "8px ui-monospace, Consolas, monospace",
        });
      } else {
        drawLabel(ctx, "p", px + 7, py - 5, {
          color: COLORS.gold,
          font: "bold 9px ui-monospace, Consolas, monospace",
        });
      }
    }

    function toWorld(event: PointerEvent): Vec2 {
      const point = pointerToStage(stage, event);
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    const controller = new AbortController();
    const { signal } = controller;

    function onPointerDown(event: PointerEvent): void {
      const world = toWorld(event);
      const current = buildMatrix();
      const inv = invertMatrix(current);
      const local = inv ? applyMatrix(inv, world) : null;
      if (!local || !pointInRect(local.x, local.y, LOCAL_RECT)) return;

      dragging = true;
      dragOffset = {
        x: world.x - anchor.x,
        y: world.y - anchor.y,
      };
      pointerWorld = world;
      stage.canvas.style.cursor = "grabbing";
      refresh();
      event.preventDefault();
    }

    function onPointerMove(event: PointerEvent): void {
      const world = toWorld(event);
      const rect = stage.canvas.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;

      if (dragging) {
        anchor = {
          x: clamp(world.x - dragOffset.x, 70, 410),
          y: clamp(world.y - dragOffset.y, 80, 320),
        };
        pointerWorld = world;
        refresh();
        event.preventDefault();
        return;
      }

      if (!inside) {
        if (pointerWorld) {
          pointerWorld = null;
          refresh();
        }
        return;
      }

      pointerWorld = world;
      refresh();
    }

    function onPointerUp(): void {
      if (!dragging) return;
      dragging = false;
      stage.canvas.style.cursor = hit ? "grab" : "default";
      refresh();
    }

    function onPointerLeave(): void {
      if (dragging) return;
      pointerWorld = null;
      refresh();
    }

    stage.canvas.addEventListener("pointerdown", onPointerDown, { signal });
    stage.canvas.addEventListener("pointerleave", onPointerLeave, { signal });
    window.addEventListener("pointermove", onPointerMove, { signal });
    window.addEventListener("pointerup", onPointerUp, { signal });
    window.addEventListener("pointercancel", onPointerUp, { signal });

    rotationControl.input.addEventListener(
      "input",
      () => {
        angleDeg = Number(rotationControl.input.value);
        refresh();
      },
      { signal },
    );
    scaleXControl.input.addEventListener(
      "input",
      () => {
        scaleX = Number(scaleXControl.input.value);
        refresh();
      },
      { signal },
    );
    scaleYControl.input.addEventListener(
      "input",
      () => {
        scaleY = Number(scaleYControl.input.value);
        refresh();
      },
      { signal },
    );
    shearControl.input.addEventListener(
      "input",
      () => {
        shearX = Number(shearControl.input.value);
        refresh();
      },
      { signal },
    );
    resetButton.addEventListener(
      "click",
      () => reset(),
      { signal },
    );

    const composeCodeHost = root.querySelector<HTMLElement>(
      "[data-code-compose]",
    );
    if (composeCodeHost) {
      composeCodeHost.append(codeBlock("matrix-compose.ts", composeCode));
    }
    const inverseCodeHost = root.querySelector<HTMLElement>(
      "[data-code-inverse]",
    );
    if (inverseCodeHost) {
      inverseCodeHost.append(codeBlock("matrix-inverse.ts", inverseCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question: "一个二维仿射矩阵的行列式为 0，说明什么？",
          options: [
            { text: "矩阵只能表示平移，不能表示旋转" },
            { text: "图形的面积会变成原来的两倍" },
            {
              text: "图形被压扁到一条线或一个点，逆矩阵不存在",
              correct: true,
            },
            { text: "Canvas 会自动改用最近邻采样" },
          ],
          hint:
            "行列式衡量的是线性变换对面积的倍率。问自己：如果面积倍率为 0，二维图形还剩下几个独立方向？",
          explanation:
            "det = 0 表示变换把二维平面压到了一维或零维：所有点落在同一条线或同一个点上。多个世界点会对应同一个局部点，无法唯一反推，所以逆矩阵不存在。实验里把缩放 X 拉到 0 就能看到这种退化。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "behavior-tree", number: "25", navTitle: "行为树" }),
      );
    }

    refresh();
    const readoutClock = createReadoutClock(100);
    const stopLoop = startLoop((dt, now) => {
      elapsed += dt;
      drawFrame();
      readoutClock(now, updateReadouts);
    });

    return () => {
      stopLoop();
      controller.abort();
      stage.destroy();
    };
  },
};

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function localCorners(): Vec2[] {
  return [
    { x: LOCAL_RECT.x, y: LOCAL_RECT.y },
    { x: LOCAL_RECT.x + LOCAL_RECT.w, y: LOCAL_RECT.y },
    { x: LOCAL_RECT.x + LOCAL_RECT.w, y: LOCAL_RECT.y + LOCAL_RECT.h },
    { x: LOCAL_RECT.x, y: LOCAL_RECT.y + LOCAL_RECT.h },
  ];
}

function polygonPath(ctx: CanvasRenderingContext2D, points: Vec2[]): void {
  ctx.beginPath();
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
  ctx.closePath();
}

function pointsBounds(points: Vec2[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, minY, maxX, maxY };
}

function formatMatrixValue(value: number): string {
  return Math.abs(value) < 0.005 ? "0.00" : value.toFixed(2);
}

function formatPoint(point: Vec2): string {
  return `(${formatCoordinate(point.x)}, ${formatCoordinate(point.y)})`;
}

function formatCoordinate(value: number): string {
  // 避免把浮点噪声显示成 -0.0。
  return (Math.abs(value) < 0.05 ? 0 : value).toFixed(1);
}

function drawTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  align: "left" | "right",
): void {
  ctx.save();
  ctx.font = "9px ui-monospace, Consolas, monospace";
  const width = ctx.measureText(text).width + 10;
  const boxX = align === "right" ? x - width : x;
  ctx.fillStyle = "rgba(4,9,13,0.86)";
  roundRectPath(ctx, boxX, y - 7, width, 15, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1;
  roundRectPath(ctx, boxX, y - 7, width, 15, 3);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, align === "right" ? x - 5 : x + 5, y + 0.5);
  ctx.restore();
}
