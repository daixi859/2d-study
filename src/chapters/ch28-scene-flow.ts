/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 第 28 章：暂停、加载闸门与场景流。用场景栈管理“房间 A → 加载 → 房间 B → 暂停菜单”，
 * 并用原书的两条加载判定决定是否必须等玩家按键。
 */
import { aabbOverlap, type Rect } from "../core/collision";
import { createKeyboard } from "../core/input";
import { clearStage, createStage } from "../core/stage";
import { startLoop } from "../core/loop";
import { dotGrid, drawLabel, roundRectPath } from "../core/draw";
import { SceneStack, decideLoadingGate } from "../core/sceneFlow";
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
const MOVE_SPEED = 185;
const MAX_HP = 100;

const ROOM_A_START = { x: 96, y: FLOOR_Y - PLAYER_H };
const ROOM_B_START = { x: 96, y: FLOOR_Y - PLAYER_H };
const DOOR_A_TO_B: Rect = { x: 646, y: 244, w: 38, h: 86 };
const DOOR_B_TO_A: Rect = { x: 36, y: 244, w: 38, h: 86 };
const HAZARD: Rect = { x: 300, y: FLOOR_Y - 26, w: 148, h: 26 };
const LOAD_TIME = 1.45;
const DAMAGE_COOLDOWN = 0.55;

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
  blue: "#5b9bd5",
  red: "#ef8a76",
  redDeep: "#5a2320",
  green: "#8fd3a3",
  panel: "rgba(8,12,17,0.9)",
  panelEdge: "rgba(255,255,255,0.12)",
  text: "#c8d2de",
  muted: "#8798aa",
  dim: "#647686",
  overlay: "rgba(4,7,10,0.82)",
} as const;

const SCENE_NAMES: Record<string, string> = {
  "room-a": "房间 A",
  "room-b": "房间 B",
  loading: "加载中",
  pause: "暂停菜单",
};

function sceneName(name: string): string {
  return SCENE_NAMES[name] ?? name;
}

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      一扇门把两个房间连起来，中间隔着一次加载；<code>Esc</code> 会在任何时刻压上一层暂停菜单。
      如果每次切换都用一个布尔值表示“现在在哪个场景”，暂停、加载、返回会互相打架。
      这一节把场景组织成<strong>栈</strong>：栈顶是当前层，被压住的下层自动暂停，
      弹出后自动恢复。
    </p>
    <p>
      用 <code>A/D</code> 或方向键移动，走到右侧门按 <code>E</code> 进入加载；
      加载完成时会根据两条判定决定“自动进入”还是“等任意键”。
      按 <code>Esc</code> 暂停或继续，用下方按钮重开房间或回到房间 A。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 28 · 暂停与场景流</span>
      <span class="demo-eyebrow">Canvas · scene stack / loading gate</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="scene-stack-panel" data-stack-panel></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      先保持两个开关关闭，按 <code>E</code> 进门：加载结束后会停在
      <code>PRESS ANY KEY</code>，因为目标区域不安全。只打开“目标区域安全”，
      再进门：加载完成会自动切到房间 B；只要“加载界面有文字”打开，就必须按键确认。
      进入房间 B 后按 <code>Esc</code>，观察栈面板里房间 B 变成 <code>PAUSED</code>。
    </p>
  </div>

  <section class="lesson-section">
    <h2>场景栈：把“暂停”变成一层，而不是一个布尔值</h2>
    <p>
      栈顶是当前场景；<code>push()</code> 把新层压上去并暂停下层，<code>pop()</code>
      移除栈顶并恢复新的栈顶，<code>replace()</code> 只换掉栈顶的名字。
      本章的完整路径是：
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>操作</th><th>栈（底 → 顶）</th><th>谁会更新</th></tr>
        </thead>
        <tbody>
          <tr><td>开局</td><td><code>[room-a]</code></td><td>房间 A</td></tr>
          <tr><td>按 E 进门</td><td><code>[room-a, loading]</code></td><td>加载层；房间 A 暂停</td></tr>
          <tr><td>加载完成</td><td><code>[room-a, room-b]</code></td><td>房间 B；房间 A 仍暂停</td></tr>
          <tr><td>按 Esc</td><td><code>[room-a, room-b, pause]</code></td><td>只有暂停菜单响应输入</td></tr>
          <tr><td>继续</td><td><code>[room-a, room-b]</code></td><td>房间 B 恢复</td></tr>
          <tr><td>返回房间 A</td><td><code>[room-a]</code></td><td>房间 A 恢复</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">暂停不是“停止游戏”</p>
      <p>
        暂停层只是<strong>压住</strong>下层：渲染、UI 与输入处理仍然运行，
        下层的 <code>update</code> 不再推进。这样继续时不需要“恢复”任何全局状态，
        弹出暂停层即可。加载层也是同一套机制：它压住房间 A，完成后被
        <code>replace</code> 成房间 B，房间 A 仍留在栈底，返回时直接弹出。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>加载闸门：什么时候必须让玩家按键</h2>
    <p>
      原书给了一个非常收敛的判定：满足下面任意一条，就应该显示
      “Press any key to continue”，而不是自动淡入下一场景。
    </p>
    <div class="formula-grid">
      <div class="formula-card">
        <span class="formula-name">区域不安全</span>
        <code>!areaSafe → prompt</code>
        <p>玩家离开去倒水，回来可能已经被敌人打死。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">界面上有文字</span>
        <code>hasText → prompt</code>
        <p>tip、剧情或世界设定正在被阅读，不能强行撤走。</p>
      </div>
      <div class="formula-card">
        <span class="formula-name">其余情况</span>
        <code>safe && !text → auto</code>
        <p>没有风险也没有信息时，自动进入更流畅。</p>
      </div>
    </div>
    <p>
      原文的论证核心是<strong>控制权</strong>：不要在玩家没准备好时把角色丢进危险，
      也不要在玩家正在阅读时把文字抽走。两条规则都可以写成一个纯函数，
      本章的 <code>decideLoadingGate()</code> 返回 <code>prompt</code> 与逐条原因，
      界面直接显示它，不需要在 UI 里重复判断。
    </p>
  </section>

  <section class="lesson-section">
    <h2>暂停菜单与流程结构</h2>
    <p>
      原书没有直接讨论暂停菜单；它讨论的是加载界面与玩法流程。把两者接起来，
      暂停菜单就是“压在玩法层上的一层 UI”，而流程结构决定层与层之间如何连接：
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>结构</th><th>连接方式</th><th>对场景栈的影响</th></tr>
        </thead>
        <tbody>
          <tr><td>Linear</td><td>房间依次发生，没有偏离</td><td>一路 <code>replace</code>，栈始终只有一层</td></tr>
          <tr><td>Branching</td><td>玩家选择决定走向</td><td>选择点后 <code>replace</code>，但需要额外记录走了哪条</td></tr>
          <tr><td>Parallel</td><td>分支汇入 mandatory events</td><td>分支层弹出，汇合层压入</td></tr>
          <tr><td>Looping</td><td>反复通关，世界在 run 之间变化</td><td><code>reset</code> 回到初始层，但保留跨 run 数据</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      暂停菜单不属于任何一种剧情结构，它是<strong>正交</strong>的一层：
      无论当前在哪个房间、哪条分支，按 Esc 都能压上去。这也是为什么用栈比用
      “当前场景枚举 + 一个 isPaused 布尔值”更稳：后者在加载中暂停、暂停中返回时
      很容易出现非法组合。
    </p>
    <p>
      更完整的流程类型、加载界面内容与软重置，见文献
      <a href="#/docs/game-flow">加载画面与游戏流程</a>。
    </p>
  </section>

  <section class="lesson-section">
    <h2>输入映射：同一按键在不同层有不同含义</h2>
    <p>
      <code>E</code> 在房间里表示“交互”，在加载界面表示“确认”；
      <code>Esc</code> 在房间或加载中表示“暂停”，在暂停菜单里表示“继续”。
      如果所有层共用一个全局输入表，这些含义会互相覆盖。
    </p>
    <p>
      本章的做法是：<strong>输入先经过栈顶</strong>。暂停层只处理 Esc；
      加载层只处理“任意键”；房间层才处理移动与 E。每一层只声明自己关心的键，
      其余输入留给下层或被忽略。真实项目里还需要处理按键冲突（例如菜单打开时
      移动键是否仍然生效），最好在输入映射表里显式写出每一层的键位与优先级。
    </p>
    <div data-code-scene></div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const sceneCode = `class SceneStack {
  private layers: { name: string; paused: boolean }[] = [];

  constructor(initial: string) {
    this.layers = [{ name: initial, paused: false }];
  }

  push(name: string): void {
    this.layers.at(-1)!.paused = true; // 压住下层
    this.layers.push({ name, paused: false });
  }

  pop(): string | null {
    if (this.layers.length <= 1) return null;
    const removed = this.layers.pop()!;
    this.layers.at(-1)!.paused = false; // 恢复新的栈顶
    return removed.name;
  }

  replace(name: string): void {
    this.layers.at(-1)!.name = name; // 深度与下层暂停状态都不变
  }
}

// 原书的两条加载判定，满足任意一条就要等玩家按键
function decideLoadingGate(areaSafe: boolean, hasText: boolean) {
  const reasons: string[] = [];
  if (!areaSafe) reasons.push("目标区域可能不安全");
  if (hasText) reasons.push("加载界面上有文字");
  return { prompt: reasons.length > 0, reasons };
}

// 主循环：只更新栈顶；暂停层下面的场景保持原状
function update(dt: number): void {
  const top = stack.current;
  if (top.name === "pause") return;
  if (top.name === "loading") updateLoading(dt);
  else updateRoom(dt);
}`;

export const sceneFlowChapter: Chapter = {
  slug: "scene-flow",
  number: "28",
  navTitle: "暂停与场景流",
  title: "暂停、菜单与场景流",
  subtitle:
    "用场景栈管理房间、加载与暂停，并用原书的两条判定决定何时必须等玩家按键。",
  kicker: "第 28 章 · 流程与状态",
  summary:
    "房间 A → 加载 → 房间 B，Esc 随时压入暂停层；切换安全区域与文字开关，观察加载闸门。",
  source: {
    path: "chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md",
  },

  mount(root) {
    root.innerHTML = template;

    const stageHost = root.querySelector<HTMLElement>("[data-stage]");
    const controlsHost = root.querySelector<HTMLElement>("[data-controls]");
    const stackHostRaw = root.querySelector<HTMLElement>("[data-stack-panel]");
    const readoutsHost = root.querySelector<HTMLElement>("[data-readouts]");
    if (!stageHost || !controlsHost || !stackHostRaw || !readoutsHost) {
      return () => undefined;
    }

    const stackHost: HTMLElement = stackHostRaw;

    const stage = createStage(stageHost, { aspect: 16 / 9 });
    const keyboard = createKeyboard();

    const stack = new SceneStack("room-a");
    let player = { ...ROOM_A_START };
    let hp = MAX_HP;
    let guardPhase = 0;
    let damageCooldown = 0;
    let loadingElapsed = 0;
    let waitingForAnyKey = false;
    let lastAction = "READY";
    let escWasDown = false;
    let eWasDown = false;
    let stackSignature = "";

    function playerRect(): Rect {
      return { x: player.x, y: player.y, w: PLAYER_W, h: PLAYER_H };
    }

    function guardRect(): Rect {
      const x = 400 + Math.sin(guardPhase) * 106;
      return { x: x - 15, y: 224, w: 30, h: 30 };
    }

    function resetRoomA(): void {
      player = { ...ROOM_A_START };
      hp = MAX_HP;
      damageCooldown = 0;
      guardPhase = 0;
    }

    function resetRoomB(): void {
      player = { ...ROOM_B_START };
      damageCooldown = 0;
    }

    function enterRoomB(): void {
      stack.replace("room-b");
      resetRoomB();
      loadingElapsed = 0;
      waitingForAnyKey = false;
      lastAction = "ENTER B";
    }

    function beginLoading(): void {
      stack.push("loading");
      loadingElapsed = 0;
      waitingForAnyKey = false;
      lastAction = "LOADING";
    }

    function togglePause(): void {
      if (stack.topName === "pause") {
        stack.pop();
        lastAction = "RESUME";
        return;
      }
      if (stack.topName === "loading") {
        stack.push("pause");
        waitingForAnyKey = false;
        lastAction = "PAUSE";
        return;
      }
      if (stack.topName === "room-a" || stack.topName === "room-b") {
        stack.push("pause");
        lastAction = "PAUSE";
      }
    }

    function restartCurrent(): void {
      const top = stack.topName;
      if (top === "loading") {
        stack.pop();
        resetRoomA();
        loadingElapsed = 0;
        waitingForAnyKey = false;
        lastAction = "CANCEL LOAD";
        return;
      }
      if (top === "pause") {
        const below = stack.entries[stack.depth - 2]?.name;
        if (below === "loading") {
          // 暂停菜单压着加载层时，“重开”等于取消加载回到房间 A
          stack.pop();
          stack.pop();
          resetRoomA();
          loadingElapsed = 0;
          waitingForAnyKey = false;
          lastAction = "CANCEL LOAD";
          return;
        }
        if (below === "room-b") resetRoomB();
        else resetRoomA();
        stack.pop();
        lastAction = "RESTART";
        return;
      }
      if (top === "room-b") {
        resetRoomB();
        lastAction = "RESTART B";
      } else {
        resetRoomA();
        lastAction = "RESTART A";
      }
    }

    function backToRoomA(): void {
      while (stack.depth > 1) stack.pop();
      resetRoomA();
      loadingElapsed = 0;
      waitingForAnyKey = false;
      lastAction = "BACK TO A";
    }

    function resetExperiment(): void {
      stack.reset("room-a");
      resetRoomA();
      loadingElapsed = 0;
      waitingForAnyKey = false;
      lastAction = "RESET";
    }

    function damage(source: string): void {
      if (damageCooldown > 0) return;
      hp = Math.max(0, hp - 12);
      damageCooldown = DAMAGE_COOLDOWN;
      lastAction = `HIT ${source}`;
      if (hp === 0) {
        hp = MAX_HP;
        player = { ...ROOM_B_START };
        damageCooldown = 0.9;
        lastAction = "DOWN → RESPAWN";
      }
    }

    function movePlayer(dt: number): void {
      let dx = 0;
      if (keyboard.isDown("a", "arrowleft")) dx -= 1;
      if (keyboard.isDown("d", "arrowright")) dx += 1;
      let dy = 0;
      if (keyboard.isDown("w", "arrowup")) dy -= 1;
      if (keyboard.isDown("s", "arrowdown")) dy += 1;
      if (dx === 0 && dy === 0) return;

      const length = Math.hypot(dx, dy);
      player.x += (dx / length) * MOVE_SPEED * dt;
      player.y += (dy / length) * MOVE_SPEED * dt;
      player.x = Math.min(WORLD_W - PLAYER_W, Math.max(0, player.x));
      player.y = Math.min(FLOOR_Y - PLAYER_H, Math.max(110, player.y));
    }

    const areaSafeToggle = toggleControl("目标区域安全", false);
    const hasTextToggle = toggleControl("加载界面有文字", false);
    const pauseButton = button("暂停 / 继续");
    const restartButton = button("重开当前房间");
    const backButton = button("返回房间 A");
    const resetButton = button("重置实验");

    pauseButton.addEventListener("click", togglePause);
    restartButton.addEventListener("click", restartCurrent);
    backButton.addEventListener("click", backToRoomA);
    resetButton.addEventListener("click", resetExperiment);

    controlsHost.append(
      areaSafeToggle.root,
      hasTextToggle.root,
      pauseButton,
      restartButton,
      backButton,
      resetButton,
    );

    const sceneReadout = readout("当前层");
    const depthReadout = readout("栈深度");
    const pausedReadout = readout("下层状态");
    const gateReadout = readout("加载闸门");
    const eventReadout = readout("最近事件");
    // 五项读数在四列网格里会落单，让事件记录跨整行更好读
    eventReadout.root.classList.add("readout-wide");
    readoutsHost.append(
      sceneReadout.root,
      depthReadout.root,
      pausedReadout.root,
      gateReadout.root,
      eventReadout.root,
    );

    function updateStackPanel(): void {
      const signature = stack.entries
        .map((layer) => `${layer.name}:${layer.paused}`)
        .join("|");
      if (signature === stackSignature) return;
      stackSignature = signature;

      stackHost.replaceChildren();
      stackHost.append(
        el("p", { class: "scene-stack-title", text: "场景栈 · 顶在上" }),
      );
      const list = el("div", { class: "scene-stack-list" });
      for (const layer of [...stack.entries].reverse()) {
        const isTop = layer.name === stack.topName;
        list.append(
          el(
            "div",
            { class: `scene-layer${isTop ? " is-top" : ""}` },
            el("span", { class: "scene-layer-name", text: sceneName(layer.name) }),
            el("span", {
              class: "scene-layer-state",
              text: isTop ? "ACTIVE" : layer.paused ? "PAUSED" : "READY",
            }),
          ),
        );
      }
      stackHost.append(list);
    }

    function updateReadouts(): void {
      sceneReadout.value.textContent = sceneName(stack.topName);
      sceneReadout.value.classList.toggle(
        "is-ok",
        stack.topName === "room-a" || stack.topName === "room-b",
      );

      depthReadout.value.textContent = `${stack.depth} 层`;

      const below = stack.entries[stack.depth - 2];
      pausedReadout.value.textContent = below
        ? below.paused
          ? `PAUSED · ${sceneName(below.name)}`
          : `READY · ${sceneName(below.name)}`
        : "—";
      pausedReadout.value.classList.toggle(
        "is-alert",
        below?.paused === true,
      );

      if (stack.topName === "loading") {
        const decision = decideLoadingGate({
          areaSafe: areaSafeToggle.input.checked,
          hasText: hasTextToggle.input.checked,
        });
        gateReadout.value.textContent = decision.prompt
          ? "PRESS KEY"
          : "AUTO";
        gateReadout.value.title = decision.reasons.join(" / ");
        gateReadout.value.classList.toggle("is-alert", decision.prompt);
        gateReadout.value.classList.toggle("is-ok", !decision.prompt);
      } else {
        gateReadout.value.textContent = "—";
        gateReadout.value.title = "";
        gateReadout.value.classList.remove("is-alert", "is-ok");
      }

      eventReadout.value.textContent = lastAction;
      eventReadout.value.classList.toggle(
        "is-alert",
        lastAction.includes("HIT") || lastAction.includes("DOWN"),
      );
      eventReadout.value.classList.toggle(
        "is-ok",
        lastAction === "ENTER B" || lastAction.startsWith("RESTART"),
      );
    }

    function updateLoading(dt: number): void {
      loadingElapsed += dt;
      if (loadingElapsed < LOAD_TIME) return;

      const decision = decideLoadingGate({
        areaSafe: areaSafeToggle.input.checked,
        hasText: hasTextToggle.input.checked,
      });
      if (!decision.prompt) {
        enterRoomB();
        return;
      }

      waitingForAnyKey = true;
      // 等新按下的任意键；进门时按住的 E 已经可能在加载期间松开。
      if (waitingForAnyKey && keyboard.keys.size > 0) {
        enterRoomB();
      }
    }

    function updateCurrent(dt: number): void {
      if (stack.topName === "pause") return;
      if (stack.topName === "loading") {
        updateLoading(dt);
        return;
      }

      movePlayer(dt);

      const eDown = keyboard.isDown("e");
      const ePressed = eDown && !eWasDown;
      eWasDown = eDown;

      if (!ePressed) return;

      if (stack.topName === "room-a" && aabbOverlap(playerRect(), DOOR_A_TO_B)) {
        beginLoading();
        return;
      }
      if (stack.topName === "room-b" && aabbOverlap(playerRect(), DOOR_B_TO_A)) {
        stack.pop();
        resetRoomA();
        lastAction = "BACK TO A";
      }
    }

    function updateRoomB(dt: number): void {
      guardPhase += dt * 1.25;
      damageCooldown = Math.max(0, damageCooldown - dt);

      if (aabbOverlap(playerRect(), HAZARD)) {
        damage("SPIKES");
      }
      if (aabbOverlap(playerRect(), guardRect())) {
        damage("GUARD");
      }
    }

    function drawPlayer(ctx: CanvasRenderingContext2D): void {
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
    }

    function drawFloor(ctx: CanvasRenderingContext2D): void {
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
    }

    function drawDoor(
      ctx: CanvasRenderingContext2D,
      door: Rect,
      label: string,
    ): void {
      ctx.fillStyle = COLORS.goldDeep;
      ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(door.x, door.y, door.w, door.h);
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.arc(door.x + door.w / 2, door.y + door.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      drawLabel(ctx, label, door.x - 10, door.y - 10, {
        color: COLORS.gold,
        font: "10px ui-monospace, Consolas, monospace",
      });
    }

    function drawRoomA(ctx: CanvasRenderingContext2D): void {
      drawFloor(ctx);
      // 几个箱子作为空间参照
      ctx.fillStyle = COLORS.ground;
      ctx.strokeStyle = COLORS.groundTop;
      for (const box of [
        { x: 210, y: FLOOR_Y - 42, w: 46, h: 42 },
        { x: 430, y: FLOOR_Y - 58, w: 54, h: 58 },
      ]) {
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.strokeRect(box.x, box.y, box.w, box.h);
      }
      drawDoor(ctx, DOOR_A_TO_B, "→ ROOM B");
      drawLabel(ctx, "ROOM A", 24, 48, {
        color: COLORS.muted,
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    function drawRoomB(ctx: CanvasRenderingContext2D): void {
      drawFloor(ctx);
      drawDoor(ctx, DOOR_B_TO_A, "← ROOM A");

      // 危险带
      ctx.fillStyle = COLORS.redDeep;
      ctx.fillRect(HAZARD.x, HAZARD.y, HAZARD.w, HAZARD.h);
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(HAZARD.x, HAZARD.y, HAZARD.w, HAZARD.h);
      for (let x = HAZARD.x + 8; x < HAZARD.x + HAZARD.w; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, HAZARD.y + HAZARD.h);
        ctx.lineTo(x + 10, HAZARD.y);
        ctx.stroke();
      }
      drawLabel(ctx, "DANGER", HAZARD.x + 44, HAZARD.y - 10, {
        color: COLORS.red,
        font: "10px ui-monospace, Consolas, monospace",
      });

      // 巡逻守卫
      const guard = guardRect();
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(guard.x + guard.w / 2, guard.y + guard.h / 2, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.playerInk;
      ctx.fillRect(guard.x + 9, guard.y + 12, 4, 4);
      ctx.fillRect(guard.x + 18, guard.y + 12, 4, 4);
      drawLabel(ctx, "GUARD", guard.x - 2, guard.y - 10, {
        color: COLORS.red,
        font: "10px ui-monospace, Consolas, monospace",
      });

      drawLabel(ctx, "ROOM B", 24, 48, {
        color: COLORS.muted,
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    function drawLoading(ctx: CanvasRenderingContext2D): void {
      const decision = decideLoadingGate({
        areaSafe: areaSafeToggle.input.checked,
        hasText: hasTextToggle.input.checked,
      });
      const progress = Math.min(1, loadingElapsed / LOAD_TIME);

      ctx.fillStyle = COLORS.overlay;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      const panelW = 420;
      const panelH = 150;
      const px = (WORLD_W - panelW) / 2;
      const py = (WORLD_H - panelH) / 2;
      ctx.fillStyle = COLORS.panel;
      ctx.fillRect(px, py, panelW, panelH);
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.strokeRect(px, py, panelW, panelH);

      drawLabel(ctx, "LOADING ROOM B", px + 22, py + 30, {
        color: COLORS.text,
        font: "12px ui-monospace, Consolas, monospace",
      });

      // 进度条
      ctx.fillStyle = COLORS.ground;
      ctx.fillRect(px + 22, py + 48, panelW - 44, 12);
      ctx.fillStyle = COLORS.green;
      ctx.fillRect(px + 22, py + 48, (panelW - 44) * progress, 12);
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.strokeRect(px + 22, py + 48, panelW - 44, 12);
      drawLabel(ctx, `${Math.round(progress * 100)}%`, px + panelW - 56, py + 76, {
        color: COLORS.muted,
        font: "10px ui-monospace, Consolas, monospace",
      });

      if (hasTextToggle.input.checked) {
        drawLabel(
          ctx,
          "TIP: 在危险区域里，先确认镜头再离开加载界面",
          px + 22,
          py + 96,
          {
            color: COLORS.dim,
            font: "10px ui-monospace, Consolas, monospace",
          },
        );
      }

      if (progress >= 1) {
        if (decision.prompt) {
          drawLabel(ctx, "PRESS ANY KEY TO CONTINUE", px + 22, py + 122, {
            color: COLORS.gold,
            font: "12px ui-monospace, Consolas, monospace",
          });
        } else {
          drawLabel(ctx, "AUTO ENTER…", px + 22, py + 122, {
            color: COLORS.green,
            font: "12px ui-monospace, Consolas, monospace",
          });
        }
      }
    }

    function drawPause(ctx: CanvasRenderingContext2D): void {
      ctx.fillStyle = COLORS.overlay;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      const panelW = 320;
      const panelH = 130;
      const px = (WORLD_W - panelW) / 2;
      const py = (WORLD_H - panelH) / 2;
      ctx.fillStyle = COLORS.panel;
      ctx.fillRect(px, py, panelW, panelH);
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.strokeRect(px, py, panelW, panelH);

      drawLabel(ctx, "PAUSED", px + 24, py + 38, {
        color: COLORS.gold,
        font: "18px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, "ESC 继续 · 下方按钮可重开 / 返回", px + 24, py + 70, {
        color: COLORS.muted,
        font: "11px ui-monospace, Consolas, monospace",
      });
      drawLabel(ctx, `下层：${sceneName(stack.entries[stack.depth - 2]?.name ?? "—")}`, px + 24, py + 96, {
        color: COLORS.dim,
        font: "11px ui-monospace, Consolas, monospace",
      });
    }

    function drawHud(ctx: CanvasRenderingContext2D): void {
      ctx.fillStyle = COLORS.panel;
      ctx.fillRect(14, 12, 232, 30);
      ctx.strokeStyle = COLORS.panelEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(14, 12, 232, 30);
      drawLabel(
        ctx,
        `HP ${hp}/${MAX_HP}   STATE ${stack.topName.toUpperCase()}`,
        24,
        32,
        {
          color: COLORS.text,
          font: "11px ui-monospace, Consolas, monospace",
        },
      );

      if (
        (stack.topName === "room-a" || stack.topName === "room-b") &&
        aabbOverlap(
          playerRect(),
          stack.topName === "room-a" ? DOOR_A_TO_B : DOOR_B_TO_A,
        )
      ) {
        drawLabel(ctx, "PRESS E", player.x + 36, player.y + 6, {
          color: COLORS.gold,
          font: "11px ui-monospace, Consolas, monospace",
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

      const drawingRoom = stack.entries.find(
        (layer) =>
          layer.name === "room-a" || layer.name === "room-b",
      )?.name;
      if (drawingRoom === "room-b") {
        drawRoomB(ctx);
      } else {
        drawRoomA(ctx);
      }

      drawPlayer(ctx);
      drawHud(ctx);

      if (stack.topName === "loading") drawLoading(ctx);
      if (stack.topName === "pause") drawPause(ctx);

      ctx.restore();
    }

    function update(dt: number): void {
      const escDown = keyboard.isDown("escape");
      if (escDown && !escWasDown) togglePause();
      escWasDown = escDown;

      updateCurrent(dt);

      if (stack.topName === "room-b") updateRoomB(dt);
      updateStackPanel();
      updateReadouts();
    }

    resetRoomA();
    updateStackPanel();
    updateReadouts();

    const stopLoop = startLoop((dt) => {
      update(dt);
      drawFrame();
    });

    drawFrame();

    const codeHost = root.querySelector<HTMLElement>("[data-code-scene]");
    if (codeHost) codeHost.append(codeBlock("scene-flow.ts", sceneCode));

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question: "什么时候应该显示「Press any key to continue」，而不是自动进入下一场景？",
          options: [
            { text: "只要加载时间超过三秒，就必须让玩家按键" },
            {
              text: "目标区域可能不安全，或加载界面上的文字还需要阅读",
              correct: true,
            },
            { text: "玩家在加载期间按过 Esc，就必须再次确认" },
            { text: "只有加载进度没有到百分之百时才需要按键" },
          ],
          hint:
            "原书给出两条判定，都与“玩家是否准备好”有关：一条关心角色会不会一进去就死，另一条关心玩家是不是正在读文字。",
          explanation:
            "判定不是由加载时长或进度决定的。目标区域不安全时，自动进入可能让玩家离开片刻就丢掉角色；加载界面有文字时，自动撤走会打断阅读。两条都满足时，按键确认是保护控制权，不是额外仪式。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) nextSlot.append(renderNextLink(null));

    return () => {
      stopLoop();
      keyboard.destroy();
      stage.destroy();
    };
  },
};
