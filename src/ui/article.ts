/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import { marked } from "marked";
import { el } from "./dom";
import type { DocEntry } from "../docs/types";

marked.setOptions({ gfm: true, breaks: false });

/** 与章节页一致的页眉；文章没有 mount，因此不返回清理函数。 */
function renderDocHeader(doc: DocEntry): HTMLElement {
  const source = doc.source
    ? el(
        "p",
        { class: "chapter-source" },
        el("span", { class: "chapter-source-label", text: "原书对应章节" }),
        el("a", {
          class: "chapter-source-link",
          text: doc.source.path,
          attrs: {
            href: doc.source.url,
            target: "_blank",
            rel: "noreferrer",
          },
        }),
      )
    : null;

  const [, ...domainParts] = doc.kicker.split("·");
  const domain = domainParts.join("·").trim() || doc.kicker;

  return el(
    "header",
    { class: "chapter-head article-head" },
    el("p", { class: "chapter-kicker", text: domain }),
    el("h1", { class: "chapter-title", text: doc.title }),
    el("p", { class: "chapter-subtitle", text: doc.subtitle }),
    el(
      "p",
      { class: "article-meta" },
      el("span", { text: `阅读约 ${doc.readMinutes} 分钟` }),
      el("span", { class: "article-meta-sep", text: "·" }),
      el("span", { text: "非交互文献" }),
    ),
    source,
    el(
      "span",
      { class: "chapter-folio", attrs: { "aria-hidden": "true" } },
      el("span", { class: "chapter-folio-num", text: doc.number }),
      el("span", { class: "chapter-folio-unit", text: "文献" }),
    ),
  );
}

/**
 * 中文标题直接保留为 id；重复标题在调用处按出现顺序编号，
 * 目录链接用 DOM 滚动而不是改 hash，避免打断 hash 路由。
 */
function buildHeadingId(text: string, index: number): string {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned ? `sec-${index + 1}-${cleaned}` : `sec-${index + 1}`;
}

function buildToc(body: HTMLElement): HTMLElement | null {
  const headings = Array.from(
    body.querySelectorAll<HTMLElement>("h2, h3"),
  );
  if (headings.length === 0) return null;

  const toc = el("aside", { class: "article-toc" });
  toc.append(el("p", { class: "article-toc-title", text: "本文目录" }));

  const seen = new Map<string, number>();
  for (const [index, heading] of headings.entries()) {
    const base = buildHeadingId(heading.textContent ?? "", index);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    heading.id = count === 1 ? base : `${base}-${count}`;

    const level = heading.tagName === "H3" ? "is-sub" : "";
    const link = el("a", {
      class: `article-toc-link ${level}`.trim(),
      text: heading.textContent ?? "",
    });
    link.addEventListener("click", (event) => {
      event.preventDefault();
      heading.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    toc.append(link);
  }

  return toc;
}

/** 把 marked 直接生成的 table 包进可横向滚动的容器，与章节页表格观感一致。 */
function wrapTables(body: HTMLElement): void {
  for (const table of body.querySelectorAll<HTMLTableElement>("table")) {
    const wrap = el("div", { class: "table-wrap" });
    table.replaceWith(wrap);
    wrap.append(table);
    table.classList.add("data-table");
  }
}

export interface DocNavTarget {
  slug: string;
  number: string;
  navTitle: string;
}

/** 文章页尾的上一篇 / 下一篇；没有上一篇时退回“交互章节”。 */
export function renderDocFooter(
  previous: DocNavTarget | null,
  next: DocNavTarget | null,
): HTMLElement {
  const footer = el("footer", { class: "doc-footer" });

  if (previous) {
    footer.append(
      el(
        "a",
        { class: "next-link is-prev", attrs: { href: `#/docs/${previous.slug}` } },
        el("span", {
          class: "next-link-kicker",
          text: `上一篇 · ${previous.number}`,
        }),
        el("span", { class: "next-link-title", text: `← ${previous.navTitle}` }),
      ),
    );
  } else {
    footer.append(
      el(
        "a",
        { class: "next-link is-prev", attrs: { href: "#/ch/loop" } },
        el("span", { class: "next-link-kicker", text: "返回" }),
        el("span", { class: "next-link-title", text: "← 第 01 章" }),
      ),
    );
  }

  if (next) {
    footer.append(
      el(
        "a",
        { class: "next-link", attrs: { href: `#/docs/${next.slug}` } },
        el("span", {
          class: "next-link-kicker",
          text: `下一篇 · ${next.number}`,
        }),
        el("span", { class: "next-link-title", text: `${next.navTitle} →` }),
      ),
    );
  } else {
    footer.append(
      el(
        "a",
        { class: "next-link", attrs: { href: "#/reference" } },
        el("span", { class: "next-link-kicker", text: "继续查阅" }),
        el("span", { class: "next-link-title", text: "速查表：把公式带走 →" }),
      ),
    );
  }

  return footer;
}

/** 渲染一篇完整文献：页眉、目录、Markdown 正文与页尾导航。 */
export function renderDoc(
  doc: DocEntry,
  previous: DocNavTarget | null,
  next: DocNavTarget | null,
): HTMLElement {
  const body = el("div", { class: "article-body" });
  body.innerHTML = marked.parse(doc.body, { async: false }) as string;
  wrapTables(body);

  const toc = buildToc(body);
  const content = el("div", { class: "article-content" }, toc, body);

  return el(
    "article",
    { class: "chapter article" },
    renderDocHeader(doc),
    content,
    renderDocFooter(previous, next),
  );
}
