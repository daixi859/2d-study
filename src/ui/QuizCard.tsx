/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 *
 * 测验组件：检索练习比“重读一遍”更能建立长期记忆。
 * 答错不直接公布答案，而是给出线索让学习者回到材料中再想一次。
 */
import { useState } from "react";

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

const LETTERS = ["A", "B", "C", "D", "E"];

export function QuizCard({ config }: { config: QuizConfig }) {
  const [solved, setSolved] = useState(false);
  const [wrong, setWrong] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ kind: "hint" | "success"; text: string } | null>(
    null,
  );

  const choose = (index: number) => {
    if (solved) return;
    const option = config.options[index];
    if (!option) return;

    if (option.correct) {
      setSolved(true);
      setFeedback({ kind: "success", text: `答对了。${config.explanation}` });
      return;
    }

    setWrong((current) => (current.includes(index) ? current : [...current, index]));
    setFeedback({
      kind: "hint",
      text: config.hint ?? "还不对。回到上面的公式或演示里再看一眼，然后重新选择。",
    });
  };

  return (
    <section className="quiz-card" aria-label="随堂测验">
      <p className="quiz-kicker">随堂测验 · 先回忆，再翻看</p>
      <h3 className="quiz-question">{config.question}</h3>
      <div className="quiz-options">
        {config.options.map((option, index) => {
          const isWrong = wrong.includes(index);
          const isCorrect = solved && option.correct === true;
          return (
            <button
              key={`${index}-${option.text}`}
              type="button"
              className={["quiz-option", isCorrect ? "is-correct" : "", isWrong ? "is-wrong" : ""]
                .filter(Boolean)
                .join(" ")}
              aria-pressed={isCorrect}
              disabled={solved}
              onClick={() => choose(index)}
            >
              <span className="quiz-letter">{LETTERS[index] ?? String(index + 1)}</span>
              <span className="quiz-text">{option.text}</span>
            </button>
          );
        })}
      </div>
      {feedback ? (
        <p
          className={`quiz-feedback is-${feedback.kind}`}
          aria-live="polite"
        >
          {feedback.text}
        </p>
      ) : (
        <p className="quiz-feedback" aria-live="polite" />
      )}
    </section>
  );
}
