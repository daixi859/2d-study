# 2DGD Study Lab

一个基于 Vite + TypeScript + Canvas 的交互式学习工作区，把《2D Game Development: From Zero to Hero》中的核心概念做成可以玩的实验。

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

## 结构

```
study/
├── index.html
├── src/
│   ├── main.ts              # 导航 + 路由启动
│   ├── router.ts            # 极小 hash 路由，负责章节挂载与清理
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
│   │   ├── stage.ts         # Canvas 尺寸、DPR、ResizeObserver
│   │   ├── loop.ts          # requestAnimationFrame 主循环
│   │   ├── input.ts         # 键盘实时输入
│   │   └── draw.ts          # 箭头、虚线、网格、文字
│   ├── ui/
│   │   ├── dom.ts           # DOM 构造器、滑块、开关、分段选择器
│   │   ├── chapter.ts       # 章节页眉、下一章导航
│   │   ├── code.ts          # 可复制的代码卡片
│   │   └── quiz.ts          # 检索练习测验
│   └── chapters/
│       ├── index.ts         # 章节注册表
│       ├── home.ts          # 首页与实时 Canvas
│       ├── ch01-loop.ts
│       ├── ch02-vectors.ts
│       ├── ch03-collision.ts
│       ├── ch04-camera.ts
│       ├── ch05-response.ts  # 平台跳跃与碰撞响应
│       ├── ch06-scene-tree.ts # 编队与层级变换
│       ├── ch07-pathfinding.ts # 网格画墙与 A* 搜索可视化
│       ├── ch08-prototype.ts # 可通关的俯视竞技场原型
│       ├── ch09-fsm.ts      # 巡逻/追击/搜索/返回的守卫状态机
│       ├── ch10-broad-phase.ts # 四叉树宽阶段与暴力法对比
│       ├── ch11-object-pool.ts # 对象池弹幕与新建/复用对比
│       ├── ch12-jump-forgiveness.ts # 单向平台上的 coyote time 与落地缓冲
│       ├── ch13-sprite-animation.ts # 精灵表裁切、循环片段与 dt 动画时钟
│       ├── ch14-virtual-resolution.ts # 离屏缓冲、像素缩放与黑边
│       ├── ch15-layering.ts # 图层顺序、脚点 Y 排序与前景遮挡
│       ├── ch16-procedural.ts # 种子洞穴、主连通区与孤立洞窟
│       ├── ch17-sat.ts      # 旋转矩形、AABB 误报与分离轴投影面板
│       ├── ch18-continuous-collision.ts # 高速子弹单步隧穿与扫掠 AABB 对比
│       ├── ch19-maze.ts     # 生成树迷宫、算法对比与 BFS 解路径
│       ├── ch20-events.ts   # 发布者/订阅者事件总线与事件日志
│       ├── ch21-profiling.ts # 帧时间分布、卡顿注入与预算线
│       └── reference.ts     # 速查表
├── MISSION.md               # 学习目标
├── RESOURCES.md             # 可信资源与社区
├── NOTES.md                 # 教学偏好与观察
└── learning-records/        # 学习记录
```

## 命令

```bash
npm run dev      # 开发服务器
npm test         # Vitest 单元测试（向量、碰撞、分轴响应、变换、A*、竞技场地图、FSM、守卫 AI、四叉树、对象池、跳跃宽容、精灵动画、虚拟分辨率、分层排序、程序化生成、SAT、扫掠 AABB、迷宫生成、事件总线与帧时间统计）
npm run build    # tsc --noEmit + vite build
npm run preview  # 预览生产构建
```

## 添加一章

1. 在 `src/chapters/` 新建 `ch<编号>-xxx.ts`，导出符合 `Chapter` 接口的对象。
2. 在 `src/chapters/index.ts` 的 `chapters` 数组里注册。
3. 把上一章的 `renderNextLink(...)` 指向新章节，新章节末尾指向速查表。
4. 优先复用 `src/core/` 与 `src/ui/`；新的可复用组件放进对应目录。
5. 如果加入新的纯数学函数，同时补 `*.test.ts`。

## 设计约定

- 调用 `createStage` 获得逻辑坐标（CSS 像素），不要手动处理 DPR。
- 章节的 `mount` 必须返回清理函数：停止循环、销毁舞台、移除全局监听。
- 每帧先清屏，再按画家算法绘制。
- 所有运动乘以 `dt`，并给 `dt` 封顶。
- 教学页面以桌面浏览器为目标，不要求手机/触屏适配；新增章节无需移动端断点或手机验收。

## 许可与署名

本工作区基于 [2D Game Development: From Zero to Hero](https://github.com/2DGD-F0TH/2DGD_F0TH) 构建。原书 © 2019–2026, The "2D Game Development: From Zero to Hero contributors"，采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可。完整许可证见同目录的 `LICENSE`。

请保留署名、非商业使用，并以相同方式共享。
