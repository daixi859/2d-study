# 2DGD Study Lab

一个基于 Vite + React 19 + TypeScript + Canvas 的交互式学习工作区，把《2D Game Development: From Zero to Hero》中的核心概念做成可以玩的实验。

> 这是独立的学习工作区，不是原书的官方版本。章节内容基于原书重新组织，演示代码为本工作区原创。

## 快速开始

```bash
npm install
npm run dev
```

打开终端提示的地址（默认 http://localhost:5173）。章节通过 hash 路由切换：

- 首页：`#/`
- 第 01 章 游戏循环：`#/ch/loop`
- 第 02 章 向量与运动：`#/ch/vectors`
- 第 03 章 碰撞检测：`#/ch/collision`
- 第 04 章 摄像机：`#/ch/camera`
- 第 05 章 碰撞响应：`#/ch/response`
- 第 06 章 场景树：`#/ch/scene-tree`
- 第 07 章 A* 寻路：`#/ch/pathfinding`
- 第 08 章 最小可玩原型：`#/ch/prototype`
- 第 09 章 有限状态机：`#/ch/fsm`
- 第 10 章 宽阶段碰撞：`#/ch/broad-phase`
- 第 11 章 对象池：`#/ch/object-pool`
- 第 12 章 跳跃宽容：`#/ch/jump-forgiveness`
- 第 13 章 精灵动画：`#/ch/sprite-animation`
- 第 14 章 虚拟分辨率：`#/ch/virtual-resolution`
- 第 15 章 分层与排序：`#/ch/layering`
- 第 16 章 程序化生成：`#/ch/procedural`
- 第 17 章 分离轴 SAT：`#/ch/sat`
- 第 18 章 连续碰撞：`#/ch/continuous-collision`
- 第 19 章 迷宫生成：`#/ch/maze`
- 第 20 章 事件总线：`#/ch/events`
- 第 21 章 性能诊断：`#/ch/profiling`
- 第 22 章 射线与视线：`#/ch/raycasting`
- 第 23 章 瓦片地图：`#/ch/tilemap`
- 第 24 章 变换矩阵：`#/ch/matrices`
- 第 25 章 行为树：`#/ch/behavior-tree`
- 第 26 章 受击反馈：`#/ch/hit-feedback`
- 第 27 章 存档与版本迁移：`#/ch/save-load`
- 第 28 章 暂停与场景流：`#/ch/scene-flow`
- 毕业作品《闭馆之后》：`#/game`
- 文献：`#/docs/glossary`、`#/docs/difficulty-curves`、`#/docs/perceived-fairness`、
  `#/docs/game-flow`、`#/docs/accessibility`、`#/docs/testing`、`#/docs/non-optimizations`
- 速查表：`#/reference`

## 章节与原文对应

| 章节 | 实验 | 原书章节 |
| --- | --- | --- |
| 01 游戏循环 | 固定步长 vs 可变步长的卡顿赛跑 | `chapters/004_GameDev_Basics/001_GameLoop.md` |
| 02 向量与运动 | 鼠标追随、归一化方向、速度分量与限长 | `chapters/002_Basics/001_Maths/002_Vectors.md` |
| 03 碰撞检测 | 拖动 AABB / 圆，观察重叠区域 | `chapters/004_GameDev_Basics/002_CollisionDetection/002_Narrow_Phase/005_AABB.md` |
| 04 摄像机 | WASD 漫游、死区跟随、视差与小地图 | `chapters/004_GameDev_Basics/004_Camera.md` |
| 05 碰撞响应 | 平台跳跃、穿透深度、分轴推出与速度归零 | `chapters/004_GameDev_Basics/002_CollisionDetection/005_Reaction.md` |
| 06 场景树 | 旗舰编队、局部坐标轴、父子变换继承 | `chapters/004_GameDev_Basics/003_Scene_Trees.md` |
| 07 A* 寻路 | 网格画墙、单步搜索、A* 与 Dijkstra 对比 | `chapters/006_Advanced_Topics/003_AI.md` |
| 08 最小可玩原型 | 俯视竞技场、分轴碰撞、摄像机跟随、A* 追猎与收集目标 | `chapters/004_GameDev_Basics/001_GameLoop.md` |
| 09 有限状态机 | 守卫巡逻、追击、搜索、返回，实时状态图与转移记录 | `chapters/006_Advanced_Topics/002_Containers.md` |
| 10 宽阶段碰撞 | 四叉树分组、AABB 候选对与暴力法检查量对比 | `chapters/004_GameDev_Basics/002_CollisionDetection/003_Broad_Phase.md` |
| 11 对象池 | 弹幕预分配、借出/归还、复用与池耗尽时的丢弃 | `chapters/007_Refining/004_Optimization_Profiling/003_Optimizing.md` |
| 12 跳跃宽容 | coyote time、jump buffer、单向平台与落地补跳 | `chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/003_2D_Platformers.md` |
| 13 精灵动画 | 精灵表裁切、dt 时间累加、循环片段与单步 | `chapters/005_Assets/001_Making_Assets/002_Graphics/004_Spritesheets.md` |
| 14 虚拟分辨率 | 离屏低分辨率缓冲、贴合/整数缩放与最近邻呈现 | `chapters/005_Assets/001_Making_Assets/002_Graphics/005_Virtual_Resolution.md` |
| 15 分层与排序 | 画家算法、图层顺序、脚点 Y 排序与远景降饱和 | `chapters/005_Assets/001_Making_Assets/002_Graphics/007_Layering.md` |
| 16 程序化生成 | 种子随机、元胞自动机洞穴、Flood Fill 连通区与孤立洞窟 | `chapters/006_Advanced_Topics/005_Procedural.md` |
| 17 分离轴 SAT | 旋转矩形、AABB 误报、边法线投影与分离轴 | `chapters/004_GameDev_Basics/002_CollisionDetection/007_SAT_RayCasting.md` |
| 18 连续碰撞 | 高速子弹的单步隧穿、扫掠 AABB 接触时间与接触点 | `chapters/004_GameDev_Basics/002_CollisionDetection/006_Issues.md` |
| 19 迷宫生成 | 同 seed 对比递归回溯与 Binary Tree、结构统计与 BFS 解路径 | `chapters/006_Advanced_Topics/004_Other_Algorithms.md` |
| 20 事件总线 | 发布金币/宝箱/敌人事件，开关 HUD、任务与成就订阅者 | `chapters/006_Advanced_Topics/001_Design_Patterns/004_Behavioural.md` |
| 21 性能诊断 | 调整负载、注入卡顿，对照平均 FPS、P50/P95 与超预算帧 | `chapters/007_Refining/004_Optimization_Profiling/002_Profiling.md` |
| 22 射线与视线 | 移动玩家躲到墙后，对比半径视野与半径 + 射线的判定 | `chapters/004_GameDev_Basics/002_CollisionDetection/007_SAT_RayCasting.md` |
| 23 瓦片地图与碰撞 | 瓦片平台移动与编辑，对比重叠瓦片查询与全图扫描 | `chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md` |
| 24 变换矩阵与逆变换 | 拖动卡片调整旋转、缩放与剪切，用逆矩阵做鼠标拾取 | `chapters/002_Basics/001_Maths/006_Transformation_Matrices.md` |
| 25 决策树与行为树 | 守卫在视野/噪音/距离之间切换，对比决策树路径与行为树优先级 | `chapters/006_Advanced_Topics/003_AI.md` |
| 26 受击反馈 | 尖刺接触的无敌帧、击退惯性衰减与天花板角落修正 | `chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md` |
| 27 存档与版本迁移 | 收集核心、记录检查点、保存到 localStorage；载入 v1/v2 示例观察迁移链与校验 | `chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/009_Savefiles.md`（原书该节目前为骨架，JSON 实现为本工作区扩展） |
| 28 暂停与场景流 | 房间切换、加载闸门、Esc 暂停与场景栈可视化 | `chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md` + `.../006_Gameplay_Flow.md` |

## 毕业作品

`#/game` 把前 28 章的系统装进一局十分钟的展馆潜行：带齐三件藏品后从东南出口离开，
避开三名守卫的视野。蹲伏缩短被发现距离，三枚硬币制造噪音，警戒值涨满即失败，
最好成绩写入 localStorage。它不是第 29 章，不进入章节顺序。

地图、规则、绘制与页面分层在 `src/game/`；换题材时先改 `layout.ts`，再改 `sim.ts`
的胜负条件，`render.ts` 只负责读状态画图。从这一局抽出的通用模块：

- `src/core/fixedStep.ts`：固定步长累加器
- `src/core/camera2d.ts`：死区跟随、世界边界与坐标互转
- `src/core/gridRay.ts`：DDA 瓦片射线
- `src/core/senses.ts`：扇形感知与视野多边形（与守卫判定同源）

## 非交互文献

| 编号 | 主题 | 原书出处 |
| --- | --- | --- |
| D1 | 游戏设计术语表 | `chapters/002_Basics/003_Game_Design_Dictionary.md` + `chapters/099_Appendices/095_Glossary.md` |
| D2 | 难度曲线 | `chapters/007_Refining/001_Balancing/002_Difficulty_Curves.md` |
| D3 | 感知公平 | `chapters/004_GameDev_Basics/005_Game_Design_Tips/009_Perceived_Fairness.md` |
| D4 | 加载画面与游戏流程 | `chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md` + `.../006_Gameplay_Flow.md` |
| D5 | 可访问性清单 | `chapters/007_Refining/002_Accessibility.md` |
| D6 | 测试与 QA | `chapters/007_Refining/003_Testing.md` |
| D7 | 何时不该优化 | `chapters/007_Refining/004_Optimization_Profiling/005_Non_Optimizations.md` |

文献以 Markdown 存放于 `docs/`，站点通过 `#/docs/<slug>` 渲染；正文只做阅读与检查清单，
不包含 Canvas 实验。

## 前端架构

- 路由：React Router 的 `HashRouter`，保留 `#/`、`#/ch/<slug>`、`#/docs/<slug>`、`#/game`、`#/reference` 这些 URL。
- 页面：`src/app/` 负责外壳与路由；`ChapterPage` 渲染页眉、`<chapter.Body />` 和上一章/下一章导航。
- 实验：每章的 `Body` 只描述内容；演示组件在 `useEffect` 中创建 Canvas 与动画循环，React 负责控件、读数与布局。
- 样式：仍是 `src/style.css` 的纸张、衬线标题与暖色高亮系统。

## 结构

```
study/
├── index.html
├── src/
│   ├── main.tsx             # createRoot + StrictMode 挂载
│   ├── app/
│   │   ├── App.tsx          # HashRouter、路由表、页面标题与滚动复位
│   │   ├── Sidebar.tsx      # 侧边栏导航（NavLink 高亮）
│   │   ├── HomePage.tsx     # 首页与 hero Canvas
│   │   ├── ChapterPage.tsx  # 章节正文 + 下一章导航
│   │   └── DocPage.tsx      # Markdown 文献、目录与页尾导航
│   ├── style.css            # 统一视觉系统与响应式布局
│   ├── core/
│   │   ├── vec2.ts          # 向量运算（纯函数，带单元测试）
│   │   ├── collision.ts     # AABB / 圆碰撞与分轴响应（纯函数，带单元测试）
│   │   ├── transform.ts     # 局部/世界变换与父子组合（纯函数，带单元测试）
│   │   ├── pathfinding.ts   # 网格 A*、启发式与路径重建（纯函数，带单元测试）
│   │   ├── arena.ts         # 第 08 章竞技场地图、出生点与核心位置（带单元测试）
│   │   ├── fsm.ts           # 通用有限状态机：状态、转移、enter/exit（带单元测试）
│   │   ├── guard.ts         # 第 09 章守卫 AI 状态机与视野检测（带单元测试）
│   │   ├── quadtree.ts      # 第 10 章四叉树宽阶段、候选对与节点统计（带单元测试）
│   │   ├── pool.ts          # 第 11 章通用对象池：预分配、借出、归还与统计（带单元测试）
│   │   ├── jump.ts          # 第 12 章 coyote time 与 jump buffer 计时器（带单元测试）
│   │   ├── animation.ts     # 第 13 章 dt 驱动的精灵表动画播放器（带单元测试）
│   │   ├── viewport.ts      # 第 14 章等比适配、整数缩放与黑边计算（带单元测试）
│   │   ├── depth.ts         # 第 15 章图层优先、脚点 Y 与稳定绘制排序（带单元测试）
│   │   ├── procedural.ts    # 第 16 章种子随机、洞穴平滑与 Flood Fill 连通区（带单元测试）
│   │   ├── sat.ts           # 第 17 章凸多边形、边法线投影与分离轴判定（带单元测试）
│   │   ├── swept.ts         # 第 18 章扫掠 AABB、slab 进入/离开时间与接触法线（带单元测试）
│   │   ├── maze.ts          # 第 19 章生成树迷宫、瓦片展开、结构统计与 BFS 解路径（带单元测试）
│   │   ├── events.ts        # 第 20 章带类型事件总线：on/once/off/emit 与错误隔离（带单元测试）
│   │   ├── frameStats.ts    # 第 21 章帧时间环形缓冲、P50/P95 与超预算统计（带单元测试）
│   │   ├── raycast.ts       # 第 22 章射线求交、最近命中与视线遮挡（带单元测试）
│   │   ├── tilemap.ts       # 第 23 章瓦片坐标换算、范围查询与分轴瓦片碰撞（带单元测试）
│   │   ├── matrix.ts        # 第 24 章 3×3 仿射矩阵、组合、应用、行列式与逆矩阵（带单元测试）
│   │   ├── aiTree.ts        # 第 25 章决策树、行为树组合节点、running 与 reset（带单元测试）
│   │   ├── hitFeedback.ts   # 第 26 章无敌帧计时器、指数阻尼与天花板角落修正（带单元测试）
│   │   ├── save.ts          # 第 27 章存档序列化、校验与版本迁移链（带单元测试）
│   │   ├── sceneFlow.ts     # 第 28 章场景栈 push/pop/replace 与加载闸门（带单元测试）
│   │   ├── fixedStep.ts     # 固定步长累加器（带单元测试）
│   │   ├── camera2d.ts      # 摄像机死区跟随与世界边界钳制（带单元测试）
│   │   ├── gridRay.ts       # DDA 瓦片射线与视线阻挡（带单元测试）
│   │   ├── senses.ts        # 扇形感知、视线判定与视野多边形（带单元测试）
│   │   ├── stage.ts         # Canvas 尺寸、DPR、ResizeObserver
│   │   ├── loop.ts          # requestAnimationFrame 主循环
│   │   ├── input.ts         # 键盘实时输入
│   │   └── draw.ts          # 箭头、虚线、网格、文字
│   ├── ui/
│   │   ├── kit.tsx          # React 控件：按钮、滑块、开关、分段选择与读数
│   │   ├── ChapterHead.tsx  # 章节页眉
│   │   ├── NextLink.tsx     # 章节末尾导航
│   │   ├── CodeBlock.tsx    # 可复制的代码卡片
│   │   └── QuizCard.tsx     # 检索练习测验
│   ├── docs/
│   │   ├── registry.ts      # 文献清单、顺序与元数据
│   │   └── types.ts         # DocEntry 接口
│   ├── chapters/
│   │   ├── index.ts         # 章节注册表
│   │   ├── types.ts         # Chapter 接口（含 React Body 组件）
│   │   ├── ch01-loop.tsx
│   │   ├── ch02-vectors.tsx
│   │   ├── ch03-collision.tsx
│   │   ├── ch04-camera.tsx
│   │   ├── ch05-response.tsx  # 平台跳跃与碰撞响应
│   │   ├── ch06-scene-tree.tsx # 编队与层级变换
│   │   ├── ch07-pathfinding.tsx # 网格画墙与 A* 搜索可视化
│   │   ├── ch08-prototype.tsx # 可通关的俯视竞技场原型
│   │   ├── ch09-fsm.tsx      # 巡逻/追击/搜索/返回的守卫状态机
│   │   ├── ch10-broad-phase.tsx # 四叉树宽阶段与暴力法对比
│   │   ├── ch11-object-pool.tsx # 对象池弹幕与新建/复用对比
│   │   ├── ch12-jump-forgiveness.tsx # 单向平台上的 coyote time 与落地缓冲
│   │   ├── ch13-sprite-animation.tsx # 精灵表裁切、循环片段与 dt 动画时钟
│   │   ├── ch14-virtual-resolution.tsx # 离屏缓冲、像素缩放与黑边
│   │   ├── ch15-layering.tsx # 图层顺序、脚点 Y 排序与前景遮挡
│   │   ├── ch16-procedural.tsx # 种子洞穴、主连通区与孤立洞窟
│   │   ├── ch17-sat.tsx      # 旋转矩形、AABB 误报与分离轴投影面板
│   │   ├── ch18-continuous-collision.tsx # 高速子弹单步隧穿与扫掠 AABB 对比
│   │   ├── ch19-maze.tsx     # 生成树迷宫、算法对比与 BFS 解路径
│   │   ├── ch20-events.tsx   # 发布者/订阅者事件总线与事件日志
│   │   ├── ch21-profiling.tsx # 帧时间分布、卡顿注入与预算线
│   │   ├── ch22-raycasting.tsx # 射线求最近命中、命中法线与视线遮挡
│   │   ├── ch23-tilemap.tsx  # 瓦片地图、候选格查询与平台碰撞
│   │   ├── ch24-matrices.tsx # 矩阵变换、退化检测与逆矩阵拾取
│   │   ├── ch25-behavior-tree.tsx # 守卫决策树/行为树、running 抢占与实时轨迹
│   │   ├── ch26-hit-feedback.tsx # 尖刺受击、无敌帧、击退惯性与角落修正
│   │   ├── ch27-save-load.tsx # 存档 JSON、v1/v2 迁移示例与坏存档校验
│   │   ├── ch28-scene-flow.tsx # 房间切换、加载闸门与暂停场景栈
│   │   └── reference.tsx    # 速查表
│   └── game/
│       ├── layout.ts        # 展馆地图、藏品、守卫路线与出口
│       ├── agents.ts        # 玩家移动、守卫 FSM 与 A* 巡逻/追捕
│       ├── sim.ts           # 警戒、拾取、硬币、抓捕与胜负规则
│       ├── render.ts        # 场景、视野、小地图与画布提示
│       ├── record.ts        # 最好成绩与 localStorage 读写
│       └── GamePage.tsx     # #/game 页面：HUD、键盘、暂停与结果弹层
├── docs/                    # 7 篇非交互文献的 Markdown 源文件
│   ├── glossary.md
│   ├── difficulty-curves.md
│   ├── perceived-fairness.md
│   ├── game-flow.md
│   ├── accessibility.md
│   ├── testing.md
│   └── non-optimizations.md
├── MISSION.md               # 学习目标
├── RESOURCES.md             # 可信资源与社区
├── NOTES.md                 # 教学偏好与观察
└── learning-records/        # 学习记录
```

## 命令

```bash
npm run dev      # 开发服务器
npm test         # Vitest 单元测试（向量、碰撞、分轴响应、变换、A*、竞技场地图、FSM、守卫 AI、四叉树、对象池、跳跃宽容、精灵动画、虚拟分辨率、分层排序、程序化生成、SAT、扫掠 AABB、迷宫生成、事件总线、帧时间统计、射线检测、瓦片地图、仿射矩阵、决策/行为树、受击反馈、存档迁移、场景栈、固定步长、摄像机、瓦片射线、扇形感知与游戏规则）
npm run build    # tsc --noEmit + vite build
npm run preview  # 预览生产构建
```

## 添加一章

1. 在 `src/chapters/` 新建 `ch<编号>-xxx.tsx`，导出符合 `Chapter` 接口的对象；`Body` 是一个 React 组件。
2. 在 `src/chapters/index.ts` 的 `chapters` 数组里注册；上一章的“下一章”由路由层按数组顺序自动生成，不需要手写链接。
3. 正文用 JSX；控件复用 `src/ui/kit.tsx`，代码块用 `CodeBlock`，测验用 `QuizCard`。
4. Canvas 与模拟逻辑放进 `useEffect`，cleanup 必须停止 `startLoop`、调用 `stage.destroy()` 并移除监听。
5. 优先复用 `src/core/`；新的可复用组件放进 `src/ui/`。
6. 如果加入新的纯数学函数，同时补 `*.test.ts`。

## 添加一篇文献

1. 在 `docs/` 新建 `<slug>.md`，正文用中文，标注原书小节与可勾选检查表。
2. 在 `src/docs/registry.ts` 里用 `?raw` 导入并登记 `slug`、编号、标题、阅读时长与出处。
3. 顺序即阅读顺序，侧边栏、首页与页尾上一篇/下一篇都从注册表生成。
4. 文献页由 `marked` 渲染为 HTML；不新增交互、不需要 `mount` 与清理函数。

## 设计约定

- 调用 `createStage` 获得逻辑坐标（CSS 像素），不要手动处理 DPR。
- 章节的 `mount` 必须返回清理函数：停止循环、销毁舞台、移除全局监听。
- 每帧先清屏，再按画家算法绘制。
- 所有运动乘以 `dt`，并给 `dt` 封顶。
- 教学页面以桌面浏览器为目标，不要求手机/触屏适配；新增章节无需移动端断点或手机验收。
- 可复用规则保持纯函数：`src/game/sim.ts` 不碰 DOM，`render.ts` 只读状态画图。

## 许可与署名

本工作区基于 [2D Game Development: From Zero to Hero](https://github.com/2DGD-F0TH/2DGD_F0TH) 构建。原书 © 2019–2026, The "2D Game Development: From Zero to Hero contributors"，采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可。完整许可证见同目录的 `LICENSE`。

请保留署名、非商业使用，并以相同方式共享。
