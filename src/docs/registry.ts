/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import accessibilityBody from "../../docs/accessibility.md?raw";
import difficultyBody from "../../docs/difficulty-curves.md?raw";
import gameFlowBody from "../../docs/game-flow.md?raw";
import glossaryBody from "../../docs/glossary.md?raw";
import nonOptimizationsBody from "../../docs/non-optimizations.md?raw";
import perceivedFairnessBody from "../../docs/perceived-fairness.md?raw";
import testingBody from "../../docs/testing.md?raw";
import type { DocEntry } from "./types";

const GITHUB = "https://github.com/2DGD-F0TH/2DGD_F0TH/blob/main/chapters";

/** 文献顺序即阅读顺序，侧边栏、首页与页尾导航都从这里生成。 */
export const docs: DocEntry[] = [
  {
    slug: "glossary",
    number: "D1",
    navTitle: "游戏设计术语表",
    title: "游戏设计术语表",
    subtitle: "把散落在原书各处的 58 个词条收进一页，先统一语言，再谈设计。",
    kicker: "文献 · 术语与语言",
    summary: "从设计词典与附录术语表中挑出 30 条高频术语，按主题分组，附英文原词与用法。",
    readMinutes: 12,
    source: {
      path: "chapters/002_Basics/003_Game_Design_Dictionary.md",
      url: `${GITHUB}/002_Basics/003_Game_Design_Dictionary.md`,
    },
    body: glossaryBody,
  },
  {
    slug: "difficulty-curves",
    number: "D2",
    navTitle: "难度曲线",
    title: "难度曲线",
    subtitle: "把时间放在 x 轴、感知难度放在 y 轴，看清每种曲线会把玩家带向哪里。",
    kicker: "文献 · 平衡",
    summary: "水平、线性、对数、指数、波浪、区间与锯齿，以及五种不该做的难度设计。",
    readMinutes: 14,
    source: {
      path: "chapters/007_Refining/001_Balancing/002_Difficulty_Curves.md",
      url: `${GITHUB}/007_Refining/001_Balancing/002_Difficulty_Curves.md`,
    },
    body: difficultyBody,
  },
  {
    slug: "perceived-fairness",
    number: "D3",
    navTitle: "感知公平",
    title: "感知公平",
    subtitle: "玩家不测量像素，只感受是否被公平对待。",
    kicker: "文献 · 手感",
    summary: "为什么碰撞检测不该过分精确，以及如何让被遮挡的危险仍然可见。",
    readMinutes: 10,
    source: {
      path: "chapters/004_GameDev_Basics/005_Game_Design_Tips/009_Perceived_Fairness.md",
      url: `${GITHUB}/004_GameDev_Basics/005_Game_Design_Tips/009_Perceived_Fairness.md`,
    },
    body: perceivedFairnessBody,
  },
  {
    slug: "game-flow",
    number: "D4",
    navTitle: "加载与游戏流程",
    title: "加载画面与游戏流程",
    subtitle: "从线性到循环，从加载动画到动态加载，安排玩家如何进入、离开与重玩一个世界。",
    kicker: "文献 · 流程",
    summary: "加载界面的最小配置与五类内容、动态加载的三类手段，以及七种玩法流程的取舍。",
    readMinutes: 16,
    source: {
      path: "chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md",
      url: `${GITHUB}/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md`,
    },
    body: gameFlowBody,
  },
  {
    slug: "accessibility",
    number: "D5",
    navTitle: "可访问性清单",
    title: "可访问性清单",
    subtitle: "无障碍设计就是好设计：十四项功能，每一项都同时惠及所有玩家。",
    kicker: "文献 · 发布",
    summary: "UI 缩放、字幕、改键、减少运动、色觉适配与辅助操作，附发布前检查表。",
    readMinutes: 12,
    source: {
      path: "chapters/007_Refining/002_Accessibility.md",
      url: `${GITHUB}/007_Refining/002_Accessibility.md`,
    },
    body: accessibilityBody,
  },
  {
    slug: "testing",
    number: "D6",
    navTitle: "测试与 QA",
    title: "测试与 QA",
    subtitle: "先由你抓住 bug，否则玩家会替你抓。",
    kicker: "文献 · 发布",
    summary: "测试时机、mock、单元/集成/回归测试，以及从内部试玩到 A/B 的四阶段 playtesting。",
    readMinutes: 13,
    source: {
      path: "chapters/007_Refining/003_Testing.md",
      url: `${GITHUB}/007_Refining/003_Testing.md`,
    },
    body: testingBody,
  },
  {
    slug: "non-optimizations",
    number: "D7",
    navTitle: "何时不该优化",
    title: "何时不该优化",
    subtitle: "六种看起来像优化、实际几乎没有作用的事。",
    kicker: "文献 · 性能",
    summary: "IF/Switch 的真实差距、盲目池化的反例、Tween 与平台的上下文，以及优化的正确顺序。",
    readMinutes: 10,
    source: {
      path: "chapters/007_Refining/004_Optimization_Profiling/005_Non_Optimizations.md",
      url: `${GITHUB}/007_Refining/004_Optimization_Profiling/005_Non_Optimizations.md`,
    },
    body: nonOptimizationsBody,
  },
];

export function findDoc(slug: string): DocEntry | undefined {
  return docs.find((doc) => doc.slug === slug);
}
