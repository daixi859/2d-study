# 测试与 QA：先由你抓住 bug，否则玩家会替你抓

> 原书章节：`chapters/007_Refining/003_Testing.md`

原书用一句无名氏的话开篇：

> The bitterness of poor quality remains long after the sweetness of meeting the schedule has been forgotten.

低劣品质带来的苦涩，会在按时交付带来的甜蜜被遗忘之后，长久地留存下来。

这决定了整章的基调：测试不是可选项，而是质量的最后一道防线。原文说得很直白：**抓 bug 的人应该是你，否则玩家会替你做这件事——而且场面不会好看。**

## 一、什么时候测

原书把「测试时机」拆成四种态度：

### 1. 把测试当「事后补充」（反模式）

把测试放到最后，或者放得太晚。问题在于代码这时已经高度互联，组件很难——甚至不可能——被单独分离出来测试。

原文明确否定这种做法。

### 2. 测试驱动开发（TDD）

先写测试，再写让测试通过的代码，让测试「驱动」解决方案。

原文随即给了一个很诚实的批评：人们最终可能变成「解决测试」，而不是「解决问题」。这会带来两个后果：采用次优方案，以及漏掉 edge cases。

### 3.「为测试而设计」（Design to test）

这是原文推荐的折中：在设计时就考虑可测试性。

- 函数尽量 self-contained；
- 耦合尽可能弱；
- 元素容易 mock。

这种设计会在长期带来回报。

### 4. 你不可能测完所有东西

原文承认测试很难，交付压力下更难。适度的 hacking 不总是坏事——有时 cut corners 能让游戏上市。但底层要保留扎实、已测试的基础。

这一条很重要，它防止你把「测试」变成另一种完美主义拖延。

## 二、Mock：把依赖换成傀儡

Mock 是在测试中就地替换对象或函数的「傀儡」。它没有真实逻辑，只返回预设结果或预设的极简行为。

用途是 **detach** 相互依赖的对象：这样测试结果不会被依赖对象自身的 bug 或性能拖累。原文用 puppets 来比喻它们。

一个判断标准：如果一个测试失败，你无法确定是「被测代码错了」还是「依赖错了」，那这个测试就缺少 mock。

## 三、自动测试与手动测试

| 类型 | 怎么跑 | 适合回答的问题 |
| --- | --- | --- |
| Automated Testing | 在新代码 push 到仓库时，或按需运行 | 这个函数/系统在给定输入下，输出是否仍然正确？ |
| Manual Testing | 又叫 play testing，按阶段组织真人试玩 | 这个游戏「手感」如何？玩家会不会卡住、困惑、失去兴趣？ |

自动测试用一组 **test suite** 检验游戏元素，内部靠 **assert** 断言；断言为 false 时，许多语言会直接抛错。

原文对自动测试提了三项要求：

1. 测试本身要尽可能简单，避免测试自己带 bug；
2. 要写充分注释；
3. 被测试的组件变化时，相关测试必须同步修改，否则测试会失败。

自动测试的投入会在长期降低维护成本、减少手工测试，并降低质量事故的发生频率。

## 四、按粒度分：单元、集成、回归

### 单元测试（Unit Testing）

测系统中最小的组件，通常是单个函数。每个 unit 必须通过 mocking 与所有依赖隔离，否则结果会受依赖的性能与正确性影响。

原文列举的各语言框架（保留原样）：

- Python: Unittest（标准库）
- JavaScript: unit.js
- C++: Boost Testing Library
- Java: JUnit
- Lua: luaunit

本工作区用的是 Vitest，原因不是原文推荐，而是它与 Vite + TypeScript 的构建链一致；原文这一节的重点是「为每个 unit 隔离依赖」，不是某个具体框架。

### 集成测试（Integration Testing）

把不同 units 组合起来，检验它们作为群体的行为。原文列了四种方法：

| 方法 | 做法 | 注意 |
| --- | --- | --- |
| Big bang | 先把多数 unit 组合成较完整系统，再整体测试 | 结果记录不准确时，可能导致 explosion of complexity |
| Bottom-up | 从最低层组件开始，逐层向上测到顶层 | 适合底层稳定的项目 |
| Top-down | 先测集成模块，再向低层分支，直到层级底部 | 适合先验证主流程 |
| Sandwich | Bottom-Up 与 Top-Down 的组合 | 两头同时推进 |

### 回归测试（Regression Testing）

目标不是「由具体到一般」，而是防止软件退回旧 bug。做法：每修一个严重 bug，就补一个回归测试，检查该 bug 是否复现。原文也叫它 non regression testing。

bug 与回归测试会不断累积，所以通常需要自动化：用 continuous integration and delivery，在每次 push 或固定间隔执行。

## 五、Playtesting：四类真人测试

自动化测试无法评估「手感」。原文因此给出了一套逐阶段扩大的 play testing 策略：

| 阶段 | 参与者 | 关键要求 |
| --- | --- | --- |
| In-House Testing | 内部专职测试团队 | 强报告能力；产品内置快速 bug/issue 报告工具；日志设为 `DEBUG` 级；与测试团队紧密协作 |
| Closed Beta | 挑选的玩家群体 | 在 in-house 之后，通常用于 multiplayer 游戏；玩家报告每个 issue 与 bug；游戏内直接报告，并可为 ticket 附详细 log |
| Open Beta | 玩家人数无硬性上限 | 在 closed beta 之后；具备 closed beta 的全部特性，并可能有更高稳定性；用于测试网络系统在高负载下的鲁棒性 |
| A/B Testing | 随机分组的用户 | 不测「solidity」，测「enjoyability」；同一功能的两个版本通常只改一个变量；版本叫 variant |

A/B 测试的用途不只是「哪个版本更好」，还可以制定 **segmented strategy**。原文的例子是 simplified control scheme 与 full control scheme 两种控制方案，按人群分流。

## 六、把这个工作区当作例子

本仓库的测试结构正好对应这一章：

- `src/core/*.test.ts` 是单元测试：向量、碰撞、寻路、矩阵等都是纯函数，不依赖 DOM，可以单独断言。
- 章节的浏览器验收是手动 play testing：检查交互是否产生预期变化、console 是否报错。
- 每次修 bug，都应在对应的 `*.test.ts` 里补一条能复现它的用例——这就是回归测试。

一个具体的习惯：**先写一个会失败的测试，再修代码。** 这样你才能确认测试真的覆盖了那个 bug，而不是碰巧通过。

## 七、带走这张检查表

- [ ] 测试没有留到开发末期才补。
- [ ] 核心函数是 self-contained、低耦合、容易 mock 的。
- [ ] 我知道自己在用 TDD 还是 design-to-test，并警惕「只解决测试」。
- [ ] 每个 unit 测试都隔离了依赖。
- [ ] 测试本身足够简单，并有注释。
- [ ] 组件变更时同步更新了测试。
- [ ] 每修一个严重 bug，都补了回归测试。
- [ ] 自动化测试在 push 或固定间隔执行。
- [ ] 有内部试玩、封闭测试或至少一次真人 play testing 的计划。
- [ ] 需要比较体验时，用 A/B 测试并且只改一个变量。

## 原文与延伸

- 原书：[Testing your game](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/main/chapters/007_Refining/003_Testing.md)
- 相关文献：[可访问性清单](#/docs/accessibility)、[何时不该优化](#/docs/non-optimizations)
- 相关章节：[第 21 章 性能诊断](#/ch/profiling)
