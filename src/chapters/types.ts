/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import type { ComponentType } from "react";

export interface ChapterSource {
  /** 原书章节的相对路径 */
  path: string;
  /** 在 GitHub 上查看原文的地址 */
  url: string;
}

export interface Chapter {
  /** 路由片段，例如 #/ch/loop 中的 "loop" */
  slug: string;
  /** 展示编号，例如 "01" */
  number: string;
  /** 侧边栏里的短标题 */
  navTitle: string;
  /** 页面主标题 */
  title: string;
  /** 一句话副标题 */
  subtitle: string;
  /** 页眉上方的栏目名 */
  kicker: string;
  /** 首页卡片里的简介 */
  summary: string;
  source?: ChapterSource;
  /** React 正文主体（页眉、下一章导航由路由层统一渲染） */
  Body: ComponentType;
}
