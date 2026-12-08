/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 玩家与守卫这两个“角色”。玩家用瓦片分轴移动；守卫用第 09 章的
 * 状态机切换巡逻、起疑、追捕、搜查与归位，并用第 07 章的 A* 绕开
 * 展台与墙。这里不碰 DOM，方便单元测试逐帧检查状态迁移。
 */
import { createStateMachine, type StateDefinition } from "../core/fsm";
import { findPath, manhattan, type GridPoint } from "../core/pathfinding";
import { canPerceive, createSensor, type Sensor } from "../core/senses";
import { moveRectThroughTiles, worldToTile } from "../core/tilemap";
import { length, lengthSq, normalize, sub, type Vec2 } from "../core/vec2";
import {
  cellCenter,
  isWalkableCell,
  type MuseumLayout,
} from "./layout";

export const PLAYER_SIZE = 22;
export const PLAYER_SPEED = 155;
export const PLAYER_CROUCH_SPEED = 78;
export const GUARD_SIZE = 24;
export const GUARD_PATROL_SPEED = 72;
export const GUARD_SEARCH_SPEED = 100;
export const GUARD_CHASE_SPEED = 158;
export const GUARD_RETURN_SPEED = 110;
export const GUARD_VIEW_RANGE = 250;
export const GUARD_VIEW_HALF_ANGLE = 0.62;
export const CROUCH_VISIBILITY = 0.58;
export const SUSPICION_SECONDS = 0.55;
export const CHASE_LOST_SECONDS = 0.9;
export const SEARCH_SECONDS = 3.2;
export const PATROL_DWELL_SECONDS = 1.1;

export type GuardState = "patrol" | "suspicious" | "chase" | "search" | "return";

export interface NoisePulse {
  id: number;
  x: number;
  y: number;
  radius: number;
  ttl: number;
  maxTtl: number;
}

export interface NoiseSource {
  id: number;
  x: number;
  y: number;
  radius: number;
}

export interface PlayerAgent {
  pos: Vec2;
  velocity: Vec2;
  facing: Vec2;
  crouch: boolean;
  coins: number;
  coinCooldown: number;
}

export interface GuardContext {
  agent: GuardAgent;
  layout: MuseumLayout;
  /** 这一帧是否真的看得见玩家（扇形 + 瓦片视线）。 */
  canSee: boolean;
  player: Vec2;
  /** 今年新出现、且在这个守卫听觉半径内的声音；没有则为 null。 */
  noise: NoiseSource | null;
  dt: number;
}

export interface GuardAgent {
  id: string;
  name: string;
  pos: Vec2;
  facing: Vec2;
  state: GuardState;
  suspicion: number;
  route: readonly Vec2[];
  routeIndex: number;
  dwell: number;
  searchTimer: number;
  lostTimer: number;
  lastSeen: Vec2;
  target: Vec2;
  lastNoiseId: number;
  path: GridPoint[] | null;
  pathIndex: number;
  repathTimer: number;
  pathGoalKey: string | null;
  machine: ReturnType<typeof createGuardMachine>;
}

export interface MoveInput {
  x: number;
  y: number;
  crouch: boolean;
}

export function bodyRect(center: Vec2, size: number) {
  return {
    x: center.x - size / 2,
    y: center.y - size / 2,
    w: size,
    h: size,
  };
}

function cellKeyOf(cell: GridPoint): string {
  return cell.x + ":" + cell.y;
}

export function nearestWalkableCell(
  layout: MuseumLayout,
  cell: GridPoint,
): GridPoint {
  if (isWalkableCell(layout.grid, cell)) return cell;
  for (let radius = 1; radius <= 4; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const candidate = { x: cell.x + dx, y: cell.y + dy };
        if (isWalkableCell(layout.grid, candidate)) return candidate;
      }
    }
  }
  return cell;
}

export function createPlayer(layout: MuseumLayout): PlayerAgent {
  return {
    pos: { ...layout.spawn },
    velocity: { x: 0, y: 0 },
    facing: { x: 0, y: 1 },
    crouch: false,
    coins: 3,
    coinCooldown: 0,
  };
}

/** 推进玩家一帧，返回本帧实际速度（供脚步与 HUD 使用）。 */
export function stepPlayer(
  player: PlayerAgent,
  input: MoveInput,
  layout: MuseumLayout,
  dt: number,
): number {
  player.crouch = input.crouch;
  const maxSpeed = player.crouch ? PLAYER_CROUCH_SPEED : PLAYER_SPEED;
  const magnitude = Math.hypot(input.x, input.y);
  const desired =
    magnitude > 1e-6
      ? {
          x: (input.x / magnitude) * maxSpeed,
          y: (input.y / magnitude) * maxSpeed,
        }
      : { x: 0, y: 0 };

  // 指数趋近：启动与刹车都有一点惯性，但完全由 dt 决定，可复现。
  const blend = 1 - Math.exp(-dt * 12);
  player.velocity.x += (desired.x - player.velocity.x) * blend;
  player.velocity.y += (desired.y - player.velocity.y) * blend;
  if (Math.abs(player.velocity.x) < 0.01) player.velocity.x = 0;
  if (Math.abs(player.velocity.y) < 0.01) player.velocity.y = 0;

  const moved = moveRectThroughTiles(
    layout.map,
    bodyRect(player.pos, PLAYER_SIZE),
    player.velocity.x * dt,
    player.velocity.y * dt,
  );
  player.pos = {
    x: moved.x + PLAYER_SIZE / 2,
    y: moved.y + PLAYER_SIZE / 2,
  };
  if (moved.hitX) player.velocity.x = 0;
  if (moved.hitY) player.velocity.y = 0;

  const speed = Math.hypot(player.velocity.x, player.velocity.y);
  if (speed > 8) player.facing = normalize(player.velocity);
  if (player.coinCooldown > 0) player.coinCooldown = Math.max(0, player.coinCooldown - dt);
  return speed;
}

export function guardSensor(agent: GuardAgent, playerCrouched: boolean): Sensor {
  return createSensor(
    agent.pos,
    agent.facing,
    GUARD_VIEW_RANGE * (playerCrouched ? CROUCH_VISIBILITY : 1),
    GUARD_VIEW_HALF_ANGLE,
  );
}

export function createGuardMachine(): ReturnType<typeof createGuardMachineImpl> {
  return createGuardMachineImpl();
}

function faceToward(agent: GuardAgent, point: Vec2): void {
  const direction = sub(point, agent.pos);
  if (lengthSq(direction) > 1e-6) agent.facing = normalize(direction);
}

function turnBy(agent: GuardAgent, radians: number): void {
  const angle = Math.atan2(agent.facing.y, agent.facing.x) + radians;
  agent.facing = { x: Math.cos(angle), y: Math.sin(angle) };
}

/** 走到目标的“下一格中心”，用 A* 负责绕路。 */
function moveGuard(
  agent: GuardAgent,
  target: Vec2,
  speed: number,
  layout: MuseumLayout,
  dt: number,
): void {
  const currentCell = worldToTile(layout.map, agent.pos.x, agent.pos.y);
  const goalCell = nearestWalkableCell(
    layout,
    worldToTile(layout.map, target.x, target.y),
  );
  const goalKey = cellKeyOf(goalCell);
  agent.repathTimer -= dt;

  const needsPath =
    agent.path === null ||
    agent.repathTimer <= 0 ||
    agent.pathGoalKey !== goalKey;
  if (needsPath) {
    agent.path = findPath(layout.grid, currentCell, goalCell, manhattan).path;
    agent.pathIndex = agent.path && agent.path.length > 1 ? 1 : 0;
    agent.pathGoalKey = goalKey;
    agent.repathTimer = 0.35;
  }

  let waypoint = target;
  if (agent.path && agent.path.length > 0) {
    while (agent.pathIndex < agent.path.length) {
      const point = cellCenter(agent.path[agent.pathIndex]);
      if (length(sub(point, agent.pos)) < 8) {
        agent.pathIndex += 1;
        continue;
      }
      waypoint = point;
      break;
    }
    if (agent.pathIndex >= agent.path.length) waypoint = target;
  }

  const direction = sub(waypoint, agent.pos);
  if (lengthSq(direction) > 1e-6) faceToward(agent, waypoint);

  const moved = moveRectThroughTiles(
    layout.map,
    bodyRect(agent.pos, GUARD_SIZE),
    direction.x === 0 ? 0 : (direction.x / length(direction)) * speed * dt,
    direction.y === 0 ? 0 : (direction.y / length(direction)) * speed * dt,
  );
  agent.pos = {
    x: moved.x + GUARD_SIZE / 2,
    y: moved.y + GUARD_SIZE / 2,
  };

  // 撞墙或几乎没挪动，说明路径过期了，下一帧重算。
  if (moved.hitX || moved.hitY) {
    agent.path = null;
    agent.repathTimer = 0;
  }
}

function startSearch(agent: GuardAgent, point: Vec2, noiseId?: number): void {
  agent.target = { ...point };
  agent.searchTimer = 0;
  agent.path = null;
  agent.repathTimer = 0;
  if (noiseId !== undefined) agent.lastNoiseId = noiseId;
}

function nearestRouteIndex(agent: GuardAgent): number {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < agent.route.length; i += 1) {
    const distance = lengthSq(sub(agent.route[i], agent.pos));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}

const GUARD_STATES: Record<
  GuardState,
  StateDefinition<GuardState, GuardContext>
> = {
  patrol: {
    enter(agent) {
      agent.agent.suspicion = 0;
      agent.agent.dwell = 0;
      agent.agent.path = null;
    },
    update(context, dt) {
      const agent = context.agent;
      if (context.canSee) {
        agent.lastSeen = { ...context.player };
        agent.suspicion = Math.min(1, agent.suspicion + dt / 0.35);
        faceToward(agent, context.player);
        return agent.suspicion >= 0.35 ? "suspicious" : null;
      }
      agent.suspicion = Math.max(0, agent.suspicion - dt / 2);

      if (context.noise) {
        startSearch(agent, context.noise, context.noise.id);
        return "search";
      }

      const point = agent.route[agent.routeIndex];
      if (length(sub(point, agent.pos)) < 8) {
        agent.dwell += dt;
        // 在路点停顿时先转向下一段，玩家能从朝向判断守卫要往哪走。
        const next = agent.route[(agent.routeIndex + 1) % agent.route.length];
        faceToward(agent, next);
        if (agent.dwell >= PATROL_DWELL_SECONDS) {
          agent.dwell = 0;
          agent.routeIndex = (agent.routeIndex + 1) % agent.route.length;
        }
        return null;
      }
      moveGuard(agent, point, GUARD_PATROL_SPEED, context.layout, dt);
      return null;
    },
  },

  suspicious: {
    enter(agent) {
      agent.agent.path = null;
      agent.agent.lostTimer = 0;
    },
    update(context, dt) {
      const agent = context.agent;
      if (context.canSee) {
        agent.lastSeen = { ...context.player };
        agent.lostTimer = 0;
        agent.suspicion = Math.min(1, agent.suspicion + dt / SUSPICION_SECONDS);
        faceToward(agent, context.player);
        return agent.suspicion >= 1 ? "chase" : null;
      }

      agent.suspicion = Math.max(0, agent.suspicion - dt / 1.2);
      if (context.noise) {
        startSearch(agent, context.noise, context.noise.id);
        return "search";
      }
      if (agent.suspicion <= 0) return "patrol";
      agent.lostTimer += dt;
      if (agent.lostTimer > 1.2) {
        startSearch(agent, agent.lastSeen);
        return "search";
      }
      return null;
    },
  },

  chase: {
    enter(agent) {
      agent.agent.suspicion = 1;
      agent.agent.lostTimer = 0;
      agent.agent.path = null;
    },
    update(context, dt) {
      const agent = context.agent;
      if (context.canSee) {
        agent.lostTimer = 0;
        agent.lastSeen = { ...context.player };
        moveGuard(agent, context.player, GUARD_CHASE_SPEED, context.layout, dt);
        return null;
      }

      agent.lostTimer += dt;
      if (agent.lostTimer > CHASE_LOST_SECONDS) {
        startSearch(agent, agent.lastSeen);
        agent.suspicion = 0.6;
        return "search";
      }
      moveGuard(agent, agent.lastSeen, GUARD_CHASE_SPEED, context.layout, dt);
      return null;
    },
  },

  search: {
    enter(agent) {
      agent.agent.searchTimer = 0;
      agent.agent.path = null;
    },
    update(context, dt) {
      const agent = context.agent;
      if (context.canSee) {
        agent.lastSeen = { ...context.player };
        return "chase";
      }
      if (context.noise) {
        startSearch(agent, context.noise, context.noise.id);
        return null;
      }

      if (length(sub(agent.target, agent.pos)) > 10) {
        moveGuard(agent, agent.target, GUARD_SEARCH_SPEED, context.layout, dt);
        return null;
      }

      agent.searchTimer += dt;
      turnBy(agent, 1.9 * dt);
      if (agent.searchTimer >= SEARCH_SECONDS) {
        agent.routeIndex = nearestRouteIndex(agent);
        agent.path = null;
        return "return";
      }
      return null;
    },
  },

  return: {
    enter(agent) {
      agent.agent.path = null;
      agent.agent.suspicion = 0;
    },
    update(context, dt) {
      const agent = context.agent;
      if (context.canSee) {
        agent.lastSeen = { ...context.player };
        return "suspicious";
      }
      const point = agent.route[agent.routeIndex];
      if (length(sub(point, agent.pos)) < 8) return "patrol";
      moveGuard(agent, point, GUARD_RETURN_SPEED, context.layout, dt);
      return null;
    },
  },
};

function createGuardMachineImpl() {
  return createStateMachine<GuardState, GuardContext>("patrol", GUARD_STATES);
}

export function createGuardAgent(
  id: string,
  name: string,
  routeCells: readonly GridPoint[],
  layout: MuseumLayout,
): GuardAgent {
  const route = routeCells.map((cell) => cellCenter(cell));
  const start = route[0];
  const facing = route.length > 1
    ? normalize(sub(route[1], route[0]))
    : { x: 1, y: 0 };
  const agent: GuardAgent = {
    id,
    name,
    pos: { ...start },
    facing,
    state: "patrol",
    suspicion: 0,
    route,
    routeIndex: 0,
    dwell: 0,
    searchTimer: 0,
    lostTimer: 0,
    lastSeen: { ...start },
    target: { ...start },
    lastNoiseId: 0,
    path: null,
    pathIndex: 0,
    repathTimer: 0,
    pathGoalKey: null,
    machine: createGuardMachine(),
  };
  const context: GuardContext = {
    agent,
    layout,
    canSee: false,
    player: start,
    noise: null,
    dt: 0,
  };
  agent.machine.start(context);
  return agent;
}

/**
 * 推进守卫一帧，返回它是否看得见玩家。
 * 声音只在状态机认为“听见”时才传入，避免追捕到一半被硬币拽走。
 */
export function stepGuard(
  agent: GuardAgent,
  layout: MuseumLayout,
  player: Vec2,
  playerCrouched: boolean,
  noise: NoiseSource | null,
  dt: number,
): boolean {
  const sensor = guardSensor(agent, playerCrouched);
  const canSee = canPerceive(sensor, player, layout.map);
  const audible =
    agent.state === "chase" || noise === null || noise.id <= agent.lastNoiseId
      ? null
      : noise;
  const context: GuardContext = {
    agent,
    layout,
    canSee,
    player,
    noise: audible,
    dt,
  };
  agent.machine.update(context, dt);
  agent.state = agent.machine.current;
  return canSee;
}
