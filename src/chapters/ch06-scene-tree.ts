/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { composeTransforms, toDegrees, type Transform2D } from "../core/transform";
import { createKeyboard } from "../core/input";
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import {
  dashedLine,
  dotGrid,
  drawArrow,
  drawLabel,
  roundRectPath,
} from "../core/draw";
import { button, rangeControl, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  phase: number;
}

const MOVE_SPEED = 260;
const ROTATE_SPEED = 1.7;
const WING_SCALE = 0.82;

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      一个场景可以是一关、一个菜单，也可以是整张地图。场景树（scene tree）把这些内容拆成
      <strong>节点</strong>，再用父子关系组织起来：父节点移动，子节点跟着移动；父节点旋转，
      子节点也绕着父节点转。这样你不需要为每个物体手算三角函数。
    </p>
    <p>
      下面是一支小型编队：黄色旗舰是父节点，蓝绿两架僚机是子节点，分别挂在旗舰的左右后方。
      用 WASD 或方向键移动旗舰，用 Q / E 旋转编队，观察僚机如何继承父节点的位置与角度。
      关闭“子节点继承父节点”后，僚机会停在原地。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 06 · 场景树与编队</span>
      <span class="demo-eyebrow">Canvas · WASD + Q/E</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      红色与绿色小箭头是每个节点的局部 x / y 轴。虚线表示父子关系；关闭继承后，
      僚机的局部坐标不变，但世界坐标不再跟随旗舰。
    </p>
  </div>

  <section class="lesson-section">
    <h2>场景、节点与树</h2>
    <p>
      场景树不是某种引擎特有的魔法，而是一种组织方式：每个节点只关心自己的
      <strong>局部变换</strong>（相对父节点在哪里、转了多少度），世界变换由父节点一层层传下来。
      旗舰只需要知道自己在哪里；僚机只需要知道“我在旗舰左后方 100 像素”，
      编队整体怎么动、怎么转，都不需要重新计算。
    </p>
    <p>
      这种结构特别适合“组合出来”的物体：坦克的车体 → 炮塔 → 炮管，角色的躯干 → 上臂 → 前臂 → 手，
      甚至 UI 里的面板 → 按钮 → 图标。每一层只描述相对上一层的关系，修改父节点不会破坏子节点。
      这就是原书强调的 composition（组合）思路。
    </p>
  </section>

  <section class="lesson-section">
    <h2>局部坐标与世界坐标</h2>
    <p>
      局部坐标（local space）以父节点的原点为原点，世界坐标（world space）以整个场景的左上角为原点。
      把一个局部点变到世界，需要按顺序做三件事：<strong>缩放 → 旋转 → 平移</strong>。
      写成公式就是：
    </p>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">局部 → 世界</span>
        <code>world = parent.pos + R(θ) · local · scale</code>
        <p>先旋转局部向量，再加父节点位置。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">角度继承</span>
        <code>world.rotation = parent.rotation + local.rotation</code>
        <p>子节点的朝向是父朝向与自身朝向的叠加。</p>
      </div>
    </div>
    <div data-code-transform></div>
    <div class="callout">
      <p class="callout-title">旋转中心是父节点的原点</p>
      <p>
        子节点不是绕自己的中心转，而是绕父节点的原点转。旗舰旋转时，僚机沿着以旗舰为圆心的圆弧移动；
        如果你想让一个精灵绕自己的中心转，需要把它的绘制内容相对于节点原点居中，或者调整 pivot / anchor。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>更新与绘制：父节点先走</h2>
    <p>
      场景树每帧要做两次遍历。更新时，先算父节点的世界变换，再把它传给子节点；绘制时，
      先应用父节点的平移与旋转，再画自己和子节点，最后 <code>restore()</code> 回到上一层。
      顺序反了，子节点就会用到上一帧的父变换，画面会抖动或延迟。
    </p>
    <div data-code-node></div>
    <p>
      注意 <code>save()</code> / <code>restore()</code> 必须成对出现。很多“子节点越画越偏”的 bug，
      都是因为某次提前 return 或忘记恢复变换，导致后面的绘制继承了错误的坐标系。
    </p>
  </section>

  <section class="lesson-section">
    <h2>为什么不直接用继承</h2>
    <p>
      用类继承也能表达“坦克是一种载具”，但场景树表达的是“坦克由车体、炮塔、炮管组成”。
      前者是 is-a，后者是 has-a。组合更灵活：你可以把同一套炮塔节点挂到坦克、炮台或飞船上，
      也可以运行时把节点从一个父节点移到另一个父节点（reparent），而不需要改类层次。
    </p>
    <p>
      场景树也不是万能的。大量实体需要按类型批量处理时，ECS（Entity-Component-System）通常更合适；
      场景树更擅长表达空间层级和生命周期。很多引擎会同时使用两者：场景树负责组织与变换，
      ECS 负责数据与系统。
    </p>
  </section>

  <section class="lesson-section">
    <h2>四个常见坑</h2>
    <p>
      <strong>角度单位。</strong><code>Math.sin</code> / <code>Math.cos</code> 接收弧度，
      而 UI 和关卡编辑器通常显示角度。转换公式是 <code>rad = deg × π / 180</code>，
      混用会让旋转看起来完全失控。
    </p>
    <p>
      <strong>变换顺序。</strong>“先平移再旋转”和“先旋转再平移”得到的位置不同。
      本章统一采用 TRS：先缩放、再旋转、最后平移；写自定义节点时，最好把顺序固定下来并写进注释。
    </p>
    <p>
      <strong>重复变换。</strong>如果子节点的世界坐标已经算好，又在绘制时额外 <code>translate(parent)</code>，
      就会把父位移加两次。选一种方式：要么每帧递归应用父变换，要么预先算世界变换后直接绘制，不要混用。
    </p>
    <p>
      <strong>非均匀缩放。</strong>本章只使用均匀缩放 <code>scale</code>。如果 x / y 缩放不同，
      旋转与缩放的顺序会改变结果，甚至产生剪切（shear）；需要完整 2D 矩阵或分层变换来处理。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

export const sceneTreeChapter: Chapter = {
  slug: "scene-tree",
  number: "06",
  navTitle: "场景树",
  title: "场景树：让子节点跟着父节点动",
  subtitle: "局部坐标、世界变换、父子继承与递归绘制，用一支小舰队把层级关系理清。",
  kicker: "第 06 章 · 游戏开发基础",
  summary: "操控旗舰与编队，观察僚机如何继承父节点的位置与旋转；关闭继承看看会发生什么。",
  source: {
    path: "chapters/004_GameDev_Basics/003_Scene_Trees.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/003_Scene_Trees.md",
  },
  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    const keyboard = createKeyboard();

    const captain = { x: 0, y: 0, rotation: 0 };
    let spread = 100;
    let inherit = true;
    let showAxes = true;

    let leftWorld: Transform2D = { x: 0, y: 0, rotation: 0, scale: WING_SCALE };
    let rightWorld: Transform2D = { x: 0, y: 0, rotation: 0, scale: WING_SCALE };
    let leftFree: Transform2D = { x: 0, y: 0, rotation: 0, scale: WING_SCALE };
    let rightFree: Transform2D = { x: 0, y: 0, rotation: 0, scale: WING_SCALE };

    const inheritToggle = toggleControl("子节点继承父节点", true);
    inherit = inheritToggle.input.checked;
    inheritToggle.input.addEventListener("change", () => {
      inherit = inheritToggle.input.checked;
      if (!inherit) {
        // 脱离时冻结当前世界变换，之后父节点怎么动都与它们无关。
        leftFree = { ...leftWorld };
        rightFree = { ...rightWorld };
      }
    });

    const axesToggle = toggleControl("显示局部坐标轴", true);
    showAxes = axesToggle.input.checked;
    axesToggle.input.addEventListener("change", () => {
      showAxes = axesToggle.input.checked;
    });

    const spreadControl = rangeControl({
      label: "编队间距",
      min: 60,
      max: 150,
      step: 5,
      value: spread,
      format: (value) => `${value}px`,
    });
    spreadControl.input.addEventListener("input", () => {
      spread = Number(spreadControl.input.value);
    });

    const resetBtn = button("重置编队");
    resetBtn.addEventListener("click", () => reset());

    controlsHost.append(
      inheritToggle.root,
      axesToggle.root,
      spreadControl.root,
      resetBtn,
    );

    const parentReadout = readout("父节点世界");
    const angleReadout = readout("父节点角度");
    const wingReadout = readout("僚机 A 世界");
    const localReadout = readout("僚机 A 局部");
    readoutsHost.append(
      parentReadout.root,
      angleReadout.root,
      wingReadout.root,
      localReadout.root,
    );

    const stars = createStars(80);
    reset();

    const readoutClock = createReadoutClock(100);
    const stopLoop = startLoop((dt, now) => {
      update(dt);
      draw(now);
      readoutClock(now, updateReadouts);
    });

    function parentTransform(): Transform2D {
      return { x: captain.x, y: captain.y, rotation: captain.rotation, scale: 1 };
    }

    function leftLocal(): Transform2D {
      return { x: -spread, y: spread * 0.7, rotation: 0, scale: WING_SCALE };
    }

    function rightLocal(): Transform2D {
      return { x: spread, y: spread * 0.7, rotation: 0, scale: WING_SCALE };
    }

    function computeChildren(): void {
      if (inherit) {
        const parent = parentTransform();
        leftWorld = composeTransforms(parent, leftLocal());
        rightWorld = composeTransforms(parent, rightLocal());
      } else {
        leftWorld = { ...leftFree };
        rightWorld = { ...rightFree };
      }
    }

    function reset(): void {
      captain.x = stage.width / 2;
      captain.y = stage.height * 0.62;
      captain.rotation = 0;
      spread = 100;
      inherit = true;
      inheritToggle.input.checked = true;
      spreadControl.input.value = "100";
      spreadControl.output.textContent = "100px";
      computeChildren();
      leftFree = { ...leftWorld };
      rightFree = { ...rightWorld };
    }

    function update(dt: number): void {
      const left = keyboard.isDown("a", "arrowleft");
      const right = keyboard.isDown("d", "arrowright");
      const up = keyboard.isDown("w", "arrowup");
      const down = keyboard.isDown("s", "arrowdown");

      let dx = Number(right) - Number(left);
      let dy = Number(down) - Number(up);
      const length = Math.hypot(dx, dy);
      if (length > 0) {
        dx /= length;
        dy /= length;
        captain.x += dx * MOVE_SPEED * dt;
        captain.y += dy * MOVE_SPEED * dt;
      }

      const rotationDirection =
        Number(keyboard.isDown("e")) - Number(keyboard.isDown("q"));
      captain.rotation += rotationDirection * ROTATE_SPEED * dt;

      const marginX = Math.min(90, stage.width * 0.2);
      const marginY = Math.min(100, stage.height * 0.25);
      captain.x = clamp(captain.x, marginX, Math.max(marginX, stage.width - marginX));
      captain.y = clamp(captain.y, marginY, Math.max(marginY, stage.height - marginY));

      computeChildren();
    }

    function updateReadouts(): void {
      parentReadout.value.textContent = `${captain.x.toFixed(0)}, ${captain.y.toFixed(0)}`;
      angleReadout.value.textContent = `${toDegrees(captain.rotation).toFixed(0)}°`;
      wingReadout.value.textContent = `${leftWorld.x.toFixed(0)}, ${leftWorld.y.toFixed(0)}`;
      wingReadout.value.classList.toggle("is-alert", !inherit);
      const local = leftLocal();
      localReadout.value.textContent = `${local.x.toFixed(0)}, ${local.y.toFixed(0)}`;
    }

    function draw(now: number): void {
      const { ctx, width, height } = stage;
      clearStage(stage, "#080c11");
      dotGrid(ctx, width, height, 30, "rgba(255,255,255,0.04)");
      drawStars(ctx, stars, width, height, now);

      if (inherit) {
        dashedLine(
          ctx,
          captain.x,
          captain.y,
          leftWorld.x,
          leftWorld.y,
          "rgba(91, 155, 213, 0.38)",
          [6, 6],
          1,
        );
        dashedLine(
          ctx,
          captain.x,
          captain.y,
          rightWorld.x,
          rightWorld.y,
          "rgba(111, 191, 138, 0.34)",
          [6, 6],
          1,
        );

        const local = leftLocal();
        const midX = (captain.x + leftWorld.x) / 2;
        const midY = (captain.y + leftWorld.y) / 2;
        drawLabel(ctx, `local ${local.x.toFixed(0)}, ${local.y.toFixed(0)}`, midX, midY - 8, {
          color: "#6f8fae",
          align: "center",
          font: "10px ui-monospace, Consolas, monospace",
        });
      } else {
        for (const [wing, color] of [
          [leftWorld, "#e05d45"],
          [rightWorld, "#e05d45"],
        ] as const) {
          ctx.save();
          ctx.strokeStyle = "rgba(224, 93, 69, 0.35)";
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 5]);
          ctx.beginPath();
          ctx.arc(wing.x, wing.y, 30, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          drawLabel(ctx, "detached", wing.x, wing.y + 44, {
            color: color,
            align: "center",
            font: "9px ui-monospace, Consolas, monospace",
          });
        }
      }

      if (showAxes) {
        drawAxes(ctx, parentTransform(), 42);
        drawAxes(ctx, leftWorld, 24);
        drawAxes(ctx, rightWorld, 24);
      }

      drawShip(ctx, parentTransform(), "#f0c674", "P", now);
      drawShip(ctx, leftWorld, "#5b9bd5", "A", now);
      drawShip(ctx, rightWorld, "#6fbf8a", "B", now);

      drawHud(ctx);
      if (width >= 620) drawTree(ctx, width, inherit);
    }

    function drawShip(
      ctx: CanvasRenderingContext2D,
      transform: Transform2D,
      color: string,
      label: string,
      now: number,
    ): void {
      ctx.save();
      ctx.translate(transform.x, transform.y);
      ctx.rotate(transform.rotation);
      ctx.scale(transform.scale, transform.scale);

      const flicker = 6 + Math.sin(now / 70 + transform.x) * 3;
      ctx.fillStyle = "rgba(240, 198, 116, 0.55)";
      ctx.beginPath();
      ctx.moveTo(-4, 14);
      ctx.lineTo(4, 14);
      ctx.lineTo(0, 20 + flicker);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(14, 10);
      ctx.lineTo(6, 16);
      ctx.lineTo(0, 11);
      ctx.lineTo(-6, 16);
      ctx.lineTo(-14, 10);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#10151c";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#0d1117";
      ctx.beginPath();
      ctx.ellipse(0, -4, 3.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      drawLabel(ctx, label, transform.x, transform.y - 30 * transform.scale - 6, {
        color,
        align: "center",
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
    }

    function drawAxes(
      ctx: CanvasRenderingContext2D,
      transform: Transform2D,
      length: number,
    ): void {
      ctx.save();
      ctx.translate(transform.x, transform.y);
      ctx.rotate(transform.rotation);
      ctx.scale(transform.scale, transform.scale);
      drawArrow(ctx, 0, 0, length, 0, "#e05d45", 1.5, 6);
      drawArrow(ctx, 0, 0, 0, length, "#6fbf8a", 1.5, 6);
      drawLabel(ctx, "x", length + 4, 4, {
        color: "#e05d45",
        font: "9px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "y", 4, length + 10, {
        color: "#6fbf8a",
        font: "9px ui-monospace, Consolas, monospace",
      });
      ctx.restore();
    }

    function drawHud(ctx: CanvasRenderingContext2D): void {
      const panelWidth = Math.min(280, stage.width - 32);
      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 17, 0.78)";
      roundRectPath(ctx, 16, 16, panelWidth, 66, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, 16, 16, panelWidth, 66, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "SCENE TREE · 编队", 28, 39, {
        color: "#c8d2de",
        font: "bold 11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "WASD / ←→ 移动 · Q / E 旋转", 28, 59, {
        color: "#8798aa",
        font: "10px ui-monospace, Consolas, monospace",
      });
      drawLabel(
        ctx,
        inherit ? "子节点继承：ON" : "子节点继承：OFF",
        28,
        75,
        {
          color: inherit ? "#8fd3a3" : "#ef8a76",
          font: "10px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawTree(
      ctx: CanvasRenderingContext2D,
      width: number,
      inheriting: boolean,
    ): void {
      const panelWidth = 172;
      const panelHeight = 116;
      const x = width - panelWidth - 16;
      const y = 16;

      ctx.save();
      ctx.fillStyle = "rgba(8, 12, 17, 0.82)";
      roundRectPath(ctx, x, y, panelWidth, panelHeight, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, x, y, panelWidth, panelHeight, 6);
      ctx.stroke();
      ctx.restore();

      drawLabel(ctx, "HIERARCHY", x + 12, y + 19, {
        color: "#77889a",
        font: "9px ui-monospace, Consolas, monospace",
      });

      const root = { x: x + 55, y: y + 28, w: 62, h: 20 };
      const wingA = { x: x + 8, y: y + 76, w: 62, h: 20 };
      const wingB = { x: x + 102, y: y + 76, w: 62, h: 20 };

      const edgeColor = inheriting ? "rgba(91, 155, 213, 0.55)" : "rgba(224, 93, 69, 0.7)";
      ctx.save();
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 1;
      if (!inheriting) ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(root.x + root.w / 2, root.y + root.h);
      ctx.lineTo(wingA.x + wingA.w / 2, wingA.y);
      ctx.moveTo(root.x + root.w / 2, root.y + root.h);
      ctx.lineTo(wingB.x + wingB.w / 2, wingB.y);
      ctx.stroke();
      ctx.restore();

      drawNodeBox(ctx, root, "Captain", "#f0c674");
      drawNodeBox(ctx, wingA, "Wing A", inheriting ? "#5b9bd5" : "#e05d45");
      drawNodeBox(ctx, wingB, "Wing B", inheriting ? "#6fbf8a" : "#e05d45");

      drawLabel(
        ctx,
        inheriting ? "parent → children" : "detached",
        x + panelWidth / 2,
        y + panelHeight - 7,
        {
          color: inheriting ? "#647686" : "#ef8a76",
          align: "center",
          font: "9px ui-monospace, Consolas, monospace",
        },
      );
    }

    function drawNodeBox(
      ctx: CanvasRenderingContext2D,
      box: { x: number; y: number; w: number; h: number },
      label: string,
      color: string,
    ): void {
      ctx.save();
      ctx.fillStyle = "#131c26";
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 4);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 4);
      ctx.stroke();
      ctx.restore();
      drawLabel(ctx, label, box.x + box.w / 2, box.y + 14, {
        color,
        align: "center",
        font: "9px ui-monospace, Consolas, monospace",
      });
    }

    const transformCodeSlot = root.querySelector<HTMLElement>("[data-code-transform]");
    if (transformCodeSlot) {
      transformCodeSlot.append(
        codeBlock(
          "transform.ts",
          `// 局部点 → 世界点：先缩放、再旋转、最后平移
function transformPoint(parent: Transform2D, local: Vec2): Vec2 {
  const cos = Math.cos(parent.rotation);
  const sin = Math.sin(parent.rotation);

  return {
    x: parent.x + (local.x * cos - local.y * sin) * parent.scale,
    y: parent.y + (local.x * sin + local.y * cos) * parent.scale,
  };
}

// 子节点的世界变换
function compose(parent: Transform2D, local: Transform2D): Transform2D {
  const position = transformPoint(parent, { x: local.x, y: local.y });
  return {
    x: position.x,
    y: position.y,
    rotation: parent.rotation + local.rotation,
    scale: parent.scale * local.scale,
  };
}`,
        ),
      );
    }

    const nodeCodeSlot = root.querySelector<HTMLElement>("[data-code-node]");
    if (nodeCodeSlot) {
      nodeCodeSlot.append(
        codeBlock(
          "scene-node.ts",
          `class SceneNode {
  local: Transform2D = { x: 0, y: 0, rotation: 0, scale: 1 };
  world: Transform2D = { x: 0, y: 0, rotation: 0, scale: 1 };
  children: SceneNode[] = [];

  update(parent?: Transform2D) {
    // 父节点先算，子节点才能拿到本帧的父变换
    this.world = parent
      ? compose(parent, this.local)
      : { ...this.local };

    for (const child of this.children) {
      child.update(this.world);
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(this.world.x, this.world.y);
    ctx.rotate(this.world.rotation);
    ctx.scale(this.world.scale, this.world.scale);

    this.renderSelf(ctx);
    for (const child of this.children) {
      child.draw(ctx);
    }

    ctx.restore();
  }
}`,
        ),
      );
    }

    const quizSlot = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizSlot) {
      quizSlot.append(
        quizCard({
          question:
            "父节点在 (100, 0)，旋转 90°；子节点局部坐标是 (50, 0)。在 Canvas 坐标（y 向下）中，子节点的世界坐标是？",
          options: [
            { text: "(150, 0)" },
            { text: "(100, 50)", correct: true },
            { text: "(50, 100)" },
            { text: "(0, 50)" },
          ],
          hint: "先旋转局部向量，再加父节点位置；不要先加再旋转。",
          explanation:
            "旋转 90° 把 (50, 0) 变成 (0, 50)，再加上父节点 (100, 0)，得到 (100, 50)。Canvas 的 y 轴向下，正角度在屏幕上看起来是顺时针。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "pathfinding", number: "07", navTitle: "A* 寻路" }),
      );
    }

    return () => {
      stopLoop();
      keyboard.destroy();
      stage.destroy();
    };
  },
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
    size: 0.7 + random() * 1.4,
    alpha: 0.12 + random() * 0.4,
    phase: random() * Math.PI * 2,
  }));
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  stars: Star[],
  width: number,
  height: number,
  now: number,
): void {
  ctx.save();
  for (const star of stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(now / 900 + star.phase);
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = "#cfe0f0";
    ctx.beginPath();
    ctx.arc(star.x * width, star.y * height, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
