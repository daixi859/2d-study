/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { useEffect, useRef, useState } from "react";

export interface CodeBlockProps {
  title: string;
  code: string;
}

/** 带标题与复制按钮的代码卡片。代码用字符串渲染，天然避免 HTML 注入。 */
export function CodeBlock({ title, code }: CodeBlockProps) {
  const source = code.trimEnd();
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const resetTimer = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  const copy = async () => {
    const ok = await copyText(source);
    setStatus(ok ? "copied" : "failed");
    window.clearTimeout(resetTimer.current);
    resetTimer.current = window.setTimeout(() => setStatus("idle"), 1400);
  };

  return (
    <figure className="code-card">
      <figcaption className="code-head">
        <span className="code-dot" aria-hidden="true" />
        <span className="code-title">{title}</span>
        <button
          type="button"
          className={`code-copy${status === "copied" ? " is-copied" : ""}`}
          aria-label={`复制代码：${title}`}
          onClick={() => void copy()}
        >
          {status === "idle" ? "复制" : status === "copied" ? "已复制" : "复制失败"}
        </button>
      </figcaption>
      <pre className="code-pre">
        <code>{source}</code>
      </pre>
    </figure>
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
