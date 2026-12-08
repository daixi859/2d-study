# 可访问性清单：无障碍设计就是好设计

> 原书章节：`chapters/007_Refining/002_Accessibility.md`

原书用 Steve Ballmer 的一句话开篇：

> Accessible design is good design — it benefits people who don't have disabilities as well as people who do. Accessibility is all about removing barriers and providing the benefits of technology for everyone.

翻成中文：**无障碍设计就是好的设计**。它既惠及非残障者，也惠及残障者；核心是消除障碍，让每个人都能享受技术带来的好处。

## 一、先厘清它不是什么

原文先破后立：无障碍**不只是**「让残障人士能玩这款游戏」。

> Accessibility is an inclusive practice where you make sure there are no (or at least the fewest number of) barriers that prevent someone with interacting with your game.

它是一种包容性实践：确保不存在（或尽可能少地存在）妨碍他人与游戏互动的障碍。很多「好设计」与「自定义选项」本来就和无障碍重叠——可改键位、可调 UI 大小，对所有人都有用。

## 二、十四项功能清单

原文用 13 个顶层小节逐项展开，其中 Dyslexia 又拆成两个子节。下面把它们压成一张表：

| # | 功能 | 原文做法 | 谁受益 |
| --- | --- | --- | --- |
| 1 | UI and HUD Scaling | 让 UI / HUD 可缩放 | 想要更小 HUD 的玩家；视觉障碍需要更大 UI 的玩家 |
| 2 | Subtitles | 提供字幕；支持一种语言配音 + 另一种语言字幕；用字幕描述环境声音 | 听障用户、非母语者、音量受限的玩家 |
| 3 | Mappable Buttons | 提供改键菜单；把引擎 input handler 已有能力接进游戏菜单 | 所有不适应默认键位的玩家 |
| 4 | Button Toggling | 把需要长按的动作（如 sprinting）改成按一次开、再按一次关 | 肌肉控制有困难的玩家；长时间按住的舒适度 |
| 5 | Text Spacing | 允许自定义行间距 | 阅读时容易串行的读者 |
| 6 | Fonts | 允许更换字体；specialty fonts 用更厚的字母底部与不同字形减少混淆 | 阅读障碍（dyslexia）玩家 |
| 7 | Slow Mode | 提供放慢游戏的选项 | 反应时间或肌肉控制有困难的玩家；不喜欢高挑战的玩家 |
| 8 | Colorblind mode | 让 palette 适配，使颜色更易区分 | 色觉差异玩家 |
| 9 | No Flashing Lights | 提供关闭或调弱闪光与强烈视觉特效的选项 | 光敏性玩家；对强闪光会头痛的玩家 |
| 10 | No motion blur | 提供 motion blur 的 toggle | 不喜欢、或生理上无法忍受动态模糊的玩家 |
| 11 | Reduced Motion | 提供减少运动选项：关闭某些镜头旋转、让图案静止 | 对运动敏感、可能晕动症的玩家 |
| 12 | Assisted Gameplay | 提供 aim assist：准星在「足够近」时 snap to an enemy | 协调性有困难的玩家；偏好手柄的玩家 |
| 13 | Controller Support | 支持 gamepad 与更复杂的 alternative inputs | 偏好或需要不同控制设备的玩家 |
| 14 | Some special cases | 例如 *Moss* 中角色 Quill 用 American Sign Language (ASL) 表达情感并给出谜题线索 | 特定沟通方式的玩家 |

### 两个具体资源

- **OpenDyslexic**：原文点名的免费阅读障碍字体，采用 SIL-OFL 许可，地址是 [opendyslexic.org](https://www.opendyslexic.org/)。
- **Rayman 2 的「Raymanian」**：一种虚构语言（亦称 Wandayē），用玩家所选语言的字幕呈现。这说明字幕不只是辅助功能，也可以是**叙事手法**。

## 三、三个容易被忽略的点

**1. 字幕可以服务叙事。** 除了听障与环境声音描述，字幕还让「一种语言配音 + 另一种语言字幕」成立。对独立游戏来说，这可能是最便宜的多语言方案。

**2. motion blur 的 slider 兼作性能设置。** 原书特意指出：动态模糊会让老平台变慢，所以把它做成 slider，既让玩家「dial it in」到舒服的程度，也顺手提供了一个性能选项。同理，减少粒子、降低特效强度，往往同时是无障碍与性能优化。

**3. aim assist 不只服务「手残」。** 原文说它也适合偏好手柄而非鼠标的玩家。任何 assisted gameplay 对有无残障者都有帮助——这句话可以作为所有自定义选项的评判标准。

## 四、可访问性检查清单

发布前逐项过一遍：

- [ ] UI 与 HUD 支持缩放（可小可大）。
- [ ] 提供字幕；考虑非母语者、跨语言配音/字幕、环境声音描述。
- [ ] 提供改键菜单；确认引擎 input handler 的能力已接进游戏菜单。
- [ ] 为长按动作提供 toggle。
- [ ] 提供行间距自定义。
- [ ] 提供字体自定义，可选用 OpenDyslexic 这类 specialty font。
- [ ] 提供 Slow Mode。
- [ ] 提供 colorblind mode，并实际用色觉模拟检查关键信息。
- [ ] 提供关闭/调弱闪光与强烈特效的选项。
- [ ] 提供 motion blur 的 toggle，最好再有 slider。
- [ ] 提供 reduced motion：可关闭镜头旋转机制、让图案静止。
- [ ] 提供 assisted gameplay（如 aim assist）。
- [ ] 支持 controller 与 alternative inputs，不只支持一种设备。
- [ ] 为特殊的沟通或表达方式留出空间（如 ASL 案例）。

## 五、对 2D 小项目的优先级建议

原书没有给优先级；下面是基于它「双重受益」原则的实践排序，供你参考：

1. **先做可改键、字幕、UI 缩放**——成本低，受益面最大。
2. **再做闪光/运动/模糊的开关**——它们直接关系到不适与安全。
3. **最后做 colorblind mode 与 Slow Mode**——需要重调调色板或时间参数，工作量更大。

如果时间只够做一件事，做**可关闭的闪光与减少运动**。原书把光敏问题放在「非常危险」的位置，这是唯一涉及健康风险的条目。

## 原文与延伸

- 原书：[Accessibility in video games](https://github.com/2DGD-F0TH/2DGD_F0TH/blob/main/chapters/007_Refining/002_Accessibility.md)
- 相关文献：[测试与 QA](#/docs/testing)、[加载画面与游戏流程](#/docs/game-flow)
