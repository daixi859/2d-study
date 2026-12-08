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

export const ALARM_RISE_SECONDS = 3.6;
export const ALARM_DECAY_SECONDS = 5;
export const CATCH_DISTANCE = 20;
export const RELIC_PICKUP_RADIUS = 44;
export const COIN_RADIUS = 340;
export const COIN_COOLDOWN = 0.9;
export const COIN_NOISE_TTL = 1.6;
export const FOOTSTEP_INTERVAL = 0.22;
export const FOOTSTEP_TTL = 2.4;
export const MAX_FOOTPRINTS = 36;

const distance = (a: Vec2, b: Vec2): number => length(sub(a, b));

export type GamePhase = "playing" | "caught" | "won";

export interface GameInput {
  x: number;
  y: number;
  crouch: boolean;
  /** 只在按下的那一帧为 true，页面负责边沿检测。 */
  coin: boolean;
}

export interface SimEvent {
  type: "coin" | "relic" | "locked" | "caught" | "won";
  relic?: RelicId;
  count?: number;
  reason?: string;
  heard?: number;
}

export interface Footprint {
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
}

export interface GameState {
  phase: GamePhase;
  elapsed: number;
  alarm: number;
  alarmMax: number;
  relics: RelicId[];
  player: PlayerAgent;
  guards: GuardAgent[];
  camera: Camera2D;
  noises: NoisePulse[];
  footprints: Footprint[];
  toast: { text: string; ttl: number } | null;
  caughtReason: string | null;
  stats: { coinsUsed: number; seenSeconds: number };
  noiseSeq: number;
  footstepTimer: number;
  lockedHintCooldown: number;
}

export interface StepOptions {
  /** 教学开关：冻结守卫，方便观察视野与路线。 */
  freezeGuards?: boolean;
}

export function createGameState(
  layout: MuseumLayout,
  viewport: { width: number; height: number },
): GameState {
  const player = createPlayer(layout);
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

export function stepGame(
  state: GameState,
  input: GameInput,
  layout: MuseumLayout,
  dt: number,
  options: StepOptions = {},
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== "playing") return events;

  state.elapsed += dt;
  state.lockedHintCooldown = Math.max(0, state.lockedHintCooldown - dt);
  if (state.toast) {
    state.toast.ttl -= dt;
    if (state.toast.ttl <= 0) state.toast = null;
  }

  const speed = stepPlayer(state.player, input, layout, dt);
  updateFootprints(state, speed, dt);

  if (input.coin && state.player.coins > 0 && state.player.coinCooldown <= 0) {
    throwCoin(state, events);
  }

  for (const noise of state.noises) noise.ttl -= dt;
  state.noises = state.noises.filter((noise) => noise.ttl > 0);

  const seeing = stepGuards(state, layout, dt, options, events);
  updateAlarm(state, seeing, dt, events);

  collectRelics(state, layout, events);
  checkExit(state, layout, events);

  followCamera(state.camera, state.player.pos, {
    deadzoneX: 0.16,
    deadzoneY: 0.14,
    world: { width: MUSEUM_WORLD.width, height: MUSEUM_WORLD.height },
  });

  return events;
}

function updateFootprints(state: GameState, speed: number, dt: number): void {
  for (const print of state.footprints) print.ttl -= dt;
  state.footprints = state.footprints.filter((print) => print.ttl > 0);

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

function throwCoin(state: GameState, events: SimEvent[]): void {
  const player = state.player;
  player.coins -= 1;
  player.coinCooldown = COIN_COOLDOWN;
  state.stats.coinsUsed += 1;
  state.noiseSeq += 1;

  const pulse: NoisePulse = {
    id: state.noiseSeq,
    x: player.pos.x,
    y: player.pos.y,
    radius: COIN_RADIUS,
    ttl: COIN_NOISE_TTL,
    maxTtl: COIN_NOISE_TTL,
  };
  state.noises.push(pulse);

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
    if (canSee) {
      seen = true;
      state.stats.seenSeconds += dt;
    }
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
  const rate = seen ? 100 / ALARM_RISE_SECONDS : -100 / ALARM_DECAY_SECONDS;
  state.alarm = Math.max(0, Math.min(100, state.alarm + rate * dt));
  state.alarmMax = Math.max(state.alarmMax, state.alarm);
  if (state.alarm >= 100) {
    catchPlayer(state, events, "警戒值拉满，撤离通道被封锁");
  }
}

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

function collectRelics(
  state: GameState,
  layout: MuseumLayout,
  events: SimEvent[],
): void {
  for (const relic of layout.relics) {
    if (state.relics.includes(relic.id)) continue;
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
