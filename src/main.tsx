/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { App } from "./app/App";

const host = document.querySelector<HTMLElement>("#root");

if (!host) {
  throw new Error("页面缺少 #root 容器");
}

createRoot(host).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

