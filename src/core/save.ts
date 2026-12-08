/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */

/**
 * 存档的序列化、校验与版本迁移。
 *
 * 原书 `009_Savefiles.md` 目前只有小节标题与一条设计意图：
 * 给存档加版本号是存档迁移的第一步，目的是在结构变化时不冲击玩家。
 * 具体的 JSON 格式、校验与迁移链由本章实现，不属于原书原文。
 */

export const SAVE_VERSION = 3;
export const SAVE_KEY = "2dgd-study.save.v3";

export interface PlayerPoint {
  x: number;
  y: number;
}

export interface GameSaveV1 {
  version: 1;
  player: PlayerPoint;
  hp: number;
  /** 旧版只记录数量，不记录每一枚核心的 id */
  cores: number;
  playTime: number;
}

export interface GameSaveV2 {
  version: 2;
  player: PlayerPoint;
  checkpoint: PlayerPoint;
  hp: number;
  /** 新版把数量换成可核对的 id 列表 */
  coreIds: string[];
  playTime: number;
}

export interface GameSaveV3 extends Omit<GameSaveV2, "version"> {
  version: 3;
  deaths: number;
  settings: {
    reducedMotion: boolean;
    assistMode: boolean;
  };
}

export type GameSave = GameSaveV1 | GameSaveV2 | GameSaveV3;

export interface Migration {
  from: number;
  to: number;
  label: string;
  migrate: (input: Record<string, unknown>) => Record<string, unknown>;
}

export interface MigrationResult {
  ok: boolean;
  value?: GameSaveV3;
  error?: string;
  /** 实际执行过的迁移步骤，按顺序排列 */
  steps: string[];
}

export interface LoadResult extends MigrationResult {
  /** 原始字符串为空或不是 JSON 时，value 一定为空 */
  value?: GameSaveV3;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPoint(value: unknown): value is PlayerPoint {
  return isRecord(value) && isFiniteNumber(value.x) && isFiniteNumber(value.y);
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

/** v1 → v2：补上检查点，并把核心数量展开成 id 列表。 */
export const migrateV1ToV2: Migration = {
  from: 1,
  to: 2,
  label: "v1 → v2：补充 checkpoint，cores 数量展开为 coreIds",
  migrate(input) {
    const player = input.player;
    const cores = isFiniteNumber(input.cores)
      ? Math.max(0, Math.floor(input.cores))
      : 0;

    return {
      ...input,
      player,
      // 老存档没有记录存档点，把当前位置当作最安全的检查点
      checkpoint: isPoint(input.player)
        ? { x: input.player.x, y: input.player.y }
        : { x: 0, y: 0 },
      hp: input.hp,
      coreIds: Array.from({ length: cores }, (_, index) => `core-${index + 1}`),
      playTime: input.playTime,
    };
  },
};

/** v2 → v3：补上死亡计数与设置。 */
export const migrateV2ToV3: Migration = {
  from: 2,
  to: 3,
  label: "v2 → v3：补充 deaths 与 settings，旧存档取默认值",
  migrate(input) {
    return {
      ...input,
      deaths: 0,
      settings: {
        reducedMotion: false,
        assistMode: false,
      },
    };
  },
};

export const DEFAULT_MIGRATIONS: readonly Migration[] = [
  migrateV1ToV2,
  migrateV2ToV3,
];

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

/** 逐字段校验 v3 存档。迁移后的数据也要过这一关。 */
export function validateSaveV3(value: unknown): ValidationResult {
  if (!isRecord(value)) return { ok: false, error: "存档不是一个对象" };

  if (value.version !== SAVE_VERSION) {
    return { ok: false, error: `version 必须是 ${SAVE_VERSION}` };
  }
  if (!isPoint(value.player)) {
    return { ok: false, error: "player 必须是 { x, y } 数值坐标" };
  }
  if (!isPoint(value.checkpoint)) {
    return { ok: false, error: "checkpoint 必须是 { x, y } 数值坐标" };
  }
  if (!isFiniteNumber(value.hp) || value.hp < 0 || value.hp > 100) {
    return { ok: false, error: "hp 必须是 0–100 的数值" };
  }
  if (!isFiniteNumber(value.playTime) || value.playTime < 0) {
    return { ok: false, error: "playTime 必须是非负数值" };
  }
  if (!isFiniteNumber(value.deaths) || value.deaths < 0) {
    return { ok: false, error: "deaths 必须是非负数值" };
  }
  if (
    !Array.isArray(value.coreIds) ||
    !value.coreIds.every((id) => typeof id === "string")
  ) {
    return { ok: false, error: "coreIds 必须是字符串数组" };
  }
  if (new Set(value.coreIds).size !== value.coreIds.length) {
    return { ok: false, error: "coreIds 不能包含重复 id" };
  }
  if (
    !isRecord(value.settings) ||
    !isBoolean(value.settings.reducedMotion) ||
    !isBoolean(value.settings.assistMode)
  ) {
    return { ok: false, error: "settings 必须包含两个布尔字段" };
  }

  return { ok: true };
}

/**
 * 从任意 JSON 值迁移到当前版本。迁移函数抛错会被捕获，
 * 并作为可读的 error 返回，调用方不需要 try/catch。
 */
export function migrateSave(
  input: unknown,
  migrations: readonly Migration[] = DEFAULT_MIGRATIONS,
): MigrationResult {
  const steps: string[] = [];

  if (!isRecord(input)) {
    return { ok: false, steps, error: "存档不是一个 JSON 对象" };
  }

  const version = input.version;
  if (
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < 1
  ) {
    return { ok: false, steps, error: "存档缺少有效的 version 字段" };
  }
  if (version > SAVE_VERSION) {
    return {
      ok: false,
      steps,
      error: `存档版本 v${version} 高于当前 v${SAVE_VERSION}，无法降级`,
    };
  }

  let data: Record<string, unknown> = { ...input };

  while ((data.version as number) < SAVE_VERSION) {
    const from = data.version as number;
    const migration = migrations.find((item) => item.from === from);
    if (!migration) {
      return {
        ok: false,
        steps,
        error: `缺少 v${from} → v${from + 1} 的迁移函数`,
      };
    }

    try {
      data = migration.migrate(data);
    } catch {
      return {
        ok: false,
        steps,
        error: `执行「${migration.label}」时失败`,
      };
    }

    data.version = migration.to;
    steps.push(migration.label);
  }

  const validation = validateSaveV3(data);
  if (!validation.ok) {
    return { ok: false, steps, error: validation.error };
  }

  // validateSaveV3 已逐字段检查过，这里的断言只是把“已校验”告诉类型系统。
  return { ok: true, value: data as unknown as GameSaveV3, steps };
}

/** 把字符串解析成 JSON 再迁移；错误信息区分「空」「不是 JSON」与「结构不对」。 */
export function loadSave(
  raw: string,
  migrations: readonly Migration[] = DEFAULT_MIGRATIONS,
): LoadResult {
  if (raw.trim() === "") {
    return { ok: false, steps: [], error: "存档为空" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, steps: [], error: "JSON 解析失败：文本不是合法 JSON" };
  }

  return migrateSave(parsed, migrations);
}

/** 固定两空格缩进，方便在章节里直接展示、复制与阅读。 */
export function serializeSave(save: GameSaveV3): string {
  return JSON.stringify(save, null, 2);
}

export function createDefaultSave(): GameSaveV3 {
  return {
    version: 3,
    player: { x: 96, y: 298 },
    checkpoint: { x: 96, y: 298 },
    hp: 100,
    coreIds: [],
    playTime: 0,
    deaths: 0,
    settings: {
      reducedMotion: false,
      assistMode: false,
    },
  };
}
