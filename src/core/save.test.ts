/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { describe, expect, it } from "vitest";
import {
  createDefaultSave,
  loadSave,
  migrateSave,
  serializeSave,
  validateSaveV3,
  type GameSaveV1,
  type GameSaveV2,
  type Migration,
} from "./save";

const v1: GameSaveV1 = {
  version: 1,
  player: { x: 120, y: 80 },
  hp: 75,
  cores: 2,
  playTime: 42.5,
};

const v2: GameSaveV2 = {
  version: 2,
  player: { x: 240, y: 160 },
  checkpoint: { x: 200, y: 140 },
  hp: 60,
  coreIds: ["core-1", "core-2", "core-3"],
  playTime: 88,
};

describe("serializeSave", () => {
  it("默认存档能通过校验，并能序列化后原样读回", () => {
    const save = createDefaultSave();
    expect(validateSaveV3(save)).toEqual({ ok: true });

    const loaded = loadSave(serializeSave(save));
    expect(loaded.ok).toBe(true);
    expect(loaded.steps).toEqual([]);
    expect(loaded.value).toEqual(save);
  });

  it("序列化使用两空格缩进，便于直接阅读", () => {
    const text = serializeSave(createDefaultSave());
    expect(text).toContain('\n  "version": 3');
  });
});

describe("migrateSave", () => {
  it("v1 会依次经过两步迁移到 v3，并保留原有数值", () => {
    const result = migrateSave(v1);

    expect(result.ok).toBe(true);
    expect(result.steps).toEqual([
      "v1 → v2：补充 checkpoint，cores 数量展开为 coreIds",
      "v2 → v3：补充 deaths 与 settings，旧存档取默认值",
    ]);
    expect(result.value).toMatchObject({
      version: 3,
      player: { x: 120, y: 80 },
      checkpoint: { x: 120, y: 80 },
      hp: 75,
      coreIds: ["core-1", "core-2"],
      playTime: 42.5,
      deaths: 0,
      settings: { reducedMotion: false, assistMode: false },
    });
  });

  it("v2 只执行一步迁移，保留已经存在的 checkpoint 与 coreIds", () => {
    const result = migrateSave(v2);

    expect(result.ok).toBe(true);
    expect(result.steps).toEqual(["v2 → v3：补充 deaths 与 settings，旧存档取默认值"]);
    expect(result.value).toMatchObject({
      version: 3,
      checkpoint: { x: 200, y: 140 },
      coreIds: ["core-1", "core-2", "core-3"],
      deaths: 0,
    });
  });

  it("已经是当前版本时不执行任何迁移", () => {
    const result = migrateSave(createDefaultSave());
    expect(result.ok).toBe(true);
    expect(result.steps).toEqual([]);
  });

  it("未来版本不会被强行降级", () => {
    const result = migrateSave({ ...createDefaultSave(), version: 4 });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("高于当前");
  });

  it("缺少 version 时给出明确错误", () => {
    const result = migrateSave({ player: { x: 0, y: 0 }, hp: 100 });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("version");
  });

  it("迁移链缺环时停在断点并报告缺少哪一步", () => {
    const onlySecond: Migration[] = [
      {
        from: 2,
        to: 3,
        label: "v2 → v3",
        migrate: (input) => input,
      },
    ];
    const result = migrateSave(v1, onlySecond);

    expect(result.ok).toBe(false);
    expect(result.steps).toEqual([]);
    expect(result.error).toContain("v1 → v2");
  });

  it("迁移函数抛错会被捕获成可读错误", () => {
    const broken: Migration[] = [
      {
        from: 1,
        to: 2,
        label: "会抛错的迁移",
        migrate: () => {
          throw new Error("boom");
        },
      },
    ];
    const result = migrateSave(v1, broken);

    expect(result.ok).toBe(false);
    expect(result.error).toContain("会抛错的迁移");
  });

  it("迁移后的非法字段会被校验拦下", () => {
    const result = migrateSave({
      ...v2,
      coreIds: ["core-1", "core-1"],
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("重复");
  });
});

describe("loadSave", () => {
  it("空文本给出「存档为空」", () => {
    expect(loadSave("   ")).toMatchObject({ ok: false, error: "存档为空" });
  });

  it("损坏的 JSON 不会抛出异常", () => {
    const result = loadSave("{ version: 3, ");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("JSON");
  });

  it("v1 的 JSON 文本可以一路迁移到 v3", () => {
    const result = loadSave(JSON.stringify(v1));
    expect(result.ok).toBe(true);
    expect(result.value?.coreIds).toEqual(["core-1", "core-2"]);
  });
});

describe("validateSaveV3", () => {
  it("拒绝超出 0–100 的生命值", () => {
    const result = validateSaveV3({ ...createDefaultSave(), hp: 120 });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("hp");
  });

  it("拒绝缺少设置字段的存档", () => {
    const save = createDefaultSave();
    const result = validateSaveV3({
      ...save,
      settings: { reducedMotion: true },
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("settings");
  });

  it("拒绝非数值坐标", () => {
    const save = createDefaultSave();
    const result = validateSaveV3({
      ...save,
      player: { x: "180", y: 250 },
    });
    expect(result.ok).toBe(false);
    expect(result.error).toContain("player");
  });
});
