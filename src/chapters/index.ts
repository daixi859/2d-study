/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import type { Chapter } from "./types";
import { loopChapter } from "./ch01-loop";
import { vectorsChapter } from "./ch02-vectors";
import { collisionChapter } from "./ch03-collision";
import { cameraChapter } from "./ch04-camera";
import { responseChapter } from "./ch05-response";
import { sceneTreeChapter } from "./ch06-scene-tree";
import { pathfindingChapter } from "./ch07-pathfinding";

/** 章节顺序即学习路径，导航与首页都从这里生成。 */
export const chapters: Chapter[] = [
  loopChapter,
  vectorsChapter,
  collisionChapter,
  cameraChapter,
  responseChapter,
  sceneTreeChapter,
  pathfindingChapter,
];
