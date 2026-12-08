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
import { prototypeChapter } from "./ch08-prototype";
import { fsmChapter } from "./ch09-fsm";
import { broadPhaseChapter } from "./ch10-broad-phase";
import { objectPoolChapter } from "./ch11-object-pool";
import { jumpForgivenessChapter } from "./ch12-jump-forgiveness";
import { spriteAnimationChapter } from "./ch13-sprite-animation";
import { virtualResolutionChapter } from "./ch14-virtual-resolution";
import { layeringChapter } from "./ch15-layering";
import { proceduralChapter } from "./ch16-procedural";
import { satChapter } from "./ch17-sat";
import { continuousCollisionChapter } from "./ch18-continuous-collision";
import { mazeChapter } from "./ch19-maze";
import { eventsChapter } from "./ch20-events";
import { profilingChapter } from "./ch21-profiling";
import { raycastingChapter } from "./ch22-raycasting";
import { tilemapChapter } from "./ch23-tilemap";
import { matricesChapter } from "./ch24-matrices";
import { behaviorTreeChapter } from "./ch25-behavior-tree";
import { hitFeedbackChapter } from "./ch26-hit-feedback";
import { saveLoadChapter } from "./ch27-save-load";
import { sceneFlowChapter } from "./ch28-scene-flow";

/** 章节顺序即学习路径，导航与首页都从这里生成。 */
export const chapters: Chapter[] = [
  loopChapter,
  vectorsChapter,
  collisionChapter,
  cameraChapter,
  responseChapter,
  sceneTreeChapter,
  pathfindingChapter,
  prototypeChapter,
  fsmChapter,
  broadPhaseChapter,
  objectPoolChapter,
  jumpForgivenessChapter,
  spriteAnimationChapter,
  virtualResolutionChapter,
  layeringChapter,
  proceduralChapter,
  satChapter,
  continuousCollisionChapter,
  mazeChapter,
  eventsChapter,
  profilingChapter,
  raycastingChapter,
  tilemapChapter,
  matricesChapter,
  behaviorTreeChapter,
  hitFeedbackChapter,
  saveLoadChapter,
  sceneFlowChapter,
];
