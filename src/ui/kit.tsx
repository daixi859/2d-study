/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 *
 * 章节示共用的 React 控件：按钮、滑块、开关、分段选择与读数。
 * 它们只负责呈现与事件，演示逻辑留在各章的 canvas effect 里。
 */
import { useId, type ComponentProps, type ReactNode } from "react";

type ButtonVariant = "default" | "accent" | "ghost";

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
}

export function Button({ variant = "default", className, ...rest }: ButtonProps) {
  const variantClass =
    variant === "accent" ? "btn-accent" : variant === "ghost" ? "btn-ghost" : "";
  return (
    <button
      type="button"
      className={["btn", variantClass, className].filter(Boolean).join(" ")}
      {...rest}
    />
  );
}

export interface RangeControlProps {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

export function RangeControl({
  label,
  min,
  max,
  step,
  value,
  format = String,
  onChange,
}: RangeControlProps) {
  const id = useId();
  return (
    <div className="control control-range">
      <label htmlFor={id}>{label}</label>
      <div className="range-row">
        <input
          className="range"
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          autoComplete="off"
          onChange={(event) => onChange(Number(event.currentTarget.value))}
        />
        <output>{format(value)}</output>
      </div>
    </div>
  );
}

export interface ToggleControlProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleControl({ label, checked, onChange }: ToggleControlProps) {
  return (
    <label className="control control-toggle">
      <input
        className="toggle-input"
        type="checkbox"
        checked={checked}
        autoComplete="off"
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <span className="toggle-track" aria-hidden="true" />
      <span className="toggle-label">{label}</span>
    </label>
  );
}

export interface SegmentedItem<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  items: SegmentedItem<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  label,
  items,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div className="control control-segmented">
      <span className="control-caption">{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`segment${item.value === value ? " is-active" : ""}`}
            aria-pressed={item.value === value}
            onClick={() => onChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export interface ReadoutProps {
  label: string;
  value: ReactNode;
}

export function Readout({ label, value }: ReadoutProps) {
  return (
    <div className="readout">
      <span className="readout-label">{label}</span>
      <span className="readout-value">{value}</span>
    </div>
  );
}

export function ControlHint({ children }: { children: ReactNode }) {
  return <span className="control-hint">{children}</span>;
}
