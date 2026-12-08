/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 游戏的页面层：把 DOM、键盘、固定步长、渲染与存档接到 sim 上。
 * 规则与绘制都在别的文件里，这里只负责“跑起来”和“把状态说给人听”。
 */
import { createFixedStep } from "../core/fixedStep";
import { startLoop } from "../core/loop";
import { createStage } from "../core/stage";
import { button, el, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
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

/**
 * 页面入口：建 DOM → 建舞台与状态 → 接入输入与循环 → 返回清理函数。
 * 路由切走时必须调返回的函数，否则 rAF、监听器和画布都会泄漏。
 */
export function renderGamePage(root: HTMLElement): () => void {
  // 一个 AbortController 管掉所有 DOM 监听：清理时 abort() 一次全部解除。
  const layout = createMuseum();
  const article = el("article", { class: "game-page" });
  const abort = new AbortController();

  const header = el(
    "header",
    { class: "chapter-head game-head" },
    el("p", { class: "chapter-kicker", text: "毕业作品 · 综合实践" }),
    el("h1", { class: "chapter-title", text: "闭馆之后" }),
    el("p", {
      class: "chapter-subtitle",
      text:
        "闭馆之后，三件藏品、三名守卫、一扇要带齐藏品才开的出口。" +
        "用二十八章学过的系统，拼一局十分钟的夜间潜行。",
    }),
    el(
      "span",
      { class: "chapter-folio", attrs: { "aria-hidden": "true" } },
      el("span", { class: "chapter-folio-num", text: "EX" }),
      el("span", { class: "chapter-folio-unit", text: "作品" }),
    ),
  );

  // HUD 四个数字位：每一帧只在文本真的变了时才写 DOM（见 setText）。
  const relicHud = readout("藏品");
  const coinHud = readout("硬币");
  const timeHud = readout("用时");
  const bestHud = readout("最佳");

  // 警戒条单独手写：它既要数字也要进度条，readout 不够用。
  const alertValue = el("span", {
    class: "readout-value",
    text: "低 0",
  });
  const alertFill = el("span", { class: "game-alert-fill" });
  const alertHud = el(
    "div",
    { class: "readout game-alert" },
    el("span", { class: "readout-label", text: "警戒" }),
    el(
      "div",
      { class: "game-alert-body" },
      alertValue,
      el("span", { class: "game-alert-track" }, alertFill),
    ),
  );

  const hud = el(
    "div",
    { class: "game-hud" },
    relicHud.root,
    coinHud.root,
    alertHud,
    timeHud.root,
    bestHud.root,
  );

  // 开始/暂停/结局共用一个弹层，只换文案与按钮动词。
  const overlayKicker = el("p", { class: "game-overlay-kicker" });
  const overlayTitle = el("h2", {
    class: "game-overlay-title",
    attrs: { id: "game-overlay-title" },
  });
  const overlayText = el("p", { class: "game-overlay-text" });
  const primaryButton = button("继续", "btn btn-accent");
  const secondaryButton = button("重新开始", "btn btn-ghost");
  const overlayRoot = el(
    "div",
    {
      class: "game-overlay",
      attrs: {
        hidden: "",
        role: "dialog",
        "aria-labelledby": "game-overlay-title",
      },
    },
    el(
      "div",
      { class: "game-overlay-card" },
      overlayKicker,
      overlayTitle,
      overlayText,
      el("div", { class: "game-overlay-actions" }, primaryButton, secondaryButton),
    ),
  );

  // 画布容器：createStage 会把 <canvas> 塞进 stageHost 并处理 DPR。
  const stageHost = el("div", { class: "game-stage", attrs: { "data-stage": "" } });
  const screen = el(
    "div",
    {
      class: "game-screen",
      attrs: {
        tabindex: "0",
        role: "application",
        "aria-label": "闭馆之后：夜间展馆潜行游戏",
      },
    },
    stageHost,
    overlayRoot,
  );

  // 三个教学开关 + 重开按钮；开关只影响绘制与“冻结守卫”，不改规则代码。
  const visionToggle = toggleControl("显示视野", true);
  const pathToggle = toggleControl("显示路径", false);
  const freezeToggle = toggleControl("守卫静止", false);
  const restartButton = button("重新开始", "btn game-restart");
  const controls = el(
    "div",
    { class: "game-controls" },
    visionToggle.root,
    pathToggle.root,
    freezeToggle.root,
    restartButton,
  );

  // 整个机器：抬头 → HUD → 画布 → 开关 → 脚注。键盘监听挂在这里（能收到冒泡）。
  const cabinet = el(
    "div",
    { class: "game-cabinet" },
    el(
      "div",
      { class: "game-cabinet-head" },
      el("span", { class: "game-machine", text: "AFTER HOURS · 闭馆之后" }),
      el("span", {
        class: "game-machine-hint",
        text: "WASD 移动 · Shift 蹲伏 · E 硬币 · Esc 暂停",
      }),
    ),
    hud,
    screen,
    controls,
    el("p", {
      class: "game-foot",
      text:
        "视野扇形就是守卫实际能看见的范围；被看见的时间累计到 3.6 秒就会失败。" +
        "拿不准时，先把硬币丢到远离出口的方向。",
    }),
  );

  // 说明区的 DOM 先建好，路由离开时整棵删掉。
  const notes = buildNotes();
  const notesTarget = notes.querySelector<HTMLElement>("[data-notes]") ?? notes;
  article.append(header, cabinet, notes);
  root.append(article);

  // 舞台、固定步长时钟、初始状态。三者生命周期都跟着这个页面。
  const stage = createStage(stageHost, { aspect: 16 / 9, fallbackWidth: 960 });
  const clock = createFixedStep({ step: STEP, maxSteps: 4 });
  let state: GameState = createGameState(layout, {
    width: stage.width,
    height: stage.height,
  });
  const storage = getStorage();
  let record: RunRecord = loadRecord(storage);
  // started：是否已按过“开始潜入”（开始前守卫不动）；
  // paused：暂停；finished：本局已经结算，防止重复存档。
  let started = false;
  let paused = false;
  let finished = false;
  let overlayMode: OverlayMode | null = null;
  // coinQueued 是“这一帧按下过 E”的边沿信号，消费一次就清掉，
  // 不然按住 E 会每帧都丢硬币。
  let coinQueued = false;
  // 当前按下的键（小写）；keydown 写入、keyup/blur 清除。
  const keys = new Set<string>();

  // 只在文本真变了才赋值，避免每帧触发无意义的 layout。
  const setText = (node: HTMLElement, text: string): void => {
    if (node.textContent !== text) node.textContent = text;
  };

  function updateHud(): void {
    setText(relicHud.value, state.relics.length + " / " + layout.relics.length);
    setText(coinHud.value, state.player.coins + " 枚");
    setText(timeHud.value, formatDuration(state.elapsed * 1000));
    setText(
      bestHud.value,
      record.bestMs === null ? "—" : formatDuration(record.bestMs),
    );

    const alarm = Math.round(state.alarm);
    // 三档文案：低（<25）→ 起疑（25）→ 危险（60），与进度条配色一一对应。
    const label = alarm >= 60 ? "危险" : alarm >= 25 ? "起疑" : "低";
    setText(alertValue, label + " " + alarm);
    alertFill.style.width = Math.min(100, alarm) + "%";
    alertFill.classList.toggle("is-warn", alarm >= 25 && alarm < 60);
    alertFill.classList.toggle("is-danger", alarm >= 60);
  }

  /**
   * 弹层内容表：四种模式共用一套 DOM，只换文案。
   * primaryButton 的动词跟着模式变：开始潜入 / 继续 / 再来一局。
   */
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

  /** 结局页那句总结：时间 + 藏品 + 硬币 + 历史最佳。 */
  function resultLine(won: boolean): string {
    const time = formatDuration(state.elapsed * 1000);
    const relics = state.relics.length + " / " + layout.relics.length;
    const best =
      record.bestMs === null ? "—" : formatDuration(record.bestMs);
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

  /**
   * 暂停 / 恢复。暂停时顺便清空按键与时钟：
   * 否则回来那一帧会带着一大段累积时间，直接瞬移。
   */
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

  /** 本局结算：写存档 → 破纪录就提示 → 弹出结局页。只会执行一次。 */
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

  /** 重开：换一个全新的 GameState，并重置所有页面级标志。 */
  function restart(): void {
    state = createGameState(layout, {
      width: stage.width,
      height: stage.height,
    });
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

  /** 点“开始潜入”：不重建状态（开始前本来就没推进过），只解锁循环。 */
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

  // 把当前按键集合翻译成 sim 要的输入：左右相减得到 -1/0/1，斜向由 sim 归一化。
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

  // 键盘监听挂在 cabinet 上（而非 window），这样说明区的输入框不会被抢。
  cabinet.addEventListener(
    "keydown",
    (event) => {
      // 带修饰键的组合（Ctrl+R 刷新等）一律放行给浏览器。
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "escape") {
        event.preventDefault();
        setPaused(!paused);
        return;
      }
      // 焦点在按钮/链接/下拉框上时，不把按键吃成移动输入。
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("button, a, select, textarea")) return;
      const checkbox = target?.closest("input");
      if (checkbox && (key === " " || key === "enter")) return;
      // 方向键与空格在页面里会滚动，这里吃掉默认行为。
      if (
        key === "arrowleft" || key === "arrowright" ||
        key === "arrowup" || key === "arrowdown" || key === " "
      ) {
        event.preventDefault();
      }
      if (key === "r") {
        // event.repeat 过滤掉长按连发，只在按下瞬间重开一次。
        if (!event.repeat) restart();
        return;
      }
      if (key === "e") {
        // E 只排队一个“丢硬币”意图，实际消费发生在下一帧 stepGame。
        if (!event.repeat && !paused) coinQueued = true;
        return;
      }
      keys.add(key);
    },
    { signal: abort.signal },
  );

  cabinet.addEventListener(
    "keyup",
    (event) => keys.delete(event.key.toLowerCase()),
    { signal: abort.signal },
  );

  // 失焦（切标签页、点别处）就清空按键：否则会“卡住一直往右跑”。
  cabinet.addEventListener("blur", () => keys.clear(), { signal: abort.signal });
  window.addEventListener("blur", () => keys.clear(), { signal: abort.signal });
  screen.addEventListener(
    "pointerdown",
    () => {
      if (overlayMode === null) screen.focus({ preventScroll: true });
    },
    { signal: abort.signal },
  );

  restartButton.addEventListener("click", () => restart(), { signal: abort.signal });

  // 主按钮的语义由当前弹层决定：开始 → 继续 → 重开。

  primaryButton.addEventListener(
    "click",
    () => {
      if (overlayMode === "start") startRun();
      else if (overlayMode === "pause") setPaused(false);
      else restart();
    },
    { signal: abort.signal },
  );

  // 副按钮：暂停时当“重新开始”，其余情况下把页面滚到说明区。
  secondaryButton.addEventListener(
    "click",
    () => {
      if (overlayMode === "pause") {
        restart();
        return;
      }
      notesTarget.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    { signal: abort.signal },
  );

  // 切到后台自动暂停：回来时不会发现自己已经被抓了。
  const onVisibility = (): void => {
    if (document.hidden && started && state.phase === "playing" && !finished) {
      setPaused(true);
    }
  };
  document.addEventListener("visibilitychange", onVisibility, {
    signal: abort.signal,
  });

  // 焦点在开关或说明文字上时，Esc 仍然应该能暂停。
  document.addEventListener(
    "keydown",
    (event) => {
      if (!started || event.defaultPrevented) return;
      if (event.key.toLowerCase() !== "escape") return;
      if (state.phase !== "playing") return;
      event.preventDefault();
      setPaused(!paused);
    },
    { signal: abort.signal },
  );

  const stopLoop = startLoop((dt) => {
    // 画布尺寸变了（窗口缩放）就同步摄像机视口，并重新钳制边界。
    if (state.camera.width !== stage.width || state.camera.height !== stage.height) {
      setViewport(state, stage.width, stage.height);
    }

    if (started && !paused && state.phase === "playing") {
      // 真实帧间隔 dt → 这一步要跑几次固定 1/60 秒（maxSteps 封顶防死亡螺旋）。
      const steps = clock.advance(dt);
      for (let i = 0; i < steps; i += 1) {
        if (state.phase !== "playing") break;
        const frame = readInput();
        // 丢硬币是边沿事件：消费一次立刻清掉，后续固定帧不会再丢。
        coinQueued = false;
        const events = stepGame(state, frame, layout, clock.step, {
          freezeGuards: freezeToggle.input.checked,
        });
        // 抓到 / 通关只需要结算一次，剩下的固定帧直接丢弃。
        if (events.some((event) => event.type === "caught" || event.type === "won")) {
          finishRun();
          break;
        }
      }
    }

    // 无论是否在推进模拟，每帧都重画：暂停与开始页也要看到静止的展馆。
    drawGame(stage, state, layout, {
      showVision: visionToggle.input.checked,
      showPaths: pathToggle.input.checked,
    });
    updateHud();
  });

  // 初始一帧：先画一次并显示开始卡片，循环还没开始推进模拟。
  updateHud();
  openOverlay("start");

  // 路由切换后主区域会先拿到焦点，延后一帧把焦点交回开始卡片。
  const focusTimer = window.setTimeout(() => {
    if (overlayMode === "start") primaryButton.focus({ preventScroll: true });
    else screen.focus({ preventScroll: true });
  }, 0);

  // 路由切换时要调这个：先取消定时器与监听，再停循环、销毁画布。
  // 顺序重要：先 abort 就不会再有回调访问已经销毁的 stage。
  return () => {
    window.clearTimeout(focusTimer);
    abort.abort();
    stopLoop();
    stage.destroy();
  };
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

/**
 * 页面下半部分的说明：一局怎么推进、每个机制出自哪一章、哪些代码能复用。
 * 与游戏逻辑无关，纯静态内容 + 一道测验。
 */
function buildNotes(): HTMLElement {
  const sectionOne = el(
    "section",
    { class: "lesson-section" },
    el("h2", { text: "一局是怎么推进的" }),
    el("p", {
      class: "lead",
      text:
        "目标只有一个：带齐三件藏品，从东南角的出口离开。压力来自三名守卫：" +
        "被任意一名看见，警戒值就开始上涨；连续暴露 3.6 秒就会涨满，出口封锁。",
    }),
    el("p", {
      text:
        "你手上的工具也只有三样。速度：跑得快，但守卫在 250 像素外也能认出你。" +
        "蹲伏：速度降到一半，守卫的发现距离也缩到 58%。硬币：唯一能主动制造声音的东西，" +
        "它把附近守卫的注意力从你身上挪开，但你只有三枚。",
    }),
    el("p", {
      text:
        "所以一局游戏其实是反复做同一个决定：现在拿速度换安全，还是拿硬币换路线？" +
        "西厅与东厅各有一名守卫，中厅的藏品没有固定守卫，但大厅的巡逻线会扫过门口。",
    }),
    codeBlock(
      "一帧的顺序（每 1/60 秒）",
      [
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
      ].join("\n"),
    ),
    el("p", {
      text:
        "顺序不是小事。先算警戒再判定视野，你会晚一帧被发现；先查出口再拾取藏品，" +
        "第三件藏品就永远来不及生效。把规则写成一个纯函数之后，这些顺序可以被测试固定下来。",
    }),
  );

  const table = el("table", { class: "game-table" });
  // 三列表格：关卡里的现象 → 对应章节 → 它在关卡里怎么工作。
  table.append(
    el(
      "thead",
      {},
      el(
        "tr",
        {},
        el("th", { text: "这一局里的东西" }),
        el("th", { text: "课程里的出处" }),
        el("th", { text: "它在关卡里怎么工作" }),
      ),
    ),
  );
  const rows: Array<[string, string, string]> = [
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
  const tbody = el("tbody");
  for (const [name, source, detail] of rows) {
    tbody.append(
      el(
        "tr",
        {},
        el("td", { text: name }),
        el("td", { class: "game-table-source", text: source }),
        el("td", { text: detail }),
      ),
    );
  }
  table.append(tbody);

  const kit = el("dl", { class: "game-kit" });
  // 四个可直接搬去下一个项目的模块（都在 src/core 且有测试）。
  const kitItems: Array<[string, string]> = [
    ["fixedStep", "把真实帧间隔换成固定 update；advance(dt) 返回本帧步数。"],
    ["camera2d", "死区跟随、世界边界钳制、世界与屏幕坐标互转。"],
    ["gridRay", "DDA 瓦片射线，回答“这面墙挡不挡得住这条线”。"],
    ["senses", "扇形加射线合成感知，并输出与判定同源的视野多边形。"],
  ];
  for (const [name, detail] of kitItems) {
    kit.append(
      el("dt", { text: name }),
      el("dd", { text: detail }),
    );
  }

  const sectionTwo = el(
    "section",
    { class: "lesson-section" },
    el("h2", { text: "每个机制都能在课程里找到出处" }),
    el("p", {
      text:
        "这不是另起一套教学，而是把前二十八章的系统装进同一个循环里。" +
        "表格左列是关卡里能看到的现象，右列是它在哪一章被拆开讲过。",
    }),
    table,
    el("p", {
      text:
        "守卫没有“共享视野”，它们只是各自听见同一枚硬币。这个选择让潜行可预测：" +
        "你制造的声音会引来谁、从哪个方向来，都能在画面上读出来。",
    }),
  );

  const sectionThree = el(
    "section",
    { class: "lesson-section", attrs: { "data-notes": "" } },
    el("h2", { text: "从这一局抽出的通用代码" }),
    el("p", {
      class: "lead",
      text:
        "换一个题材时，地图、规则和配色会变，但有四件事几乎每款 2D 游戏都要做：" +
        "让时间稳定、让镜头跟随、让墙挡住视线、让守卫真的“看见”。它们已经独立成模块，" +
        "每个都有单元测试，可以直接搬去下一个项目。",
    }),
    kit,
    codeBlock(
      "在别的项目里直接这样用",
      [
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
      ].join("\n"),
    ),
    el("p", {
      text:
        "边界也留在这里：src/game/layout.ts 只放地图数据，src/game/sim.ts 只推进规则，" +
        "render.ts 只读状态画图。要换成仓库、校园或太空站，先改 layout，再改 sim 里的胜负条件，" +
        "其余部分不用动。",
    }),
    quizCard({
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
    }),
    el(
      "div",
      { class: "game-links" },
      el("a", {
        class: "btn btn-ghost",
        text: "回到第 08 章：把系统拼成原型",
        attrs: { href: "#/ch/prototype" },
      }),
      el("a", {
        class: "btn btn-ghost",
        text: "打开速查表",
        attrs: { href: "#/reference" },
      }),
      el("a", { class: "btn", text: "回首页", attrs: { href: "#/" } }),
    ),
  );

  return el("div", { class: "game-notes" }, sectionOne, sectionTwo, sectionThree);
}
