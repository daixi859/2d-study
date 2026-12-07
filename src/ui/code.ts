/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { el } from "./dom";

/** 带标题与复制按钮的代码卡片。代码通过 textContent 写入，天然避免 HTML 注入。 */
export function codeBlock(title: string, code: string): HTMLElement {
  const source = code.trimEnd();
  const copy = el("button", {
    class: "code-copy",
    text: "复制",
    attrs: { type: "button", "aria-label": `复制代码：${title}` },
  });

  let resetTimer = 0;
  copy.addEventListener("click", async () => {
    const ok = await copyText(source);
    copy.textContent = ok ? "已复制" : "复制失败";
    copy.classList.toggle("is-copied", ok);
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      copy.textContent = "复制";
      copy.classList.remove("is-copied");
    }, 1400);
  });

  const pre = el("pre", { class: "code-pre" });
  pre.append(el("code", { text: source }));

  return el(
    "figure",
    { class: "code-card" },
    el(
      "figcaption",
      { class: "code-head" },
      el("span", { class: "code-dot", attrs: { "aria-hidden": "true" } }),
      el("span", { class: "code-title", text: title }),
      copy,
    ),
    pre,
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 部分浏览器/非安全上下文没有 Clipboard API，退回旧方案。
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
