/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import "./style.css";
import { chapters } from "./chapters";
import { createRouter, type Route } from "./router";
import { el } from "./ui/dom";

const app = document.querySelector<HTMLElement>("#app");
const nav = document.querySelector<HTMLElement>("#chapter-nav");

if (!app || !nav) {
  throw new Error("页面缺少 #app 或 #chapter-nav 容器");
}

// 在闭包里使用局部常量，保留非空类型收窄。
const navEl: HTMLElement = nav;

function routeKey(route: Route): string {
  if (route.kind === "home") return "home";
  if (route.kind === "reference") return "reference";
  return `ch/${route.chapter.slug}`;
}

function buildNav(): void {
  navEl.append(
    el(
      "a",
      { class: "nav-item", attrs: { href: "#/", "data-route": "home" } },
      el("span", { class: "nav-num", text: "00" }),
      el("span", { class: "nav-label", text: "总览" }),
    ),
    el("p", { class: "nav-heading", text: "章节" }),
  );

  for (const chapter of chapters) {
    navEl.append(
      el(
        "a",
        {
          class: "nav-item",
          attrs: { href: `#/ch/${chapter.slug}`, "data-route": `ch/${chapter.slug}` },
        },
        el("span", { class: "nav-num", text: chapter.number }),
        el("span", { class: "nav-label", text: chapter.navTitle }),
      ),
    );
  }

  navEl.append(
    el("p", { class: "nav-heading", text: "工具" }),
    el(
      "a",
      { class: "nav-item", attrs: { href: "#/reference", "data-route": "reference" } },
      el("span", { class: "nav-num", text: "REF" }),
      el("span", { class: "nav-label", text: "速查表" }),
    ),
  );
}

function updateChrome(route: Route): void {
  const key = routeKey(route);

  for (const link of navEl.querySelectorAll<HTMLElement>("[data-route]")) {
    const active = link.dataset.route === key;
    link.classList.toggle("is-active", active);
    if (active) {
      link.setAttribute("aria-current", "page");
      // 手机端导航是横向滚动条：切到后面的章节时把当前项带进视野。
      if (window.matchMedia("(max-width: 900px)").matches) {
        link.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    } else {
      link.removeAttribute("aria-current");
    }
  }

  if (route.kind === "chapter") {
    document.title = `${route.chapter.number} ${route.chapter.title} · 2DGD Study Lab`;
  } else if (route.kind === "reference") {
    document.title = "速查表 · 2DGD Study Lab";
  } else {
    document.title = "2DGD Study Lab · 交互式 Canvas 教学库";
  }
}

buildNav();
createRouter(app, updateChrome);
