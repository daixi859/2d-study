/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { clearStage, createStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { drawLabel, dashedLine } from "../core/draw";
import { button, el, readout } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const TRACK_SECONDS = 10;
const MAX_DT = 0.1;

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      游戏不是“连续运动”的。屏幕每秒只画出几十张静止图片，是大脑把它们补成了动画。
      主循环（game loop）就是那只不停翻页的手：<strong>读输入 → 更新世界 → 画出来</strong>，
      一圈又一圈，直到游戏结束。
    </p>
    <p>
      这一章不先背公式。我们先让两条时间线在同一块 Canvas 上赛跑：同样经历一次 450ms
      的卡顿，一个循环使用固定步长，另一个使用可变步长。你会亲眼看到“模拟时间”怎样
      被真实时间甩开。
    </p>
  </section>

  <section class="lesson-section">
    <h2>三个动作，一圈循环</h2>
    <p>
      无论是一个角色跳跃、一个菜单闪烁，还是一整张地图滚动，游戏循环都可以拆成三个
      依次执行的动作。拆开之后，代码的职责也会变得清楚：输入只负责记录意图，更新只负责
      改变世界状态，绘制只负责把当前状态翻译成像素。
    </p>
    <ol class="step-list">
      <li><strong>Process input</strong>：读取键盘、鼠标、手柄，记录“玩家想做什么”。</li>
      <li><strong>Update</strong>：根据时间推进物理、动画、AI 与游戏规则。</li>
      <li><strong>Draw</strong>：清空画布，按照画家算法从远到近绘制当前世界。</li>
    </ol>
    <p>
      原书把这种抽象称为 Input-Update-Draw。它也是后面所有章节的骨架：向量一章只写
      Update 里的数学，碰撞一章只改 Update 里的判定，摄像机一章只在 Draw 前插入一次
      坐标变换。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 01 · 时间步长赛跑</span>
      <span class="demo-eyebrow">Canvas · 实时</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      两条轨道都在推进各自“模拟出来的时间”。点击“注入 450ms 卡顿”会阻塞主线程一次，
      模拟真实项目里的一次加载尖峰；观察哪个球被真实时间甩得更远。
    </p>
  </div>

  <section class="lesson-section">
    <h2>时间步长：把运动挂到真实时间上</h2>
    <p>
      如果每帧都让角色前进固定的像素数，那么帧率一变，速度就变了。解决办法是引入
      <strong>delta time（时间步长，简称 dt）</strong>：它表示“上一帧到现在过去了多少秒”。
      于是 <code>position += velocity * dt</code> 描述的是速度，而不是“每帧位移”。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>策略</th><th>做法</th><th>优点</th><th>风险</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>固定步长</td>
            <td>永远传入 <code>1/60</code></td>
            <td>模拟稳定、可复现</td>
            <td>低帧率机器上整体变慢</td>
          </tr>
          <tr>
            <td>可变步长</td>
            <td>传入实测的 <code>dt</code></td>
            <td>跟得上真实时间</td>
            <td>尖峰会让物理“跳帧”甚至穿透</td>
          </tr>
          <tr>
            <td>半固定步长</td>
            <td>固定步长 + 累加器补步</td>
            <td>兼顾稳定与追赶</td>
            <td>补步过多会陷入死亡螺旋</td>
          </tr>
          <tr>
            <td>帧限制</td>
            <td>让一帧至少持续目标时长</td>
            <td>上限可控、省电</td>
            <td>只能限速，不能挽救低帧率</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">尖峰防护：先给 dt 封顶</p>
      <p>
        浏览器切回标签页、系统卡顿、资源加载，都会制造一个巨大的 <code>dt</code>。
        常见做法是 <code>dt = Math.min(measuredDt, 0.1)</code>：宁可让模拟暂时落后，
        也不让一个 2 秒的步长把角色送到地图外面。代价是模拟时间会欠账，正如演示里
        橙色球也会落后于“真实时间”虚线。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>两种写法，只差一行</h2>
    <p>
      下面的可变步长循环是大多数 2D 游戏原型的起点。把所有位移、速度、计时器都乘以
      <code>dt</code>，运动就与帧率解耦了。注意 <code>requestAnimationFrame</code>
      的时间戳是毫秒，除以 1000 才是秒。
    </p>
    <div data-code-variable></div>
    <p>
      如果你更看重确定性（例如回放、联机同步、稳定的碰撞检测），可以固定每次 Update
      的步长，再用累加器决定这一帧要跑几步。渲染仍然可以按屏幕刷新率进行。
    </p>
    <div data-code-fixed></div>
  </section>

  <section class="lesson-section">
    <h2>别忘了清屏与绘制顺序</h2>
    <p>
      每一帧都应该先清空画布，或者用背景色铺满。否则上一帧的像素会留下来，形成拖影与
      残影——原书用“没有清屏的 FPS 计数器”展示了这种 glitch。清屏之后，再按照画家算法
      从远到近绘制：背景、地图、敌人、玩家、UI。
    </p>
    <p>
      这也是为什么演示里每帧都以 <code>ctx.fillRect</code> 开始。看起来最无聊的一行，
      恰好是画面稳定的前提。
    </p>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

export const loopChapter: Chapter = {
  slug: "loop",
  number: "01",
  navTitle: "游戏循环",
  title: "游戏循环：让时间流动起来",
  subtitle: "输入、更新、绘制，以及固定步长与可变步长在卡顿尖峰下为何分道扬镳。",
  kicker: "第 01 章 · 游戏开发基础",
  summary: "亲手制造一次长帧，观察固定步长与可变步长如何被真实时间甩开。",
  source: {
    path: "chapters/004_GameDev_Basics/001_GameLoop.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/001_GameLoop.md",
  },
  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });

    let elapsed = 0;
    let fixedTime = 0;
    let variableTime = 0;
    let paused = false;
    let fps = 60;
    let lastDt = 0;
    let visible = false;
    const dtHistory: number[] = [];
    let stallTimer = 0;

    const pauseBtn = button("暂停");
    const stallBtn = button("注入 450ms 卡顿", "btn btn-accent");
    const resetBtn = button("重新开始");
    controlsHost.append(
      pauseBtn,
      stallBtn,
      resetBtn,
      el("span", {
        class: "control-hint",
        text: "卡顿按钮会让主线程真实阻塞 450ms",
      }),
    );

    const realReadout = readout("真实时间");
    const fixedReadout = readout("固定步长模拟");
    const variableReadout = readout("可变步长模拟");
    const fixedLagReadout = readout("固定步长落后");
    const variableLagReadout = readout("可变步长落后");
    const fpsReadout = readout("FPS");
    readoutsHost.append(
      realReadout.root,
      fixedReadout.root,
      variableReadout.root,
      fixedLagReadout.root,
      variableLagReadout.root,
      fpsReadout.root,
    );

    const readoutClock = createReadoutClock(100);

    const reset = () => {
      elapsed = 0;
      fixedTime = 0;
      variableTime = 0;
      lastDt = 0;
      fps = 60;
      dtHistory.length = 0;
    };

    pauseBtn.addEventListener("click", () => {
      paused = !paused;
      pauseBtn.textContent = paused ? "继续" : "暂停";
    });

    stallBtn.addEventListener("click", () => {
      if (stallTimer !== 0) return;
      stallBtn.disabled = true;
      stallBtn.textContent = "注入中…";
      stallTimer = window.setTimeout(() => {
        const until = performance.now() + 450;
        // 故意阻塞主线程：下一帧 rAF 会收到一个约 450ms 的 dt。
        while (performance.now() < until) {
          /* busy wait */
        }
        stallTimer = 0;
        stallBtn.disabled = false;
        stallBtn.textContent = "注入 450ms 卡顿";
      }, 60);
    });

    resetBtn.addEventListener("click", reset);

    const stopLoop = startLoop(
      (dt, now) => {
        lastDt = dt;
        if (!paused && visible) {
          elapsed += dt;
          fixedTime += 1 / 60;
          variableTime += Math.min(dt, MAX_DT);
          if (dt > 0) {
            fps = fps * 0.9 + (1 / dt) * 0.1;
          }
          // 赛道跑完后自动重开，避免两个球长期停在终点。
          if (elapsed >= TRACK_SECONDS) reset();
        }

        dtHistory.push(dt);
        if (dtHistory.length > 100) dtHistory.shift();

        draw();
        readoutClock(now, updateReadouts);
      },
      { maxDt: 1 },
    );

    function updateReadouts(): void {
      realReadout.value.textContent = `${elapsed.toFixed(2)} s`;
      fixedReadout.value.textContent = `${fixedTime.toFixed(2)} s`;
      variableReadout.value.textContent = `${variableTime.toFixed(2)} s`;
      fixedLagReadout.value.textContent = `${Math.max(0, (elapsed - fixedTime) * 1000).toFixed(0)} ms`;
      variableLagReadout.value.textContent = `${Math.max(0, (elapsed - variableTime) * 1000).toFixed(0)} ms`;
      fpsReadout.value.textContent = fps.toFixed(0);
    }

    function draw(): void {
      if (!visible) return;
      const { ctx, width, height } = stage;
      clearStage(stage, "#0d1117");

      // 窄画布使用紧凑布局：隐藏坐标轴标题，只保留赛道与一条 dt 火花线。
      const compact = width < 560 || height < 260;
      const left = compact ? 26 : 46;
      const right = width - (compact ? 22 : 46);
      const trackWidth = Math.max(10, right - left);
      const laneFixedY = height * (compact ? 0.36 : 0.34);
      const laneVariableY = height * (compact ? 0.64 : 0.57);
      const tickStep = compact ? 5 : 2;
      const timeToX = (seconds: number) =>
        left + (Math.min(seconds, TRACK_SECONDS) / TRACK_SECONDS) * trackWidth;

      // 赛道刻度：每秒一条细线，每两秒标一个数字。
      for (let second = 0; second <= TRACK_SECONDS; second++) {
        const x = timeToX(second);
        const major = second % tickStep === 0;
        ctx.strokeStyle = major ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.07)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, laneFixedY - 26);
        ctx.lineTo(x, laneVariableY + 26);
        ctx.stroke();
        if (major) {
          drawLabel(ctx, `${second}s`, x, laneVariableY + (compact ? 28 : 46), {
            color: "#69788a",
            align: "center",
          });
        }
      }

      // 两条轨道。
      for (const y of [laneFixedY, laneVariableY]) {
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
      }

      drawLabel(ctx, "固定步长 · 每帧固定 1/60 秒", left, laneFixedY - 18, {
        color: "#5b9bd5",
        font: "12px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "可变步长 · min(实测 dt, 100ms)", left, laneVariableY - 18, {
        color: "#e0a458",
        font: "12px ui-monospace, Consolas, monospace",
      });

      // 真实时间参考线：它不会等任何人。
      const realX = timeToX(elapsed);
      dashedLine(ctx, realX, laneFixedY - 30, realX, laneVariableY + 30, "#f0c674", [4, 4], 1.5);
      const labelX = Math.min(realX + 6, width - 14);
      drawLabel(ctx, `真实 ${elapsed.toFixed(2)}s`, labelX, laneFixedY - 34, {
        color: "#f0c674",
        align: labelX === realX + 6 ? "left" : "right",
        font: "11px ui-monospace, Consolas, monospace",
      });

      drawBall(ctx, timeToX(fixedTime), laneFixedY, "#5b9bd5", `${fixedTime.toFixed(2)}s`);
      drawBall(ctx, timeToX(variableTime), laneVariableY, "#e0a458", `${variableTime.toFixed(2)}s`);

      // 终点线。
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(right, laneFixedY - 18);
      ctx.lineTo(right, laneVariableY + 18);
      ctx.stroke();

      if (compact) {
        drawCompactDtGraph(ctx, height, left, right);
      } else {
        drawDtGraph(ctx, height, left, right);
      }
    }

    /** 窄屏只画 dt 火花线，不画标题与参考线。 */
    function drawCompactDtGraph(
      ctx: CanvasRenderingContext2D,
      height: number,
      graphLeft: number,
      graphRight: number,
    ): void {
      const bottom = height - 8;
      const top = height - 30;
      const graphHeight = bottom - top;
      const graphWidth = graphRight - graphLeft;
      if (graphHeight <= 4) return;

      drawLabel(ctx, "dt", graphLeft, top - 3, {
        color: "#5e6d7c",
        font: "9px ui-monospace, Consolas, monospace",
      });

      const slot = graphWidth / 100;
      dtHistory.forEach((dt, index) => {
        const barHeight = Math.min(dt / 0.2, 1) * graphHeight;
        if (barHeight < 1) return;
        ctx.fillStyle = dt > MAX_DT ? "#d85b45" : "rgba(91,155,213,0.55)";
        ctx.fillRect(graphLeft + index * slot, bottom - barHeight, Math.max(1, slot - 1), barHeight);
      });
    }

    function drawBall(
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      color: string,
      label: string,
    ): void {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#0d1117";
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const alignRight = x > stage.width - 90;
      drawLabel(ctx, label, alignRight ? x - 14 : x + 14, y + 4, {
        color,
        align: alignRight ? "right" : "left",
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    function drawDtGraph(
      ctx: CanvasRenderingContext2D,
      height: number,
      graphLeft: number,
      graphRight: number,
    ): void {
      const top = height * 0.74;
      const bottom = height - 34;
      const graphHeight = bottom - top;
      const graphWidth = graphRight - graphLeft;
      if (graphHeight <= 4 || graphWidth <= 4) return;

      drawLabel(ctx, "每帧 dt（最近 100 帧）", graphLeft, top - 8, {
        color: "#8798aa",
        font: "11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "红色 = 超过 100ms 的尖峰", graphRight, top - 8, {
        color: "#8b6b5a",
        align: "right",
        font: "11px ui-monospace, Consolas, monospace",
      });

      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(graphLeft, bottom);
      ctx.lineTo(graphRight, bottom);
      ctx.stroke();

      const slot = graphWidth / 100;
      dtHistory.forEach((dt, index) => {
        const barHeight = Math.min(dt / 0.2, 1) * graphHeight;
        if (barHeight < 1) return;
        ctx.fillStyle = dt > MAX_DT ? "#d85b45" : "rgba(91,155,213,0.55)";
        ctx.fillRect(graphLeft + index * slot, bottom - barHeight, Math.max(1, slot - 1), barHeight);
      });

      // 60 FPS 参考线。
      const refY = bottom - (1 / 60 / 0.2) * graphHeight;
      dashedLine(ctx, graphLeft, refY, graphRight, refY, "rgba(240,198,116,0.45)", [3, 5], 1);
      drawLabel(ctx, "60 FPS", graphRight, refY - 4, {
        color: "rgba(240,198,116,0.6)",
        align: "right",
        font: "10px ui-monospace, Consolas, monospace",
      });

      drawLabel(ctx, `最近一帧 ${(lastDt * 1000).toFixed(1)}ms`, graphLeft, bottom + 18, {
        color: "#8798aa",
        font: "11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "赛道 10 秒", graphRight, bottom + 18, {
        color: "#69788a",
        align: "right",
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    const codeSlot = root.querySelector<HTMLElement>("[data-code-variable]");
    if (codeSlot) {
      codeSlot.append(
        codeBlock(
          "variable-timestep.ts",
          `const MAX_DT = 0.1; // 100ms，防止切回标签页时的巨大步长
let last = performance.now();

function frame(now: number) {
  // rAF 的时间戳是毫秒；除以 1000 变成秒。
  const dt = Math.min((now - last) / 1000, MAX_DT);
  last = now;

  update(dt); // 所有运动都乘以 dt
  draw();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);`,
        ),
      );
    }

    const fixedCodeSlot = root.querySelector<HTMLElement>("[data-code-fixed]");
    if (fixedCodeSlot) {
      fixedCodeSlot.append(
        codeBlock(
          "fixed-timestep-accumulator.ts",
          `const STEP = 1 / 60;
let accumulator = 0;
let last = performance.now();

function frame(now: number) {
  const frameTime = Math.min((now - last) / 1000, 0.25);
  last = now;
  accumulator += frameTime;

  // 用固定步长补足这一帧欠下的模拟时间。
  while (accumulator >= STEP) {
    update(STEP);
    accumulator -= STEP;
  }

  draw(); // 渲染可以按屏幕刷新率进行
  requestAnimationFrame(frame);
}`,
        ),
      );
    }

    const quizSlot = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizSlot) {
      quizSlot.append(
        quizCard({
          question: "固定步长循环 dt = 1/60 在只能跑到 30 FPS 的电脑上，游戏会怎样？",
          options: [
            { text: "游戏变为两倍速度" },
            { text: "运动减半，模拟变慢", correct: true },
            { text: "画面撕裂，速度不变" },
            { text: "自动改用可变步长" },
          ],
          hint: "数一数：30 FPS 时，每秒只执行 30 次 update，而每次 update 只推进 1/60 秒。",
          explanation:
            "每帧固定推进 1/60 秒，帧率减半意味着每秒推进的模拟时间也减半，游戏整体变慢。这正是固定步长最典型的缺陷。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "vectors", number: "02", navTitle: "向量与运动" }),
      );
    }

    // 离开视口时不计时，重新进入视口时重置比赛。
    // 这样用户滚动到演示时，总能看到一次从 0 开始的完整实验。
    const observer = new IntersectionObserver(
      (entries) => {
        const nextVisible = entries[0]?.isIntersecting ?? false;
        if (nextVisible && !visible) reset();
        visible = nextVisible;
      },
      { threshold: 0.35 },
    );
    observer.observe(stageHost);

    return () => {
      stopLoop();
      stage.destroy();
      observer.disconnect();
      if (stallTimer !== 0) window.clearTimeout(stallTimer);
    };
  },
};
