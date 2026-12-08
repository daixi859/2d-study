/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 第 27 章的存档思路用在这里：只存一局需要跨会话保留的东西——
 * 最好成绩与完成次数。读写都做校验，坏数据直接回到默认值，
 * 不让一个旧版本字段把整页游戏弄崩。
 */
// key 里带 v1：店铺改名或字段结构变了，直接换 key，旧数据自然作废。
export const RECORD_KEY = "2dgd-study.game.after-hours.v1";
/** 存档格式版本；读到不匹配的版本就整份丢弃，不做迁移。 */
export const RECORD_VERSION = 1;

export interface RunRecord {
  version: number;
  /** 通关最快用时（毫秒）；还没通关过则为 null。 */
  bestMs: number | null;
  /** 最近一局用时（无论输赢）。 */
  lastMs: number | null;
  /** 已经结束的局数。 */
  runs: number;
}

/** 只注入需要的两个方法，测试里传一个假对象就能跑，不需要整个 localStorage。 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const DEFAULT_RECORD: RunRecord = {
  version: RECORD_VERSION,
  bestMs: null,
  lastMs: null,
  runs: 0,
};

/** 手写类型守卫：只接受“有限且非负”的数字，NaN/Infinity/字符串全部当无效。 */
function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/**
 * 读存档。每一层都可能失败，失败一律回到默认值：
 * 拿不到 storage → 没有值 → JSON 解析失败 → 不是对象 → 版本不对 → 单字段越界。
 * 字段级校验而不是整份丢弃，多一个合法字段就多保留一点信息。
 */
export function loadRecord(storage: StorageLike | null | undefined): RunRecord {
  if (!storage) return { ...DEFAULT_RECORD };
  let raw: string | null = null;
  try {
    raw = storage.getItem(RECORD_KEY);
  } catch {
    return { ...DEFAULT_RECORD };
  }
  if (!raw) return { ...DEFAULT_RECORD };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_RECORD };
  }
  if (typeof parsed !== "object" || parsed === null) return { ...DEFAULT_RECORD };

  const record = parsed as Partial<RunRecord>;
  if (record.version !== RECORD_VERSION) return { ...DEFAULT_RECORD };

  return {
    version: RECORD_VERSION,
    bestMs: isFiniteNonNegative(record.bestMs) ? record.bestMs : null,
    lastMs: isFiniteNonNegative(record.lastMs) ? record.lastMs : null,
    runs:
      typeof record.runs === "number" && Number.isInteger(record.runs) && record.runs >= 0
        ? record.runs
        : 0,
  };
}

/** 写不进去（隐私模式、配额满）不应该影响游戏，返回是否成功。 */
/** 写不进去（隐私模式、配额满）不应该影响游戏，返回是否成功。 */
export function saveRecord(
  storage: StorageLike | null | undefined,
  record: RunRecord,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(RECORD_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

/** 把一局的结果写进纪录：只有通关且更快才刷新 bestMs，lastMs/runs 总是更新。 */
export function recordRun(
  record: RunRecord,
  elapsedMs: number,
  won: boolean,
): RunRecord {
  const safeMs = isFiniteNonNegative(elapsedMs) ? elapsedMs : 0;
  const bestMs =
    won && (record.bestMs === null || safeMs < record.bestMs)
      ? safeMs
      : record.bestMs;
  return {
    version: RECORD_VERSION,
    bestMs,
    lastMs: safeMs,
    runs: record.runs + 1,
  };
}

/** 这一局是否破了最佳纪录（首次通关也算）。注意要在 recordRun 之前调。 */
export function isNewBest(record: RunRecord, elapsedMs: number, won: boolean): boolean {
  return won && (record.bestMs === null || elapsedMs < record.bestMs);
}

/** 毫秒 → “分:秒”，不足一秒的部分四舍五入到秒。 */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}
