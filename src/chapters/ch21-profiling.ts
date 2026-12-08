/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 21 章：性能诊断。平均 FPS 会把偶发长帧压成一个好看的数；
 * 这里用真实的 rAF 帧间隔建立有界样本窗口，对照 P50/P95 与超预算帧数。
 */
import {
  FrameStatsBuffer,
  type FrameStatsSummary,
} from "../core/frameStats";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { createReadoutClock, startLoop } from "../core/loop";
import { dashedLine, dotGrid, drawLabel, roundRectPath } from "../core/draw";
import {
  button,
  rangeControl,
  readout,
  segmentedControl,
  toggleControl,
} from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const ARENA = { x: 24, y: 44, width: 672, height: 202 };
const PANEL = { x: 24, y: 262, width: 672, height: 126 };

const CHART = { x: PANEL.x + 12, y: PANEL.y + 30, width: 338, height: 68 };
const HIST = { x: PANEL.x + 366, y: PANEL.y + 30, width: 94, height: 68 };
const STATS = { x: PANEL.x + 476, width: 184 };

const SAMPLE_CAPACITY = 150;
const FRAME_BUDGET_MS = 16.7;
/** 超过这个间隔多半是标签页恢复或系统挂起，不是游戏负载。 */
const MAX_SAMPLE_MS = 200;
const DEFAULT_PARTICLES = 1200;
const MIN_PARTICLES = 200;
const MAX_PARTICLES = 5000;
const PROBE_RADIUS = 76;
const PROBE_FORCE = 1300;
const MAX_PARTICLE_SPEED = 420;
const STALL_FRAMES = 4;
const STALL_MS = 45;
const MAX_STALL_QUEUE = 24;
const TAU = Math.PI * 2;

const PARTICLE_COLORS = ["#f0c674", "#6fb3c0", "#e07a5f"] as const;

const COLORS = {
  bg: "#050b0f",
  arenaEdge: "rgba(240,198,116,0.18)",
  text: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  green: "#8fd3a3",
  accent: "#e07a5f",
  panel: "rgba(10,20,27,0.94)",
  panelEdge: "rgba(255,255,255,0.11)",
  panelRow: "rgba(255,255,255,0.07)",
  grid: "rgba(255,255,255,0.035)",
} as const;

type ViewMode = "avg" | "distribution";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  tone: number;
}

interface Probe {
  x: number;
  y: number;
  active: boolean;
}

interface SceneView {
  particles: readonly Particle[];
  probe: Probe;
  samples: readonly number[];
  summary: FrameStatsSummary;
  mode: ViewMode;
  sampling: boolean;
  paused: boolean;
  stalling: boolean;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      优化之前先诊断。平均 60 FPS 只说明“这几十帧平均下来还不错”，
      并不保证每一帧都在预算内。60 Hz 下每帧只有 16.7ms（1000 / 60），
      偶发的一两个 50ms 长帧会被平均数摊薄，玩家却会明确看到顿挫。
      原书也提醒：FPS 计数有时在讲另一个故事，先确认它是不是被 VSync
      或帧率上限固定住了。本实验统一用 60 Hz 的 16.7ms 做预算线；
      144 Hz 屏幕的单帧预算约为 6.9ms，平均 FPS 也会更高。
    </p>
    <p>
      拖动“负载”滑块改变粒子数量，观察平均 FPS 与帧时间怎样变化。
      点“注入卡顿”会在接下来的 4 帧里各额外忙等 45ms；实际测到的帧长还会叠加
      正常帧工作，所以通常超过 45ms。连续点击可以累加。点“暂停”只冻结粒子运动，
      性能面板仍在采样。
      在画布内按住并拖动，会推开附近的粒子，给每帧增加一点计算量。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 21 · 帧时间与预算</span>
      <span class="demo-eyebrow">Canvas · performance.now → ring buffer → percentiles</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      面板里的折线来自相邻两次 requestAnimationFrame 的 now 之差，不是预置曲线。
      金色虚线是 16.7ms 预算；切换“只看平均 FPS / 看帧时间分布”，
      比较平均值与 P50、P95、超预算帧数对同一段样本的不同描述。
      采样会忽略超过 200ms 的帧间隔（多半是标签页挂起）；这类超长卡顿应交给
      浏览器 Performance 录制确认。读数取决于你的硬件；如果负载拉满仍然稳定，
      说明这套绘制还没触及这台机器的瓶颈。
    </p>
  </div>

  <section class="lesson-section">
    <h2>平均 FPS 是压缩过的信息</h2>
    <p>
      把最近 150 帧的帧时间放进环形缓冲，写满后覆盖最旧的一帧。
      平均帧时间取总和除以样本数，平均 FPS 则是 <code>1000 / 平均帧时间</code>。
      P50 是排序后位于中间的那一帧：至少一半样本不超过它；P95 表示至少 95% 的帧
      不超过这个值（两者都用最近秩）。它们描述的是同一段样本的不同位置，
      不是互相替代的指标。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>读数</th><th>回答的问题</th><th>容易漏掉什么</th></tr>
        </thead>
        <tbody>
          <tr><td>平均 FPS</td><td>平均每秒画多少帧（由平均帧时间换算）</td><td>长帧被大量正常帧摊薄</td></tr>
          <tr><td>P50 帧时间</td><td>典型的一帧有多长</td><td>看不到尾部偶尔出现的慢帧</td></tr>
          <tr><td>P95 帧时间</td><td>慢的那一端有多慢</td><td>按定义仍会忽略最慢的约 5%</td></tr>
          <tr><td>超预算帧数</td><td>有多少帧严格超过 16.7ms</td><td>不说明超了多久，需要和 P95 一起看</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      这正是只看平均值的陷阱：150 帧里只有几个尖峰时，平均值可能只掉一点点，
      P95 也未必越过预算线，但“超预算帧数”会直接把它们数出来。
      反过来，如果 P95 明显高于预算，说明慢帧已经不是偶发事件，
      该去找负载、绘制调用或内存方面的原因了。
    </p>
  </section>

  <section class="lesson-section">
    <h2>先问：真的需要 profiling 吗？</h2>
    <p>
      原书把性能诊断放在优化之前，先列了一张检查表。FPS 停在 30、60、144
      这类特殊值，通常意味着 VSync 或帧率上限在起作用；画面抖动但 FPS
      仍显示满值，则要怀疑动画没有乘以 delta time。只有排除这些“看起来像
      性能问题”的情况，再去看任务管理器里的 CPU、GPU 与内存才有意义。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>现象</th><th>可能的瓶颈</th><th>先确认什么</th></tr>
        </thead>
        <tbody>
          <tr><td>FPS 长期贴着 25 / 30 / 60 / 144</td><td>VSync、帧率上限或引擎限制</td><td>限制是不是故意开启的</td></tr>
          <tr><td>画面卡顿，FPS 计数却很高</td><td>动画或移动没有乘 delta time</td><td>更新逻辑是否使用了 dt</td></tr>
          <tr><td>CPU 接近 100%，FPS 也很高</td><td>没有帧率限制，循环跑得越快越好</td><td>先加帧率限制，再看单帧工作</td></tr>
          <tr><td>CPU 不高，GPU 很忙</td><td>绘制调用太多、每帧反复提交</td><td>能否批处理或用图集减少 draw call</td></tr>
          <tr><td>内存随运行时间持续上涨</td><td>对象或资源没有释放，疑似内存泄漏</td><td>观察进程内存曲线与清理逻辑</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      浏览器里没有原生游戏那样直接的 CPU、GPU 与内存读数，但 DevTools 的
      Performance 面板和本实验的帧时间分布能回答类似的问题：是每帧稳定地慢，
      还是偶发长帧？暂停粒子后帧时间是否下降？把负载调低后 P95 是否跟着降？
      先找到触发条件，再决定改什么。
    </p>
    <div class="callout">
      <p class="callout-title">一次只改一件事</p>
      <p>
        先固定负载与窗口大小，记录一组基线；只改一个变量，再用同样的测量方式复测。
        不要凭“这个写法应该更快”下结论，也不要把某台机器上的数字当成通用承诺。
        测量的价值在于比较，而不是某个绝对 FPS。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>把测量写进主循环</h2>
    <p>
      环形缓冲让内存占用固定：写满以后只覆盖最旧的一帧，活跃窗口始终是最近
      150 帧。百分位用最近秩：先把样本升序排序，再取第
      <code>ceil(p / 100 × n)</code> 个值。样本很少时 P95 可能直接等于最大值，
      这是最近秩的定义，不是 bug。
    </p>
    <div data-code-stats></div>
    <p>
      采样时不要拿 <code>startLoop</code> 提供的 <code>dt</code> 当帧时间：
      它被夹在 0.1 秒，超过 100ms 的长帧会被低估。用相邻两次 <code>now</code>
      的差，才能看到真实的长帧。标签页恢复时 rAF 暂停造成的超大间隔
      应跳过，否则一次切后台就会污染整段统计。
    </p>
    <div data-code-sample></div>
    <div class="callout">
      <p class="callout-title">P95 也有盲区</p>
      <p>
        P95 按定义允许约 5% 的样本落在它上面。窗口里的尖峰少于 5% 时，
        P95 可能看起来仍然正常，超预算帧数却会如实增加。
        所以本实验同时显示平均值、P50、P95 与超预算帧数：
        先用它们判断问题的形状，再用浏览器性能工具定位具体的函数或绘制调用。
      </p>
    </div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const frameStatsCode = `// 有界环形缓冲：写满后覆盖最旧的一帧
export class FrameStatsBuffer {
  readonly capacity: number;
  readonly budgetMs: number;
  private readonly values: Float64Array;
  private start = 0;   // 最旧样本的位置
  private count = 0;   // 当前样本数

  constructor(
    { capacity = 150, budgetMs = 1000 / 60 }:
    { capacity?: number; budgetMs?: number } = {},
  ) {
    this.capacity = Math.max(1, Math.floor(capacity));
    this.budgetMs = budgetMs;
    this.values = new Float64Array(this.capacity);
  }

  push(frameMs: number): void {
    if (!Number.isFinite(frameMs) || frameMs < 0) return;
    const index = (this.start + this.count) % this.capacity;
    if (this.count < this.capacity) {
      this.values[index] = frameMs;
      this.count += 1;
    } else {
      this.values[this.start] = frameMs;
      this.start = (this.start + 1) % this.capacity;
    }
  }

  toArray(): number[] {
    const result: number[] = [];
    for (let i = 0; i < this.count; i += 1) {
      result.push(this.values[(this.start + i) % this.capacity]);
    }
    return result;
  }

  summary(): FrameStatsSummary {
    const sorted = this.toArray().sort((a, b) => a - b);
    if (sorted.length === 0) {
      return {
        count: 0, meanMs: 0, fps: 0, p50Ms: 0, p95Ms: 0,
        maxMs: 0, overBudget: 0, overBudgetRatio: 0,
        budgetMs: this.budgetMs,
      };
    }

    const meanMs =
      sorted.reduce((sum, ms) => sum + ms, 0) / sorted.length;
    const overBudget =
      sorted.filter((ms) => ms > this.budgetMs).length;
    return {
      count: sorted.length,
      meanMs,
      fps: 1000 / meanMs,
      p50Ms: percentileFromSorted(sorted, 50),
      p95Ms: percentileFromSorted(sorted, 95),
      maxMs: sorted[sorted.length - 1],
      overBudget,
      overBudgetRatio: overBudget / sorted.length,
      budgetMs: this.budgetMs,
    };
  }

  reset(): void {
    this.start = 0;
    this.count = 0;
  }
}

// 最近秩：p95 表示至少 95% 的帧不超过这个值
function percentileFromSorted(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[Math.min(rank, sorted.length) - 1];
}`;

const sampleCode = `let lastNow: number | null = null;

startLoop((dt, now) => {
  // startLoop 的 dt 被夹在 0.1s；测量帧间隔要看相邻的 now。
  const frameMs = lastNow === null ? 0 : now - lastNow;
  lastNow = now;

  // 跳过标签页恢复时 rAF 暂停留下的超大间隔。
  if (frameMs > 0 && frameMs <= 200) {
    frameStats.push(frameMs);
  }

  updateParticles(dt);
  draw();
});`;

function createParticle(): Particle {
  const radius = 1 + Math.random() * 1.5;
  const angle = Math.random() * TAU;
  const speed = 24 + Math.random() * 58;
  const inset = radius + 6;
  return {
    x: ARENA.x + inset + Math.random() * (ARENA.width - inset * 2),
    y: ARENA.y + inset + Math.random() * (ARENA.height - inset * 2),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    tone: Math.floor(Math.random() * PARTICLE_COLORS.length),
  };
}

function rollingMean(samples: readonly number[], window: number): number[] {
  const result: number[] = [];
  let sum = 0;
  for (let index = 0; index < samples.length; index += 1) {
    sum += samples[index];
    if (index >= window) sum -= samples[index - window];
    result.push(sum / Math.min(index + 1, window));
  }
  return result;
}

function chartCeiling(summary: FrameStatsSummary): number {
  const needed = Math.max(summary.budgetMs * 1.35, summary.maxMs * 1.08, 33.4);
  for (const step of [33.4, 50, 66.8, 100, 150, 250]) {
    if (needed <= step) return step;
  }
  return 250;
}

function strokeSeries(
  ctx: CanvasRenderingContext2D,
  values: readonly number[],
  toX: (index: number) => number,
  toY: (value: number) => number,
  color: string,
  width: number,
): void {
  if (values.length === 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = "round";
  ctx.beginPath();
  values.forEach((value, index) => {
    const x = toX(index);
    const y = toY(value);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (values.length === 1) {
    ctx.arc(toX(0), toY(values[0]), 1.6, 0, TAU);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: "left" | "right",
  color: string,
): void {
  const font = "8px ui-monospace, Consolas, monospace";
  ctx.save();
  ctx.font = font;
  const padding = 7;
  const height = 18;
  const width = Math.ceil(ctx.measureText(text).width) + padding * 2;
  const left = align === "right" ? x - width : x;
  ctx.fillStyle = "rgba(5,10,13,0.86)";
  roundRectPath(ctx, left, y, width, height, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawLabel(ctx, text, left + padding, y + height / 2 + 0.5, {
    color,
    font,
    baseline: "middle",
  });
  ctx.restore();
}

function drawChart(
  ctx: CanvasRenderingContext2D,
  samples: readonly number[],
  summary: FrameStatsSummary,
  mode: ViewMode,
): void {
  const ceiling = chartCeiling(summary);
  const top = CHART.y + 4;
  const bottom = CHART.y + CHART.height;
  const toY = (ms: number): number =>
    bottom - (Math.min(Math.max(ms, 0), ceiling) / ceiling) * (bottom - top);
  const toX = (index: number): number => {
    const denominator = Math.max(1, samples.length - 1);
    return CHART.x + (index / denominator) * CHART.width;
  };

  ctx.save();
  ctx.strokeStyle = COLORS.panelRow;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CHART.x, top);
  ctx.lineTo(CHART.x + CHART.width, top);
  ctx.moveTo(CHART.x, bottom);
  ctx.lineTo(CHART.x + CHART.width, bottom);
  ctx.stroke();
  ctx.restore();

  drawLabel(ctx, `${ceiling.toFixed(0)} ms`, CHART.x, CHART.y - 2, {
    color: COLORS.dim,
    font: "7px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, "OLDEST", CHART.x, CHART.y + CHART.height + 11, {
    color: COLORS.dim,
    font: "7px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, "NOW", CHART.x + CHART.width, CHART.y + CHART.height + 11, {
    color: COLORS.dim,
    font: "7px ui-monospace, Consolas, monospace",
    align: "right",
  });

  const budgetY = toY(summary.budgetMs);
  dashedLine(
    ctx,
    CHART.x,
    budgetY,
    CHART.x + CHART.width,
    budgetY,
    "rgba(240,198,116,0.55)",
    [4, 4],
    1,
  );
  drawLabel(ctx, `${summary.budgetMs.toFixed(1)} ms`, CHART.x + CHART.width - 2, budgetY - 3, {
    color: COLORS.gold,
    font: "7px ui-monospace, Consolas, monospace",
    align: "right",
  });

  if (mode === "distribution" && summary.count > 0) {
    const p50Y = toY(summary.p50Ms);
    const p95Y = toY(summary.p95Ms);
    dashedLine(
      ctx,
      CHART.x,
      p50Y,
      CHART.x + CHART.width,
      p50Y,
      "rgba(143,211,163,0.5)",
      [2, 5],
      1,
    );
    dashedLine(
      ctx,
      CHART.x,
      p95Y,
      CHART.x + CHART.width,
      p95Y,
      "rgba(224,122,95,0.68)",
      [2, 4],
      1,
    );
  }

  if (samples.length > 0) {
    const series = mode === "avg" ? rollingMean(samples, 30) : samples;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(toX(0), bottom);
    series.forEach((ms, index) => {
      ctx.lineTo(toX(index), toY(ms));
    });
    ctx.lineTo(toX(series.length - 1), bottom);
    ctx.closePath();
    ctx.fillStyle = "rgba(240,198,116,0.07)";
    ctx.fill();
    ctx.restore();

    if (mode === "avg") {
      // 原始线保留为底噪：平均视角把它压平，但数据没有被隐藏。
      strokeSeries(ctx, samples, toX, toY, "rgba(219,226,229,0.18)", 1);
      strokeSeries(ctx, series, toX, toY, COLORS.gold, 1.8);
    } else {
      strokeSeries(ctx, series, toX, toY, COLORS.gold, 1.4);
    }
  }
}

function drawHistogram(
  ctx: CanvasRenderingContext2D,
  samples: readonly number[],
  summary: FrameStatsSummary,
): void {
  const ceiling = chartCeiling(summary);
  const bins = 18;
  const counts = new Array<number>(bins).fill(0);
  for (const ms of samples) {
    const index = Math.min(bins - 1, Math.floor((ms / ceiling) * bins));
    counts[Math.max(0, index)] += 1;
  }
  const maxCount = Math.max(1, ...counts);
  const barWidth = HIST.width / bins;
  const bottom = HIST.y + HIST.height;

  drawLabel(ctx, "DIST", HIST.x, HIST.y - 2, {
    color: COLORS.dim,
    font: "7px ui-monospace, Consolas, monospace",
  });

  counts.forEach((count, index) => {
    if (count === 0) return;
    const height = Math.max(3, (count / maxCount) * (HIST.height - 3));
    const binStart = (index / bins) * ceiling;
    ctx.fillStyle =
      binStart >= summary.budgetMs
        ? "rgba(224,122,95,0.82)"
        : "rgba(111,179,192,0.58)";
    ctx.fillRect(
      HIST.x + index * barWidth + 0.5,
      bottom - height,
      Math.max(1, barWidth - 1.5),
      height,
    );
  });

  ctx.strokeStyle = COLORS.panelRow;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(HIST.x, bottom);
  ctx.lineTo(HIST.x + HIST.width, bottom);
  ctx.stroke();

  const budgetX = HIST.x + (summary.budgetMs / ceiling) * HIST.width;
  dashedLine(ctx, budgetX, HIST.y, budgetX, bottom, "rgba(240,198,116,0.55)", [3, 4], 1);
}

function drawStatsColumn(
  ctx: CanvasRenderingContext2D,
  summary: FrameStatsSummary,
): void {
  const rows = [
    {
      label: "AVG FPS",
      value: summary.count > 0 ? summary.fps.toFixed(1) : "—",
      color: COLORS.text,
    },
    {
      label: "P50",
      value: summary.count > 0 ? `${summary.p50Ms.toFixed(1)} ms` : "—",
      color: COLORS.muted,
    },
    {
      label: "P95",
      value: summary.count > 0 ? `${summary.p95Ms.toFixed(1)} ms` : "—",
      color:
        summary.count === 0
          ? COLORS.dim
          : summary.p95Ms > summary.budgetMs
            ? COLORS.accent
            : COLORS.green,
    },
    {
      label: "OVER BUDGET",
      value:
        summary.count > 0 ? `${summary.overBudget} / ${summary.count}` : "—",
      color:
        summary.overBudget > 0
          ? COLORS.accent
          : summary.count > 0
            ? COLORS.green
            : COLORS.dim,
    },
  ];

  rows.forEach((row, index) => {
    const y = PANEL.y + 41 + index * 21;
    drawLabel(ctx, row.label, STATS.x, y, {
      color: COLORS.muted,
      font: "8px ui-monospace, Consolas, monospace",
      baseline: "middle",
    });
    drawLabel(ctx, row.value, STATS.x + STATS.width, y, {
      color: row.color,
      font: "10px ui-monospace, Consolas, monospace",
      align: "right",
      baseline: "middle",
    });
  });
}

function drawPanel(
  ctx: CanvasRenderingContext2D,
  samples: readonly number[],
  summary: FrameStatsSummary,
  mode: ViewMode,
  sampling: boolean,
): void {
  ctx.save();
  ctx.fillStyle = COLORS.panel;
  roundRectPath(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  drawLabel(ctx, "FRAME TIME · LAST 150 FRAMES", PANEL.x + 12, PANEL.y + 18, {
    color: COLORS.muted,
    font: "9px ui-monospace, Consolas, monospace",
  });
  const modeLabel = sampling
    ? mode === "avg"
      ? "30-FRAME MEAN"
      : "RAW + P50 / P95"
    : "SAMPLING OFF";
  drawLabel(ctx, modeLabel, PANEL.x + 224, PANEL.y + 18, {
    color: sampling ? COLORS.gold : COLORS.accent,
    font: "8px ui-monospace, Consolas, monospace",
  });
  drawLabel(
    ctx,
    `BUDGET ${summary.budgetMs.toFixed(1)} ms`,
    PANEL.x + PANEL.width - 12,
    PANEL.y + 18,
    {
      color: COLORS.gold,
      font: "8px ui-monospace, Consolas, monospace",
      align: "right",
    },
  );

  drawChart(ctx, samples, summary, mode);
  drawHistogram(ctx, samples, summary);
  drawStatsColumn(ctx, summary);
}

function drawScene(ctx: CanvasRenderingContext2D, scene: SceneView): void {
  const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  background.addColorStop(0, "#07121a");
  background.addColorStop(1, COLORS.bg);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  dotGrid(ctx, WORLD_W, WORLD_H, 24, COLORS.grid);

  drawLabel(ctx, "PROFILING · MEASURE FIRST", ARENA.x, 18, {
    color: COLORS.gold,
    font: "10px ui-monospace, Consolas, monospace",
  });
  drawLabel(ctx, "FRAME BUDGET 16.7 ms · RAF TIMESTAMPS", ARENA.x, 34, {
    color: COLORS.muted,
    font: "9px ui-monospace, Consolas, monospace",
  });

  ctx.save();
  const arenaGradient = ctx.createLinearGradient(0, ARENA.y, 0, ARENA.y + ARENA.height);
  arenaGradient.addColorStop(0, "rgba(11,23,30,0.92)");
  arenaGradient.addColorStop(1, "rgba(5,11,15,0.92)");
  ctx.fillStyle = arenaGradient;
  roundRectPath(ctx, ARENA.x, ARENA.y, ARENA.width, ARENA.height, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.arenaEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.save();
  roundRectPath(ctx, ARENA.x, ARENA.y, ARENA.width, ARENA.height, 6);
  ctx.clip();

  for (const particle of scene.particles) {
    ctx.fillStyle = PARTICLE_COLORS[particle.tone] ?? COLORS.gold;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, TAU);
    ctx.fill();
  }

  if (scene.probe.active) {
    ctx.strokeStyle = "rgba(240,198,116,0.68)";
    ctx.fillStyle = "rgba(240,198,116,0.05)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(scene.probe.x, scene.probe.y, PROBE_RADIUS, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(scene.probe.x, scene.probe.y, 2.5, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  drawPill(
    ctx,
    `${scene.particles.length} PARTICLES · ${scene.paused ? "PAUSED" : "RUNNING"}`,
    ARENA.x + 10,
    ARENA.y + 10,
    "left",
    scene.paused ? COLORS.gold : COLORS.muted,
  );
  drawPill(
    ctx,
    scene.sampling ? "SAMPLING ON" : "SAMPLING OFF",
    ARENA.x + ARENA.width - 10,
    ARENA.y + 10,
    "right",
    scene.sampling ? COLORS.green : COLORS.accent,
  );
  if (scene.stalling) {
    drawPill(
      ctx,
      `STALL +${STALL_MS}ms`,
      ARENA.x + ARENA.width - 10,
      ARENA.y + 32,
      "right",
      COLORS.accent,
    );
  }
  ctx.restore();

  drawPanel(ctx, scene.samples, scene.summary, scene.mode, scene.sampling);
}

export const profilingChapter: Chapter = {
  slug: "profiling",
  number: "21",
  navTitle: "性能诊断",
  title: "性能诊断：先测量，再下结论",
  subtitle: "用真实帧时间看平均 FPS 藏起来的尖峰，再决定要不要优化。",
  kicker: "第 21 章 · 优化之前",
  summary:
    "调整粒子负载、注入卡顿，对照平均 FPS、P50/P95 与超预算帧，练习先测量再优化。",
  source: {
    path: "chapters/007_Refining/004_Optimization_Profiling/002_Profiling.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/004_Optimization_Profiling/002_Profiling.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !readoutsHost) return () => undefined;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    stage.canvas.setAttribute(
      "aria-label",
      "性能诊断演示：调整粒子负载、注入卡顿，观察帧时间分布与预算线",
    );

    const stats = new FrameStatsBuffer({
      capacity: SAMPLE_CAPACITY,
      budgetMs: FRAME_BUDGET_MS,
    });

    const particles: Particle[] = [];
    const probe: Probe = { x: ARENA.x + ARENA.width / 2, y: ARENA.y + ARENA.height / 2, active: false };

    let paused = false;
    let sampling = true;
    let viewMode: ViewMode = "avg";
    let stallFramesLeft = 0;
    let lastNow: number | null = null;
    let view = { scale: 1, x: 0, y: 0 };

    function setParticleCount(count: number): void {
      const target = Math.max(MIN_PARTICLES, Math.min(MAX_PARTICLES, Math.round(count)));
      while (particles.length < target) particles.push(createParticle());
      if (particles.length > target) particles.length = target;
    }

    setParticleCount(DEFAULT_PARTICLES);

    const loadControl = rangeControl({
      label: "负载",
      min: MIN_PARTICLES,
      max: MAX_PARTICLES,
      step: 100,
      value: DEFAULT_PARTICLES,
      format: (value) => `${Math.round(value)} 粒子`,
    });
    const pauseButton = button("暂停");
    const stallButton = button("注入卡顿");
    const samplingControl = toggleControl("采样", true);
    const clearButton = button("清空样本");
    const viewControl = segmentedControl<ViewMode>(
      "性能视角",
      [
        { value: "avg", label: "只看平均 FPS" },
        { value: "distribution", label: "看帧时间分布" },
      ],
      (value) => {
        viewMode = value;
      },
    );

    const fpsReadout = readout("平均 FPS");
    const p50Readout = readout("P50 帧时间");
    const p95Readout = readout("P95 帧时间");
    const overReadout = readout("超预算帧");
    readoutsHost.append(
      fpsReadout.root,
      p50Readout.root,
      p95Readout.root,
      overReadout.root,
    );

    function updateReadouts(summary: FrameStatsSummary): void {
      fpsReadout.value.textContent =
        summary.count > 0 ? summary.fps.toFixed(1) : "—";
      fpsReadout.value.classList.toggle("is-ok", summary.count > 0 && summary.fps >= 55);

      p50Readout.value.textContent =
        summary.count > 0 ? `${summary.p50Ms.toFixed(1)} ms` : "—";

      p95Readout.value.textContent =
        summary.count > 0 ? `${summary.p95Ms.toFixed(1)} ms` : "—";
      p95Readout.value.classList.toggle(
        "is-alert",
        summary.count > 0 && summary.p95Ms > summary.budgetMs,
      );
      p95Readout.value.classList.toggle(
        "is-ok",
        summary.count > 0 && summary.p95Ms <= summary.budgetMs,
      );

      overReadout.value.textContent =
        summary.count > 0
          ? `${summary.overBudget} / ${summary.count}`
          : "—";
      overReadout.value.classList.toggle("is-alert", summary.overBudget > 0);
      overReadout.value.classList.toggle(
        "is-ok",
        summary.count > 0 && summary.overBudget === 0,
      );
    }

    function updateParticles(dt: number): void {
      if (paused) return;

      for (const particle of particles) {
        if (probe.active) {
          const dx = particle.x - probe.x;
          const dy = particle.y - probe.y;
          const distanceSq = dx * dx + dy * dy;
          if (distanceSq > 1 && distanceSq < PROBE_RADIUS * PROBE_RADIUS) {
            const distance = Math.sqrt(distanceSq);
            const influence = 1 - distance / PROBE_RADIUS;
            const acceleration = PROBE_FORCE * influence * influence;
            particle.vx += (dx / distance) * acceleration * dt;
            particle.vy += (dy / distance) * acceleration * dt;
          }
        }

        const speedSq = particle.vx * particle.vx + particle.vy * particle.vy;
        if (speedSq > MAX_PARTICLE_SPEED * MAX_PARTICLE_SPEED) {
          const scale = MAX_PARTICLE_SPEED / Math.sqrt(speedSq);
          particle.vx *= scale;
          particle.vy *= scale;
        }

        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;

        const left = ARENA.x + particle.radius + 4;
        const right = ARENA.x + ARENA.width - particle.radius - 4;
        const top = ARENA.y + particle.radius + 4;
        const bottom = ARENA.y + ARENA.height - particle.radius - 4;

        if (particle.x < left) {
          particle.x = left;
          particle.vx = Math.abs(particle.vx);
        } else if (particle.x > right) {
          particle.x = right;
          particle.vx = -Math.abs(particle.vx);
        }

        if (particle.y < top) {
          particle.y = top;
          particle.vy = Math.abs(particle.vy);
        } else if (particle.y > bottom) {
          particle.y = bottom;
          particle.vy = -Math.abs(particle.vy);
        }
      }
    }

    function toWorld(event: PointerEvent): { x: number; y: number } {
      const point = pointerToStage(stage, event);
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    function insideArena(point: { x: number; y: number }): boolean {
      return (
        point.x >= ARENA.x &&
        point.x <= ARENA.x + ARENA.width &&
        point.y >= ARENA.y &&
        point.y <= ARENA.y + ARENA.height
      );
    }

    function onPointerDown(event: PointerEvent): void {
      const point = toWorld(event);
      if (!insideArena(point)) return;
      probe.x = point.x;
      probe.y = point.y;
      probe.active = true;
      stage.canvas.style.cursor = "crosshair";
      event.preventDefault();
    }

    function onPointerMove(event: PointerEvent): void {
      const point = toWorld(event);
      if (probe.active) {
        probe.x = point.x;
        probe.y = point.y;
        return;
      }
      stage.canvas.style.cursor = insideArena(point) ? "crosshair" : "default";
    }

    function onPointerUp(): void {
      probe.active = false;
    }

    function onPointerLeave(): void {
      if (!probe.active) stage.canvas.style.cursor = "default";
    }

    stage.canvas.addEventListener("pointerdown", onPointerDown);
    stage.canvas.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    loadControl.input.addEventListener("input", () => {
      setParticleCount(Number(loadControl.input.value));
    });

    pauseButton.addEventListener("click", () => {
      paused = !paused;
      pauseButton.textContent = paused ? "继续" : "暂停";
    });

    stallButton.addEventListener("click", () => {
      stallFramesLeft = Math.min(MAX_STALL_QUEUE, stallFramesLeft + STALL_FRAMES);
    });

    samplingControl.input.addEventListener("change", () => {
      sampling = samplingControl.input.checked;
    });

    clearButton.addEventListener("click", () => {
      stats.reset();
    });

    controlsHost.append(
      loadControl.root,
      pauseButton,
      stallButton,
      samplingControl.root,
      clearButton,
      viewControl,
    );

    function drawFrame(summary: FrameStatsSummary, samples: number[]): void {
      const scale = Math.min(stage.width / WORLD_W, stage.height / WORLD_H);
      const worldWidth = WORLD_W * scale;
      const worldHeight = WORLD_H * scale;
      const worldX = (stage.width - worldWidth) / 2;
      const worldY = (stage.height - worldHeight) / 2;
      view = { scale, x: worldX, y: worldY };

      const { ctx } = stage;
      clearStage(stage, COLORS.bg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(worldX, worldY, worldWidth, worldHeight);
      ctx.clip();
      ctx.translate(worldX, worldY);
      ctx.scale(scale, scale);
      drawScene(ctx, {
        particles,
        probe,
        samples,
        summary,
        mode: viewMode,
        sampling,
        paused,
        stalling: stallFramesLeft > 0,
      });
      ctx.restore();
    }

    function burnCpu(milliseconds: number): void {
      const end = performance.now() + milliseconds;
      while (performance.now() < end) {
        // 故意忙等：让这一帧真的变长，而不是伪造一条数据。
      }
    }

    const tickReadouts = createReadoutClock(100);
    const initialSamples = stats.toArray();
    drawFrame(stats.summary(), initialSamples);

    const stopLoop = startLoop((dt, now) => {
      const frameMs = lastNow === null ? 0 : now - lastNow;
      lastNow = now;

      if (sampling && frameMs > 0 && frameMs <= MAX_SAMPLE_MS) {
        stats.push(frameMs);
      }

      const stalling = stallFramesLeft > 0;
      if (stalling) {
        stallFramesLeft -= 1;
        burnCpu(STALL_MS);
      }

      updateParticles(dt);

      const summary = stats.summary();
      const samples = stats.toArray();
      drawFrame(summary, samples);
      tickReadouts(now, () => updateReadouts(summary));
    });

    const statsCodeHost = root.querySelector<HTMLElement>("[data-code-stats]");
    if (statsCodeHost) {
      statsCodeHost.append(codeBlock("frameStats.ts", frameStatsCode));
    }
    const sampleCodeHost = root.querySelector<HTMLElement>("[data-code-sample]");
    if (sampleCodeHost) {
      sampleCodeHost.append(codeBlock("measure-frame.ts", sampleCode));
    }

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "平均 FPS 显示 60，但玩家偶尔感到一下卡顿。第一步最合理的是什么？",
          options: [
            { text: "先把粒子数量减半，再看平均 FPS 是否回升" },
            { text: "把动画速度绑到固定 60 FPS，避免画面抖动" },
            {
              text: "先采样帧时间，看 P95 与超出 16.7ms 的帧数",
              correct: true,
            },
            { text: "直接用对象池重写粒子系统，省去测量步骤" },
          ],
          hint:
            "平均 FPS 把长帧和正常帧混成了一个数。你需要一个能描述“慢的那一端”的读数，先确认尖峰是否真的存在。",
          explanation:
            "平均 FPS 正常不代表每一帧都在预算内。先采样最近若干帧的帧时间，P95 和超预算帧数能暴露偶发长帧；确认触发条件与瓶颈类型后，再选择优化手段，并用同样的测量方式验证效果。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({
          slug: "raycasting",
          number: "22",
          navTitle: "射线与视线",
        }),
      );
    }

    updateReadouts(stats.summary());

    return () => {
      stopLoop();
      stage.canvas.removeEventListener("pointerdown", onPointerDown);
      stage.canvas.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      stage.destroy();
    };
  },
};
