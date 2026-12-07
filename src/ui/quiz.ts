/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 *
 * 测验组件：检索练习（retrieval practice）比“重读一遍”更能建立长期记忆。
 * 答错不直接公布答案，而是给出线索让学习者回到材料中再想一次。
 */
import { el } from "./dom";

export interface QuizOption {
  text: string;
  correct?: boolean;
}

export interface QuizConfig {
  question: string;
  options: QuizOption[];
  explanation: string;
  hint?: string;
}

export function quizCard(config: QuizConfig): HTMLElement {
  const feedback = el("p", {
    class: "quiz-feedback",
    text: "",
    attrs: { "aria-live": "polite" },
  });
  const optionsRoot = el("div", { class: "quiz-options" });
  const buttons: HTMLButtonElement[] = [];
  let solved = false;

  const letters = ["A", "B", "C", "D", "E"];

  config.options.forEach((option, index) => {
    const btn = el(
      "button",
      {
        class: "quiz-option",
        attrs: { type: "button" },
      },
      el("span", { class: "quiz-letter", text: letters[index] ?? String(index + 1) }),
      el("span", { class: "quiz-text", text: option.text }),
    );

    btn.addEventListener("click", () => {
      if (solved) return;

      if (option.correct) {
        solved = true;
        btn.classList.add("is-correct");
        btn.setAttribute("aria-pressed", "true");
        for (const other of buttons) other.disabled = true;
        feedback.textContent = `答对了。${config.explanation}`;
        feedback.className = "quiz-feedback is-success";
      } else {
        btn.classList.add("is-wrong");
        btn.setAttribute("aria-pressed", "false");
        feedback.textContent =
          config.hint ??
          "还不对。回到上面的公式或演示里再看一眼，然后重新选择。";
        feedback.className = "quiz-feedback is-hint";
      }
    });

    buttons.push(btn);
    optionsRoot.append(btn);
  });

  return el(
    "section",
    { class: "quiz-card", attrs: { "aria-label": "随堂测验" } },
    el("p", { class: "quiz-kicker", text: "随堂测验 · 先回忆，再翻看" }),
    el("h3", { class: "quiz-question", text: config.question }),
    optionsRoot,
    feedback,
  );
}
