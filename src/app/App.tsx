/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-08
 * Author: 戴曦
 *
 * React 应用外壳：hash 路由、侧栏、标题、滚动复位与页面切换。
 */
import { useEffect, useRef } from "react";
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  matchPath,
  useLocation,
  useParams,
} from "react-router";
import { chapters } from "../chapters";
import { ReferencePage } from "../chapters/reference";
import { docs, findDoc } from "../docs/registry";
import { GamePage } from "../game/GamePage";
import { ChapterPage } from "./ChapterPage";
import { DocPage } from "./DocPage";
import { HomePage } from "./HomePage";
import { Sidebar } from "./Sidebar";

export function App() {
  return (
    <HashRouter>
      <AppShell />
    </HashRouter>
  );
}

function AppShell() {
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = pageTitle(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
    document
      .querySelector<HTMLElement>(".nav-item.is-active")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main" id="app" tabIndex={-1} ref={mainRef}>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/ch/:slug" element={<ChapterRoute />} />
          <Route path="/docs/:slug" element={<DocRoute />} />
          <Route path="/game" element={<GameRoute />} />
          <Route path="/reference" element={<ReferenceRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function HomeRoute() {
  return <HomePage />;
}

function ChapterRoute() {
  const { slug = "" } = useParams();
  const index = chapters.findIndex((chapter) => chapter.slug === slug);
  const chapter = chapters[index];
  if (!chapter) return <Navigate to="/" replace />;
  return <ChapterPage chapter={chapter} next={chapters[index + 1] ?? null} />;
}

function DocRoute() {
  const { slug = "" } = useParams();
  const index = docs.findIndex((doc) => doc.slug === slug);
  const doc = findDoc(slug);
  if (!doc) return <Navigate to="/" replace />;
  const previous = docs[index - 1] ?? null;
  const next = docs[index + 1] ?? null;
  return <DocPage doc={doc} previous={previous} next={next} />;
}

function GameRoute() {
  return <GamePage />;
}

function ReferenceRoute() {
  return <ReferencePage />;
}

function pageTitle(pathname: string): string {
  const chapterMatch = matchPath("/ch/:slug", pathname);
  if (chapterMatch) {
    const chapter = chapters.find((item) => item.slug === chapterMatch.params.slug);
    if (chapter) return `${chapter.number} ${chapter.title} · 2DGD Study Lab`;
  }

  const docMatch = matchPath("/docs/:slug", pathname);
  if (docMatch) {
    const doc = findDoc(docMatch.params.slug ?? "");
    if (doc) return `${doc.number} ${doc.title} · 2DGD Study Lab`;
  }

  if (pathname === "/reference") return "速查表 · 2DGD Study Lab";
  if (pathname === "/game") return "闭馆之后 · 毕业作品 · 2DGD Study Lab";
  return "2DGD Study Lab · 交互式 Canvas 教学库";
}
