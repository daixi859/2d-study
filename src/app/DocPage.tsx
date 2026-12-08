/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * 非交互文献页：页眉、目录、Markdown 正文与上一篇/下一篇。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { marked } from "marked";
import type { DocEntry } from "../docs/types";

marked.setOptions({ gfm: true, breaks: false });

interface TocItem {
  id: string;
  text: string;
  sub: boolean;
}

interface DocPageProps {
  doc: DocEntry;
  previous: DocEntry | null;
  next: DocEntry | null;
}

export function DocPage({ doc, previous, next }: DocPageProps) {
  return (
    <article className="chapter article">
      <DocHead doc={doc} />
      <DocContent doc={doc} />
      <DocFooter previous={previous} next={next} />
    </article>
  );
}

function DocHead({ doc }: { doc: DocEntry }) {
  const [, ...domainParts] = doc.kicker.split("·");
  const domain = domainParts.join("·").trim() || doc.kicker;

  return (
    <header className="chapter-head article-head">
      <p className="chapter-kicker">{domain}</p>
      <h1 className="chapter-title">{doc.title}</h1>
      <p className="chapter-subtitle">{doc.subtitle}</p>
      <p className="article-meta">
        <span>阅读约 {doc.readMinutes} 分钟</span>
        <span className="article-meta-sep">·</span>
        <span>非交互文献</span>
      </p>
      {doc.source ? (
        <p className="chapter-source">
          <span className="chapter-source-label">原书对应章节</span>
          <a
            className="chapter-source-link"
            href={doc.source.url}
            target="_blank"
            rel="noreferrer"
          >
            {doc.source.path}
          </a>
        </p>
      ) : null}
      <span className="chapter-folio" aria-hidden="true">
        <span className="chapter-folio-num">{doc.number}</span>
        <span className="chapter-folio-unit">文献</span>
      </span>
    </header>
  );
}

function DocContent({ doc }: { doc: DocEntry }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [toc, setToc] = useState<TocItem[]>([]);
  const html = useMemo(() => marked.parse(doc.body, { async: false }) as string, [doc.body]);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;

    for (const table of Array.from(body.querySelectorAll<HTMLTableElement>("table"))) {
      if (table.parentElement?.classList.contains("table-wrap")) continue;
      const wrap = document.createElement("div");
      wrap.className = "table-wrap";
      table.replaceWith(wrap);
      wrap.append(table);
      table.classList.add("data-table");
    }

    const seen = new Map<string, number>();
    const items: TocItem[] = [];
    for (const [index, heading] of Array.from(
      body.querySelectorAll<HTMLElement>("h2, h3"),
    ).entries()) {
      const base = buildHeadingId(heading.textContent ?? "", index);
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      const id = count === 1 ? base : `${base}-${count}`;
      heading.id = id;
      items.push({
        id,
        text: heading.textContent ?? "",
        sub: heading.tagName === "H3",
      });
    }
    setToc(items);
  }, [doc]);

  return (
    <div className="article-content">
      {toc.length > 0 ? (
        <aside className="article-toc">
          <p className="article-toc-title">本文目录</p>
          {toc.map((item) => (
            <a
              key={item.id}
              className={`article-toc-link${item.sub ? " is-sub" : ""}`}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(item.id)?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              }}
            >
              {item.text}
            </a>
          ))}
        </aside>
      ) : null}
      <div
        className="article-body"
        ref={bodyRef}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

/** 中文标题直接保留为 id；重复标题按出现顺序编号。 */
function buildHeadingId(text: string, index: number): string {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned ? `sec-${index + 1}-${cleaned}` : `sec-${index + 1}`;
}

function DocFooter({ previous, next }: { previous: DocEntry | null; next: DocEntry | null }) {
  return (
    <footer className="doc-footer">
      {previous ? (
        <Link className="next-link is-prev" to={`/docs/${previous.slug}`}>
          <span className="next-link-kicker">上一篇 · {previous.number}</span>
          <span className="next-link-title">← {previous.navTitle}</span>
        </Link>
      ) : (
        <Link className="next-link is-prev" to="/ch/loop">
          <span className="next-link-kicker">返回</span>
          <span className="next-link-title">← 第 01 章</span>
        </Link>
      )}
      {next ? (
        <Link className="next-link" to={`/docs/${next.slug}`}>
          <span className="next-link-kicker">下一篇 · {next.number}</span>
          <span className="next-link-title">{next.navTitle} →</span>
        </Link>
      ) : (
        <Link className="next-link" to="/reference">
          <span className="next-link-kicker">继续查阅</span>
          <span className="next-link-title">速查表：把公式带走 →</span>
        </Link>
      )}
    </footer>
  );
}

