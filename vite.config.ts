/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // 使用相对路径，方便把构建产物放到任何静态托管或本地文件服务器下
  base: "./",
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    /* 编辑工具的临时目录会让文件监视器抛 EBUSY，直接忽略。 */
    watch: {
      ignored: ["**/*.tmpdir/**"],
    },
  },
  build: {
    target: "es2022",
    outDir: "dist",
  },
});
