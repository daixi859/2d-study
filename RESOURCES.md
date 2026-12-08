# 2D 游戏开发与 Canvas 学习资源

## 知识

- [电子书：2D Game Development: From Zero to Hero](https://therealpenaz91.itch.io/2dgd-f0th)
  本工作区的知识主干。适用于：游戏循环、向量、碰撞检测、摄像机、设计模式等几乎全部主题。
  仓库内对应路径：`chapters/`。
- [原书章节：The Game Loop](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/001_GameLoop.md)
  输入-更新-绘制、固定/可变/半固定步长、清屏与画家算法。适用于：第 01 章及所有定时逻辑。
- [原书章节：Vectors](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/002_Basics/001_Maths/002_Vectors.md)
  加法、缩放、长度、归一化、限长与点积。适用于：第 02 章与一切运动代码。
- [原书章节：Transformation Matrices](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/002_Basics/001_Maths/006_Transformation_Matrices.md)
  拉伸/缩放、旋转、剪切与绕任意点旋转的 2×2 矩阵；y 轴向上时的旋转方向约定。适用于：第 24 章；3×3 齐次坐标与逆矩阵是本工作区为 Canvas 补充的扩展。
- [Wikipedia：Transformation matrix](https://en.wikipedia.org/wiki/Transformation_matrix)
  线性变换与仿射变换的矩阵表示、齐次坐标与组合顺序。适用于：第 24 章把平移纳入 3×3 矩阵。
- [Wikipedia：Invertible matrix](https://en.wikipedia.org/wiki/Invertible_matrix)
  行列式、可逆条件与逆矩阵公式。适用于：第 24 章的 M⁻¹ 与行列式为 0 的退化判断。
- [原书章节：AABB Collision](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/002_Narrow_Phase/005_AABB.md)
  窄相位 AABB 检测与四个不等式。适用于：第 03 章。
- [原书章节：Other Collision Detection Methods](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/002_CollisionDetection/004_Other_Detection.md)
  像素 → 瓦片坐标换算、只检查脚底点的瓦片碰撞，以及格子移动的 Tile + Offset 方法。适用于：第 23 章。
- [原书章节：Tilemaps](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md)
  矩形、六边形与等距瓦片地图；用 tileset + 编号表示大地图，并给瓦片附加 solid 等属性。适用于：第 23 章。
- [原书章节：General Purpose Mechanics](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/002_General_Purpose.md)
  I-Frames 用计时器把持续接触伤害切成有间隔的单次结算；Simulating Inertia 用反向加速度逐帧吃掉速度；Corner correction 在上升撞到天花板边缘时把角色横向推入缺口。原书附有 `iframes.js`、`inertia.js`、`corner_correction.js` 三个 JS 示例。适用于：第 26 章受击反馈。
- [Wikipedia：Exponential decay](https://en.wikipedia.org/wiki/Exponential_decay)
  连续时间衰减 `N(t) = N₀ · e^(−λt)`；本工作区把它离散步进为 `v ← v · e^(−k·dt)`，让击退冲量的衰减与帧率无关。适用于：第 26 章的击退阻尼，是原书逐帧加速度 inertia 示例的实验扩展。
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
- [原书章节：AI](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/003_AI.md)
  决策树、行为树与状态机的适用场景；Decision Trees / Behaviour Trees 小节。适用于：第 25 章。原书该节仍有 TODO 占位，selector/sequence/running/reset 的完整语义按经典行为树定义实现。
- [Wikipedia：Behavior tree (artificial intelligence, robotics and control)](https://en.wikipedia.org/wiki/Behavior_tree_(artificial_intelligence,_robotics_and_control))
  行为树的组合节点、tick 状态、running 与优先级。适用于：第 25 章 `selector` / `sequence` / `running` 的语义。
- [Wikipedia：Decision tree](https://en.wikipedia.org/wiki/Decision_tree)
  决策树的根到叶求值方式与可解释性。适用于：第 25 章的 yes/no 问题链。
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
- [原书章节：Savefiles](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/006_Advanced_Topics/006_Developing_Game_Mechanics/009_Savefiles.md)
  序列化、反序列化、存档技巧与“给存档加版本号”。原书该节目前只有小节骨架，唯一明确的设计意图是“加版本号是迁移的第一步，避免更改结构时冲击玩家”。适用于：第 27 章；JSON 格式、迁移链与字段校验为本工作区扩展。
- [MDN：JSON](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Global_Objects/JSON)
  `JSON.parse` 与 `JSON.stringify` 的语义、循环引用与解析错误。适用于：第 27 章的序列化与反序列化。
- [MDN：Window.localStorage](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/localStorage)
  键值存储的生命周期、字符串限制与隐私模式下的异常。适用于：第 27 章保存到本地与读取失败处理。
- [MDN：visibilitychange 事件](https://developer.mozilla.org/zh-CN/docs/Web/API/Document/visibilitychange_event)
  页面隐藏/可见的时机。适用于：第 27 章讨论“什么时候写盘”，以及第 21 章的后台暂停现象。
- [原书章节：Loading Screens](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md)
  加载界面的最小配置、五类可选内容、何时必须让玩家按键，以及动态加载的 popping / slowdowns 规避。适用于：第 28 章的加载闸门与文献 D4。
- [原书章节：Designing the story and gameplay flow](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/005_Game_Design_Tips/006_Gameplay_Flow.md)
  线性、分支、并行、线索、章节、循环与软重置。适用于：第 28 章的场景结构讨论与文献 D4。
- [原书章节：Difficulty Curves](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/001_Balancing/002_Difficulty_Curves.md)
  水平、线性、对数、指数、波浪、区间、锯齿与五种不该做的设计。适用于：文献 D2。
- [原书章节：Perceived Fairness](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/004_GameDev_Basics/005_Game_Design_Tips/009_Perceived_Fairness.md)
  为什么不需要像素级精确碰撞，以及被遮挡的危险如何保持可见。适用于：文献 D3、第 03 / 17 / 26 章。
- [原书章节：Accessibility](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/002_Accessibility.md)
  UI 缩放、字幕、改键、阅读障碍、减少运动、色觉与辅助操作等十四项功能。适用于：文献 D5。
- [原书章节：Testing](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/003_Testing.md)
  测试时机、mock、单元/集成/回归测试与四阶段 playtesting。适用于：文献 D6、本工作区的 Vitest 结构。
- [原书章节：Non-Optimizations](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/007_Refining/004_Optimization_Profiling/005_Non_Optimizations.md)
  IF/Switch、盲目池化、LERP/Tween 与平台差异等“看起来像优化”的反模式。适用于：文献 D7、第 11 / 21 章。
- [原书章节：A Game Design Dictionary](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/002_Basics/003_Game_Design_Dictionary.md)
  平台、输入设备、游戏类型与涌现式玩法。适用于：文献 D1。
- [原书附录：Glossary](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/master/chapters/099_Appendices/095_Glossary.md)
  按字母排列的 37 条编程与游戏术语。适用于：文献 D1 的编程、内存与并发部分。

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
