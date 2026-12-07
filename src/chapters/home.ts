/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { chapters } from "./index";
import { clearStage, createStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dashedLine, dotGrid, drawLabel } from "../core/draw";
import { el } from "../ui/dom";
import type { Vec2 } from "../core/vec2";

const heroTemplate = /* html */ `
  <section class="hero">
    <div class="hero-copy">
      <p class="hero-kicker">交互式学习工作区 · 基于开源电子书</p>
      <h1>
        <span class="hero-line">把 2D 游戏开发，</span>
        <span class="hero-line"><em>画在 Canvas 上。</em></span>
      </h1>
      <p class="hero-lead">
        不只看公式。亲手拖动形状、制造卡顿、漫游世界，让游戏循环、向量、碰撞响应、摄像机、
        场景树与 A* 寻路在浏览器里跑起来。每一章都从一个可操作的实验开始。
      </p>
      <div class="hero-actions">
        <a class="btn btn-accent" href="#/ch/loop">从第 01 章开始</a>
        <a class="btn btn-ghost" href="#/reference">打开速查表</a>
      </div>
      <dl class="hero-stats">
        <div class="stat"><dt>章节</dt><dd>07</dd></div>
        <div class="stat"><dt>语言</dt><dd>TypeScript</dd></div>
        <div class="stat"><dt>框架</dt><dd>0</dd></div>
      </dl>
    </div>

    <div class="hero-visual">
      <div class="hero-card-head">
        <span>live canvas · requestAnimationFrame</span>
        <span class="live-dot" aria-hidden="true"></span>
      </div>
      <div class="hero-stage" data-hero-stage></div>
      <div class="hero-card-foot">没有视频，没有截图：这是刚才实时渲染的像素。</div>
    </div>
  </section>

  <section class="home-section">
    <h2 class="section-title">先动手，再读公式</h2>
    <p class="section-lead">
      每个概念都配一块可以玩的画布。你可以先观察现象，再回到正文解释，最后用测验
      强迫自己回忆一次。这个顺序故意让学习“稍微费劲”，因为费劲的检索才会留下记忆。
    </p>
    <div class="how-grid">
      <div class="how-step">
        <span class="how-num">01</span>
        <h3>操作实验</h3>
        <p>拖动、暂停、注入卡顿。先让眼睛看到现象，产生问题。</p>
      </div>
      <div class="how-step">
        <span class="how-num">02</span>
        <h3>对照原文</h3>
        <p>每章页眉链接到电子书原文，代码片段可以一键复制到你的项目。</p>
      </div>
      <div class="how-step">
        <span class="how-num">03</span>
        <h3>用测验回忆</h3>
        <p>答错不公布答案，只给线索。回到画布再试一次，比重读一遍更有效。</p>
      </div>
    </div>
  </section>

  <section class="home-section">
    <h2 class="section-title">七章，一条从像素到世界的路径</h2>
    <p class="section-lead">
      顺序经过设计：先让时间动起来，再让物体有方向，然后让它们相撞并把彼此推开，
      把整张地图装进一扇窗口，用一棵树把物体组织起来，最后让角色在网格上自己找路。
      每一步都只引入下一章需要的最小概念。
    </p>
    <div class="chapter-grid" data-chapter-grid></div>
  </section>

  <section class="home-section">
    <h2 class="section-title">学习工作区说明</h2>
    <div class="home-note">
      <p>
        这是一个独立的学习工作区，不是原书的官方版本。所有章节内容都基于
        <a href="https://github.com/2DGD-F0TH/2DGD_F0TH" target="_blank" rel="noreferrer">
          《2D Game Development: From Zero to Hero》
        </a>
        的公开内容重新组织，代码演示为本工作区原创。原书与本书均采用
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">
          CC BY-NC-SA 4.0
        </a>
        许可，请保留署名、非商业使用并以相同方式共享。
      </p>
      <p>
        学习目标、资源清单与每次学习的记录保存在
        <code>study/MISSION.md</code>、<code>study/RESOURCES.md</code> 与
        <code>study/learning-records/</code>。需要调整节奏、补充章节或换一种讲法时，
        直接告诉你的 AI 老师即可。
      </p>
    </div>
  </section>
`;

/** 渲染首页；返回清理函数以停止实时画布。 */
export function renderHome(root: HTMLElement): () => void {
  root.innerHTML = heroTemplate;

  const grid = root.querySelector<HTMLElement>("[data-chapter-grid]");
  if (grid) {
    for (const chapter of chapters) {
      grid.append(
        el(
          "a",
          { class: "chapter-card", attrs: { href: `#/ch/${chapter.slug}` } },
          el("span", {
            class: "chapter-card-number",
            text: `第 ${chapter.number} 章 · ${chapter.kicker.split("·")[1]?.trim() ?? ""}`,
          }),
          el("span", { class: "chapter-card-title", text: chapter.navTitle }),
          el("p", { class: "chapter-card-summary", text: chapter.summary }),
          el("span", { class: "chapter-card-arrow", text: "进入实验 →" }),
        ),
      );
    }
  }

  const stageHost = root.querySelector<HTMLElement>("[data-hero-stage]");
  if (!stageHost) return () => undefined;

  const stage = createStage(stageHost, { aspect: 4 / 3 });
  const trail: Vec2[] = [];
  let elapsed = 0;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const draw = () => {
    const { ctx, width, height } = stage;
    clearStage(stage, "#0b1016");
    dotGrid(ctx, width, height, 28);

    const centerX = width / 2;
    const centerY = height / 2;
    const ball = {
      x: centerX + Math.sin(elapsed * 0.9) * width * 0.27,
      y: centerY + Math.sin(elapsed * 1.3 + 1) * height * 0.27,
    };
    const target = {
      x: centerX + Math.cos(elapsed * 0.7 + 2) * width * 0.31,
      y: centerY + Math.cos(elapsed * 1.1) * height * 0.3,
    };

    trail.push(ball);
    if (trail.length > 46) trail.shift();

    for (let i = 1; i < trail.length; i++) {
      ctx.strokeStyle = `rgba(240, 198, 116, ${(i / trail.length) * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }

    dashedLine(ctx, ball.x, ball.y, target.x, target.y, "rgba(91,155,213,0.55)", [5, 5]);

    ctx.save();
    ctx.strokeStyle = "#5b9bd5";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, 10, 0, Math.PI * 2);
    ctx.moveTo(target.x - 15, target.y);
    ctx.lineTo(target.x + 15, target.y);
    ctx.moveTo(target.x, target.y - 15);
    ctx.lineTo(target.x, target.y + 15);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = "#f0c674";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#f0c674";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawLabel(ctx, "INPUT → UPDATE → DRAW", 18, 26, {
      color: "#8798aa",
      font: "11px ui-monospace, Consolas, monospace",
    });
    drawLabel(ctx, "target − pos", target.x + 16, target.y - 12, {
      color: "#5b9bd5",
      font: "11px ui-monospace, Consolas, monospace",
    });
    drawLabel(ctx, "v", ball.x + 14, ball.y + 4, {
      color: "#f0c674",
      font: "11px ui-monospace, Consolas, monospace",
    });
  };

  if (reducedMotion) {
    elapsed = 1.4;
    draw();
    return () => stage.destroy();
  }

  const stop = startLoop((dt) => {
    elapsed += dt;
    draw();
  });

  return () => {
    stop();
    stage.destroy();
  };
}
