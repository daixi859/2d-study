/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 《闭馆之后》的规则层：只推进一帧，不画任何东西。
 * 一帧的顺序是固定的——玩家 → 声音 → 守卫感知与状态 → 警戒 → 藏品 → 出口。
 * 页面层负责把输入、固定步长、渲染与存档接在这个 step 上。
 */
import {
  clampCamera,
  followCamera,
  type Camera2D,
} from "../core/camera2d";
import { length, sub, type Vec2 } from "../core/vec2";
import {
  createGuardAgent,
  createPlayer,
  stepGuard,
  stepPlayer,
  type GuardAgent,
  type GuardState,
  type NoisePulse,
  type NoiseSource,
  type PlayerAgent,
} from "./agents";
import {
  MUSEUM_WORLD,
  type MuseumLayout,
  type RelicId,
} from "./layout";

// ── 规则参数 ──────────────────────────────────────────────────
/** 连续暴露多久把警戒值从 0 拉到 100（也就是失败时间）。 */
export const ALARM_RISE_SECONDS = 3.6;
/** 脱离视野后警戒值回落的速度；比上升慢，所以急躁会付出代价。 */
export const ALARM_DECAY_SECONDS = 5;
/** 守卫身体与你重叠到这么近，直接算被抓住（不用等警戒满）。 */
export const CATCH_DISTANCE = 20;
/** 站到展台周围这个距离内就算拿到藏品。 */
export const RELIC_PICKUP_RADIUS = 44;
/** 硬币的听觉半径：比 250px 的视野半径大，所以丢硬币能跨过一整个展厅。 */
export const COIN_RADIUS = 340;
/** 连续丢硬币的最小间隔。 */
export const COIN_COOLDOWN = 0.9;
/** 声音脉冲存在多久；决定守卫能晚多久才“听见”。 */
export const COIN_NOISE_TTL = 1.6;
/** 跑步时多久留一个脚印。 */
export const FOOTSTEP_INTERVAL = 0.22;
/** 脚印淡出时长。 */
export const FOOTSTEP_TTL = 2.4;
/** 脚印数量上限；满了就丢最早的，避免数组无限增长。 */
export const MAX_FOOTPRINTS = 36;

/** 两个中心点之间的欧氏距离（顶层小工具，避免到处写 length(sub(...))）。 */
const distance = (a: Vec2, b: Vec2): number => length(sub(a, b));

/** 一局只能处于这三种阶段之一：进行中 / 被抓 / 通关。 */
export type GamePhase = "playing" | "caught" | "won";

export interface GameInput {
  /** 水平输入，-1 / 0 / 1。 */
  x: number;
  /** 垂直输入，-1 / 0 / 1（+1 向下，与屏幕坐标一致）。 */
  y: number;
  crouch: boolean;
  /** 只在按下的那一帧为 true，页面负责边沿检测。 */
  coin: boolean;
}

/**
 * 一帧里发生的“值得告诉上层”的事。
 * sim 自己不弹窗、不存盘，只把事件推给页面处理。
 */
export interface SimEvent {
  type: "coin" | "relic" | "locked" | "caught" | "won";
  relic?: RelicId;
  /** 已收集数（relic）或还缺的件数（locked）。 */
  count?: number;
  /** 失败原因，给结局页显示。 */
  reason?: string;
  /** 这枚硬币引开了几名守卫。 */
  heard?: number;
}

/** 地面上的一个脚印，纯视觉回馈（ttl 归 0 就删）。 */
export interface Footprint {
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
}

/** 一局游戏的全部可变量；渲染只读它，页面不直接改它。 */
export interface GameState {
  phase: GamePhase;
  /** 本局已用秒数（暂停时不增，因为暂停根本不调 stepGame）。 */
  elapsed: number;
  /** 警戒值 0..100。 */
  alarm: number;
  /** 本局历史最高的警戒值，用于结局总结。 */
  alarmMax: number;
  /** 已收集的藏品 id。 */
  relics: RelicId[];
  player: PlayerAgent;
  guards: GuardAgent[];
  camera: Camera2D;
  /** 还没消失的声音脉冲（硬币）。 */
  noises: NoisePulse[];
  footprints: Footprint[];
  /** 底部提示条；同一时间只显示一条，后写覆盖先写。 */
  toast: { text: string; ttl: number } | null;
  caughtReason: string | null;
  stats: { coinsUsed: number; seenSeconds: number };
  /** 自增的噪音序号，守卫用它去重。 */
  noiseSeq: number;
  footstepTimer: number;
  /** “出口还差 N 件”提示的冷却，避免贴着门口每帧弹一次。 */
  lockedHintCooldown: number;
}

export interface StepOptions {
  /** 教学开关：冻结守卫，方便观察视野与路线。 */
  freezeGuards?: boolean;
}

/** 开局：玩家在出生点，每个守卫从自己路线的第一个路点出发，镜头对准玩家。 */
export function createGameState(
  layout: MuseumLayout,
  viewport: { width: number; height: number },
): GameState {
  const player = createPlayer(layout);
  // 先用“玩家居中”算一个初始镜头，再让 clampCamera 把它拉回世界边界内。
  const camera: Camera2D = {
    x: 0,
    y: 0,
    width: Math.max(1, viewport.width),
    height: Math.max(1, viewport.height),
  };
  camera.x = player.pos.x - camera.width / 2;
  camera.y = player.pos.y - camera.height / 2;
  clampCamera(camera, MUSEUM_WORLD.width, MUSEUM_WORLD.height);

  return {
    phase: "playing",
    elapsed: 0,
    alarm: 0,
    alarmMax: 0,
    relics: [],
    player,
    guards: layout.guards.map((guard) =>
      createGuardAgent(guard.id, guard.name, guard.route, layout),
    ),
    camera,
    noises: [],
    footprints: [],
    toast: null,
    caughtReason: null,
    stats: { coinsUsed: 0, seenSeconds: 0 },
    noiseSeq: 0,
    footstepTimer: 0,
    lockedHintCooldown: 0,
  };
}

/** 画布尺寸变化时同步视口，并保证摄像机没有越界。 */
export function setViewport(
  state: GameState,
  width: number,
  height: number,
): void {
  state.camera.width = Math.max(1, width);
  state.camera.height = Math.max(1, height);
  clampCamera(state.camera, MUSEUM_WORLD.width, MUSEUM_WORLD.height);
}

/** 推进一帧。这是整个游戏唯一的“时间入口”，画图与 DOM 都在它外面。 */
export function stepGame(
  state: GameState,
  input: GameInput,
  layout: MuseumLayout,
  dt: number,
  options: StepOptions = {},
): SimEvent[] {
  const events: SimEvent[] = [];
  // 已经分出胜负的局不再推进，防止结局页背后还在跑。
  if (state.phase !== "playing") return events;

  // 全局计时器：局时、提示/吐司寿命、出口提示冷却。
  state.elapsed += dt;
  state.lockedHintCooldown = Math.max(0, state.lockedHintCooldown - dt);
  if (state.toast) {
    state.toast.ttl -= dt;
    if (state.toast.ttl <= 0) state.toast = null;
  }

  // 1. 玩家先动，本帧的碰撞与朝向都在这一步定下来。
  const speed = stepPlayer(state.player, input, layout, dt);
  updateFootprints(state, speed, dt);

  // 2. 丢硬币：消费、冷却与“广播声音”都算在玩家自己的回合里。
  if (input.coin && state.player.coins > 0 && state.player.coinCooldown <= 0) {
    throwCoin(state, events);
  }

  // 声音只活 COIN_NOISE_TTL 秒；先减寿命再剔除过期的。
  for (const noise of state.noises) noise.ttl -= dt;
  state.noises = state.noises.filter((noise) => noise.ttl > 0);

  // 3. 守卫用“玩家这一帧之后”的位置判定视野，再进入状态机。
  const seeing = stepGuards(state, layout, dt, options, events);
  // 4. 警戒值只根据“这一帧有没有人看见”涨跌。
  updateAlarm(state, seeing, dt, events);

  // 5. 先拾取、再查出口：否则最后一件藏品永远来不及生效。
  collectRelics(state, layout, events);
  // 6. 出口判定可能要改 phase，放在最后。
  checkExit(state, layout, events);

  // 7. 镜头跟随只是表现层，放在规则之后，不影响可测逻辑。
  followCamera(state.camera, state.player.pos, {
    deadzoneX: 0.16,
    deadzoneY: 0.14,
    world: { width: MUSEUM_WORLD.width, height: MUSEUM_WORLD.height },
  });

  return events;
}

/** 脚印：只负责“看起来像真的在跑”，不参与任何守卫判定。 */
function updateFootprints(state: GameState, speed: number, dt: number): void {
  for (const print of state.footprints) print.ttl -= dt;
  state.footprints = state.footprints.filter((print) => print.ttl > 0);

  // 只有“站着跑”才留脚印；蹲着走或速度不够都不留。
  const running = !state.player.crouch && speed > 100;
  state.footstepTimer += dt;
  if (!running || state.footstepTimer < FOOTSTEP_INTERVAL) return;
  state.footstepTimer = 0;
  state.footprints.push({
    x: state.player.pos.x,
    y: state.player.pos.y + 6,
    ttl: FOOTSTEP_TTL,
    maxTtl: FOOTSTEP_TTL,
  });
  if (state.footprints.length > MAX_FOOTPRINTS) state.footprints.shift();
}

/** 丢硬币：扣库存、广播一个声音脉冲、然后告诉玩家“引开了几个”。 */
function throwCoin(state: GameState, events: SimEvent[]): void {
  const player = state.player;
  player.coins -= 1;
  player.coinCooldown = COIN_COOLDOWN;
  state.stats.coinsUsed += 1;
  state.noiseSeq += 1;

  // 声音中心就是你丢硬币时所在的位置；守卫今后只会往这里走，而不是追你。
  const pulse: NoisePulse = {
    id: state.noiseSeq,
    x: player.pos.x,
    y: player.pos.y,
    radius: COIN_RADIUS,
    ttl: COIN_NOISE_TTL,
    maxTtl: COIN_NOISE_TTL,
  };
  state.noises.push(pulse);

  // 只有不在追捕状态的守卫会被引走，HUD 提示也用同一口径。
  const heard = state.guards.filter(
    (guard) =>
      guard.state !== "chase" && distance(guard.pos, player.pos) <= COIN_RADIUS,
  ).length;

  state.toast = {
    ttl: 2.2,
    text:
      heard > 0
        ? "硬币声引开了 " + heard + " 名守卫"
        : "硬币滚远了，没有守卫听见",
  };
  events.push({ type: "coin", heard });
}

/**
 * 这个守卫这一帧能听见什么：只找“比上次听过的更新、且在半径内的”声音，
 * 多条候选时取 id 最大的（最新的那一声）。
 */
function audibleNoise(state: GameState, guard: GuardAgent): NoiseSource | null {
  let best: NoisePulse | null = null;
  for (const pulse of state.noises) {
    if (pulse.id <= guard.lastNoiseId) continue;
    if (distance(guard.pos, { x: pulse.x, y: pulse.y }) > pulse.radius) continue;
    if (!best || pulse.id > best.id) best = pulse;
  }
  return best
    ? { id: best.id, x: best.x, y: best.y, radius: best.radius }
    : null;
}

function stepGuards(
  state: GameState,
  layout: MuseumLayout,
  dt: number,
  options: StepOptions,
  events: SimEvent[],
): boolean {
  if (options.freezeGuards) return false;

  let seen = false;
  for (const guard of state.guards) {
    const noise = audibleNoise(state, guard);
    const canSee = stepGuard(
      guard,
      layout,
      state.player.pos,
      state.player.crouch,
      noise,
      dt,
    );
    // seen 只用于警戒值：只要有一名守卫看见，这一帧就算“暴露”。
    if (canSee) {
      seen = true;
      state.stats.seenSeconds += dt;
    }
    // 身体重叠比警戒值优先：贴脸就直接宣判，不再处理剩下的守卫。
    if (distance(guard.pos, state.player.pos) <= CATCH_DISTANCE) {
      catchPlayer(state, events, "被" + guard.name + "抓住");
      return seen;
    }
  }
  return seen;
}

function updateAlarm(
  state: GameState,
  seen: boolean,
  dt: number,
  events: SimEvent[],
): void {
  // 线性涨落：看见时 3.6 秒涨满，看不见时 5 秒回落到底。
  const rate = seen ? 100 / ALARM_RISE_SECONDS : -100 / ALARM_DECAY_SECONDS;
  state.alarm = Math.max(0, Math.min(100, state.alarm + rate * dt));
  state.alarmMax = Math.max(state.alarmMax, state.alarm);
  if (state.alarm >= 100) {
    catchPlayer(state, events, "警戒值拉满，撤离通道被封锁");
  }
}

/** 唯一把 phase 改成 caught 的入口；重复调用直接忽略，避免一帧推两条事件。 */
function catchPlayer(
  state: GameState,
  events: SimEvent[],
  reason: string,
): void {
  if (state.phase !== "playing") return;
  state.phase = "caught";
  state.caughtReason = reason;
  events.push({ type: "caught", reason });
}

/** 拾取按圆心距离判定：走到展台 RELIC_PICKUP_RADIUS 以内就算拿到。 */
function collectRelics(
  state: GameState,
  layout: MuseumLayout,
  events: SimEvent[],
): void {
  for (const relic of layout.relics) {
    // 已拿过的不再重复提示。
    if (state.relics.includes(relic.id)) continue;
    // 展台中心 = (格子下标 + 0.5) × 瓦片尺寸。
    const center = {
      x: (relic.cell.x + 0.5) * layout.map.tileWidth,
      y: (relic.cell.y + 0.5) * layout.map.tileHeight,
    };
    if (distance(state.player.pos, center) > RELIC_PICKUP_RADIUS) continue;
    state.relics.push(relic.id);
    state.toast = {
      ttl: 2.6,
      text: "拿到「" + relic.name + "」 " + state.relics.length + " / " + layout.relics.length,
    };
    events.push({ type: "relic", relic: relic.id, count: state.relics.length });
  }
}

/** 出口判定：站进出口矩形，带齐藏品就通关，否则给一次“还差几件”的提示。 */
function checkExit(
  state: GameState,
  layout: MuseumLayout,
  events: SimEvent[],
): void {
  const inside =
    state.player.pos.x >= layout.exit.x &&
    state.player.pos.x <= layout.exit.x + layout.exit.w &&
    state.player.pos.y >= layout.exit.y &&
    state.player.pos.y <= layout.exit.y + layout.exit.h;
  if (!inside) return;

  if (state.relics.length >= layout.relics.length) {
    state.phase = "won";
    events.push({ type: "won" });
    return;
  }

  if (state.lockedHintCooldown <= 0) {
    // 冷却 1.6 秒：玩家站在门口发呆时不会每帧刷一条吐司。
    state.lockedHintCooldown = 1.6;
    const missing = layout.relics.length - state.relics.length;
    state.toast = { ttl: 2, text: "出口还差 " + missing + " 件藏品" };
    events.push({ type: "locked", count: missing });
  }
}

/** 给 HUD 与结局页的一行描述。 */
export function guardLabel(state: GuardState): string {
  switch (state) {
    case "patrol":
      return "巡逻";
    case "suspicious":
      return "起疑";
    case "chase":
      return "追捕";
    case "search":
      return "搜查";
    default:
      return "归位";
  }
}
