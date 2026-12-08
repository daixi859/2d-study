/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { el } from "./dom";
import type { Chapter } from "../chapters/types";

/**
 * 章节页的统一外壳：页眉、原文链接、正文容器。
 * 每个章节只需要关心正文，视觉一致性由这里保证。
 */
export function renderChapterShell(chapter: Chapter): HTMLElement {
  // kicker 形如“第 01 章 · 游戏开发基础”：编号移到页眉右上角的页脚号，
  // 上方只留领域名，标题不再被两段元数据夹住。
  const [, ...domainParts] = chapter.kicker.split("·");
  const domain = domainParts.join("·").trim() || chapter.kicker;

  const folio = el(
    "span",
    { class: "chapter-folio", attrs: { "aria-hidden": "true" } },
    el("span", { class: "chapter-folio-num", text: chapter.number }),
    el("span", { class: "chapter-folio-unit", text: "章" }),
  );

  const source = chapter.source
    ? el(
        "p",
        { class: "chapter-source" },
        el("span", { class: "chapter-source-label", text: "原书对应章节" }),
        el("a", {
          class: "chapter-source-link",
          text: chapter.source.path,
          attrs: {
            href: chapter.source.url,
            target: "_blank",
            rel: "noreferrer",
          },
        }),
      )
    : null;

  const header = el(
    "header",
    { class: "chapter-head" },
    el("p", { class: "chapter-kicker", text: domain }),
    el("h1", { class: "chapter-title", text: chapter.title }),
    el("p", { class: "chapter-subtitle", text: chapter.subtitle }),
    source,
    folio,
  );

  const body = el("div", { class: "chapter-body" });
  const article = el("article", { class: "chapter" }, header, body);
  return article;
}

export interface NextTarget {
  slug: string;
  number: string;
  navTitle: string;
}

/** 章节末尾的“下一章”导航；传入 null 时指向速查表。 */
export function renderNextLink(next: NextTarget | null): HTMLElement {
  if (!next) {
    return el(
      "a",
      { class: "next-link", attrs: { href: "#/reference" } },
      el("span", { class: "next-link-kicker", text: "继续查阅" }),
      el("span", { class: "next-link-title", text: "速查表：把公式带走 →" }),
    );
  }

  return el(
    "a",
    { class: "next-link", attrs: { href: `#/ch/${next.slug}` } },
    el("span", {
      class: "next-link-kicker",
      text: `下一章 · ${next.number}`,
    }),
    el("span", { class: "next-link-title", text: `${next.navTitle} →` }),
  );
}
