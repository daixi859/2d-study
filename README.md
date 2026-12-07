# 2DGD Study Lab

一个基于 Vite + TypeScript + Canvas 的交互式学习工作区，把《2D Game Development: From Zero to Hero》中的核心概念做成可以玩的实验。

> 这是独立的学习工作区，不是原书的官方版本。章节内容基于原书重新组织，演示代码为本工作区原创。

## 快速开始

```bash
cd study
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
│       └── reference.ts     # 速查表
├── MISSION.md               # 学习目标
├── RESOURCES.md             # 可信资源与社区
├── NOTES.md                 # 教学偏好与观察
└── learning-records/        # 学习记录
```

## 命令

```bash
npm run dev      # 开发服务器
npm test         # Vitest 单元测试（向量、碰撞、分轴响应、变换与 A*）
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
