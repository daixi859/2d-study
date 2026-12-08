/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import type { Chapter } from "../chapters/types";

/** 章节页的统一页眉：栏目名、标题、副标题、原文链接与页码。 */
export function ChapterHead({ chapter }: { chapter: Chapter }) {
  const [, ...domainParts] = chapter.kicker.split("·");
  const domain = domainParts.join("·").trim() || chapter.kicker;

  return (
    <header className="chapter-head">
      <p className="chapter-kicker">{domain}</p>
      <h1 className="chapter-title">{chapter.title}</h1>
      <p className="chapter-subtitle">{chapter.subtitle}</p>
      {chapter.source ? (
        <p className="chapter-source">
          <span className="chapter-source-label">原书对应章节</span>
          <a
            className="chapter-source-link"
            href={chapter.source.url}
            target="_blank"
            rel="noreferrer"
          >
            {chapter.source.path}
          </a>
        </p>
      ) : null}
      <span className="chapter-folio" aria-hidden="true">
        <span className="chapter-folio-num">{chapter.number}</span>
        <span className="chapter-folio-unit">章</span>
      </span>
    </header>
  );
}
