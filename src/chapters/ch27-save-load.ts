/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 第 27 章：存档序列化与版本迁移。在房间里收集核心、记录检查点，
 * 把状态写成带 version 的 JSON；再用 v1 / v2 示例观察迁移链如何把旧结构升级到 v3。
 */
import { aabbOverlap, type Rect } from "../core/collision";
import { createKeyboard } from "../core/input";
import { clearStage, createStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dashedLine, dotGrid, drawLabel, roundRectPath } from "../core/draw";
import {
  SAVE_KEY,
  SAVE_VERSION,
  createDefaultSave,
  loadSave,
  serializeSave,
  type GameSaveV1,
  type GameSaveV2,
  type GameSaveV3,
  type PlayerPoint,
} from "../core/save";
import { button, el, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;
const FLOOR_Y = 330;
const PLAYER_W = 24;
const PLAYER_H = 32;
const MOVE_SPEED = 190;
const MAX_HP = 100;
const CHECKPOINT_POINT: PlayerPoint = { x: 604, y: FLOOR_Y - PLAYER_H };

interface Core {
  id: string;
  x: number;
  y: number;
}

const CORES: Core[] = [
  { id: "core-1", x: 168, y: FLOOR_Y - 26 },
  { id: "core-2", x: 356, y: FLOOR_Y - 26 },
  { id: "core-3", x: 506, y: FLOOR_Y - 26 },
];

const COLORS = {
  bg: "#080c11",
  grid: "rgba(255,255,255,0.035)",
  floor: "#0b1118",
  ground: "#17222d",
  groundTop: "#3a556b",
  player: "#5b9bd5",
  playerEdge: "#b9dcf7",
  playerInk: "#101820",
  gold: "#f0c674",
  goldDeep: "#6b5226",
  green: "#8fd3a3",
  blue: "#5b9bd5",
  panel: "rgba(8,12,17,0.86)",
  panelEdge: "rgba(255,255,255,0.12)",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
  alert: "#ef8a76",
} as const;

interface RuntimeState {
  player: PlayerPoint;
  checkpoint: PlayerPoint;
  hp: number;
  coreIds: string[];
  playTime: number;
  deaths: number;
  settings: {
    reducedMotion: boolean;
    assistMode: boolean;
  };
}

function copyPoint(point: PlayerPoint): PlayerPoint {
  return { x: point.x, y: point.y };
}

function runtimeFromSave(save: GameSaveV3): RuntimeState {
  return {
    player: copyPoint(save.player),
    checkpoint: copyPoint(save.checkpoint),
    hp: save.hp,
    coreIds: [...save.coreIds],
    playTime: save.playTime,
    deaths: save.deaths,
    settings: { ...save.settings },
  };
}

function saveFromRuntime(state: RuntimeState): GameSaveV3 {
  return {
    version: SAVE_VERSION,
    player: copyPoint(state.player),
    checkpoint: copyPoint(state.checkpoint),
    hp: state.hp,
    coreIds: [...state.coreIds],
    playTime: state.playTime,
    deaths: state.deaths,
    settings: { ...state.settings },
  };
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      “退出再进来”看起来只是一个按钮，实际是一份<strong>数据契约</strong>：
      你写出去的每个字段，未来版本都要能读懂；你改结构的每一步，旧存档都要能跟上。
      原书把这一节留成骨架，只写下一句设计意图——
      <em>给存档加版本号，是允许存档迁移的第一步，也是更改结构时不冲击玩家的前提</em>。
    </p>
    <p>
      在房间里用 <code>A/D</code> 或方向键移动，碰到金色核心即可收集；
      走到右侧蓝色存档点会自动记录检查点。点“保存”把当前状态写进
      <code>localStorage</code>，刷新页面后仍能读回。
      也可以载入 <code>v1</code> / <code>v2</code> 示例，改坏 JSON，观察校验与迁移链。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 27 · 存档与版本迁移</span>
      <span class="demo-eyebrow">Canvas · serialize / validate / migrate</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      读数里的“版本”来自文本框中的 JSON；载入 v1 示例后点“读取存档”，
      迁移读数会显示两步。把 <code>hp</code> 改成 200 或删掉 <code>settings</code>，
      再读取：校验会拒绝这份存档，而当前游戏状态保持不变。
    </p>
  </div>

  <div class="demo-card demo-editor">
    <div class="demo-head">
      <span class="demo-title">存档文本 · 可直接编辑</span>
      <span class="demo-eyebrow">JSON · localStorage · ${SAVE_KEY}</span>
    </div>
    <textarea class="save-textarea" data-save-text spellcheck="false" aria-label="存档 JSON"></textarea>
    <p class="save-error" data-save-error></p>
  </div>

  <div class="save-actions" data-save-actions></div>

  <section class="lesson-section">
    <h2>序列化：把运行时状态压成一段可传输的文本</h2>
    <p>
      <strong>序列化</strong>（serialization）是把内存里的对象变成可存储、可传输的格式；
      <strong>反序列化</strong>（deserialization）是反过来把文本还原成对象。
      JSON 是最常见的教学格式：可读、可 diff、可以直接贴进 issue。
      但它只表达“数据”，不表达“类型”；读回来之后，你仍然需要自己校验。
    </p>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">保存</span>
        <code>JSON.stringify(save, null, 2)</code>
        <p>固定缩进，让存档可读、可比较。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">读取</span>
        <code>JSON.parse(text)</code>
        <p>解析失败要捕获，不能让它炸掉整个游戏。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">校验</span>
        <code>typeof / Range / 唯一性</code>
        <p>把“外部文本”当成不可信输入逐字段检查。</p>
      </div>
    </div>
    <div class="callout">
      <p class="callout-title">存档是不可信输入</p>
      <p>
        玩家可以编辑本地存储，旧版本写出的字段可能缺失，新版本可能塞进未知值。
        <code>loadSave()</code> 不假设 JSON 正确：解析、版本、字段范围、数组唯一性
        全部检查完才返回可用对象。校验失败时保留当前运行时状态，比“读到一半再崩溃”安全。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>版本字段：迁移链的起点</h2>
    <p>
      本章的三个版本不是虚构的兼容练习，而是真实项目里最常见的三种结构变化：
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>版本</th><th>结构</th><th>变化</th><th>迁移规则</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><code>v1</code></td>
            <td><code>cores: number</code></td>
            <td>只记录收集了几枚核心</td>
            <td>—</td>
          </tr>
          <tr>
            <td><code>v2</code></td>
            <td><code>checkpoint</code> + <code>coreIds: string[]</code></td>
            <td>数量改成 id 列表；新增存档点</td>
            <td>把数量展开成 <code>core-1…core-N</code>；把当前位置当检查点</td>
          </tr>
          <tr>
            <td><code>v3</code></td>
            <td><code>deaths</code> + <code>settings</code></td>
            <td>新增统计与设置</td>
            <td>旧存档取默认值：0 与两个 <code>false</code></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      迁移函数是单向的：<code>v1 → v2 → v3</code> 依次执行，每一段只关心相邻两个版本。
      这样新增 v4 时，只需要写 <code>v3 → v4</code>，不必回头改前两段。
      每一步都应该有单元测试，因为迁移是“只发生一次”的代码，出错时玩家已经丢失进度。
    </p>
    <div class="callout">
      <p class="callout-title">迁移后仍要校验</p>
      <p>
        迁移函数可能返回缺字段、重复 id 或越界数值。本章的 <code>migrateSave()</code>
        在跑完迁移链之后统一调用 <code>validateSaveV3()</code>：
        迁移负责“结构对上”，校验负责“值可信”，两者不能互相替代。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>兼容策略：加字段、改字段、删字段</h2>
    <p>
      原书只留下“加版本号”这一句，具体策略需要从实现里推导。可以按变化类型分开处理：
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>变化</th><th>做法</th><th>风险</th></tr>
        </thead>
        <tbody>
          <tr><td>新增可选字段</td><td>读取时给默认值，不必升版本</td><td>默认值选错会改变老玩家体验</td></tr>
          <tr><td>字段改名或改变类型</td><td>升版本 + 写迁移函数</td><td>忘记迁移会让旧存档整份失效</td></tr>
          <tr><td>删除字段</td><td>保留解析路径，迁移时丢弃</td><td>回滚到旧版本后字段不见了</td></tr>
          <tr><td>重命名存档键</td><td>先读旧键，再写新键</td><td>直接换键等于清空所有玩家进度</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">版本号不是给玩家看的</p>
      <p>
        它标记的是<strong>结构契约</strong>，不是内容版本。只有“旧代码读不懂新结构”或
        “新代码需要区分旧结构”时才升版本；只改数值、不改字段形状，不需要新版本。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>什么时候写盘</h2>
    <p>
      存档不是每帧都写。常见时机是检查点、关卡完成、退出暂停菜单，以及页面
      <code>visibilitychange</code> 隐藏时。写入前先在内存里形成完整对象，
      再一次性序列化；不要在半更新状态下写盘，否则读回来就是一份自相矛盾的存档。
    </p>
    <p>
      本章为了看清结构，把 JSON 直接放在文本框里。真实项目里还应考虑：
      容量上限、写入失败（隐私模式或配额满）、多存档槽、云同步冲突，
      以及“存档被玩家手动改过”的检测。它们都不改变这一章的核心顺序：
      <strong>先定型结构，再加版本，再写迁移，最后校验</strong>。
    </p>
    <div data-code-save></div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const saveCode = `const SAVE_VERSION = 3;

function saveGame(state: RuntimeState): string {
  return JSON.stringify({
    version: SAVE_VERSION,
    player: state.player,
    checkpoint: state.checkpoint,
    hp: state.hp,
    coreIds: state.coreIds,
    playTime: state.playTime,
    deaths: state.deaths,
    settings: state.settings,
  }, null, 2);
}

function loadGame(raw: string): GameSaveV3 | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null; // 存档文本损坏：保留当前状态
  }

  const version = (parsed as { version?: unknown }).version;
  if (typeof version !== "number") return null;

  let data = parsed as Record<string, unknown>;
  while (data.version < SAVE_VERSION) {
    const migration = MIGRATIONS.find((m) => m.from === data.version);
    if (!migration) return null;

    data = migration.migrate(data);
    data.version = migration.to;
  }

  return validateSaveV3(data) ? (data as GameSaveV3) : null;
}

const MIGRATIONS = [
  {
    from: 1,
    to: 2,
    label: "cores 数量 → coreIds；补 checkpoint",
    migrate(input) {
      return {
        ...input,
        checkpoint: input.player,
        coreIds: Array.from(
          { length: input.cores },
          (_, i) => \`core-\${i + 1}\`,
        ),
      };
    },
  },
  {
    from: 2,
    to: 3,
    label: "补 deaths 与 settings 默认值",
    migrate(input) {
      return { ...input, deaths: 0, settings: { reducedMotion: false, assistMode: false } };
    },
  },
];`;

export const saveLoadChapter: Chapter = {
  slug: "save-load",
  number: "27",
  navTitle: "存档与版本迁移",
  title: "存档序列化与版本迁移",
  subtitle:
    "让玩家退出再进来：把状态写成带版本号的 JSON，并让旧存档安全地升级到新结构。",
  kicker: "第 27 章 · 数据与兼容",
  summary:
    "收集核心、记录检查点，保存到 localStorage；载入 v1/v2 示例，观察迁移链与校验如何接住坏存档。",
  source: {
    path: "chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/009_Savefiles.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/009_Savefiles.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    const textAreaRaw = root.querySelector<HTMLTextAreaElement>("[data-save-text]");
    const errorLineRaw = root.querySelector<HTMLElement>("[data-save-error]");
    if (!stageHost || !controlsHost || !readoutsHost || !textAreaRaw || !errorLineRaw) {
      return () => undefined;
    }

    // 在闭包里保留非空类型收窄，避免每次引用都再判一次 null。
    const textArea: HTMLTextAreaElement = textAreaRaw;
    const errorLine: HTMLElement = errorLineRaw;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    const keyboard = createKeyboard();

    let runtime: RuntimeState = runtimeFromSave(createDefaultSave());
    let lastAction = "READY";
    let corePhase = 0;
    let autoRestored = false;

    function toSave(): GameSaveV3 {
      return saveFromRuntime(runtime);
    }

    function applySave(save: GameSaveV3): void {
      runtime = runtimeFromSave(save);
      assistToggle.input.checked = save.settings.assistMode;
      reducedToggle.input.checked = save.settings.reducedMotion;
    }

    function syncText(save: GameSaveV3): void {
      textArea.value = serializeSave(save);
    }

    function showError(message: string): void {
      errorLine.textContent = message;
      errorLine.classList.add("is-visible");
      lastAction = "ERROR";
    }

    function clearError(): void {
      errorLine.textContent = "";
      errorLine.classList.remove("is-visible");
    }

    function reposition(): void {
      runtime.player.x = Math.min(
        WORLD_W - PLAYER_W,
        Math.max(0, runtime.player.x),
      );
      runtime.player.y = Math.min(
        FLOOR_Y - PLAYER_H,
        Math.max(110, runtime.player.y),
      );
    }

    function playerRect(): Rect {
      return {
        x: runtime.player.x,
        y: runtime.player.y,
        w: PLAYER_W,
        h: PLAYER_H,
      };
    }

    function hurt(): void {
      runtime.hp = Math.max(0, runtime.hp - 20);
      if (runtime.hp === 0) {
        runtime.deaths += 1;
        runtime.hp = MAX_HP;
        runtime.player = copyPoint(runtime.checkpoint);
        lastAction = "RESPAWN";
      } else {
        lastAction = "HURT";
      }
    }

    function collectCores(): void {
      const rect = playerRect();
      for (const core of CORES) {
        if (runtime.coreIds.includes(core.id)) continue;
        const coreRect: Rect = {
          x: core.x - 14,
          y: core.y - 14,
          w: 28,
          h: 28,
        };
        if (aabbOverlap(rect, coreRect)) {
          runtime.coreIds.push(core.id);
          lastAction = `CORE ${runtime.coreIds.length}/${CORES.length}`;
        }
      }
    }

    function updateCheckpoint(): void {
      const rect = playerRect();
      const checkpointRect: Rect = {
        x: CHECKPOINT_POINT.x - 26,
        y: CHECKPOINT_POINT.y,
        w: 26,
        h: 52,
      };
      if (aabbOverlap(rect, checkpointRect)) {
        if (
          runtime.checkpoint.x !== CHECKPOINT_POINT.x ||
          runtime.checkpoint.y !== CHECKPOINT_POINT.y
        ) {
          runtime.checkpoint = copyPoint(CHECKPOINT_POINT);
          lastAction = "CHECKPOINT";
        }
      }
    }

    // ---- controls ----
    const saveButton = button("保存到本地", "btn btn-accent");
    const loadButton = button("读取文本框");
    const restoreButton = button("读取本地存档");
    const newGameButton = button("新游戏");
    const hurtButton = button("受伤 -20");
    const v1Button = button("载入 v1 示例");
    const v2Button = button("载入 v2 示例");
    const v3Button = button("载入 v3 示例");

    const assistToggle = toggleControl("辅助模式（设置）", false);
    const reducedToggle = toggleControl("减少运动（设置）", false);

    // 启动时尝试恢复 localStorage 里的存档，让“刷新后还在”成为可见事实。
    // 必须放在 toggle 声明之后，applySave 才能同步设置开关。
    try {
      const stored = localStorage.getItem(SAVE_KEY);
      if (stored) {
        const result = loadSave(stored);
        if (result.ok && result.value) {
          applySave(result.value);
          autoRestored = true;
          lastAction = `RESTORED v${result.value.version}`;
        }
      }
    } catch {
      // 隐私模式或存储被禁用时静默退回默认存档
    }

    syncText(toSave());

    assistToggle.input.addEventListener("change", () => {
      runtime.settings.assistMode = assistToggle.input.checked;
    });
    reducedToggle.input.addEventListener("change", () => {
      runtime.settings.reducedMotion = reducedToggle.input.checked;
    });

    saveButton.addEventListener("click", () => {
      const save = toSave();
      try {
        localStorage.setItem(SAVE_KEY, serializeSave(save));
        syncText(save);
        clearError();
        lastAction = "SAVED";
      } catch {
        showError("写入 localStorage 失败：可能是隐私模式或存储配额已满");
      }
    });

    loadButton.addEventListener("click", () => {
      const result = loadSave(textArea.value);
      if (!result.ok || !result.value) {
        showError(result.error ?? "存档无法读取");
        return;
      }
      applySave(result.value);
      clearError();
      const steps = result.steps.length;
      lastAction = `LOADED v${result.value.version} · ${steps} 步`;
    });

    restoreButton.addEventListener("click", () => {
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(SAVE_KEY);
      } catch {
        showError("无法访问 localStorage");
        return;
      }
      if (!stored) {
        showError("本地还没有存档，先点“保存到本地”");
        return;
      }
      const result = loadSave(stored);
      if (!result.ok || !result.value) {
        showError(result.error ?? "本地存档无法读取");
        return;
      }
      applySave(result.value);
      syncText(result.value);
      clearError();
      lastAction = `LOCAL v${result.value.version}`;
    });

    newGameButton.addEventListener("click", () => {
      runtime = runtimeFromSave(createDefaultSave());
      assistToggle.input.checked = false;
      reducedToggle.input.checked = false;
      syncText(toSave());
      clearError();
      lastAction = "NEW GAME";
    });

    hurtButton.addEventListener("click", () => {
      hurt();
      clearError();
      syncTextIfIdle();
    });

    function syncTextIfIdle(): void {
      // 受伤/移动不覆盖玩家正在编辑的文本，只在自动恢复时展示。
      if (!textArea.matches(":focus")) {
        syncText(toSave());
      }
    }

    function fillSample(version: 1 | 2 | 3): void {
      clearError();
      if (version === 3) {
        syncText(toSave());
        lastAction = "SAMPLE v3";
        return;
      }

      const current = toSave();
      if (version === 1) {
        const sample: GameSaveV1 = {
          version: 1,
          player: copyPoint(current.player),
          hp: current.hp,
          cores: current.coreIds.length,
          playTime: current.playTime,
        };
        textArea.value = JSON.stringify(sample, null, 2);
      } else {
        const sample: GameSaveV2 = {
          version: 2,
          player: copyPoint(current.player),
          checkpoint: copyPoint(current.checkpoint),
          hp: current.hp,
          coreIds: [...current.coreIds],
          playTime: current.playTime,
        };
        textArea.value = JSON.stringify(sample, null, 2);
      }
      lastAction = `SAMPLE v${version}`;
    }

    v1Button.addEventListener("click", () => fillSample(1));
    v2Button.addEventListener("click", () => fillSample(2));
    v3Button.addEventListener("click", () => fillSample(3));

    const actions = root.querySelector<HTMLElement>("[data-save-actions]");
    if (actions) {
      actions.append(
        el(
          "div",
          { class: "save-action-row" },
          saveButton,
          loadButton,
          restoreButton,
          newGameButton,
        ),
        el(
          "div",
          { class: "save-action-row" },
          v1Button,
          v2Button,
          v3Button,
          hurtButton,
        ),
      );
    }

    controlsHost.append(assistToggle.root, reducedToggle.root);

    const versionReadout = readout("文本框版本");
    const stepsReadout = readout("迁移步骤");
    const validReadout = readout("校验");
    const actionReadout = readout("最近操作");
    readoutsHost.append(
      versionReadout.root,
      stepsReadout.root,
      validReadout.root,
      actionReadout.root,
    );

    function updateReadouts(): void {
      let versionText = "—";
      try {
        const parsed: unknown = JSON.parse(textArea.value);
        if (
          typeof parsed === "object" &&
          parsed !== null &&
          "version" in parsed
        ) {
          versionText = `v${String((parsed as { version: unknown }).version)}`;
        }
      } catch {
        versionText = "JSON ERR";
      }
      versionReadout.value.textContent = versionText;
      versionReadout.value.classList.toggle("is-alert", versionText === "JSON ERR");
      versionReadout.value.classList.toggle(
        "is-ok",
        versionText === `v${SAVE_VERSION}`,
      );

      const result = loadSave(textArea.value);
      stepsReadout.value.textContent = result.ok
        ? `${result.steps.length} 步`
        : "—";
      validReadout.value.textContent = result.ok ? "OK" : "ERROR";
      validReadout.value.classList.toggle("is-ok", result.ok);
      validReadout.value.classList.toggle("is-alert", !result.ok);

      actionReadout.value.textContent = lastAction;
      actionReadout.value.classList.toggle(
        "is-ok",
        lastAction.startsWith("SAVED") ||
          lastAction.startsWith("RESTORED") ||
          lastAction.startsWith("LOADED"),
      );
      actionReadout.value.classList.toggle("is-alert", lastAction === "ERROR");
    }

    // ---- canvas ----
    function drawCore(
      ctx: CanvasRenderingContext2D,
      core: Core,
      collected: boolean,
    ): void {
      const size = 13;
      const angle = runtime.settings.reducedMotion ? 0 : corePhase;
      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size, 0);
      ctx.closePath();
      if (collected) {
        ctx.strokeStyle = COLORS.goldDeep;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = COLORS.gold;
        ctx.fill();
        ctx.strokeStyle = COLORS.goldDeep;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
      if (!collected) {
        drawLabel(ctx, core.id, core.x - 18, core.y + 26, {
          color: COLORS.muted,
          font: "10px ui-monospace, Consolas, monospace",
        });
      }
    }

    function drawFrame(): void {
      const ctx = stage.ctx;
      clearStage(stage, COLORS.bg);
      dotGrid(ctx, stage.width, stage.height, 28);

      const scaleX = stage.width / WORLD_W;
      const scaleY = stage.height / WORLD_H;
      ctx.save();
      ctx.scale(scaleX, scaleY);

      // 地面
      ctx.fillStyle = COLORS.floor;
      ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y);
      ctx.fillStyle = COLORS.ground;
      ctx.fillRect(0, FLOOR_Y - 10, WORLD_W, 10);
      ctx.strokeStyle = COLORS.groundTop;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(WORLD_W, FLOOR_Y);
      ctx.stroke();

      // 检查点：蓝色圆环 + 旗杆
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(CHECKPOINT_POINT.x + 10, FLOOR_Y - 40, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(CHECKPOINT_POINT.x + 10, FLOOR_Y - 25);
      ctx.lineTo(CHECKPOINT_POINT.x + 10, FLOOR_Y);
      ctx.stroke();
      const activeCheckpoint =
        runtime.checkpoint.x === CHECKPOINT_POINT.x &&
        runtime.checkpoint.y === CHECKPOINT_POINT.y;
      if (activeCheckpoint) {
        ctx.fillStyle = COLORS.green;
        ctx.beginPath();
        ctx.arc(CHECKPOINT_POINT.x + 10, FLOOR_Y - 40, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawLabel(ctx, "CHECKPOINT", CHECKPOINT_POINT.x - 20, FLOOR_Y - 66, {
        color: COLORS.blue,
        font: "10px ui-monospace, Consolas, monospace",
      });

      // 核心
      for (const core of CORES) {
        drawCore(ctx, core, runtime.coreIds.includes(core.id));
      }

      // 辅助模式：指向最近一个未收集核心
      if (runtime.settings.assistMode) {
        const target = CORES.find((core) => !runtime.coreIds.includes(core.id));
        if (target) {
          dashedLine(
            ctx,
            runtime.player.x + PLAYER_W / 2,
            runtime.player.y + PLAYER_H / 2,
            target.x,
            target.y,
            "rgba(143,211,163,0.55)",
            [6, 6],
          );
          drawLabel(ctx, "ASSIST", target.x + 16, target.y - 18, {
            color: COLORS.green,
            font: "10px ui-monospace, Consolas, monospace",
          });
        }
      }

      // 玩家
      const rect = playerRect();
      ctx.save();
      roundRectPath(ctx, rect.x, rect.y, PLAYER_W, PLAYER_H, 5);
      ctx.fillStyle = COLORS.player;
      ctx.fill();
      ctx.strokeStyle = COLORS.playerEdge;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = COLORS.playerInk;
      ctx.fillRect(rect.x + 6, rect.y + 10, 5, 4);
      ctx.fillRect(rect.x + 15, rect.y + 10, 5, 4);
      ctx.restore();

      // HUD
      ctx.fillStyle = COLORS.panel;
      ctx.fillRect(14, 12, 250, 30);
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(14, 12, 250, 30);
      drawLabel(
        ctx,
        `HP ${runtime.hp}/${MAX_HP}   CORES ${runtime.coreIds.length}/${CORES.length}   DEATHS ${runtime.deaths}`,
        24,
        32,
        {
          color: COLORS.text,
          font: "11px ui-monospace, Consolas, monospace",
        },
      );

      const minutes = Math.floor(runtime.playTime / 60);
      const seconds = Math.floor(runtime.playTime % 60);
      drawLabel(
        ctx,
        `T ${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`,
        WORLD_W - 96,
        32,
        {
          color: COLORS.muted,
          font: "11px ui-monospace, Consolas, monospace",
        },
      );

      ctx.restore();
    }

    function update(dt: number): void {
      let dx = 0;
      if (keyboard.isDown("a", "arrowleft")) dx -= 1;
      if (keyboard.isDown("d", "arrowright")) dx += 1;
      let dy = 0;
      if (keyboard.isDown("w", "arrowup")) dy -= 1;
      if (keyboard.isDown("s", "arrowdown")) dy += 1;

      if (dx !== 0 || dy !== 0) {
        const length = Math.hypot(dx, dy);
        runtime.player.x += (dx / length) * MOVE_SPEED * dt;
        runtime.player.y += (dy / length) * MOVE_SPEED * dt;
        reposition();
      }

      runtime.playTime += dt;
      corePhase += dt * 1.4;
      collectCores();
      updateCheckpoint();
    }

    const stopLoop = startLoop((dt) => {
      update(dt);
      drawFrame();
      updateReadouts();
    });

    drawFrame();
    updateReadouts();
    if (autoRestored) {
      syncText(toSave());
    }

    const codeHost = root.querySelector<HTMLElement>("[data-code-save]");
    if (codeHost) codeHost.append(codeBlock("save.ts", saveCode));

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question: "为什么游戏存档通常需要在结构里带一个 version 字段？",
          options: [
            { text: "让 JSON 文本更短，减少存储占用" },
            { text: "提高序列化与反序列化的速度" },
            { text: "防止玩家使用编辑器修改存档内容" },
            {
              text: "读取时能识别旧结构并逐级迁移，避免玩家进度因改版失效",
              correct: true,
            },
          ],
          hint:
            "原书对这一节的唯一提示是：加版本号是允许存档迁移的第一步。迁移的对象是“旧结构”，不是“旧文本”。",
          explanation:
            "version 标记的是结构契约。读取时先看版本，再把 v1 补成 v2、v2 补成 v3，最后统一校验；这样字段改名、类型变化或新增字段都不会让旧存档整份失效。它既不压缩文本，也不防篡改，更不会提升解析速度。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) nextSlot.append(renderNextLink({ slug: "scene-flow", number: "28", navTitle: "暂停与场景流" }));

    return () => {
      stopLoop();
      keyboard.destroy();
      stage.destroy();
    };
  },
};
