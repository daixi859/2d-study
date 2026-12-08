/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_RECORD,
  RECORD_KEY,
  formatDuration,
  loadRecord,
  recordRun,
  saveRecord,
  type StorageLike,
} from "./record";

class MemoryStorage implements StorageLike {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  raw() {
    return this.data.get(RECORD_KEY) ?? null;
  }
}

describe("最好成绩存档", () => {
  it("没有记录或 JSON 损坏时回到默认值", () => {
    expect(loadRecord(null)).toEqual(DEFAULT_RECORD);
    const storage = new MemoryStorage();
    expect(loadRecord(storage)).toEqual(DEFAULT_RECORD);
    storage.setItem(RECORD_KEY, "not json");
    expect(loadRecord(storage)).toEqual(DEFAULT_RECORD);
  });

  it("版本不符或字段类型错的记录被丢弃", () => {
    const storage = new MemoryStorage();
    storage.setItem(RECORD_KEY, JSON.stringify({ version: 2, bestMs: 10, runs: 1 }));
    expect(loadRecord(storage)).toEqual(DEFAULT_RECORD);
    storage.setItem(
      RECORD_KEY,
      JSON.stringify({ version: 1, bestMs: -5, lastMs: "fast", runs: 1.5 }),
    );
    expect(loadRecord(storage)).toEqual({
      version: 1,
      bestMs: null,
      lastMs: null,
      runs: 0,
    });
  });

  it("通关且更快才刷新最好成绩，失败只增加局数", () => {
    const first = recordRun(DEFAULT_RECORD, 90_000, true);
    expect(first.bestMs).toBe(90_000);
    expect(first.runs).toBe(1);

    const slower = recordRun(first, 120_000, true);
    expect(slower.bestMs).toBe(90_000);
    expect(slower.lastMs).toBe(120_000);

    const lost = recordRun(slower, 40_000, false);
    expect(lost.bestMs).toBe(90_000);
    expect(lost.lastMs).toBe(40_000);
    expect(lost.runs).toBe(3);
  });

  it("存档能往返，写失败不抛出", () => {
    const storage = new MemoryStorage();
    const record = recordRun(DEFAULT_RECORD, 61_200, true);
    expect(saveRecord(storage, record)).toBe(true);
    expect(loadRecord(storage)).toEqual(record);

    const broken: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(saveRecord(broken, record)).toBe(false);
  });

  it("用时格式化成两位分秒", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(61_400)).toBe("01:01");
    expect(formatDuration(3_600_000)).toBe("60:00");
  });
});
