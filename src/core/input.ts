/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

export interface Keyboard {
  /** 当前按下的按键，统一转成小写，例如 "arrowleft"、"w"。 */
  keys: Set<string>;
  isDown: (...keys: string[]) => boolean;
  destroy: () => void;
}

const CAPTURED_KEYS = new Set([
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  " ",
]);

/**
 * 实时输入（real-time input）：轮询按键集合，对应原书《Game Loop · Input》。
 * 使用 AbortController 统一移除监听，避免章节切换后残留处理器。
 */
export function createKeyboard(): Keyboard {
  const keys = new Set<string>();
  const controller = new AbortController();
  const signal = controller.signal;

  const onKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    // 方向键和空格默认会滚动页面，演示期间需要拦下来。
    if (CAPTURED_KEYS.has(key)) event.preventDefault();
    keys.add(key);
  };

  const onKeyUp = (event: KeyboardEvent) => {
    keys.delete(event.key.toLowerCase());
  };

  const clear = () => keys.clear();

  window.addEventListener("keydown", onKeyDown, { signal });
  window.addEventListener("keyup", onKeyUp, { signal });
  window.addEventListener("blur", clear, { signal });

  return {
    keys,
    isDown: (...wanted) => wanted.some((key) => keys.has(key.toLowerCase())),
    destroy: () => controller.abort(),
  };
}
