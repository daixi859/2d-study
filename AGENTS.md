# AGENTS.md

本文件面向在本工作区工作的智能体。这里是《2D Game Development: From Zero to Hero》的交互式学习实验室：把原书概念做成可运行的 Vite + React 19 + TypeScript + Canvas 章节，而不是复述原文。

文档里出现的 `study/` 指本工作区。它原先位于原书仓库内，现已移出独立存放；README 快速开始里的 `cd study` 已过时，所有命令都在本目录根下运行。

## 先读这些

| 要确定的事 | 先读 |
| --- | --- |
| 教什么、为什么教 | `MISSION.md`：教学北极星，每节新课都要指向其中一条成功标志 |
| 用户偏好、已验证的观察 | `NOTES.md`：讲解顺序、视觉偏好、桌面验收等约定 |
| 可信资料与社区 | `RESOURCES.md`：知识优先取原书章节与这里列出的来源 |
| 目录结构、章节 ↔ 原文映射、命令 | `README.md` |
| 上一节学会了什么 | `learning-records/`：按 `000N-<dash-case-name>.md` 递增 |
| 原书对应内容 | `../2DGD_F0TH/chapters/` |

## 原书是只读依赖

- 原书仓库位于 `../2DGD_F0TH/`，是本工作区的知识来源，不是可编辑的代码库。
- 只读取其中的 `chapters/*.md`、`images/` 等资料；不修改、格式化、恢复或提交原书仓库的文件。
- 原书仓库中的 `study/` 已移出为本工作区，不要在原书里重建它。
- `../2DGD_F0TH/AGENTS.md` 描述的是原书贡献流程，不适用于这里；本文件优先。
- 章节注册里的 `source.path` 使用原书仓库内的相对路径（如 `chapters/004_GameDev_Basics/001_GameLoop.md`），`source.url` 使用 GitHub 链接。正文里引用原书时也使用相对路径 `../2DGD_F0TH/...`。

许可：原书 © 2019–2026, The "2D Game Development: From Zero to Hero contributors"，采用 CC BY-NC-SA 4.0。新源文件沿用相邻文件顶部的许可头，保留署名、非商业使用与相同方式共享。

## 教学约定

- 用中文讲解；代码标识符、API 名与文件路径保持英文。
- 一次只推进一个最近发展区内的概念。先让学习者操作、观察现象，再给公式与解释。
- 每章保持短小，通常包含：一个可操作实验、一个可复制代码块、一次检索练习（测验）、一条“下一章”链接。
- 测验答错先给线索，不直接公布答案；正确答案的位置轮换，选项长度尽量一致。
- 知识优先来自原书章节与 `RESOURCES.md` 中的来源；公式与结论不要凭参数化记忆编写。
- 桌面优先：以 ≥1024px 的桌面浏览器为验收目标。新章节不添加手机断点、触屏控件或移动端验收项。

## 代码地图

- `src/core/`：与 DOM 无关的纯逻辑（向量、碰撞、变换、寻路）及 `*.test.ts`。新的可复用数学逻辑放这里，并补 Vitest 测试。
- `src/app/`：React 页面外壳。`App.tsx` 用 React Router 的 `HashRouter` 声明路由；`ChapterPage` 渲染章节页眉、正文与下一章导航。
- `src/ui/`：共享 React 组件。`kit.tsx` 提供 `Button`、`RangeControl`、`ToggleControl`、`SegmentedControl`、`Readout`；另有 `CodeBlock`、`QuizCard`、`ChapterHead`、`NextLink`。
- `src/chapters/`：每章一个 `.tsx` 模块，导出 `Chapter` 对象，正文是 `Body: ComponentType`；`index.ts` 的数组决定导航与学习顺序。
- `src/style.css`：统一设计令牌与版式。字号只用 `--text-*` 四档（正文 14px），颜色只用 `:root` 中的语义变量，规则里不写裸色值；沿用纸张/衬线/暖色高亮的视觉系统。

开始实现前，先读 `src/chapters/ch01-loop.tsx`（或同目录下最接近的一个章节），按它的写法组织正文 JSX、演示组件、`useEffect` 与清理逻辑。

## 章节实现规则

- 用 `createStage` 获取逻辑坐标（CSS 像素）；DPR 由它处理，章节代码不要手动乘 `devicePixelRatio`。
- 指针坐标用 `pointerToStage` 换算，不要把 `clientX/clientY` 直接当画布坐标。
- 所有运动乘以 `dt`；`startLoop` 已把 `dt` 封顶在 0.1 秒。
- 每帧先 `clearStage`，再按画家算法从远到近绘制。
- 演示组件在 `useEffect` 中创建 stage 与循环；effect 必须返回 cleanup：停止 `startLoop`、调用 `stage.destroy()`、移除全局监听，并把 `apiRef.current` 置空。StrictMode 会双执行 effect，cleanup 不彻底会出现双循环或残留 canvas。
- React 负责控件、读数与布局；Canvas 绘制与模拟仍是命令式的，但不要再用 `el()` 或 `data-*` 占位符拼接界面。
- 纯数学函数放 `src/core/`，保持无 DOM 依赖，并配 `*.test.ts`。
- 每章填写 `source` 指向原书对应章节；没有明确对应章节时省略，并在 `NOTES.md` 说明理由。

## 新增一章

1. 读 `MISSION.md` 与最近一条 `learning-records/`，确定本节要练的能力。完成标准：能用一句话说明它对应 MISSION 的哪条成功标志。
2. 读 `../2DGD_F0TH/chapters/<对应章节>.md`，找出实验要展示的机制。完成标准：每个公式或结论都有原书或 `RESOURCES.md` 的出处。
3. 在 `src/chapters/` 新建 `chNN-slug.tsx`，导出 `Chapter`（`Body` 为 React 组件）；优先复用 `src/ui/` 与 `src/core/`。完成标准：没有内联重复已有实现。
4. 在 `src/chapters/index.ts` 注册；上一章与下一章的链接由 `ChapterPage` 按数组顺序自动生成。完成标准：从首页、侧边栏和上一章都能到达本章。
5. 补测试并验证：`npm test`、`npm run build`。完成标准：两条命令都通过。
6. 浏览器验收：`npm run dev`，在 ≥1024px 的桌面窗口检查新路由、实验交互、测验、上一章 → 本章 → 速查表链接与 console。完成标准：无 console error，交互产生预期变化。
7. 记录：在 `NOTES.md` 追加一条带日期的观察；用户掌握关键概念或教学方向变化时，新增一条 `learning-records/000N-<dash-case-name>.md`；按需更新 README 章节表与 `src/chapters/reference.tsx` 速查表。完成标准：下一位智能体能从笔记复现验收结论。

## 验证

```bash
npm test        # Vitest 单元测试
npm run build   # tsc --noEmit + vite build
npm run dev     # 本地开发服务器，默认 http://localhost:5173
```

浏览器验收走 hash 路由：`#/`、`#/ch/<slug>`、`#/reference`。后台标签页会暂停 `requestAnimationFrame`，自动播放类演示需要在前台标签页观察；算法正确性以单元测试为准。

## 改动边界

- 原书与其他 sibling 项目保持只读。
- 前端框架已由用户确认迁移为 React 19 + React Router；新界面一律用 React/TSX 与 `src/ui/kit.tsx`，不要再新增 `el()` 字符串拼接或其它 UI 框架。
- 新增其它依赖或更换构建工具前先问用户。
- 修改 `MISSION.md` 或调整章节学习顺序前先与用户确认。
- 保留现有许可头与署名。
