# 何时不该优化：六种看起来像优化的事

> 原书章节：`chapters/007_Refining/004_Optimization_Profiling/005_Non_Optimizations.md`

这一章研究的不是「如何优化」，而是一些**看起来像优化、实际上对性能几乎没有作用**的做法。

原文开篇就把靶子立好了：

> In this small section we take a look at some alleged "optimizations" that actually do nothing (or close to nothing) for our game's performance.

## 一、Switch 比 IF 快？先看数字

原文做了一个 C++ 对比测试：两个等价程序，G++ 编译，循环 1000 万次，用 `time` 计时。

```bash
g++ -Wall -Wextra -Werror -O0 filename.cpp -o filename.bin
time ./filename.bin
```

结果差距约 **0.25 秒**（1000 万次迭代的总差距）。

原文把它换算成玩家能感知的尺度：如果把等价的 IF 换成 Switch，那么在 60fps 下，你每玩 **46 小时**才能省下**四分之一秒**。

这不是说 Switch 永远没有意义；而是说，为了这点收益牺牲可读性，不划算。

原文的结论很明确：

> The right choice is to simply choose the structure that lets you have the most readable code: the more your code is readable, the easier it is to understand; the easier to understand, the lower the probability that there is a bug in there (or a performance hog of some sort).

代码越可读，越容易理解；越容易理解，藏有 bug 或性能瓶颈的概率越低。

## 二、不看上下文，盲目套用优化

原文认为，优化时最糟糕的做法之一，就是**不考虑应用上下文就盲目套用优化**。

> There rarely is something more wrong you can do when optimizing than blindly applying optimizations without considering your application context.

后面的几条反模式，都是这句话的具体例子。

## 三、内存有限，却用对象池

原文点名：在**内存有限但 CPU 充足**的环境里使用 resource pooling 可能是一场灾难。这种情况下，直接实例化、销毁对象反而更好。

这条要和[第 11 章 对象池](#/ch/object-pool)一起读：

- 对象池适合「创建成本高、生命周期短、频繁创建销毁」的场景，它把成本移到加载阶段，用固定内存换可预测的运行时。
- 但如果瓶颈是内存而不是 CPU，池化就是拿稀缺资源换不稀缺资源——方向反了。

判断标准不是「对象池是不是好实践」，而是「你的瓶颈在哪里」。

## 四、用 LERP / Tween 取代 animator

原文指出：动画器（animator）有时比 LERP / Tweening 更快，尤其是在对象带多个子对象时。

原因很具体：Tweening 会为每一个子对象的新位置与新尺寸创建大量 CPU-bound 计算，整个系统反而会卡顿、变得 choppy。

这条对 2D 场景树尤其相关：父节点一动，所有子节点都要重新算世界变换；如果每个子对象再各自 tween，计算量会指数式膨胀。

## 五、把所有权平台当成同一种平台

> Remember the context your game is working in and do not treat all platforms like they're the same: WebGL is different than Console which is different than Mobile.

同一条优化在 WebGL、主机、移动端上的效果可能完全不同。浏览器里一次 `drawImage`、一次 DOM 读写、一次 GC，都有自己的成本结构。

本工作区以桌面浏览器为目标，所以「桌面浏览器」本身就是你必须写进上下文的一个约束。

## 六、把书里的建议当成无需验证的结论

原文最后一句，也是整章的方法论：

> The only thing you can do is think first and try later: this book can give you some suggestions, but nothing should be taken at face value.

先思考，再尝试。书可以给建议，但不该有任何一条被不加验证地照字面接受。

这句话同样适用于这一章本身——包括上面那个 0.25 秒的测试结果。它测的是某个编译器、某种写法、某个平台上的一个具体场景，不是普适定律。

## 七、那什么时候才该优化？

结合[第 21 章 性能诊断](#/ch/profiling)，顺序应该是：

1. **先有基线。** 没有测量，就不知道瓶颈在哪。
2. **看分布，不只看平均。** 平均 FPS 会把少数长帧摊平；用 P50 / P95 / 最大值 / 超预算比例区分「稳定偏慢」和「偶发尖刺」。
3. **确认瓶颈类型。** CPU、GPU、内存、GC、网络——不同类型对应完全不同的手段。
4. **只优化占大头的部分。** 阿姆达尔定律：优化一个只占 5% 时间的函数，最多也只能省 5%。
5. **用同一组输入与负载复测。** 保留优化前的分布作为对照。
6. **如果收益小于可感知阈值，停手。** 可读性和可维护性也是性能的一部分——它们降低未来引入 bug 的概率。

## 八、带走这张检查表

- [ ] 我不是因为「听说更快」才改代码，而是因为测量显示它是瓶颈。
- [ ] 我确认了瓶颈在 CPU、GPU 还是内存。
- [ ] 对象池/缓存/预计算没有拿稀缺资源换不稀缺资源。
- [ ] 没有为了微小收益牺牲可读性。
- [ ] 没有在多层子对象的场景里逐个子对象做 tween。
- [ ] 我把目标平台写进了上下文，没有把桌面经验直接套到移动端。
- [ ] 优化后复测过，且保留了优化前的数据。
- [ ] 我知道这一章的建议本身也需要验证。

## 原文与延伸

- 原书：[Non-Optimizations](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/main/chapters/007_Refining/004_Optimization_Profiling/005_Non_Optimizations.md)
- 相关章节：[第 11 章 对象池](#/ch/object-pool)、[第 21 章 性能诊断](#/ch/profiling)、[第 06 章 场景树](#/ch/scene-tree)
- 相关文献：[测试与 QA](#/docs/testing)
