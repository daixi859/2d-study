/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { chapters } from "../chapters";
import { docs } from "../docs/registry";
import { clearStage, createStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dashedLine, dotGrid, drawLabel } from "../core/draw";
import type { Vec2 } from "../core/vec2";

export function HomePage() {
  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <p className="hero-kicker">交互式学习工作区 · 基于开源电子书</p>
          <h1>
            <span className="hero-line">把 2D 游戏开发，</span>
            <span className="hero-line"><em>画在 Canvas 上。</em></span>
          </h1>
          <p className="hero-lead">
            每一章都从一个能玩的画布开始：先亲手制造卡顿、拖动形状、把角色送进墙里，
            再回头读公式。二十八章走完，你会有一个带主循环、碰撞、摄像机、寻路、存档与
            暂停的最小原型——不是看懂，而是能写出来。
          </p>
          <div className="hero-actions">
            <Link className="btn btn-accent" to="/ch/loop">从第 01 章开始</Link>
            <Link className="btn btn-ghost" to="/reference">打开速查表</Link>
          </div>
          <dl className="hero-stats">
            <div className="stat"><dt>章节</dt><dd>28</dd></div>
            <div className="stat"><dt>文献</dt><dd>7</dd></div>
            <div className="stat"><dt>技术栈</dt><dd>React 19 · TS</dd></div>
          </dl>
        </div>

        <div className="hero-visual">
          <div className="hero-card-head">
            <span>live canvas · requestAnimationFrame</span>
            <span className="live-dot" aria-hidden="true" />
          </div>
          <HeroCanvas />
          <div className="hero-card-foot">没有视频，没有截图：这是刚才实时渲染的像素。</div>
        </div>
      </section>

      <section className="home-section">
        <h2 className="section-title">先动手，再读公式</h2>
        <p className="section-lead">
          每个概念都配一块可以玩的画布。你可以先观察现象，再回到正文解释，最后用测验
          强迫自己回忆一次。这个顺序故意让学习“稍微费劲”，因为费劲的检索才会留下记忆。
        </p>
        <div className="how-grid">
          <div className="how-step">
            <span className="how-num">01</span>
            <h3>操作实验</h3>
            <p>拖动、暂停、注入卡顿。先让眼睛看到现象，产生问题。</p>
          </div>
          <div className="how-step">
            <span className="how-num">02</span>
            <h3>对照原文</h3>
            <p>每章页眉链接到电子书原文，代码片段可以一键复制到你的项目。</p>
          </div>
          <div className="how-step">
            <span className="how-num">03</span>
            <h3>用测验回忆</h3>
            <p>答错不公布答案，只给线索。回到画布再试一次，比重读一遍更有效。</p>
          </div>
        </div>
      </section>

      <section className="home-section">
        <h2 className="section-title">一条从像素到原型的路径</h2>
        <p className="section-lead">
          顺序不是按知识点分类，而是按“下一步非做不可”的理由排列：先让时间动起来，
          再让物体有方向，然后让它们相撞、被推开、进入同一扇摄像机窗口。
          每一步只引入下一章需要的最小概念。
        </p>
        <div className="chapter-grid">
          {chapters.map((chapter) => (
            <Link className="chapter-card" key={chapter.slug} to={`/ch/${chapter.slug}`}>
              <span className="chapter-card-number">{chapter.number}</span>
              <span className="chapter-card-title">{chapter.navTitle}</span>
              <p className="chapter-card-summary">{chapter.summary}</p>
              <span className="chapter-card-arrow">→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section">
        <h2 className="section-title">毕业作品：一局十分钟的展馆潜行</h2>
        <p className="section-lead">
          二十八章的系统不只需要被单独理解，还要在同一帧里排队。这个小组装把主循环、
          碰撞、摄像机、寻路、状态机、视野、暂停与存档装进同一个关卡：你是闭馆后还在馆里的
          人，要带走三件藏品，再避开三名守卫的视线。
        </p>
        <Link className="game-teaser" to="/game">
          <span className="game-teaser-poster" aria-hidden="true">
            <span className="game-teaser-mark">EX</span>
            <span className="game-teaser-cone" />
            <span className="game-teaser-diamond" />
            <span className="game-teaser-grid" />
          </span>
          <span className="game-teaser-copy">
            <span className="game-teaser-kicker">AFTER HOURS · 综合实践</span>
            <span className="game-teaser-title">闭馆之后</span>
            <span className="game-teaser-lead">
              三件藏品、三名守卫、一扇要带齐藏品才开的出口。蹲下、丢硬币、切断视线，
              然后从东南角离开。
            </span>
            <span className="game-teaser-meta">
              <span>10 分钟</span>
              <span>纯 Canvas</span>
              <span>无外部素材</span>
            </span>
            <span className="game-teaser-cta">进入展馆 →</span>
          </span>
        </Link>
      </section>

      <section className="home-section">
        <h2 className="section-title">七篇文献：补上交互之外的判断</h2>
        <p className="section-lead">
          难度曲线、感知公平、可访问性、测试策略——这些判断不适合做成画布实验，
          只能在文字里慢慢读。七篇文献从原书对应章节重新组织，标出出处，
          并附上可勾选的检查清单。
        </p>
        <div className="chapter-grid">
          {docs.map((doc) => (
            <Link className="chapter-card" key={doc.slug} to={`/docs/${doc.slug}`}>
              <span className="chapter-card-number">{doc.number}</span>
              <span className="chapter-card-title">{doc.navTitle}</span>
              <p className="chapter-card-summary">{doc.summary}</p>
              <span className="chapter-card-arrow">→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section">
        <h2 className="section-title">学习工作区说明</h2>
        <div className="home-note">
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
    </div>
  );
}

/** 首页右上角的实时画布：一条轨迹追着目标点，展示 Input → Update → Draw。 */
function HeroCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const stage = createStage(host, { aspect: 4 / 3 });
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
  }, []);

  return <div className="hero-stage" ref={hostRef} />;
}

