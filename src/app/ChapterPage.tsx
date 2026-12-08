/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 */
import type { Chapter } from "../chapters/types";
import { ChapterHead } from "../ui/ChapterHead";
import { NextLink } from "../ui/NextLink";

export interface ChapterPageProps {
  chapter: Chapter;
  next: Chapter | null;
}

export function ChapterPage({ chapter, next }: ChapterPageProps) {
  return (
    <article className="chapter">
      <ChapterHead chapter={chapter} />
      <div className="chapter-body">
        <chapter.Body />
        <NextLink target={next} />
      </div>
    </article>
  );
}
