/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { chapters } from "./chapters";
import type { Chapter } from "./chapters/types";
import { renderHome } from "./chapters/home";
import { renderReference } from "./chapters/reference";
import { docs, findDoc } from "./docs/registry";
import type { DocEntry } from "./docs/types";
import { renderChapterShell } from "./ui/chapter";
import { renderDoc } from "./ui/article";
import { renderGamePage } from "./game/page";

export type Route =
  | { kind: "home" }
  | { kind: "chapter"; chapter: Chapter }
  | { kind: "doc"; doc: DocEntry }
  | { kind: "reference" }
  | { kind: "game" };

/** 把 #/ch/loop 这类 hash 解析成路由对象；未知路径回退到首页。 */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\/?/, "").replace(/\/+$/, "");

  if (path === "" || path === "home") return { kind: "home" };
  if (path === "game") return { kind: "game" };
  if (path === "reference") return { kind: "reference" };

  const chapterMatch = /^ch\/([a-z0-9-]+)$/.exec(path);
  if (chapterMatch) {
    const chapter = chapters.find((item) => item.slug === chapterMatch[1]);
    if (chapter) return { kind: "chapter", chapter };
  }

  const docMatch = /^docs\/([a-z0-9-]+)$/.exec(path);
  if (docMatch) {
    const doc = findDoc(docMatch[1]);
    if (doc) return { kind: "doc", doc };
  }

  return { kind: "home" };
}

export interface RouterHandle {
  destroy: () => void;
  /** 当前路由，供导航高亮使用 */
  current: () => Route;
}

/**
 * 极小 hash 路由。切换路由时先调用上一章的清理函数，
 * 确保动画循环、ResizeObserver、键盘监听全部停止。
 */
export function createRouter(
  app: HTMLElement,
  onRouteChange: (route: Route) => void,
): RouterHandle {
  let cleanup: (() => void) | null = null;
  let route: Route = { kind: "home" };

  const render = () => {
    cleanup?.();
    cleanup = null;
    app.replaceChildren();
    route = parseRoute(window.location.hash);

    if (route.kind === "home") {
      cleanup = renderHome(app);
    } else if (route.kind === "game") {
      cleanup = renderGamePage(app);
    } else if (route.kind === "reference") {
      renderReference(app);
    } else if (route.kind === "doc") {
      const current = route.doc;
      const index = docs.findIndex((item) => item.slug === current.slug);
      app.append(
        renderDoc(current, docs[index - 1] ?? null, docs[index + 1] ?? null),
      );
    } else {
      const article = renderChapterShell(route.chapter);
      app.append(article);
      const body = article.querySelector<HTMLElement>(".chapter-body");
      if (body) {
        cleanup = route.chapter.mount(body);
      }
    }

    onRouteChange(route);
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  };

  const onHashChange = () => render();
  window.addEventListener("hashchange", onHashChange);

  // 首次进入时把空 hash 规范化为 #/，让“返回首页”的链接行为一致。
  if (!window.location.hash) {
    window.history.replaceState(null, "", "#/");
  }
  render();

  return {
    destroy: () => {
      window.removeEventListener("hashchange", onHashChange);
      cleanup?.();
      cleanup = null;
    },
    current: () => route,
  };
}
