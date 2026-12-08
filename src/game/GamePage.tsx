/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 游戏的页面层：React 负责结构与说明，effect 把键盘、固定步长、渲染与存档接到 sim 上。
 * 规则与绘制都在别的文件里，这里只负责“跑起来”和“把状态说给人听”。
 */
import { Fragment, useEffect, useRef } from "react";
import { createFixedStep } from "../core/fixedStep";
import { startLoop } from "../core/loop";
import { createStage } from "../core/stage";
import { CodeBlock } from "../ui/CodeBlock";
import { QuizCard } from "../ui/QuizCard";
import { createMuseum } from "./layout";
import { drawGame } from "./render";
import {
  createGameState,
  setViewport,
  stepGame,
  type GameInput,
  type GameState,
} from "./sim";
import {
  formatDuration,
  isNewBest,
  loadRecord,
  recordRun,
  saveRecord,
  type RunRecord,
  type StorageLike,
} from "./record";

// 模拟固定跑 60Hz；渲染则跟着浏览器刷新率。两者用 createFixedStep 解耦。
const STEP = 1 / 60;

/** 选卡片当前展示的是哪一页；null 表示没有弹层（正在游戏）。 */
type OverlayMode = "start" | "pause" | "caught" | "won";

interface GameApi {
  primary: () => void;
  secondary: () => void;
  restart: () => void;
  setPaused: (value: boolean) => void;
}

const frameCode = [
  "const steps = clock.advance(dt);",
  "for (let i = 0; i < steps; i += 1) {",
  "  stepGame(state, input, layout, clock.step);",
  "}",
  "",
  "// stepGame 内部：",
  "stepPlayer(...);      // 1. 玩家先移动",
  "stepGuards(...);      // 2. 守卫用“现在的你”判定视野",
  "updateAlarm(...);     // 3. 被看见的时间累加",
  "collectRelics(...);   // 4. 展台按距离拾取",
  "checkExit(...);       // 5. 三件齐了才放行",
].join("\n");

const reuseCode = [
  "const camera = createCamera2D(960, 540);",
  "followCamera(camera, player.pos, {",
  "  deadzoneX: 0.16,",
  "  world: { width: 1600, height: 960 },",
  "});",
  "",
  "const clock = createFixedStep({ step: 1 / 60, maxSteps: 4 });",
  "const sensor = guardSensor(guard, player.crouch);",
  "const seen = canPerceive(sensor, player.pos, map);",
  "const blocked = raycastTiles(map, guard.pos, player.pos).blocked;",
].join("\n");

const gameQuiz = {
  question: "守卫丢失视线后，为什么先去“最后看见你”的位置，而不是你当前的位置？",
  hint: "想想守卫真正掌握的信息是什么。",
  options: [
    { text: "因为它跑得比你快，想绕到你前面" },
    { text: "因为声音会传得比视线更远" },
    { text: "最后看见的位置是它唯一确定的信息", correct: true },
    { text: "因为 A* 只能搜索已经走过的格子" },
  ],
  explanation:
    "守卫没有“全知”的位置数据，它只有上一帧的目击点。去那里搜查既公平，" +
    "也给玩家留下“切断视线后换方向”的解法；直接追当前位置等于作弊。",
};

const mechanicRows: Array<[string, string, string]> = [
  ["固定步长", "01", "守卫与警戒都按 1/60 秒推进，掉帧时宁可慢放"],
  ["向量与归一化", "02", "斜向移动不会比直走更快，朝向由速度决定"],
  ["瓦片分轴碰撞", "03 / 05 / 23", "先 x 后 y，贴墙时也能沿着墙滑"],
  ["摄像机死区", "04", "角色在中央小区域活动，镜头不跟着抖"],
  ["守卫状态机", "09", "巡逻 → 起疑 → 追捕 → 搜查 → 归位"],
  ["A* 寻路", "07", "追捕时绕开中央雕塑与柱廊，不穿墙"],
  ["扇形视野 + 瓦片射线", "22", "画出来的锥形就是实际判定，不撒谎"],
  ["声音与事件", "20", "硬币只广播位置，不广播你的实时坐标"],
  ["失败反馈", "26", "警戒条、屏幕红晕、守卫头顶的 ? 与 !"],
  ["场景栈与暂停", "28", "暂停冻结模拟，但保留最后一帧画面"],
  ["存档", "27", "只存最好成绩与局数，坏数据回到默认值"],
  ["深度排序", "06 / 15", "按脚底 y 排序，角色能站到展台的前面或后面"],
];

const kitItems: Array<[string, string]> = [
  ["fixedStep", "把真实帧间隔换成固定 update；advance(dt) 返回本帧步数。"],
  ["camera2d", "死区跟随、世界边界钳制、世界与屏幕坐标互转。"],
  ["gridRay", "DDA 瓦片射线，回答“这面墙挡不挡得住这条线”。"],
  ["senses", "扇形加射线合成感知，并输出与判定同源的视野多边形。"],
];

export function GamePage() {
  const stageRef = useRef<HTMLDivElement>(null!);
  const screenRef = useRef<HTMLDivElement>(null!);
  const cabinetRef = useRef<HTMLDivElement>(null!);
  const notesRef = useRef<HTMLDivElement>(null!);
  const overlayRef = useRef<HTMLDivElement>(null!);
  const overlayKickerRef = useRef<HTMLParagraphElement>(null!);
  const overlayTitleRef = useRef<HTMLHeadingElement>(null!);
  const overlayTextRef = useRef<HTMLParagraphElement>(null!);
  const primaryRef = useRef<HTMLButtonElement>(null!);
  const secondaryRef = useRef<HTMLButtonElement>(null!);
  const relicRef = useRef<HTMLSpanElement>(null!);
  const coinRef = useRef<HTMLSpanElement>(null!);
  const timeRef = useRef<HTMLSpanElement>(null!);
  const bestRef = useRef<HTMLSpanElement>(null!);
  const alertValueRef = useRef<HTMLSpanElement>(null!);
  const alertFillRef = useRef<HTMLSpanElement>(null!);
  const visionRef = useRef<HTMLInputElement>(null!);
  const pathRef = useRef<HTMLInputElement>(null!);
  const freezeRef = useRef<HTMLInputElement>(null!);
  const apiRef = useRef<GameApi | null>(null);

  useEffect(() => {
    const stageHost = stageRef.current;
    const screen = screenRef.current;
    const cabinet = cabinetRef.current;
    const overlayRoot = overlayRef.current;
    const overlayKicker = overlayKickerRef.current;
    const overlayTitle = overlayTitleRef.current;
    const overlayText = overlayTextRef.current;
    const primaryButton = primaryRef.current;
    const secondaryButton = secondaryRef.current;
    const relicValue = relicRef.current;
    const coinValue = coinRef.current;
    const timeValue = timeRef.current;
    const bestValue = bestRef.current;
    const alertValue = alertValueRef.current;
    const alertFill = alertFillRef.current;
    const visionToggle = visionRef.current;
    const pathToggle = pathRef.current;
    const freezeToggle = freezeRef.current;
    if (
      !stageHost || !screen || !cabinet || !overlayRoot || !overlayKicker ||
      !overlayTitle || !overlayText || !primaryButton || !secondaryButton ||
      !relicValue || !coinValue || !timeValue || !bestValue || !alertValue ||
      !alertFill || !visionToggle || !pathToggle || !freezeToggle
    ) {
      return undefined;
    }

    // 一个 AbortController 管掉所有 DOM 监听：清理时 abort() 一次全部解除。
    const layout = createMuseum();
    const abort = new AbortController();

    // 舞台、固定步长时钟、初始状态。三者生命周期都跟着这个页面。
    const stage = createStage(stageHost, { aspect: 16 / 9, fallbackWidth: 960 });
    const clock = createFixedStep({ step: STEP, maxSteps: 4 });
    let state: GameState = createGameState(layout, {
      width: stage.width,
      height: stage.height,
    });
    const storage = getStorage();
    let record: RunRecord = loadRecord(storage);
    let started = false;
    let paused = false;
    let finished = false;
    let overlayMode: OverlayMode | null = null;
    let coinQueued = false;
    const keys = new Set<string>();

    const setText = (node: HTMLElement, text: string): void => {
      if (node.textContent !== text) node.textContent = text;
    };

    function updateHud(): void {
      setText(relicValue, state.relics.length + " / " + layout.relics.length);
      setText(coinValue, state.player.coins + " 枚");
      setText(timeValue, formatDuration(state.elapsed * 1000));
      setText(bestValue, record.bestMs === null ? "—" : formatDuration(record.bestMs));

      const alarm = Math.round(state.alarm);
      const label = alarm >= 60 ? "危险" : alarm >= 25 ? "起疑" : "低";
      setText(alertValue, label + " " + alarm);
      alertFill.style.width = Math.min(100, alarm) + "%";
      alertFill.classList.toggle("is-warn", alarm >= 25 && alarm < 60);
      alertFill.classList.toggle("is-danger", alarm >= 60);
    }

    function openOverlay(mode: OverlayMode): void {
      overlayMode = mode;
      overlayRoot.hidden = false;
      if (mode === "start") {
        overlayKicker.textContent = "AFTER HOURS";
        overlayTitle.textContent = "闭馆之后";
        overlayText.textContent =
          "带齐三件藏品，从东南出口离开。WASD 移动，Shift 蹲伏，" +
          "E 丢硬币制造噪音，Esc 暂停。";
        primaryButton.textContent = "开始潜入";
        secondaryButton.textContent = "先看复用说明";
      } else if (mode === "pause") {
        overlayKicker.textContent = "PAUSED";
        overlayTitle.textContent = "暂停";
        overlayText.textContent = "守卫不会在你离开时移动。按 Esc 或继续回到展馆。";
        primaryButton.textContent = "继续";
        secondaryButton.textContent = "重新开始";
      } else if (mode === "won") {
        overlayKicker.textContent = "ESCAPED";
        overlayTitle.textContent = "得手了";
        overlayText.textContent = resultLine(true);
        primaryButton.textContent = "再来一局";
        secondaryButton.textContent = "看复用说明";
      } else {
        overlayKicker.textContent = "CAUGHT";
        overlayTitle.textContent = "被发现了";
        overlayText.textContent = resultLine(false);
        primaryButton.textContent = "再来一局";
        secondaryButton.textContent = "看复用说明";
      }
      primaryButton.focus({ preventScroll: true });
    }

    function resultLine(won: boolean): string {
      const time = formatDuration(state.elapsed * 1000);
      const relics = state.relics.length + " / " + layout.relics.length;
      const best = record.bestMs === null ? "—" : formatDuration(record.bestMs);
      if (won) {
        return "用时 " + time + "，藏品 " + relics + "，硬币 " +
          state.stats.coinsUsed + " 枚。最佳 " + best + "。";
      }
      return (state.caughtReason ?? "被守卫发现") + "。用时 " + time +
        "，藏品 " + relics + "。最佳 " + best + "。";
    }

    function closeOverlay(): void {
      overlayRoot.hidden = true;
      overlayMode = null;
    }

    function setPaused(value: boolean): void {
      if (!started || state.phase !== "playing" || finished) return;
      paused = value;
      clock.reset();
      keys.clear();
      coinQueued = false;
      if (value) openOverlay("pause");
      else {
        closeOverlay();
        screen.focus({ preventScroll: true });
      }
    }

    function finishRun(): void {
      if (finished) return;
      finished = true;
      const won = state.phase === "won";
      const newBest = isNewBest(record, state.elapsed * 1000, won);
      record = recordRun(record, state.elapsed * 1000, won);
      saveRecord(storage, record);
      if (newBest) {
        state.toast = { text: "新纪录 · " + formatDuration(state.elapsed * 1000), ttl: 3 };
      }
      openOverlay(won ? "won" : "caught");
    }

    function restart(): void {
      state = createGameState(layout, { width: stage.width, height: stage.height });
      clock.reset();
      started = true;
      paused = false;
      finished = false;
      coinQueued = false;
      keys.clear();
      closeOverlay();
      updateHud();
      screen.focus({ preventScroll: true });
    }

    function startRun(): void {
      started = true;
      paused = false;
      finished = false;
      coinQueued = false;
      keys.clear();
      clock.reset();
      closeOverlay();
      screen.focus({ preventScroll: true });
    }

    function readInput(): GameInput {
      const left = keys.has("a") || keys.has("arrowleft");
      const right = keys.has("d") || keys.has("arrowright");
      const up = keys.has("w") || keys.has("arrowup");
      const down = keys.has("s") || keys.has("arrowdown");
      return {
        x: Number(right) - Number(left),
        y: Number(down) - Number(up),
        crouch: keys.has("shift"),
        coin: coinQueued,
      };
    }

    apiRef.current = {
      primary: () => {
        if (overlayMode === "start") startRun();
        else if (overlayMode === "pause") setPaused(false);
        else restart();
      },
      secondary: () => {
        if (overlayMode === "pause") {
          restart();
          return;
        }
        notesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      },
      restart,
      setPaused,
    };

    cabinet.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("button, a, select, textarea")) return;
      const checkbox = target?.closest("input");
      if (checkbox && (key === " " || key === "enter")) return;
      if (
        key === "arrowleft" || key === "arrowright" ||
        key === "arrowup" || key === "arrowdown" || key === " "
      ) {
        event.preventDefault();
      }
      if (key === "r") {
        if (!event.repeat) restart();
        return;
      }
      if (key === "e") {
        if (!event.repeat && !paused) coinQueued = true;
        return;
      }
      keys.add(key);
    }, { signal: abort.signal });

    cabinet.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()), {
      signal: abort.signal,
    });
    cabinet.addEventListener("blur", () => keys.clear(), { signal: abort.signal });
    window.addEventListener("blur", () => keys.clear(), { signal: abort.signal });
    screen.addEventListener("pointerdown", () => {
      if (overlayMode === null) screen.focus({ preventScroll: true });
    }, { signal: abort.signal });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && started && state.phase === "playing" && !finished) {
        setPaused(true);
      }
    }, { signal: abort.signal });

    document.addEventListener("keydown", (event) => {
      if (!started || event.defaultPrevented) return;
      if (event.key.toLowerCase() !== "escape") return;
      if (state.phase !== "playing") return;
      event.preventDefault();
      setPaused(!paused);
    }, { signal: abort.signal });

    const stopLoop = startLoop((dt) => {
      if (state.camera.width !== stage.width || state.camera.height !== stage.height) {
        setViewport(state, stage.width, stage.height);
      }

      if (started && !paused && state.phase === "playing") {
        const steps = clock.advance(dt);
        for (let i = 0; i < steps; i += 1) {
          if (state.phase !== "playing") break;
          const frame = readInput();
          coinQueued = false;
          const events = stepGame(state, frame, layout, clock.step, {
            freezeGuards: freezeToggle.checked,
          });
          if (events.some((event) => event.type === "caught" || event.type === "won")) {
            finishRun();
            break;
          }
        }
      }

      drawGame(stage, state, layout, {
        showVision: visionToggle.checked,
        showPaths: pathToggle.checked,
      });
      updateHud();
    });

    updateHud();
    openOverlay("start");

    const focusTimer = window.setTimeout(() => {
      if (overlayMode === "start") primaryButton.focus({ preventScroll: true });
      else screen.focus({ preventScroll: true });
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      abort.abort();
      stopLoop();
      stage.destroy();
      apiRef.current = null;
    };
  }, []);

  return (
    <article className="game-page">
      <header className="chapter-head game-head">
        <p className="chapter-kicker">毕业作品 · 综合实践</p>
        <h1 className="chapter-title">闭馆之后</h1>
        <p className="chapter-subtitle">
          闭馆之后，三件藏品、三名守卫、一扇要带齐藏品才开的出口。
          用二十八章学过的系统，拼一局十分钟的夜间潜行。
        </p>
        <span className="chapter-folio" aria-hidden="true">
          <span className="chapter-folio-num">EX</span>
          <span className="chapter-folio-unit">作品</span>
        </span>
      </header>

      <div className="game-cabinet" ref={cabinetRef}>
        <div className="game-cabinet-head">
          <span className="game-machine">AFTER HOURS · 闭馆之后</span>
          <span className="game-machine-hint">WASD 移动 · Shift 蹲伏 · E 硬币 · Esc 暂停</span>
        </div>

        <div className="game-hud">
          <div className="readout">
            <span className="readout-label">藏品</span>
            <span className="readout-value" ref={relicRef}>0 / 3</span>
          </div>
          <div className="readout">
            <span className="readout-label">硬币</span>
            <span className="readout-value" ref={coinRef}>3 枚</span>
          </div>
          <div className="readout game-alert">
            <span className="readout-label">警戒</span>
            <div className="game-alert-body">
              <span className="readout-value" ref={alertValueRef}>低 0</span>
              <span className="game-alert-track">
                <span className="game-alert-fill" ref={alertFillRef} />
              </span>
            </div>
          </div>
          <div className="readout">
            <span className="readout-label">用时</span>
            <span className="readout-value" ref={timeRef}>00:00</span>
          </div>
          <div className="readout">
            <span className="readout-label">最佳</span>
            <span className="readout-value" ref={bestRef}>—</span>
          </div>
        </div>

        <div
          className="game-screen"
          ref={screenRef}
          tabIndex={0}
          role="application"
          aria-label="闭馆之后：夜间展馆潜行游戏"
        >
          <div className="game-stage" ref={stageRef} />
          <div
            className="game-overlay"
            ref={overlayRef}
            hidden
            role="dialog"
            aria-labelledby="game-overlay-title"
          >
            <div className="game-overlay-card">
              <p className="game-overlay-kicker" ref={overlayKickerRef} />
              <h2 className="game-overlay-title" id="game-overlay-title" ref={overlayTitleRef} />
              <p className="game-overlay-text" ref={overlayTextRef} />
              <div className="game-overlay-actions">
                <button className="btn btn-accent" type="button" ref={primaryRef} onClick={() => apiRef.current?.primary()}>继续</button>
                <button className="btn btn-ghost" type="button" ref={secondaryRef} onClick={() => apiRef.current?.secondary()}>重新开始</button>
              </div>
            </div>
          </div>
        </div>

        <div className="game-controls">
          <label className="control control-toggle">
            <input className="toggle-input" type="checkbox" defaultChecked ref={visionRef} autoComplete="off" />
            <span className="toggle-track" aria-hidden="true" />
            <span className="toggle-label">显示视野</span>
          </label>
          <label className="control control-toggle">
            <input className="toggle-input" type="checkbox" ref={pathRef} autoComplete="off" />
            <span className="toggle-track" aria-hidden="true" />
            <span className="toggle-label">显示路径</span>
          </label>
          <label className="control control-toggle">
            <input className="toggle-input" type="checkbox" ref={freezeRef} autoComplete="off" />
            <span className="toggle-track" aria-hidden="true" />
            <span className="toggle-label">守卫静止</span>
          </label>
          <button className="btn game-restart" type="button" onClick={() => apiRef.current?.restart()}>重新开始</button>
        </div>

        <p className="game-foot">
          视野扇形就是守卫实际能看见的范围；被看见的时间累计到 3.6 秒就会失败。
          拿不准时，先把硬币丢到远离出口的方向。
        </p>
      </div>

      <div className="game-notes">
        <section className="lesson-section">
          <h2>一局是怎么推进的</h2>
          <p className="lead">
            目标只有一个：带齐三件藏品，从东南角的出口离开。压力来自三名守卫：
            被任意一名看见，警戒值就开始上涨；连续暴露 3.6 秒就会涨满，出口封锁。
          </p>
          <p>
            你手上的工具也只有三样。速度：跑得快，但守卫在 250 像素外也能认出你。
            蹲伏：速度降到一半，守卫的发现距离也缩到 58%。硬币：唯一能主动制造声音的东西，
            它把附近守卫的注意力从你身上挪开，但你只有三枚。
          </p>
          <p>
            所以一局游戏其实是反复做同一个决定：现在拿速度换安全，还是拿硬币换路线？
            西厅与东厅各有一名守卫，中厅的藏品没有固定守卫，但大厅的巡逻线会扫过门口。
          </p>
          <CodeBlock title="一帧的顺序（每 1/60 秒）" code={frameCode} />
          <p>
            顺序不是小事。先算警戒再判定视野，你会晚一帧被发现；先查出口再拾取藏品，
            第三件藏品就永远来不及生效。把规则写成一个纯函数之后，这些顺序可以被测试固定下来。
          </p>
        </section>

        <section className="lesson-section">
          <h2>每个机制都能在课程里找到出处</h2>
          <p>
            这不是另起一套教学，而是把前二十八章的系统装进同一个循环里。
            表格左列是关卡里能看到的现象，右列是它在哪一章被拆开讲过。
          </p>
          <table className="game-table">
            <thead>
              <tr>
                <th>这一局里的东西</th>
                <th>课程里的出处</th>
                <th>它在关卡里怎么工作</th>
              </tr>
            </thead>
            <tbody>
              {mechanicRows.map(([name, source, detail]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td className="game-table-source">{source}</td>
                  <td>{detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            守卫没有“共享视野”，它们只是各自听见同一枚硬币。这个选择让潜行可预测：
            你制造的声音会引来谁、从哪个方向来，都能在画面上读出来。
          </p>
        </section>

        <section className="lesson-section" ref={notesRef}>
          <h2>从这一局抽出的通用代码</h2>
          <p className="lead">
            换一个题材时，地图、规则和配色会变，但有四件事几乎每款 2D 游戏都要做：
            让时间稳定、让镜头跟随、让墙挡住视线、让守卫真的“看见”。它们已经独立成模块，
            每个都有单元测试，可以直接搬去下一个项目。
          </p>
          <dl className="game-kit">
            {kitItems.map(([name, detail]) => (
              <Fragment key={name}>
                <dt>{name}</dt>
                <dd>{detail}</dd>
              </Fragment>
            ))}
          </dl>
          <CodeBlock title="在别的项目里直接这样用" code={reuseCode} />
          <p>
            边界也留在这里：src/game/layout.ts 只放地图数据，src/game/sim.ts 只推进规则，
            render.ts 只读状态画图。要换成仓库、校园或太空站，先改 layout，再改 sim 里的胜负条件，
            其余部分不用动。
          </p>
          <QuizCard config={gameQuiz} />
        </section>

        <div className="game-links">
          <a className="btn btn-ghost" href="#/ch/prototype">回到第 08 章：把系统拼成原型</a>
          <a className="btn btn-ghost" href="#/reference">打开速查表</a>
          <a className="btn" href="#/">回首页</a>
        </div>
      </div>
    </article>
  );
}

/** 探测 localStorage 能不能用：隐私模式下访问本身就会抛错。 */
function getStorage(): StorageLike | null {
  try {
    const storage = window.localStorage;
    const probe = "2dgd-study.storage-probe";
    storage.setItem(probe, "1");
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

