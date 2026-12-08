# 加载画面与游戏流程：玩家如何进入、离开与重玩一个世界

> 原书章节：`chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md`、`chapters/004_GameDev_Basics/005_Game_Design_Tips/006_Gameplay_Flow.md`

这两章讨论的是同一件事的两面：**玩家与游戏世界之间的边界**。

- 加载画面决定玩家「怎么进来」；
- 游戏流程决定玩家「怎么走完、怎么再走一遍」。

它们都不需要 Canvas 交互，但会直接改变你对暂停、菜单和场景切换的设计。第 28 章把其中一部分做成了可操作的实验。

## 一、加载画面也是设计对象

原书的开篇论点：*Loading screens can be subject to design too and deciding what to put in them can really enhance the player experience with your product.*

它先给了一个「最贫瘠的加载界面」下界——至少要有两样东西：

1. 一个**动画**（animation）：让加载界面不那么无聊，也向玩家保证游戏没有卡死。
2. 某种**进度指示**（progress indicator）：告诉玩家还要多久。

### 还能放什么：五类内容

| 类型 | 原文做法 | 例子 / 注意事项 |
| --- | --- | --- |
| Story | 剧情向游戏放提醒、简报或几句剧情说明 | *DOOM (2016)* |
| World Building | 非线性叙事时讲世界设定、主要 NPC 的喜好与习惯 | 适合玩家愿意读字的世界 |
| Tips | 最常见做法，要求短且有用 | 反面例子：「press F to kill your enemy silently」——这是基础操作，不该占位 |
| Minigames | 加载可能很久时让玩家玩小游戏，可带奖励 | *Okami*（PS2 / PC）用两个 minigame 赚 demon fangs |
| Status-related sentences | 兼具「填充」与「隐藏 debug 功能」 | 见下 |

**Status-related sentences** 分两类：

- **Actual loading information**：显示「loading backgrounds」「loading sound data」之类的真实加载项。既填充时间，又能在卡死时给玩家线索。
- **Funny phrases**：用搞笑短语替代真实信息，例子是 *Space Quest* 的「inserting buckazoids」。如果把这些短语**绑定到真实加载检查点**，它就成了一个小型 debug helper——玩家看到哪句停住，你就知道卡在哪一步。

这是一个很实用的反转：**装饰性文字可以同时是诊断工具**。

### 什么时候必须让玩家自己按键退出

加载完成后有两种策略：自动淡入下一场景，或者显示「Press any key to continue」让玩家自己确认。原书给了一个收敛的判定标准：**目标区域是否安全**。

满足下面任意一条，就应该用按键确认：

1. **要加载进入的区域可能不安全。** 否则玩家去倒杯水回来，发现角色已经被敌人打死，会觉得不公平。
2. **加载界面上有文字。** tip、world building 或 story 正在被阅读，强行撤走会激怒玩家。

这两条都指向同一个原则：**不要在玩家没准备好时夺走控制权**。

## 二、动态加载：让加载画面消失

原书把 **dynamic loading** 称为通常用于 3D、但 2D 也可用的做法。核心难题是：卸载已经访问过的地图块时，不要惊动玩家。

要避免两个现象：

- **Popping**：玩家看到物件在眼前凭空出现或消失。
- **Slowdowns**：掉帧或变慢会被立刻察觉，而且显得优化很差。

### 三类手段

**1.「屏幕之外不存在」**

如果一屏能容纳不止一个房间，那么屏幕外的内容就是 garbage collection 的候选。注意：「屏幕外」是相对于摄像机视口，不是相对于世界坐标。

**2. 利用视角预判下一个房间**

配合 doors 与 **cone of vision**（视野锥），卸载仍处于屏幕空间内的房间。做法是用门「切割」视野：卸载那间「门若打开就会看到」的较远房间。

**3. Points of no return**

不可返回的房间会强制出近乎线性的路径，从而让你能安全卸载身后的一切。原书警告不要用太多——玩家不喜欢看到可能性被切断。

### 一个便宜的技巧

原文的 tip：**电梯很适合做动态加载房间**。换层时看不到外面是合理的，电梯动画可以「掩盖」加载操作。任何「视野被合理遮挡」的过场，都可以承担同样的职责。

## 三、七种玩法流程

原书用「定义 + 示意图 + 优缺点表格」罗列了七种结构。下面把表格压成一张对照表：

| 类型 | 结构 | 优点 | 缺点 |
| --- | --- | --- | --- |
| Linear | 所有剧情事件依次发生，没有偏离 | 简单、测试便宜；可用传统叙事工具 | 没有重玩价值；玩法可能不够 interactive |
| Branching | 玩家决定直接影响故事走向，可多结局 | 原文表格写「Simple to implement」 | 正文说 harder and costly to test；管理不当会 get out of hand |
| Parallel | 分支彼此平行，但汇入 mandatory events | 玩法多样，故事基本线性 | 从故事角度看重玩价值受损；做不好会让玩家觉得「on rails」 |
| Threaded | 多个开头/中段/结尾，通常靠不同角色实现 | 多条故事交织，能拼出 bigger picture | 要测所有路径与交叉点，成本高、难管理 |
| Episodic | 小 episode 带多个 entry / exit points | 互动性强 | 倾向「force」玩家重玩；测试与管理难且贵 |
| Looping | 反复从头到尾通关，推进一个 bigger story | roguelike 的典型结构 | 每个 run 必须让世界变化，否则玩家弃游 |
| 混搭 | 线性主线 + 大量 side quests | 提供调剂与重玩价值 | 依赖玩家会错过部分支线 |

关于 Branching，原书正文与表格确实存在一处不一致：正文说「更难、更贵」，表格优点却写「Simple to implement」。读的时候要意识到这是原文自身的矛盾，不要把它当成一条可靠结论。

### Looping 的关键要求

原书对循环玩法只有一句最重要的要求：**世界必须在每一次 run 之间发生变化**。增加新武器、新道具、新收集品，或解锁新剧情段落、新关卡、新角色，让每个 run 有独特感。如果所有 run 都 feel the same，玩家会弃游。

### 软重置（Soft-reset mechanics）

软重置是循环玩法的一个变体：从头开始整个游戏，但保留前几轮带来的优势。原文列了三类收益：

- 主角获得更高的 experience gain；
- 开局带一个「box of tools」，例如上一轮才解锁的武器；
- 主角开局 attack 更高。

玩家可能靠重置让整局通关更快。软重置因此增加了一种决策与权力：玩家可以「投资时间」（代价是回到此前进度所花的时间），换取长期更高收益。

原文给出的两组数值示例：

- 第一级：失去武器与等级，换 **2% attack bonus**；
- 第二级：失去金钱、武器、等级及「something else」，换 **10% higher experience gain**。

并且提醒：软重置可以叠加的数量没有真实上限，但每次都应该有合适的 reward 与不同的 reset harshness。最后一句是 *Balance is the key.*。

给软重置在剧情里找一个理由（原文称为 bonus points），会让它从「系统漏洞」变成「世界观的一部分」。

## 四、把这条边界画进代码

如果你正在做一个带暂停菜单的原型，这两章可以转成三个具体问题：

1. **暂停时，世界应该继续运行吗？** 大多数动作游戏选择冻结 update，但保留渲染与 UI。
2. **切换场景时，玩家需要确认吗？** 用「区域是否安全」与「是否有文字」两条判定。
3. **重开一局时，哪些状态应该保留？** 这就是软重置的 reward / harshness 取舍。

第 28 章会把这三条做成一个可操作的场景流实验。

## 五、带走这张检查表

- [ ] 加载界面至少有动画与进度指示。
- [ ] 选择的加载内容（story / world building / tips / minigames / status）与游戏类型匹配。
- [ ] 搞笑短语绑定了真实加载检查点，能当 debug helper 用。
- [ ] 目标区域不安全或屏幕上有文字时，用「按键继续」而不是自动切走。
- [ ] 动态加载避免了 popping 与 slowdowns。
- [ ] 卸载区域用「屏幕外不存在」、门 + 视野锥、points of no return 或电梯遮掩。
- [ ] 选定的流程类型能说清重玩价值来自哪里。
- [ ] 循环玩法的每个 run 都有世界变化。
- [ ] 软重置的 reward 与 reset harshness 有明确配对，并给了一个剧情理由。

## 原文与延伸

- 原书：[Loading Screens](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/main/chapters/004_GameDev_Basics/005_Game_Design_Tips/005_Loading_Screens.md)
- 原书：[Designing the story and gameplay flow](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/main/chapters/004_GameDev_Basics/005_Game_Design_Tips/006_Gameplay_Flow.md)
- 相关章节：[第 27 章 存档与版本迁移](#/ch/save-load)、[第 28 章 暂停与场景流](#/ch/scene-flow)
- 相关文献：[难度曲线](#/docs/difficulty-curves)
