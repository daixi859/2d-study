/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { chapters } from "./index";
import { docs } from "../docs/registry";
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
        场景树与 A* 寻路在浏览器里跑起来，把它们拼成一个能通关的小原型，再给守卫装上
        巡逻、追击与搜索的状态机，用四叉树宽阶段扩大碰撞检测的规模，
        用对象池复用弹幕，把创建成本移到加载阶段，
        用 coyote time 与 jump buffer 给平台跳跃的输入留出宽容窗口，
        把动作帧打包进精灵表，让动画由时间而不是刷新率驱动，
        用虚拟分辨率把低分辨率像素画稳定地放进任意窗口，
        再用分层与脚点排序决定角色和场景道具谁盖住谁，
        用固定种子生成可复现的洞穴，并验证它是否真的走得通，
        用分离轴定理判断旋转后的凸形是否真的接触，
        再用扫掠 AABB 看住一帧内的高速位移，用生成树算法雕出连通且可复现的迷宫，
        用事件总线拆开系统之间的耦合，最后用真实帧时间分布决定该优化什么，
        再让地图变成一张可查询的瓦片网格，把碰撞从“遍历所有墙”换成“只看角色压到的格子”，
        用一个 3×3 矩阵统一平移、旋转、缩放与剪切，并用逆矩阵把鼠标点送回局部坐标，
        最后用决策树与行为树把守卫的感知、优先级和 running 状态组织成一棵可观察的树，
        再用无敌帧、击退惯性与角落修正，让受击和擦边的跳跃都变得公平可读，
        最后用带版本号的 JSON 存档让进度退出后还在，用场景栈把暂停、加载与房间切换
        组织成可恢复的层。
        每一章都从一个可操作的实验开始。
      </p>
      <div class="hero-actions">
        <a class="btn btn-accent" href="#/ch/loop">从第 01 章开始</a>
        <a class="btn btn-ghost" href="#/reference">打开速查表</a>
      </div>
      <dl class="hero-stats">
        <div class="stat"><dt>章节</dt><dd>28</dd></div>
        <div class="stat"><dt>文献</dt><dd>7</dd></div>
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
    <h2 class="section-title">二十八章 + 七篇文献，一条从像素到可扩展原型的路径</h2>
    <p class="section-lead">
      顺序经过设计：先让时间动起来，再让物体有方向，然后让它们相撞并把彼此推开，
      把整张地图装进一扇窗口，用一棵树把物体组织起来，让角色在网格上自己找路，
      把所有系统接进同一个循环，用状态机给敌人一个能观察的“大脑”，
      用四叉树宽阶段让大量对象仍然保持可检测，用对象池让弹幕的生命周期变得可预测，
      用两个短计时器修正输入时机，用精灵表与时间累加器驱动角色动作，
      把整张低分辨率画面缩放呈现，让像素画不再随窗口尺寸变形，
      再用图层与脚点 Y 排序安排 2D 世界的遮挡，
      用 seed 与连通性验证把随机世界变成可复现、可检查的关卡，
      用边法线与投影区分 AABB 误报和真正的凸形碰撞，
      再用扫掠检测接住一帧内的高速位移，用生成树算法保证迷宫连通且可复现，
      用事件总线让发布者与订阅者互不认识，最后用帧时间百分位找出平均 FPS 藏起来的尖刺，
      再把地图拆成瓦片数组，用一次坐标换算把碰撞查询缩小到玩家覆盖的几格，
      用 3×3 仿射矩阵统一缩放、旋转、剪切与平移，并用逆矩阵把鼠标拾取变回局部矩形测试，
      最后把守卫的视觉、听觉与攻击距离组织成决策树和行为树，观察 running 与抢占如何改变执行。
      再用无敌帧把持续接触拆成可读的单次伤害，用击退惯性与角落修正让受击和擦边跳跃都可预期。
      然后用 version 字段与迁移链把存档结构的变化挡在玩家之外，用场景栈把暂停、加载与房间切换
      组织成可恢复的层。
      每一步都只引入下一章需要的最小概念。
    </p>
    <div class="chapter-grid" data-chapter-grid></div>
  </section>

  <section class="home-section">
    <h2 class="section-title">七篇文献：补上交互之外的判断</h2>
    <p class="section-lead">
      有些主题不适合做成画布实验——难度曲线、感知公平、可访问性、测试策略，
      它们需要在文字里慢慢读。这七篇中文文献从原书对应章节重新组织，
      每篇都标出原文出处，并给出可勾选的检查清单。它们不是章节的替代品，
      而是实验之间的「为什么」。
    </p>
    <div class="chapter-grid" data-doc-grid></div>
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

  const docGrid = root.querySelector<HTMLElement>("[data-doc-grid]");
  if (docGrid) {
    for (const doc of docs) {
      docGrid.append(
        el(
          "a",
          { class: "chapter-card", attrs: { href: `#/docs/${doc.slug}` } },
          el("span", {
            class: "chapter-card-number",
            text: `${doc.number} · ${doc.kicker.split("·")[1]?.trim() ?? ""}`,
          }),
          el("span", { class: "chapter-card-title", text: doc.navTitle }),
          el("p", { class: "chapter-card-summary", text: doc.summary }),
          el("span", { class: "chapter-card-arrow", text: "阅读文献 →" }),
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
