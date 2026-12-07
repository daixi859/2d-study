# 2D 游戏开发与 Canvas 学习资源

## 知识

- [电子书：2D Game Development: From Zero to Hero](https://therealpenaz91.itch.io/2dgd-f0th)
  本工作区的知识主干。适用于：游戏循环、向量、碰撞检测、摄像机、设计模式等几乎全部主题。
  仓库内对应路径：`chapters/`。
- [原书章节：The Game Loop](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/001_GameLoop.md)
  输入-更新-绘制、固定/可变/半固定步长、清屏与画家算法。适用于：第 01 章及所有定时逻辑。
- [原书章节：Vectors](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/002_Basics/001_Maths/002_Vectors.md)
  加法、缩放、长度、归一化、限长与点积。适用于：第 02 章与一切运动代码。
- [原书章节：AABB Collision](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/002_Narrow_Phase/005_AABB.md)
  窄相位 AABB 检测与四个不等式。适用于：第 03 章。
- [原书章节：Collision Issues](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/006_Issues.md)
  bullet-through-paper 隧穿现象与碰撞检测的成本提醒。适用于：第 18 章连续碰撞；扫掠 AABB 的 slab 推导是本工作区的实验扩展。
- [原书章节：Broad Phase](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/003_Broad_Phase.md)
  暴力法、四叉树、AABB 树与碰撞分组。适用于：第 10 章与对象数量增长后的碰撞优化。
- [原书章节：SAT and Ray Casting](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/007_SAT_RayCasting.md)
  分离轴定理：用边法线把凸多边形投影到一维，寻找能分开两者的轴；文件后段还有射线检测的讨论。适用于：第 17 章旋转矩形的 SAT。
- [原书章节：Optimizing Your Game](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/004_Optimization_Profiling/003_Optimizing.md)
  资源池、绘制批处理、离屏对象与内存泄漏。适用于：第 11 章对象池，以及性能优化前的权衡。
- [原书章节：Profiling](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/004_Optimization_Profiling/002_Profiling.md)
  Profiling 检查表、VSync 与 CPU/GPU/内存的排查顺序。适用于：第 21 章性能诊断；P50/P95 与环形缓冲是本工作区的实验扩展。
- [Wikipedia：Percentile](https://en.wikipedia.org/wiki/Percentile)
  百分位定义与最近秩（nearest-rank）计算方式。适用于：第 21 章 P50/P95；本实验取“至少 p% 样本不超过”的值，不做线性插值。
- [原书章节：2D Platformers](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/003_2D_Platformers.md)
  平台跳跃的物理、单向平台、跳跃手感与输入时机。适用于：第 12 章 coyote time 与 jump buffer。
- [原书章节：Sprite Sheets](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/005_Assets/001_Making_Assets/002_Graphics/004_Spritesheets.md)
  把精灵与动画帧打包进一张图，用源矩形裁切，并注意压缩与 mipmap 的串色问题。适用于：第 13 章精灵表动画。
- [原书章节：Virtual Resolution](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/005_Assets/001_Making_Assets/002_Graphics/005_Virtual_Resolution.md)
  在固定低分辨率的虚拟表面上渲染整帧，再缩放呈现到窗口；讨论像素画与过滤的取舍。适用于：第 14 章虚拟分辨率。
- [原书章节：Layering](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/005_Assets/001_Making_Assets/002_Graphics/007_Layering.md)
  用细节、饱和度、运动与对比区分前后景，让背景不抢走玩法注意力。适用于：第 15 章分层与脚点排序。
- [原书章节：Procedural Content Generation](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/005_Procedural.md)
  程序化与随机生成的差异、seed 可复现性、优缺点，以及“可能生成不可玩世界”的风险。适用于：第 16 章程序化洞穴与连通性验证。
- [原书章节：Other Algorithms](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/004_Other_Algorithms.md)
  迷宫生成等图与网格算法，包括递归回溯与 Binary Tree 生成树思路。适用于：第 19 章迷宫生成与 BFS 解路径。
- [原书章节：Behavioural Patterns](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/001_Design_Patterns/004_Behavioural.md)
  观察者（Observer）等行为型设计模式，讨论发布/订阅与对象间解耦。适用于：第 20 章事件总线。
- [MDN：imageSmoothingEnabled](https://developer.mozilla.org/zh-CN/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled)
  Canvas 缩放图像时是否插值。适用于：第 14 章最近邻与平滑缩放的对比。
- [原书章节：Cameras](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/004_Camera.md)
  屏幕空间/游戏空间、跟随相机、摄像机陷阱（camera trap）。适用于：第 04 章。
- [MDN：Canvas API](https://developer.mozilla.org/zh-CN/docs/Web/API/Canvas_API)
  权威的浏览器 API 参考。适用于：上下文、变换、路径、DPR 与事件处理。
- [MDN：requestAnimationFrame](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/requestAnimationFrame)
  帧回调的时间戳语义与节流行为。适用于：主循环与性能排查。
- [文章：Game Loop（Game Programming Patterns）](https://gameprogrammingpatterns.com/game-loop.html)
  Robert Nystrom 对固定/可变步长与“死亡螺旋”的经典解释。适用于：第 01 章复盘。
- [书：The Nature of Code — Vectors](https://natureofcode.com/vectors/)
  Daniel Shiffman 用可视化方式讲向量与运动。适用于：第 02 章补充直觉。

## 智慧（社区）

- [GitHub：2DGD-F0TH/2DGD_F0TH Issues](https://github.com/2DGD-F0TH/2DGD_F0TH/issues)
  原书作者与贡献者会处理勘误与内容建议。适用于：发现书中公式或代码问题时求证。
- [r/gamedev](https://www.reddit.com/r/gamedev/)
  规模较大的综合社区，适合搜索“为什么角色会穿墙”等具体问题；注意筛选营销内容。
- 本地：把 `study/` 里的实验改一改，做成自己的小原型，再请 AI 老师做代码评审。
  适用于：在没有现成社区时获得即时反馈。

## 缺口

- 还没有找到与本书章节一一对应的中文视频课程；目前以原书 + MDN 为主。
- 用户尚未选择长期社区，暂不主动推荐需要注册或付费的论坛。
