/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */

export interface DocSource {
  /** 原书章节的相对路径 */
  path: string;
  /** 在 GitHub 上查看原文的地址 */
  url: string;
}

/**
 * 一篇非交互文献。正文以 Markdown 存放于 `docs/`，
 * 站点只负责渲染与导航，不承载交互实验。
 */
export interface DocEntry {
  /** 路由片段，例如 #/docs/glossary 中的 "glossary" */
  slug: string;
  /** 展示编号，例如 "D1" */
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
  /** 预计阅读分钟数 */
  readMinutes: number;
  source?: DocSource;
  /** Markdown 原文，由 ?raw 导入 */
  body: string;
}
