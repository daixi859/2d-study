/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */

export interface ElOptions {
  class?: string;
  text?: string;
  attrs?: Record<string, string>;
}

type Child = Node | string | null | undefined;

/**
 * 一个极小的 DOM 构造器：用 TypeScript 写界面时不必反复
 * document.createElement / setAttribute / appendChild。
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: ElOptions = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options.class) node.className = options.class;
  if (options.text !== undefined) node.textContent = options.text;
  if (options.attrs) {
    for (const [name, value] of Object.entries(options.attrs)) {
      node.setAttribute(name, value);
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined) node.append(child);
  }
  return node;
}

/** 创建一个标准按钮。 */
export function button(label: string, className = "btn"): HTMLButtonElement {
  return el("button", { class: className, text: label, attrs: { type: "button" } });
}

/** 创建一个带标签的滑块控件。 */
export function rangeControl(options: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format?: (value: number) => string;
}): { root: HTMLElement; input: HTMLInputElement; output: HTMLOutputElement } {
  const id = `range-${Math.random().toString(36).slice(2, 9)}`;
  const output = el("output", { text: (options.format ?? String)(options.value) });
  const input = el("input", {
    class: "range",
    attrs: {
      id,
      type: "range",
      min: String(options.min),
      max: String(options.max),
      step: String(options.step),
      value: String(options.value),
      autocomplete: "off",
    },
  });
  // 避免浏览器刷新后恢复旧值，导致 UI 与章节里的变量不一致。
  input.value = String(options.value);

  const root = el(
    "div",
    { class: "control control-range" },
    el("label", { text: options.label, attrs: { for: id } }),
    el("div", { class: "range-row" }, input, output),
  );

  input.addEventListener("input", () => {
    output.textContent = (options.format ?? String)(Number(input.value));
  });

  return { root, input, output };
}

/** 创建一个开关（checkbox 外观为胶囊）。 */
export function toggleControl(label: string, checked = false): {
  root: HTMLElement;
  input: HTMLInputElement;
} {
  const input = el("input", {
    class: "toggle-input",
    attrs: {
      type: "checkbox",
      autocomplete: "off",
      ...(checked ? { checked: "" } : {}),
    },
  });
  // 属性只设置默认值；浏览器恢复表单状态时 property 可能被改掉。
  // 显式同步一次，保证 UI 与调用方拿到的初始状态一致。
  input.checked = checked;
  const root = el(
    "label",
    { class: "control control-toggle" },
    input,
    el("span", { class: "toggle-track", attrs: { "aria-hidden": "true" } }),
    el("span", { class: "toggle-label", text: label }),
  );
  return { root, input };
}

/** 创建一行读数：label + 可变值。 */
export function readout(label: string): { root: HTMLElement; value: HTMLElement } {
  const value = el("span", { class: "readout-value", text: "—" });
  const root = el(
    "div",
    { class: "readout" },
    el("span", { class: "readout-label", text: label }),
    value,
  );
  return { root, value };
}

/** 分段选择器，用于切换演示模式。 */
export function segmentedControl<T extends string>(
  label: string,
  items: { value: T; label: string }[],
  onChange: (value: T) => void,
): HTMLElement {
  const root = el("div", { class: "control control-segmented" });
  root.append(el("span", { class: "control-caption", text: label }));
  const group = el("div", { class: "segmented", attrs: { role: "group", "aria-label": label } });
  const buttons: HTMLButtonElement[] = [];

  const select = (value: T) => {
    for (const button of buttons) {
      const active = button.dataset.value === value;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    onChange(value);
  };

  for (const item of items) {
    const btn = button(item.label, "segment");
    btn.dataset.value = item.value;
    btn.addEventListener("click", () => select(item.value));
    buttons.push(btn);
    group.append(btn);
  }

  root.append(group);
  // 默认选中第一项。
  queueMicrotask(() => select(items[0].value));
  return root;
}
