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

// ── 尺寸与速度（像素、像素/秒）────────────────────────────────────────
// 玩家 22px、守卫 24px，都当作轴对齐方块来碰墙，圆心就是 pos。
export const PLAYER_SIZE = 22;
export const PLAYER_SPEED = 155;
/** 蹲伏速度：大约正常速度的一半，换来“被发现距离只剩 58%”。 */
export const PLAYER_CROUCH_SPEED = 78;
export const GUARD_SIZE = 24;
export const GUARD_PATROL_SPEED = 72;
export const GUARD_SEARCH_SPEED = 100;
/** 追捕速度略快于玩家，所以“被发现再跑”永远是亏的。 */
export const GUARD_CHASE_SPEED = 158;
export const GUARD_RETURN_SPEED = 110;

// ── 感知与计时（秒、弧度）────────────────────────────────────────────
/** 视野半径；蹲伏时乘以 CROUCH_VISIBILITY。 */
export const GUARD_VIEW_RANGE = 250;
/** 视野半角 0.62rad ≈ 35.5°，也就是整个扇形约 71°。 */
export const GUARD_VIEW_HALF_ANGLE = 0.62;
/** 蹲伏时视野缩小的比例：看得见，但得凑得更近。 */
export const CROUCH_VISIBILITY = 0.58;
/** 起疑 → 追捕所需的持续暴露时间；数值越小，守卫越“暴躁”。 */
export const SUSPICION_SECONDS = 0.55;
/** 追捕中丢失视线多久才降级去搜查。 */
export const CHASE_LOST_SECONDS = 0.9;
/** 搜查时原地转圈的总时长，是玩家绕后的窗口。 */
export const SEARCH_SECONDS = 3.2;
/** 巡逻在每个路点停顿时长：留出“转向下一段”的读秒。 */
export const PATROL_DWELL_SECONDS = 1.1;

/**
 * 守卫的五个状态（第 09 章的状态机）。
 * 迁移主线：巡逻 → 起疑 → 追捕 → 搜查 → 归位 → 巡逻。
 */
export type GuardState = "patrol" | "suspicious" | "chase" | "search" | "return";

/**
 * 一声“响”。目前只有硬币会生成：中心点 + 半径 + 剩余寿命。
 * 注意它只广播位置，不广播玩家实时坐标——守卫得自己走过去。
 */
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

/** 玩家：一个轴对齐方块，pos 是方块中心（世界坐标）。 */
export interface PlayerAgent {
  pos: Vec2;
  /** 当前速度；每帧指数趋近目标速度，撞墙时对应分量清零。 */
  velocity: Vec2;
  /** 单位朝向；速度大于阈值时跟随速度，停下时保留上一次朝向。 */
  facing: Vec2;
  crouch: boolean;
  /** 剩余硬币数（开局 3 枚）。 */
  coins: number;
  /** 丢硬币的冷却，避免按住 E 一帧丢光。 */
  coinCooldown: number;
}

/**
 * 状态机每个 tick 拿到的“这一帧的世界快照”。
 * 状态自己不感知世界，只看这里算好的 canSee / noise，逻辑才可测。
 */
export interface GuardContext {
  agent: GuardAgent;
  layout: MuseumLayout;
  /** 这一帧是否真的看得见玩家（扇形 + 瓦片视线）。 */
  canSee: boolean;
  player: Vec2;
  /** 这一帧新出现、且在这个守卫听觉半径内的声音；没有则为 null。 */
  noise: NoiseSource | null;
  dt: number;
}

/** 守卫的全部状态：位置、感知记忆、寻路缓存和状态机本体。 */
export interface GuardAgent {
  id: string;
  name: string;
  pos: Vec2;
  facing: Vec2;
  /** 只在 stepGuard 末尾从 machine.current 同步过来，供渲染与 HUD 读取。 */
  state: GuardState;
  /** 0..1 的怀疑度：涨满进追捕，掉到 0 回巡逻。 */
  suspicion: number;
  /** 巡逻路线（世界坐标的路点，首尾循环）。 */
  route: readonly Vec2[];
  routeIndex: number;
  /** 在当前路点原地停留的累计时间，用来做 PATROL_DWELL_SECONDS 停顿。 */
  dwell: number;
  searchTimer: number;
  lostTimer: number;
  /** 最后一次确定看见玩家的位置；丢失视线后守卫只会去这里。 */
  lastSeen: Vec2;
  /** 当前要去的地方（搜查点或巡逻路点）。 */
  target: Vec2;
  /** 已经响应过的最大噪音 id，避免同一枚硬币反复触发。 */
  lastNoiseId: number;
  /** A* 结果；null 表示需要（或无需）重算。 */
  path: GridPoint[] | null;
  /** path 上已经走过的下标；pathIndex 之前的格子都算路过。 */
  pathIndex: number;
  /** 重算路径的倒计时，顺便充当“跟随移动目标时”的重采样节奏。 */
  repathTimer: number;
  /** 上一份路径的目标格 key，目标变了就必须重算。 */
  pathGoalKey: string | null;
  machine: ReturnType<typeof createGuardMachine>;
}

export interface MoveInput {
  x: number;
  y: number;
  crouch: boolean;
}

/** 中心点 + 边长 → 碰撞用的矩形（左上角坐标）。 */
export function bodyRect(center: Vec2, size: number) {
  return {
    x: center.x - size / 2,
    y: center.y - size / 2,
    w: size,
    h: size,
  };
}

/** 路径目标的比较键；只要格子没变，就不必重算 A*。 */
function cellKeyOf(cell: GridPoint): string {
  return cell.x + ":" + cell.y;
}

/**
 * 把“不可走的格子”推到最近的可行格（螺旋式向外搜 4 圈）。
 * 玩家可能站在展台正下方，而 A* 的目标必须是能站的格子。
 */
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

/** 开局：站在出生点、静止、朝下（南），带三枚硬币。 */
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

  // 输入是 -1/0/1 的方波，先归一化再乘速度：斜向不会比直走快（第 02 章）。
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
  // 死区：速度小到看不出来时直接归零，避免角色“蠕动”。
  if (Math.abs(player.velocity.x) < 0.01) player.velocity.x = 0;
  if (Math.abs(player.velocity.y) < 0.01) player.velocity.y = 0;

  // 位移交给瓦片分轴碰撞：先推 x 再推 y，贴着墙也能沿墙滑（第 03 / 05 章）。
  // 返回的是矩形左上角，需要再换回中心点。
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
  // 撞墙的那个轴清零：否则松开按键后会攒着一股“往里顶”的速度。
  if (moved.hitX) player.velocity.x = 0;
  if (moved.hitY) player.velocity.y = 0;

  // 朝向只跟随真正在移动的速度；站着不动时保留上一次朝向。
  const speed = Math.hypot(player.velocity.x, player.velocity.y);
  if (speed > 8) player.facing = normalize(player.velocity);
  if (player.coinCooldown > 0) player.coinCooldown = Math.max(0, player.coinCooldown - dt);
  return speed;
}

/**
 * 守卫这一帧的“眼睛”：位置 + 朝向 + 半径 + 半角。
 * 渲染层的视野多边形也调用它，所以画出来的锥形就是实际判定范围。
 */
export function guardSensor(agent: GuardAgent, playerCrouched: boolean): Sensor {
  return createSensor(
    agent.pos,
    agent.facing,
    GUARD_VIEW_RANGE * (playerCrouched ? CROUCH_VISIBILITY : 1),
    GUARD_VIEW_HALF_ANGLE,
  );
}

// GuardAgent.machine 的类型要引用 GuardContext（里面又有 GuardAgent），
// 直接用 createStateMachine 的返回类型会形成循环。这里先写函数签名、
// 用 ReturnType 取类型，真正实现放到文件下方，靠函数声明提升解决。
export function createGuardMachine(): ReturnType<typeof createGuardMachineImpl> {
  return createGuardMachineImpl();
}

/** 立刻把朝向对准某个点（追捕、发现玩家时用）。 */
function faceToward(agent: GuardAgent, point: Vec2): void {
  const direction = sub(point, agent.pos);
  if (lengthSq(direction) > 1e-6) agent.facing = normalize(direction);
}

/** 原地把朝向旋转一定弧度（搜查时缓慢扫视）。 */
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
  // 目标可能是玩家脚下（追捕）或展台中心，先吸附到最近的可走格子。
  const goalCell = nearestWalkableCell(
    layout,
    worldToTile(layout.map, target.x, target.y),
  );
  const goalKey = cellKeyOf(goalCell);
  agent.repathTimer -= dt;

  // 需要重算的三种情况：还没有路径 / 到了重采样时间 / 目标格子换了。
  const needsPath =
    agent.path === null ||
    agent.repathTimer <= 0 ||
    agent.pathGoalKey !== goalKey;
  if (needsPath) {
    agent.path = findPath(layout.grid, currentCell, goalCell, manhattan).path;
    // path[0] 是出发格，已经在脚下，直接从下一格开始走。
    agent.pathIndex = agent.path && agent.path.length > 1 ? 1 : 0;
    agent.pathGoalKey = goalKey;
    agent.repathTimer = 0.35;
  }

  // 沿路径挑“下一个还没到的路点”；走到末尾后直接朝真实目标走完最后半格。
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

  // 分轴位移：某个轴是 0 就完全不推，避免归一化时除零。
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

/** 进入搜查前的统一处理：设定目标点、清掉旧路径、记账一次噪音。 */
function startSearch(agent: GuardAgent, point: Vec2, noiseId?: number): void {
  agent.target = { ...point };
  agent.searchTimer = 0;
  agent.path = null;
  agent.repathTimer = 0;
  if (noiseId !== undefined) agent.lastNoiseId = noiseId;
}

/** 搜查结束后从路线上离自己最近的点接着巡逻，而不是瞬移回起点。 */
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

// 五个状态的完整定义。约定：update 返回 null 表示“留在本状态”，
// 返回状态名表示“下一帧进入那个状态”；真正的迁移由 core/fsm 记账。
const GUARD_STATES: Record<
  GuardState,
  StateDefinition<GuardState, GuardContext>
> = {
  // 巡逻：沿固定路点绕圈。看见玩家先攒怀疑度，攒到 0.35 才起疑，
  // 这样擦边一瞥不会立刻引发追捕。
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

      // 听见声音就直接去声源，巡逻线被硬币打断——这就是硬币的用法。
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

  // 起疑：站住盯着你，怀疑度继续涨。这里是玩家“断视线”的最后机会。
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
      // 看不见也还没放弃：超过 1.2 秒就去最后目击点确认一下。
      agent.lostTimer += dt;
      if (agent.lostTimer > 1.2) {
        startSearch(agent, agent.lastSeen);
        return "search";
      }
      return null;
    },
  },

  // 追捕：全速直奔玩家（或用 A* 绕雕塑）。看得见就实时更新 lastSeen，
  // 看不见仍朝上一帧的位置跑，跑过头才降级搜查。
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
        // 留 0.6 的怀疑度：玩家再露头一次就立刻重新追捕。
        agent.suspicion = 0.6;
        return "search";
      }
      moveGuard(agent, agent.lastSeen, GUARD_CHASE_SPEED, context.layout, dt);
      return null;
    },
  },

  // 搜查：先走到声源/目击点，到了就原地转圈 SEARCH_SECONDS 秒。
  // 这段时间玩家的解法是绕到它背后，或趁它转开时溜走。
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
      // 搜查途中又听见新声音：改去新声源（旧的 id 会被忽略）。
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
        // 收队前先认领最近的巡逻路点，归位时才不会横穿整个大厅。
        agent.routeIndex = nearestRouteIndex(agent);
        agent.path = null;
        return "return";
      }
      return null;
    },
  },

  // 归位：低速走回巡逻路点；半路再看见玩家，从“起疑”重新开始。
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

// 上面 createGuardMachine 的“真身”：用 core/fsm 造一个从 patrol 起步的状态机。
function createGuardMachineImpl() {
  return createStateMachine<GuardState, GuardContext>("patrol", GUARD_STATES);
}

export function createGuardAgent(
  id: string,
  name: string,
  routeCells: readonly GridPoint[],
  layout: MuseumLayout,
): GuardAgent {
  // 数据层写的是格子，这里一次性换成世界坐标；之后巡逻只用像素。
  const route = routeCells.map((cell) => cellCenter(cell));
  const start = route[0];
  // 开局就朝着第二个路点，玩家一眼能读出守卫的巡逻方向。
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
  // 先跑一次 enter 把初始状态铺好（清怀疑度、清路径），
  // 这样第一帧 update 拿到的就是干净的状态。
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
  // 扇形 + 瓦片射线：走不过去的墙同样挡视线（第 22 章）。
  const canSee = canPerceive(sensor, player, layout.map);
  // 追捕中不接受新声音，否则硬币能把正在追你的守卫拽走，看起来像 bug。
  // 已经响应过的 id 也过滤掉，保证一枚硬币只影响一次。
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
