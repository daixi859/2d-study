/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 20 章：事件总线。玩家行为只发布事件，不知道 HUD、任务、成就
 * 谁在场；三个订阅者各自 on / off，事件总线负责按事件名分发。
 */
import { createEventBus, type EventBus } from "../core/events";
import { pointInRect, type Rect } from "../core/collision";
import { clearStage, createStage, pointerToStage } from "../core/stage";
import { startLoop } from "../core/loop";
import {
  dashedLine,
  dotGrid,
  drawArrow,
  drawLabel,
  roundRectPath,
} from "../core/draw";
import { button, readout, toggleControl } from "../ui/dom";
import { codeBlock } from "../ui/code";
import { quizCard } from "../ui/quiz";
import { renderNextLink } from "../ui/chapter";
import type { Chapter } from "./types";

const WORLD_W = 720;
const WORLD_H = 405;

type GameEvents = {
  coinCollected: { gold: number };
  chestOpened: { gold: number };
  enemyDefeated: { gold: number };
};
type GameEventName = keyof GameEvents;
type SubscriberId = "hud" | "quest" | "achievements";

interface Pulse {
  event: GameEventName;
  targets: SubscriberId[];
  elapsed: number;
}

interface LogEntry {
  seq: number;
  event: GameEventName;
  targets: SubscriberId[];
  delivered: number;
}

const EVENT_ORDER: GameEventName[] = [
  "coinCollected",
  "chestOpened",
  "enemyDefeated",
];
const SUBSCRIBER_ORDER: SubscriberId[] = ["hud", "quest", "achievements"];

const COLORS = {
  bg: "#050b0f",
  worldTop: "#07121a",
  panel: "rgba(10,20,27,0.92)",
  panelOff: "rgba(8,15,20,0.66)",
  panelEdge: "rgba(255,255,255,0.12)",
  panelRow: "rgba(255,255,255,0.075)",
  text: "#dbe2e5",
  muted: "#9aabb4",
  dim: "#6f828b",
  gold: "#f0c674",
  green: "#8fd3a3",
  cyan: "#6fb3c0",
  accent: "#e07a5f",
} as const;

const EVENT_META: Record<
  GameEventName,
  { badge: string; short: string; label: string; gold: number; color: string }
> = {
  coinCollected: { badge: "COIN", short: "coin", label: "金币 +1", gold: 1, color: COLORS.gold },
  chestOpened: { badge: "CHEST", short: "chest", label: "宝箱 +5", gold: 5, color: COLORS.cyan },
  enemyDefeated: { badge: "ENEMY", short: "enemy", label: "敌人 +2", gold: 2, color: COLORS.accent },
};

const SUBSCRIBER_META: Record<
  SubscriberId,
  { title: string; tag: string; color: string; toggle: string }
> = {
  hud: { title: "HUD", tag: "HUD", color: COLORS.cyan, toggle: "HUD 订阅" },
  quest: { title: "任务", tag: "任务", color: COLORS.green, toggle: "任务订阅" },
  achievements: { title: "成就", tag: "成就", color: COLORS.gold, toggle: "成就订阅" },
};

const SUBSCRIBER_EVENTS: Record<SubscriberId, readonly GameEventName[]> = {
  hud: EVENT_ORDER,
  quest: ["coinCollected", "chestOpened"],
  achievements: EVENT_ORDER,
};

const ACHIEVEMENTS: Array<{ id: string; event: GameEventName }> = [
  { id: "first-coin", event: "coinCollected" },
  { id: "first-chest", event: "chestOpened" },
  { id: "first-enemy", event: "enemyDefeated" },
];

/** 画面只画最近几条，历史数组也保留固定上限。 */
const MAX_LOG_ENTRIES = 30;

const PUBLISHER: Rect = { x: 24, y: 86, w: 148, h: 160 };
const BUS: Rect = { x: 286, y: 96, w: 136, h: 140 };
const SUBSCRIBER_X = 530;
const SUBSCRIBER_W = 166;
const SUBSCRIBER_H = 62;
const SUBSCRIBER_Y = [52, 135, 218] as const;
const LOG: Rect = { x: 24, y: 290, w: 672, h: 100 };
const LOG_ROWS = 6;
const PULSE_TO_BUS = 0.22;
const PULSE_FAN = 0.34;
const PULSE_HOLD = 0.18;
const PULSE_LIFE = PULSE_TO_BUS + PULSE_FAN + PULSE_HOLD;

const FONT_8 = "8px ui-monospace, Consolas, monospace";
const FONT_9 = "9px ui-monospace, Consolas, monospace";
const FONT_10 = "10px ui-monospace, Consolas, monospace";
const FONT_11 = "11px ui-monospace, Consolas, monospace";

const template = /* html */ `
  <section class="lesson-section">
    <p class="lead">
      玩家收集金币时，HUD 要刷新、任务要计数、成就系统要检查是否解锁。
      如果玩家对象直接调用这三个系统，它就得知道谁存在、谁被关掉、以后还要加谁；
      每多一个订阅者，发布者都要改一次。观察者模式把依赖翻过来：
      发布者只发出“发生了什么”，订阅者自己登记“我想听什么”。
    </p>
    <p>
      下面的实验里，左侧是发布者，中间是事件总线，右侧是三个订阅者。
      点击按钮（或直接点发布者卡片里的事件名）发布事件，看信号从总线分发到当前开着的订阅者；
      点击订阅者卡片或下方开关可以取消订阅。关掉 HUD 再收集金币：
      HUD 金币会停住，任务和成就仍然继续更新——发布者一行代码都不用改。
    </p>
  </section>

  <div class="demo-card" data-demo>
    <div class="demo-head">
      <span class="demo-title">实验 20 · 事件总线</span>
      <span class="demo-eyebrow">Canvas · publisher → bus → subscribers</span>
    </div>
    <div class="demo-stage" data-stage></div>
    <div class="demo-controls" data-controls></div>
    <div class="demo-readouts" data-readouts></div>
    <p class="demo-hint">
      传播动画只是示意；真正的 emit 是同步调用，读数在按下按钮的同一轮就更新。
      开关会实际执行 on / off，而不是保留监听后再在回调里忽略。画布上的传播路径由
      可视化层按当前开关预演；实际投递只由 bus.emit 查询总线内的订阅表决定。
      事件日志按发布顺序显示，并标出这次事件送达了哪些订阅者。任务目标是
      3 枚金币 + 1 个宝箱（共 4 步）；成就在首次金币、首次宝箱、首次击败敌人时各解锁一个。
    </p>
  </div>

  <section class="lesson-section">
    <h2>发布者、观察者与总线</h2>
    <p>
      原书把观察者模式拆成两个角色：<strong>Subject</strong>（被观察者）维护一份观察者列表，
      提供注册与注销的方法；<strong>Observer</strong>（观察者）实现一个被 Subject 调用的方法。
      需要传递信息时，Subject 往调用里塞参数即可——这些参数就是事件载荷。
      事件总线只是把这个结构放到中间：多个发布者和多个订阅者都只认识总线，不互相持有引用。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>角色</th><th>本实验中的对象</th><th>职责</th></tr>
        </thead>
        <tbody>
          <tr><td>发布者</td><td>金币、宝箱、敌人按钮</td><td>只描述“发生了什么”和载荷，不点名订阅者</td></tr>
          <tr><td>事件总线</td><td>画布中央的 EVENT BUS</td><td>保存订阅表，按事件名把载荷送给当前监听者</td></tr>
          <tr><td>订阅者</td><td>HUD / 任务 / 成就</td><td>更新自己的状态；随时 on / off，不影响别人</td></tr>
        </tbody>
      </table>
    </div>
    <p>
      EVENT BUS 里的 <code>listeners</code> 统计的是“事件 × 订阅者”的登记项：
      HUD 与成就各监听三种事件，任务只监听金币和宝箱，所以全开时是 3 + 3 + 2 = 8。
      一个订阅者可以为多个事件分别登记监听者，这也意味着注销时要把它名下的登记一起清掉。
    </p>
    <div class="callout">
      <p class="callout-title">“互不认识”不等于“没有契约”</p>
      <p>
        发布者和订阅者仍然共享事件名与载荷类型。把 <code>GameEvents</code> 放在一个公共类型里，
        发布与订阅两边就有同一份契约；这比字符串事件名更容易在编译期发现拼写错误或漏传字段。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>订阅与发布：核心用法</h2>
    <p>
      <code>on</code> 返回一个取消订阅函数；把它交给拥有生命周期的系统（场景、实体或组件），
      销毁时调用一次即可。这个函数可以重复调用，不会报错。
      <code>once</code> 适合“第一次捡到金币时弹一次提示”这类只关心首次的事件。
    </p>
    <div data-code-events></div>
    <p>
      发布者不知道也不关心订阅者数量。即使三个订阅者全部关闭，<code>emit</code> 仍然可以安全调用，
      只是没有处理函数收到它；这比在发布者里到处写 <code>if (hudEnabled &amp;&amp; questEnabled)</code>
      更容易维护。
    </p>
  </section>

  <section class="lesson-section">
    <h2>分发时的四条规则</h2>
    <p>
      一个能用的总线光有 Map 还不够，关键是 <code>emit</code> 遍历期间的状态：
      处理函数可能取消自己、取消别人，甚至再注册一个新监听者。如果直接遍历正在被修改的数组，
      很容易跳过某个订阅者。本实验的实现每次都先复制监听者列表，再按快照逐个检查。
    </p>
    <ul class="step-list">
      <li><strong>同步、按登记顺序：</strong>事件在 <code>emit</code> 返回前就已经送达，订阅顺序就是 <code>on</code> 的调用顺序。</li>
      <li><strong>本轮取消立即生效：</strong>快照里已被注销的监听者会跳过；本轮新增的监听者要等下一次事件。</li>
      <li><strong>once 先注销再调用：</strong>即使处理函数抛错，它也只会执行一次。</li>
      <li><strong>异常彼此隔离：</strong>每个监听者单独 <code>try / catch</code>，一个坏订阅者不会让其他人收不到事件。</li>
    </ul>
    <div data-code-dispatch></div>
    <div class="callout">
      <p class="callout-title">注销是订阅者的责任</p>
      <p>
        原书把“注销没做好会导致严重内存泄漏（即使有垃圾回收）”列为观察者模式的缺点。
        一个长期存在的总线若一直持有已销毁场景的回调，场景对象就无法回收。
        所以 <code>on</code> 的返回值不要丢：在场景退出、实体销毁或组件卸载时调用它。
      </p>
    </div>
  </section>

  <section class="lesson-section">
    <h2>什么时候不该用事件总线</h2>
    <p>
      事件总线解开的是“通知关系”，不是所有依赖。它让调用链从显式变成隐式：
      玩家为什么加金币？顺着调用栈看不出来，只能去日志里找是谁发了事件。
      事件一多、命名一乱，系统会变成一张难以追踪的网，调试时间反而变长。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>场景</th><th>更合适的做法</th><th>原因</th></tr>
        </thead>
        <tbody>
          <tr><td>HUD、任务、成就等跨系统通知</td><td>事件总线</td><td>发布者不需要知道订阅者是谁，增减系统不改发布代码</td></tr>
          <tr><td>每帧的输入 → 移动 → 碰撞顺序</td><td>直接调用或明确的主循环</td><td>更新顺序是核心逻辑，不能藏在事件注册顺序里</td></tr>
          <tr><td>新系统需要“当前金币数”</td><td>显式读取状态或传快照</td><td>事件是瞬时通知，晚订阅者收不到过去的事件</td></tr>
          <tr><td>单个对象内部的几步逻辑</td><td>普通函数</td><td>拆成事件只会增加跳转，不会带来解耦收益</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">事件不是状态同步</p>
      <p>
        本实验里的成就系统只记录“订阅期间见过哪些事件”。如果一个系统中途才打开，
        它不会自动补收之前的金币事件。需要当前进度时，应该让它读取一份明确的状态，
        或者由发布者额外提供一个“快照”接口；不要把事件总线当成数据库。
      </p>
    </div>
  </section>

  <div data-quiz></div>
  <div data-next></div>
`;

const usageCode = `import { createEventBus } from "../core/events";

// events.ts：订阅者只认识事件名，不认识发布者
type GameEvents = {
  coinCollected: { gold: number };
  chestOpened: { gold: number };
  enemyDefeated: { gold: number };
};

const bus = createEventBus<GameEvents>();

// 三个系统各自订阅，彼此不 import
const offHud = bus.on("coinCollected", ({ gold }) => {
  hud.addGold(gold);
});

bus.on("coinCollected", () => quest.collectCoin());
bus.on("chestOpened", () => quest.openChest());
bus.on("enemyDefeated", () => achievements.unlock("first-enemy"));

// 只关心第一次：触发后自动注销
bus.once("coinCollected", () => {
  hud.showToast("第一枚金币");
});

// 发布者不知道谁在听，也不关心有没有人听
function collectCoin(gold: number) {
  bus.emit("coinCollected", { gold });
}

// 关闭 HUD：只移除它自己的订阅，任务与成就仍会收到
offHud();`;

const dispatchCode = `type Handler<T> = (payload: T) => void;

interface Listener {
  handler: (payload: never) => void;
  once: boolean;
  active: boolean;
}

export function createEventBus<Events extends object>() {
  const buckets = new Map<keyof Events, Listener[]>();

  function remove(type: keyof Events, record: Listener) {
    if (!record.active) return;
    record.active = false;
    const bucket = buckets.get(type);
    if (!bucket) return;
    const index = bucket.indexOf(record);
    if (index >= 0) bucket.splice(index, 1);
  }

  function add<K extends keyof Events>(
    type: K,
    handler: Handler<Events[K]>,
    once: boolean,
  ) {
    const record: Listener = {
      handler: handler as unknown as (payload: never) => void,
      once,
      active: true,
    };
    buckets.set(type, [...(buckets.get(type) ?? []), record]);
    return () => remove(type, record);
  }

  return {
    on<K extends keyof Events>(type: K, handler: Handler<Events[K]>) {
      return add(type, handler, false);
    },
    once<K extends keyof Events>(type: K, handler: Handler<Events[K]>) {
      return add(type, handler, true);
    },
    emit<K extends keyof Events>(type: K, payload: Events[K]) {
      // 先复制再遍历：处理函数增删订阅也打不乱本轮循环
      const snapshot = [...(buckets.get(type) ?? [])];
      for (const record of snapshot) {
        if (!record.active) continue;
        if (record.once) remove(type, record);
        try {
          record.handler(payload as never);
        } catch (error) {
          console.error(error); // 一个订阅者出错，不阻断其他人
        }
      }
    },
  };
}`;

function subscriberRect(index: number): Rect {
  return {
    x: SUBSCRIBER_X,
    y: SUBSCRIBER_Y[index],
    w: SUBSCRIBER_W,
    h: SUBSCRIBER_H,
  };
}

function drawPanel(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  fill: string,
  stroke: string,
  dashed = false,
  lineWidth = 1,
): void {
  ctx.save();
  ctx.fillStyle = fill;
  roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 7);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  if (dashed) ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.restore();
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  align: "left" | "center" | "right",
  color: string,
): void {
  const padding = 6;
  const height = 16;
  ctx.save();
  ctx.font = FONT_8;
  const width = Math.ceil(ctx.measureText(text).width) + padding * 2;
  const left = align === "center" ? x - width / 2 : align === "right" ? x - width : x;
  ctx.fillStyle = "rgba(5,10,13,0.9)";
  roundRectPath(ctx, left, y, width, height, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawLabel(ctx, text, left + padding, y + height / 2 + 0.5, {
    color,
    font: FONT_8,
    baseline: "middle",
  });
  ctx.restore();
}

function drawDot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.2;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeader(ctx: CanvasRenderingContext2D): void {
  drawLabel(ctx, "EVENT BUS · OBSERVER PATTERN", PUBLISHER.x, 18, {
    color: COLORS.gold,
    font: FONT_10,
  });
  drawLabel(ctx, "发布者只发事件，订阅者各自登记与注销", PUBLISHER.x, 34, {
    color: COLORS.muted,
    font: FONT_9,
  });
}

function drawEdges(
  ctx: CanvasRenderingContext2D,
  enabled: Record<SubscriberId, boolean>,
): void {
  const publisherOut = {
    x: PUBLISHER.x + PUBLISHER.w,
    y: PUBLISHER.y + PUBLISHER.h / 2,
  };
  const busIn = { x: BUS.x, y: BUS.y + BUS.h / 2 };
  const busOut = { x: BUS.x + BUS.w, y: BUS.y + BUS.h / 2 };

  ctx.save();
  ctx.globalAlpha = 0.5;
  drawArrow(ctx, publisherOut.x, publisherOut.y, busIn.x, busIn.y, COLORS.gold, 1, 6);
  ctx.restore();

  SUBSCRIBER_ORDER.forEach((id, index) => {
    const target = {
      x: SUBSCRIBER_X,
      y: SUBSCRIBER_Y[index] + SUBSCRIBER_H / 2,
    };
    if (enabled[id]) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawArrow(ctx, busOut.x, busOut.y, target.x, target.y, SUBSCRIBER_META[id].color, 1, 6);
      ctx.restore();
    } else {
      dashedLine(ctx, busOut.x, busOut.y, target.x, target.y, "rgba(111,130,139,0.45)", [4, 4], 1);
    }
  });
}

function drawPublisher(
  ctx: CanvasRenderingContext2D,
  eventCount: number,
  pulses: Pulse[],
): void {
  drawPanel(ctx, PUBLISHER, COLORS.panel, "rgba(240,198,116,0.28)");
  const left = PUBLISHER.x + 12;
  drawLabel(ctx, "PUBLISHER", left, PUBLISHER.y + 20, {
    color: COLORS.gold,
    font: FONT_9,
  });
  drawLabel(ctx, "玩家行为", left, PUBLISHER.y + 38, {
    color: COLORS.muted,
    font: FONT_10,
  });
  ctx.fillStyle = COLORS.panelRow;
  ctx.fillRect(left, PUBLISHER.y + 50, PUBLISHER.w - 24, 1);

  EVENT_ORDER.forEach((event, index) => {
    const meta = EVENT_META[event];
    const rowY = PUBLISHER.y + 70 + index * 22;
    const active = pulses.some(
      (pulse) => pulse.event === event && pulse.elapsed <= PULSE_TO_BUS,
    );

    if (active) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = meta.color;
      roundRectPath(ctx, left - 4, rowY - 10, PUBLISHER.w - 16, 18, 3);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.arc(left + 3, rowY - 3, 3, 0, Math.PI * 2);
    ctx.fill();

    drawLabel(ctx, event, left + 12, rowY, {
      color: active ? meta.color : COLORS.text,
      font: FONT_8,
    });
    drawLabel(ctx, meta.label, PUBLISHER.x + PUBLISHER.w - 12, rowY, {
      color: active ? meta.color : COLORS.muted,
      font: FONT_8,
      align: "right",
    });
  });

  drawLabel(ctx, `emitted ${eventCount}`, left, PUBLISHER.y + PUBLISHER.h - 12, {
    color: COLORS.dim,
    font: FONT_8,
  });
}

function drawBus(
  ctx: CanvasRenderingContext2D,
  bus: EventBus<GameEvents>,
  pulses: Pulse[],
  enabledCount: number,
): void {
  const busy = pulses.length > 0;
  drawPanel(
    ctx,
    BUS,
    COLORS.panel,
    busy ? COLORS.gold : "rgba(240,198,116,0.3)",
    false,
    busy ? 2 : 1,
  );
  const left = BUS.x + 12;
  drawLabel(ctx, "EVENT BUS", left, BUS.y + 20, {
    color: COLORS.gold,
    font: FONT_9,
  });
  drawLabel(ctx, "on / off / emit", left, BUS.y + 36, {
    color: COLORS.dim,
    font: FONT_8,
  });

  ctx.fillStyle = COLORS.panelRow;
  ctx.fillRect(left, BUS.y + 48, BUS.w - 24, 1);

  let listeners = 0;
  EVENT_ORDER.forEach((event, index) => {
    const count = bus.listenerCount(event);
    listeners += count;
    const rowY = BUS.y + 66 + index * 20;
    drawLabel(ctx, EVENT_META[event].short, left, rowY, {
      color: COLORS.muted,
      font: FONT_8,
    });
    drawLabel(ctx, String(count), BUS.x + BUS.w - 12, rowY, {
      color: count > 0 ? EVENT_META[event].color : COLORS.dim,
      font: FONT_9,
      align: "right",
    });
  });

  drawLabel(ctx, `subs ${enabledCount}/3`, left, BUS.y + BUS.h - 12, {
    color: COLORS.dim,
    font: FONT_8,
  });
  drawLabel(ctx, `listeners ${listeners}`, BUS.x + BUS.w - 12, BUS.y + BUS.h - 12, {
    color: COLORS.dim,
    font: FONT_8,
    align: "right",
  });
}

function drawSubscriber(
  ctx: CanvasRenderingContext2D,
  id: SubscriberId,
  index: number,
  active: boolean,
  stateText: string,
  pulses: Pulse[],
): void {
  const rect = subscriberRect(index);
  const meta = SUBSCRIBER_META[id];
  const flash = active
    ? pulses.find(
        (pulse) =>
          pulse.elapsed >= PULSE_TO_BUS + PULSE_FAN &&
          pulse.targets.includes(id),
      )
    : undefined;
  const stroke = flash
    ? EVENT_META[flash.event].color
    : active
      ? meta.color
      : "rgba(111,130,139,0.45)";

  drawPanel(
    ctx,
    rect,
    active ? COLORS.panel : COLORS.panelOff,
    stroke,
    !active,
    flash ? 2 : 1,
  );

  ctx.save();
  ctx.fillStyle = active ? meta.color : COLORS.dim;
  ctx.fillRect(rect.x + 1, rect.y + 12, 2, 38);
  ctx.restore();

  drawLabel(ctx, meta.title, rect.x + 12, rect.y + 20, {
    color: active ? meta.color : COLORS.dim,
    font: FONT_10,
  });
  drawLabel(ctx, active ? "ON" : "OFF", rect.x + rect.w - 12, rect.y + 20, {
    color: active ? (flash ? EVENT_META[flash.event].color : COLORS.green) : COLORS.dim,
    font: FONT_8,
    align: "right",
  });
  drawLabel(ctx, stateText, rect.x + 12, rect.y + 44, {
    color: active ? COLORS.text : COLORS.dim,
    font: FONT_11,
  });
}

function subscriberTagList(targets: SubscriberId[]): string {
  if (targets.length === 0) return "无订阅者";
  return targets.map((id) => SUBSCRIBER_META[id].tag).join(" · ");
}

function drawLog(
  ctx: CanvasRenderingContext2D,
  entries: LogEntry[],
  eventCount: number,
): void {
  drawPanel(ctx, LOG, "rgba(7,14,19,0.94)", COLORS.panelEdge);
  drawLabel(ctx, "EVENT LOG", LOG.x + 12, LOG.y + 18, {
    color: COLORS.gold,
    font: FONT_9,
  });
  drawLabel(ctx, `按发布顺序 · 最近 ${LOG_ROWS} 条`, LOG.x + 92, LOG.y + 18, {
    color: COLORS.dim,
    font: FONT_8,
  });
  drawLabel(ctx, `${eventCount} emitted`, LOG.x + LOG.w - 12, LOG.y + 18, {
    color: COLORS.muted,
    font: FONT_8,
    align: "right",
  });

  ctx.fillStyle = COLORS.panelRow;
  ctx.fillRect(LOG.x + 12, LOG.y + 25, LOG.w - 24, 1);

  if (entries.length === 0) {
    drawLabel(
      ctx,
      eventCount === 0
        ? "尚无事件 · 点击“收集金币”发布第一个事件"
        : "日志已清除 · 事件计数仍保留，新事件会继续记录",
      LOG.x + 12,
      LOG.y + 48,
      {
        color: COLORS.muted,
        font: FONT_9,
      },
    );
    return;
  }

  const visible = entries.slice(-LOG_ROWS);
  visible.forEach((entry, index) => {
    const meta = EVENT_META[entry.event];
    const rowY = LOG.y + 38 + index * 10;
    const newest = index === visible.length - 1;

    if (newest) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(LOG.x + 4, rowY - 7, 2, 9);
    }

    drawLabel(ctx, `#${String(entry.seq).padStart(2, "0")}`, LOG.x + 12, rowY, {
      color: newest ? COLORS.muted : COLORS.dim,
      font: FONT_9,
    });
    drawLabel(ctx, meta.badge, LOG.x + 44, rowY, {
      color: meta.color,
      font: FONT_9,
    });
    drawLabel(ctx, meta.label, LOG.x + 86, rowY, {
      color: COLORS.text,
      font: FONT_9,
    });
    drawLabel(ctx, `→ ${subscriberTagList(entry.targets)}`, LOG.x + 146, rowY, {
      color: entry.targets.length > 0 ? COLORS.muted : COLORS.dim,
      font: FONT_9,
    });
    drawLabel(ctx, `送达 ${entry.delivered}`, LOG.x + LOG.w - 12, rowY, {
      color: entry.targets.length > 0 ? COLORS.green : COLORS.dim,
      font: FONT_9,
      align: "right",
    });
  });
}

function drawPulses(ctx: CanvasRenderingContext2D, pulses: Pulse[]): void {
  const publisherOut = {
    x: PUBLISHER.x + PUBLISHER.w,
    y: PUBLISHER.y + PUBLISHER.h / 2,
  };
  const busIn = { x: BUS.x, y: BUS.y + BUS.h / 2 };
  const busOut = { x: BUS.x + BUS.w, y: BUS.y + BUS.h / 2 };

  for (const pulse of pulses) {
    const meta = EVENT_META[pulse.event];

    if (pulse.elapsed <= PULSE_TO_BUS) {
      const t = Math.max(0, Math.min(1, pulse.elapsed / PULSE_TO_BUS));
      const x = publisherOut.x + (busIn.x - publisherOut.x) * t;
      const y = publisherOut.y + (busIn.y - publisherOut.y) * t;

      ctx.save();
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(publisherOut.x, publisherOut.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();

      drawDot(ctx, x, y, meta.color);
      drawPill(
        ctx,
        meta.badge,
        (publisherOut.x + busIn.x) / 2,
        publisherOut.y - 24,
        "center",
        meta.color,
      );
      continue;
    }

    const t = Math.max(
      0,
      Math.min(1, (pulse.elapsed - PULSE_TO_BUS) / PULSE_FAN),
    );
    if (pulse.targets.length === 0) {
      drawPill(ctx, `${meta.badge} · NO SUBSCRIBER`, busOut.x + 10, busOut.y - 8, "left", COLORS.dim);
      continue;
    }

    for (const id of pulse.targets) {
      const index = SUBSCRIBER_ORDER.indexOf(id);
      const target = {
        x: SUBSCRIBER_X,
        y: SUBSCRIBER_Y[index] + SUBSCRIBER_H / 2,
      };
      const x = busOut.x + (target.x - busOut.x) * t;
      const y = busOut.y + (target.y - busOut.y) * t;

      ctx.save();
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(busOut.x, busOut.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();

      drawDot(ctx, x, y, meta.color);
    }

    drawPill(
      ctx,
      `${meta.badge} ×${pulse.targets.length}`,
      busOut.x + 10,
      busOut.y - 8,
      "left",
      meta.color,
    );
  }
}

function setReadoutLabel(root: HTMLElement, text: string): void {
  const label = root.querySelector(".readout-label");
  if (label) label.textContent = text;
}

export const eventsChapter: Chapter = {
  slug: "events",
  number: "20",
  navTitle: "事件总线",
  title: "事件总线：让系统互不认识",
  subtitle:
    "发布者只发出事件，订阅者自己登记与注销；用带类型的 on / once / off 把游戏系统解耦。",
  kicker: "第 20 章 · 代码结构",
  summary:
    "发布金币、宝箱与敌人事件，开关 HUD、任务、成就三个订阅者，观察谁收到、谁不受影响。",
  source: {
    path: "chapters/006_Advanced_Topics/001_Design_Patterns/004_Behavioural.md",
    url: "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/001_Design_Patterns/004_Behavioural.md",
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
      "事件总线演示：发布者、三个订阅者与按顺序排列的事件日志",
    );

    const bus = createEventBus<GameEvents>();
    const hud = { gold: 0 };
    const quest = { coins: 0, chests: 0 };
    const unlocked = new Set<string>();
    const enabled: Record<SubscriberId, boolean> = {
      hud: true,
      quest: true,
      achievements: true,
    };
    const detachers = new Map<SubscriberId, Array<() => void>>();
    const toggleInputs = new Map<SubscriberId, HTMLInputElement>();
    const logs: LogEntry[] = [];
    const pulses: Pulse[] = [];
    let eventCount = 0;
    let view = { scale: 1, x: 0, y: 0 };

    function questProgress(): number {
      return Math.min(quest.coins, 3) + Math.min(quest.chests, 1);
    }

    function enabledSubscribers(): number {
      return SUBSCRIBER_ORDER.filter((id) => enabled[id]).length;
    }

    function subscriberStateText(id: SubscriberId): string {
      switch (id) {
        case "hud":
          return `金币 ${hud.gold}`;
        case "quest":
          return `进度 ${questProgress()} / 4`;
        case "achievements":
          return `解锁 ${unlocked.size} / ${ACHIEVEMENTS.length}`;
      }
    }

    function attach(id: SubscriberId): void {
      if (detachers.has(id)) return;
      const list: Array<() => void> = [];
      switch (id) {
        case "hud":
          list.push(
            bus.on("coinCollected", ({ gold }) => {
              hud.gold += gold;
            }),
            bus.on("chestOpened", ({ gold }) => {
              hud.gold += gold;
            }),
            bus.on("enemyDefeated", ({ gold }) => {
              hud.gold += gold;
            }),
          );
          break;
        case "quest":
          list.push(
            bus.on("coinCollected", () => {
              quest.coins = Math.min(3, quest.coins + 1);
            }),
            bus.on("chestOpened", () => {
              quest.chests = Math.min(1, quest.chests + 1);
            }),
          );
          break;
        case "achievements":
          for (const achievement of ACHIEVEMENTS) {
            list.push(
              bus.on(achievement.event, () => {
                unlocked.add(achievement.id);
              }),
            );
          }
          break;
      }
      detachers.set(id, list);
    }

    function detach(id: SubscriberId): void {
      const list = detachers.get(id);
      if (!list) return;
      for (const off of list) off();
      detachers.delete(id);
    }

    function setSubscriberEnabled(id: SubscriberId, next: boolean): void {
      if (enabled[id] === next) return;
      enabled[id] = next;
      if (next) attach(id);
      else detach(id);
      const input = toggleInputs.get(id);
      if (input) input.checked = next;
      updateReadouts();
      drawFrame();
    }

    function publish(event: GameEventName): void {
      const meta = EVENT_META[event];
      // targets 只用于画传播路径；真实投递由 bus.emit 查询总线内的订阅表。
      const targets = SUBSCRIBER_ORDER.filter(
        (id) => enabled[id] && SUBSCRIBER_EVENTS[id].includes(event),
      );
      const delivered = bus.emit(event, { gold: meta.gold });

      eventCount += 1;
      logs.push({ seq: eventCount, event, targets, delivered });
      if (logs.length > MAX_LOG_ENTRIES) logs.shift();
      // 一次只演示一条传播路径：连续点击时以最新事件为准。
      pulses.length = 0;
      pulses.push({ event, targets, elapsed: 0 });

      updateReadouts();
      drawFrame();
    }

    const eventReadout = readout("事件数");
    const hudReadout = readout("HUD 金币");
    const questReadout = readout("任务进度");
    const achievementReadout = readout("成就解锁");
    readoutsHost.append(
      eventReadout.root,
      hudReadout.root,
      questReadout.root,
      achievementReadout.root,
    );

    function updateReadouts(): void {
      eventReadout.value.textContent = String(eventCount);
      hudReadout.value.textContent = String(hud.gold);
      questReadout.value.textContent = `${questProgress()} / 4`;
      achievementReadout.value.textContent = `${unlocked.size} / ${ACHIEVEMENTS.length}`;

      setReadoutLabel(hudReadout.root, enabled.hud ? "HUD 金币" : "HUD 金币（关闭）");
      setReadoutLabel(questReadout.root, enabled.quest ? "任务进度" : "任务进度（关闭）");
      setReadoutLabel(
        achievementReadout.root,
        enabled.achievements ? "成就解锁" : "成就解锁（关闭）",
      );

      questReadout.value.classList.toggle("is-ok", questProgress() === 4);
      achievementReadout.value.classList.toggle(
        "is-ok",
        unlocked.size === ACHIEVEMENTS.length,
      );
    }

    SUBSCRIBER_ORDER.forEach((id) => attach(id));

    const coinButton = button("收集金币", "btn btn-accent");
    const chestButton = button("打开宝箱");
    const enemyButton = button("击败敌人");
    const clearButton = button("清除日志");
    coinButton.addEventListener("click", () => publish("coinCollected"));
    chestButton.addEventListener("click", () => publish("chestOpened"));
    enemyButton.addEventListener("click", () => publish("enemyDefeated"));
    clearButton.addEventListener("click", () => {
      logs.length = 0;
      drawFrame();
    });

    const toggleRoots = SUBSCRIBER_ORDER.map((id) => {
      const control = toggleControl(SUBSCRIBER_META[id].toggle, true);
      toggleInputs.set(id, control.input);
      control.input.addEventListener("change", () => {
        setSubscriberEnabled(id, control.input.checked);
      });
      return control.root;
    });

    controlsHost.append(
      coinButton,
      chestButton,
      enemyButton,
      clearButton,
      ...toggleRoots,
    );

    function publisherEventAt(point: { x: number; y: number }): GameEventName | null {
      if (!pointInRect(point.x, point.y, PUBLISHER)) return null;
      for (let index = 0; index < EVENT_ORDER.length; index += 1) {
        const rowY = PUBLISHER.y + 70 + index * 22;
        if (
          Math.abs(point.y - rowY) <= 10 &&
          point.x >= PUBLISHER.x + 6 &&
          point.x <= PUBLISHER.x + PUBLISHER.w - 6
        ) {
          return EVENT_ORDER[index];
        }
      }
      return null;
    }

    function subscriberAt(point: { x: number; y: number }): SubscriberId | null {
      for (let index = 0; index < SUBSCRIBER_ORDER.length; index += 1) {
        if (pointInRect(point.x, point.y, subscriberRect(index))) {
          return SUBSCRIBER_ORDER[index];
        }
      }
      return null;
    }

    function toWorldPoint(event: MouseEvent): { x: number; y: number } {
      const point = pointerToStage(stage, event);
      return {
        x: (point.x - view.x) / view.scale,
        y: (point.y - view.y) / view.scale,
      };
    }

    function onCanvasClick(event: MouseEvent): void {
      const point = toWorldPoint(event);
      const eventName = publisherEventAt(point);
      if (eventName) {
        publish(eventName);
        return;
      }
      const id = subscriberAt(point);
      if (id) setSubscriberEnabled(id, !enabled[id]);
    }

    function onCanvasPointerMove(event: PointerEvent): void {
      const point = toWorldPoint(event);
      const interactive =
        publisherEventAt(point) !== null || subscriberAt(point) !== null;
      stage.canvas.style.cursor = interactive ? "pointer" : "default";
    }

    function onCanvasPointerLeave(): void {
      stage.canvas.style.cursor = "default";
    }

    stage.canvas.addEventListener("click", onCanvasClick);
    stage.canvas.addEventListener("pointermove", onCanvasPointerMove);
    stage.canvas.addEventListener("pointerleave", onCanvasPointerLeave);

    function drawFrame(): void {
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

      const background = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      background.addColorStop(0, COLORS.worldTop);
      background.addColorStop(1, COLORS.bg);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      dotGrid(ctx, WORLD_W, WORLD_H, 24, "rgba(255,255,255,0.03)");
      drawHeader(ctx);
      drawEdges(ctx, enabled);
      drawPublisher(ctx, eventCount, pulses);
      drawBus(ctx, bus, pulses, enabledSubscribers());
      SUBSCRIBER_ORDER.forEach((id, index) => {
        drawSubscriber(
          ctx,
          id,
          index,
          enabled[id],
          subscriberStateText(id),
          pulses,
        );
      });
      drawPulses(ctx, pulses);
      drawLog(ctx, logs, eventCount);
      ctx.restore();
    }

    function updatePulses(dt: number): void {
      for (let index = pulses.length - 1; index >= 0; index -= 1) {
        pulses[index].elapsed += dt;
        if (pulses[index].elapsed > PULSE_LIFE) pulses.splice(index, 1);
      }
    }

    const eventsCodeHost = root.querySelector<HTMLElement>("[data-code-events]");
    if (eventsCodeHost) eventsCodeHost.append(codeBlock("events.ts", usageCode));
    const dispatchCodeHost = root.querySelector<HTMLElement>("[data-code-dispatch]");
    if (dispatchCodeHost) dispatchCodeHost.append(codeBlock("event-bus.ts", dispatchCode));

    const quizHost = root.querySelector<HTMLElement>("[data-quiz]");
    if (quizHost) {
      quizHost.append(
        quizCard({
          question:
            "关闭 HUD 订阅后继续收集金币，任务与成就仍然更新。这最能说明什么？",
          options: [
            { text: "事件总线会缓存每个订阅者关闭前的状态" },
            { text: "HUD 仍在后台接收事件，只是不再绘制" },
            { text: "任务与成就会直接读取金币对象的数据" },
            {
              text: "发布者不必知道订阅者是谁，订阅关系彼此独立",
              correct: true,
            },
          ],
          hint:
            "先看三个订阅者是分别 on / off，还是共享同一个开关；再想玩家对象有没有 import 过 HUD、任务或成就。",
          explanation:
            "发布者只调用 emit，不知道也不持有任何订阅者。HUD 关闭时它的订阅被真正移除，任务与成就各自的订阅不受影响，所以它们继续更新。事件总线只按事件名分发给当前监听者，这正是观察者模式带来的解耦。",
        }),
      );
    }

    const nextSlot = root.querySelector<HTMLElement>("[data-next]");
    if (nextSlot) {
      nextSlot.append(
        renderNextLink({ slug: "profiling", number: "21", navTitle: "性能诊断" }),
      );
    }

    updateReadouts();
    drawFrame();
    const stopLoop = startLoop((dt) => {
      updatePulses(dt);
      drawFrame();
    });

    return () => {
      stopLoop();
      detach("hud");
      detach("quest");
      detach("achievements");
      stage.canvas.removeEventListener("click", onCanvasClick);
      stage.canvas.removeEventListener("pointermove", onCanvasPointerMove);
      stage.canvas.removeEventListener("pointerleave", onCanvasPointerLeave);
      stage.destroy();
    };
  },
};
