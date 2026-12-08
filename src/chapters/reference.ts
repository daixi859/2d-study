/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { chapters } from "./index";
import { codeBlock } from "../ui/code";
import { el } from "../ui/dom";

const template = /* html */ `
  <header class="reference-head">
    <p class="ref-kicker">参考资料 · Reference</p>
    <h1 class="ref-title">Canvas 2D 游戏开发速查表</h1>
    <p class="ref-lead">
      把二十八章与七篇文献里真正会反复用到的公式、片段与单位约定压缩到一页。适合打印，
      也适合在做原型时快速扫一眼。代码全部是 TypeScript，可直接复制。
    </p>
    <div class="ref-actions">
      <button class="btn btn-accent" type="button" data-print>打印 / 存为 PDF</button>
      <a class="btn btn-ghost" href="#/ch/loop">回到第 01 章</a>
    </div>
  </header>

  <section class="ref-section">
    <h2>1 · 主循环与时间</h2>
    <p>
      所有位移、速度、计时器都乘以 <code>dt</code>（秒）。给 <code>dt</code> 封顶，
      避免切回标签页时出现巨大步长。需要确定性时，用累加器补固定步长的 Update。
    </p>
    <div data-code-loop></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>场景</th><th>推荐做法</th><th>原因</th></tr>
        </thead>
        <tbody>
          <tr><td>快速原型</td><td>可变步长 + dt 封顶</td><td>简单，跟得上真实时间</td></tr>
          <tr><td>平台跳跃 / 物理</td><td>固定步长累加器</td><td>碰撞与手感稳定可复现</td></tr>
          <tr><td>回放 / 联机</td><td>固定步长 + 输入记录</td><td>同样的输入得到同样的结果</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="ref-section">
    <h2>2 · 向量</h2>
    <p>
      坐标约定：Canvas 的 y 轴向下。向量运算本身不变，只是“正 y”在屏幕上向下。
      比较距离时优先用长度的平方，省掉开方。
    </p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>运算</th><th>公式</th><th>代码</th></tr>
        </thead>
        <tbody>
          <tr><td>加法</td><td><code>(ax+bx, ay+by)</code></td><td><code>add(a, b)</code></td></tr>
          <tr><td>减法</td><td><code>(ax−bx, ay−by)</code></td><td><code>sub(a, b)</code></td></tr>
          <tr><td>缩放</td><td><code>(k·ax, k·ay)</code></td><td><code>scale(a, k)</code></td></tr>
          <tr><td>长度</td><td><code>√(ax²+ay²)</code></td><td><code>length(a)</code></td></tr>
          <tr><td>归一化</td><td><code>a / ‖a‖</code></td><td><code>normalize(a)</code></td></tr>
          <tr><td>限长</td><td><code>min(‖a‖, max)·â</code></td><td><code>clampLength(a, max)</code></td></tr>
          <tr><td>点积</td><td><code>ax·bx + ay·by</code></td><td><code>dot(a, b)</code></td></tr>
        </tbody>
      </table>
    </div>
    <div data-code-vector></div>
  </section>

  <section class="ref-section">
    <h2>3 · 碰撞检测与响应</h2>
    <p>
      先 broad phase 粗筛（网格、四叉树、包围盒），再 narrow phase 精检。
      AABB 检查两条轴的投影；圆检查圆心距与半径和；两者都尽量比较平方值。
    </p>
    <div data-code-collision></div>
    <p>
      检测之后还要响应：平台跳跃常用“先移动 x、解算 x，再移动 y、解算 y”，
      把二维重叠拆成两个一维问题；推出后把法线方向的速度清零，角色才会真正停住。
    </p>
    <div data-code-response></div>
    <div class="callout">
      <p class="callout-title">碰撞响应需要额外信息</p>
      <p>
        “是否重叠”只够触发事件。要把物体分开，还需要穿透深度与法线（例如最小平移向量）；
        高速物体还需要连续碰撞检测（swept collision）或速度上限。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>4 · 摄像机</h2>
    <p>
      摄像机是视口左上角在世界中的位置。绘制世界时平移 <code>−camera</code>，
      绘制 UI 前恢复。死区跟随让角色在屏幕中央的一小块区域内自由移动。
    </p>
    <div data-code-camera></div>
  </section>

  <section class="ref-section">
    <h2>5 · Canvas 细节</h2>
    <p>
      高分屏要按 <code>devicePixelRatio</code> 放大缓冲区，再用 <code>setTransform</code>
      把逻辑坐标缩回 CSS 像素。每帧清屏，按画家算法从远到近绘制。
    </p>
    <div data-code-canvas></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>绘制顺序</th><th>内容</th><th>原因</th></tr>
        </thead>
        <tbody>
          <tr><td>1</td><td>清屏 / 背景</td><td>避免上一帧残影与 glitch</td></tr>
          <tr><td>2</td><td>远景、视差层</td><td>移动最慢，先被覆盖也没关系</td></tr>
          <tr><td>3</td><td>地图、障碍、敌人</td><td>按 y 或层级排序</td></tr>
          <tr><td>4</td><td>玩家、粒子</td><td>通常在最上层</td></tr>
          <tr><td>5</td><td>UI、小地图、调试信息</td><td>不受摄像机变换影响</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="ref-section">
    <h2>6 · 场景树与层级变换</h2>
    <p>
      每个节点只存局部变换，世界变换由父节点逐层组合。局部点变到世界时按
      “缩放 → 旋转 → 平移”的顺序；更新和绘制都要父节点先于子节点。
      绘制时用 <code>save()</code> / <code>translate()</code> / <code>rotate()</code> /
      <code>restore()</code> 包住子树，避免变换泄漏到兄弟节点。
    </p>
    <div data-code-scene-tree></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>概念</th><th>含义</th><th>常见用途</th></tr>
        </thead>
        <tbody>
          <tr><td>局部坐标</td><td>相对父节点原点</td><td>摆放子节点、编队偏移</td></tr>
          <tr><td>世界坐标</td><td>相对场景左上角</td><td>绘制、碰撞、摄像机</td></tr>
          <tr><td>父变换</td><td>平移 + 旋转 + 缩放</td><td>整体移动编队、旋转炮塔</td></tr>
          <tr><td>更新顺序</td><td>父 → 子</td><td>保证子节点使用当前帧父变换</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="ref-section">
    <h2>7 · A* 寻路</h2>
    <p>
      把连续地图离散成网格：每个格子是节点，上下左右相邻格子之间有一条代价为 1 的边，
      墙就是被删掉的节点。A* 每次从开放集取出 <code>f = g + h</code> 最小的节点展开；
      <code>h</code> 不能高估真实剩余代价，否则可能错过最短路径。四邻域用曼哈顿距离，
      令 <code>h = 0</code> 就退化成 Dijkstra。
    </p>
    <div data-code-pathfinding></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>符号 / 集合</th><th>含义</th><th>注意</th></tr>
        </thead>
        <tbody>
          <tr><td><code>g</code></td><td>起点到当前节点的实际代价</td><td>每步为 1 时就是步数</td></tr>
          <tr><td><code>h</code></td><td>当前节点到终点的估计代价</td><td>必须可采纳（不高估）</td></tr>
          <tr><td><code>f</code></td><td><code>g + h</code></td><td>每次展开 f 最小的节点</td></tr>
          <tr><td>开放集</td><td>待考察的节点</td><td>生产环境用优先队列 / 二叉堆</td></tr>
          <tr><td>关闭集</td><td>已经展开的节点</td><td>避免重复处理</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">路径重建与不可达</p>
      <p>
        终点被展开时，沿 <code>cameFrom</code> 父指针一路回溯到起点，再反转就是路径。
        如果开放集耗尽仍未到达终点，应返回 <code>null</code>，不要返回空数组——空数组
        会和“起点就是终点”混淆。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>8 · 最小原型的一帧</h2>
    <p>
      把系统接起来时，顺序比代码量更重要。先读输入再移动，先解算碰撞再算摄像机，
      所有状态更新完再绘制；敌人不必每帧重算 A*，玩家换格子或计时器到期时重算即可。
    </p>
    <div data-code-prototype></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>顺序</th><th>做什么</th><th>反过来会怎样</th></tr>
        </thead>
        <tbody>
          <tr><td>输入 → 移动</td><td>先读当前按键，再改玩家位置</td><td>使用上一帧输入，手感延迟</td></tr>
          <tr><td>移动 → 碰撞</td><td>先移动，再按轴推出重叠</td><td>物体穿墙或卡在墙里</td></tr>
          <tr><td>AI → 摄像机</td><td>AI 使用当前玩家位置，摄像机最后跟随</td><td>敌人追旧位置，画面抖</td></tr>
          <tr><td>更新 → 绘制</td><td>所有状态更新完再清屏、绘制</td><td>你看到的世界永远慢一帧</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="ref-section">
    <h2>9 · 有限状态机</h2>
    <p>
      状态机把互斥行为拆成有限个状态，同一时刻只有一个 <code>current</code>。
      每个状态拥有自己的 <code>update</code>，返回下一个状态表示请求转移，返回
      <code>null</code> 表示留在原地；转移时统一执行 <code>exit → enter</code>，
      把计时器和临时数据在正确的位置清零。
    </p>
    <div data-code-fsm></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>概念</th><th>作用</th><th>常见错误</th></tr>
        </thead>
        <tbody>
          <tr><td>当前态</td><td>保证同一时刻只有一个状态在运行</td><td>用多个布尔值表示互斥状态</td></tr>
          <tr><td>转移</td><td>条件满足时才切换，并记录原因</td><td>在主循环里到处直接改状态</td></tr>
          <tr><td><code>enter</code></td><td>重置只属于新状态的计时器与数据</td><td>丢失计时器没在进入时清零</td></tr>
          <tr><td><code>exit</code></td><td>清理视觉反馈或临时监听</td><td>状态切换后旧效果还在</td></tr>
          <tr><td><code>go(next)</code></td><td>由碰撞、输入等外部事件显式转移</td><td>跳过 enter/exit 直接赋值</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">状态机不是行为树</p>
      <p>
        状态机擅长表达“同一时刻处在哪一种模式”，行为树擅长表达“按优先级尝试哪些动作”。
        状态少而清楚比状态数量更重要；状态内部的连续行为放在 <code>update</code>，
        状态之间的切换只走一条统一路径，调试时才能解释“它为什么换了状态”。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>10 · 宽阶段与四叉树</h2>
    <p>
      窄阶段判断两个形状是否重叠；宽阶段先用更便宜的 AABB 排除“不可能相撞”的组合。
      四叉树递归四分空间，能完整放进一个子象限的对象继续下放，跨过分界线的对象留在父节点。
      候选对允许假阳性，但绝不能漏掉真实碰撞；最终还要用窄阶段精检。
    </p>
    <div data-code-broad-phase></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>阶段</th><th>输入 → 输出</th><th>允许漏掉真实碰撞吗</th></tr>
        </thead>
        <tbody>
          <tr><td>宽阶段</td><td>所有对象 → 少量候选对</td><td>不可以；可以保留假阳性</td></tr>
          <tr><td>窄阶段</td><td>候选对 → 真正的接触</td><td>精确判断，不再过滤</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">空间分区不是魔法</p>
      <p>
        对象很少时，暴力遍历可能比维护四叉树更简单、更快；对象全挤在一小块区域时，
        四叉树也会退化。先测量，再决定是否引入空间结构。圆为什么能放进 AABB？
        因为 AABB 是保守包围盒：矩形不相交则圆一定不相交，矩形相交则圆“可能”相交。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>11 · 对象池</h2>
    <p>
      对象池在开始或重置时预分配固定数量的对象；运行时用 <code>acquire()</code>
      借出空闲对象，使用完通过 <code>release()</code> 归还。它把实例化成本移到加载阶段，
      用固定内存换取更可预测的运行时。池满时由调用方决定丢弃、扩容还是提前回收，
      但绝不能把已经借出的对象重复借出。
    </p>
    <div data-code-object-pool></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>操作</th><th>每次新建</th><th>对象池</th></tr>
        </thead>
        <tbody>
          <tr><td>发射</td><td><code>new Bullet()</code></td><td><code>acquire()</code> 并重置字段</td></tr>
          <tr><td>离场/命中</td><td>丢弃引用，等待 GC</td><td><code>release()</code> 放回空闲栈</td></tr>
          <tr><td>容量</td><td>没有固定上限</td><td>固定容量；池空时必须有策略</td></tr>
          <tr><td>成本位置</td><td>分散在每一发</td><td>集中在加载或重置</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">对象池不减少碰撞检查</p>
      <p>
        对象池管理的是对象的生命周期，宽阶段管理的是每帧要检查多少对对象；
        两者解决不同问题，可以叠加使用。对象很少或生命周期很长时，直接创建可能更简单；
        先测量，再决定是否引入池。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>12 · 跳跃宽容</h2>
    <p>
      Coyote time 在离开平台后保留一小段可跳时间；jump buffer 在落地前先记住跳跃请求。
      两者都只是倒计时，不改重力或跳跃高度。请求必须在物理与碰撞解算之后消费，
      这样落地的那一帧就能起跳；成功起跳后要把两个计时器都清零，避免变成二段跳。
    </p>
    <div data-code-jump></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>机制</th><th>窗口从何时开始</th><th>在何时消费</th></tr>
        </thead>
        <tbody>
          <tr><td>Coyote time</td><td>刚离开地面</td><td>窗口内按下跳跃时</td></tr>
          <tr><td>Jump buffer</td><td>空中按下跳跃时</td><td>真正落地的那一帧</td></tr>
          <tr><td>普通起跳</td><td>—</td><td>着地时按下跳跃</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">宽容窗口不是固定参数</p>
      <p>
        窗口长度要跟着角色速度、跳跃高度与动画一起调。太短仍然“差一点”，太长会让玩家
        明显离开平台后还能起跳，规则变得不可信。调试时显示剩余时间与最近一次起跳来源，
        比只凭手感盲调更可靠。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>13 · 精灵表动画</h2>
    <p>
      把动作帧画进一张固定格子大小的精灵表。帧号 <code>n</code> 换算成
      <code>col = n % cols</code>、<code>row = ⌊n / cols⌋</code>，源矩形就是
      <code>(col·w, row·h, w, h)</code>。播放器按 <code>dt</code> 累加时间，
      累计到 <code>1 / fps</code> 才换帧；动画速度因此与屏幕刷新率无关。
    </p>
    <div data-code-animation></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>量</th><th>公式 / 做法</th><th>例子</th></tr>
        </thead>
        <tbody>
          <tr><td>帧编号 → 格子</td><td><code>col = n % cols</code>，<code>row = ⌊n / cols⌋</code></td><td>帧 6、4 列 → 第 1 行第 2 列</td></tr>
          <tr><td>单帧时长</td><td><code>1 / fps</code></td><td>8fps → 125ms</td></tr>
          <tr><td>推进条件</td><td>累加 dt 到帧时长</td><td>60Hz 下约 7–8 个渲染帧换一次</td></tr>
          <tr><td>非循环片段</td><td>最后一帧停住</td><td>Jump / 受击 / 一次性特效</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">动画 fps 不是渲染 fps</p>
      <p>
        屏幕可能每秒刷新 60 或 144 次，但角色动作可以只播放 8 帧。
        用累加器按秒推进，才能让不同刷新率下的动作速度一致；
        每帧直接给帧号加一会让高刷屏上的动画变快。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>14 · 虚拟分辨率</h2>
    <p>
      游戏先画进一张固定尺寸的离屏缓冲，再整张缩放呈现到窗口。窗口变大时，
      逻辑坐标、碰撞与摄像机都不变，只改变最后一步的缩放倍率。
      贴合模式取 <code>min(scaleX, scaleY)</code>；整数模式再向下取整并居中留黑。
    </p>
    <div data-code-viewport></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>量</th><th>公式 / 做法</th><th>例子</th></tr>
        </thead>
        <tbody>
          <tr><td>虚拟缓冲</td><td>固定尺寸，游戏按它绘制</td><td>320×180</td></tr>
          <tr><td>贴合倍率</td><td><code>min(winW/vw, winH/vh)</code></td><td>320×180 放进 883×497 → 2.76×</td></tr>
          <tr><td>整数倍率</td><td><code>floor(贴合倍率)</code></td><td>2.76 → 2×，每个虚拟像素占 2×2</td></tr>
          <tr><td>居中偏移</td><td><code>(winW − vw·scale) / 2</code></td><td>883 − 640 → 左右各 121.5px</td></tr>
          <tr><td>平滑</td><td><code>imageSmoothingEnabled</code></td><td>false 保硬边；true 边缘变软</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">HUD 放在放大之后</p>
      <p>
        需要清晰文字时，不要把 HUD 画进低分辨率缓冲；等整张场景放大完成后再绘制 HUD
        与调试信息，它们就能按窗口的实际像素渲染，不受虚拟像素大小限制。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>15 · 分层与脚点排序</h2>
    <p>
      2D 没有深度缓冲，先画远层与地面，再画同一行走平面上的实体。
      实体的排序键是脚点 y，不是精灵中心：脚点小的先画，脚点大的后画；
      相同 y 保持输入顺序。天空、地面、前景和 HUD 属于不同固定层，不要与实体混排。
    </p>
    <div data-code-depth></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>层</th><th>内容</th><th>排序</th></tr>
        </thead>
        <tbody>
          <tr><td>远层</td><td>天空、远山、林线</td><td>固定，最远先画</td></tr>
          <tr><td>地面</td><td>草地、路径、石块</td><td>固定，先铺底</td></tr>
          <tr><td>世界实体</td><td>玩家、NPC、路牌、树</td><td><code>layer</code> 升序，再 <code>footY</code> 升序</td></tr>
          <tr><td>前景 / UI</td><td>蕨叶、HUD、调试标签</td><td>固定，最后画</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">层次也影响可读性</p>
      <p>
        远景降低饱和度、细节和运动，近景提高对比与细节，玩家才不会被背景抢走注意力。
        先用固定层建立空间，再在同层内用脚点 Y 解决遮挡，顺序不能反。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>16 · 程序化生成与连通性</h2>
    <p>
      程序化生成是一条可重复运行的算法；随机源接上 seed 后，同 seed + 同参数
      会得到同一输出。生成洞穴后不要直接交给玩家：用四邻域 Flood Fill
      找出连通区，把关键对象放在主区域里，再封住或连接孤立区域。
    </p>
    <div data-code-procedural></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>检查</th><th>做法</th><th>失败时</th></tr>
        </thead>
        <tbody>
          <tr><td>可复现性</td><td>保存 seed、算法版本与全部参数</td><td>重新用同一组输入生成</td></tr>
          <tr><td>主连通区</td><td>四邻域 Flood Fill，按面积排序</td><td>封住孤岛或凿隧道</td></tr>
          <tr><td>关键对象可达</td><td>出生点、出口、核心都从主区域选</td><td>换点或重掷 seed</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">生成器后面接验证器</p>
      <p>
        “地图生成成功”不等于“关卡能玩”。把连通性、出口可达、必要资源可达
        写成纯函数并测试；验证失败就重试、修补或退化到手工关卡。
        seed 只保证生成结果可复现，不保存玩家对世界做的修改。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>17 · 分离轴定理</h2>
    <p>
      对两个凸多边形，候选轴只需要两个形状每条边的法线。把顶点投影到轴上，
      得到每个形状的 <code>[min, max]</code> 区间；任一轴上的区间不重叠，
      就找到了分离轴。所有轴都重叠，才判定碰撞；重叠最短的轴可以作为
      MTV（最小平移向量）的方向候选。
    </p>
    <div data-code-sat></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>步骤</th><th>做法</th><th>结果</th></tr>
        </thead>
        <tbody>
          <tr><td>候选轴</td><td>每条边的法线，归一化并去掉平行重复</td><td>两个旋转矩形最多 4 条</td></tr>
          <tr><td>投影</td><td><code>dot(vertex, axis)</code> 的最小/最大值</td><td>每个形状一段一维区间</td></tr>
          <tr><td>判定</td><td><code>min(maxA, maxB) − max(minA, minB)</code></td><td><code>≤ 0</code> 分离；全部 <code>&gt; 0</code> 碰撞</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">先粗筛，再精检</p>
      <p>
        AABB 很便宜，但对旋转物体会把角落的空白也算进去；SAT 精确到凸多边形本身，
        却要为每条候选轴做投影。大场景先用 AABB 或空间分区排除明显不相交的对象，
        再对候选做 SAT。SAT 回答“是否碰撞”，不自动完成碰撞响应。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>18 · 连续碰撞（扫掠 AABB）</h2>
    <p>
      单步检测只看帧末快照：一帧位移超过墙厚加子弹尺寸时，子弹可能整个越过墙。
      扫掠 AABB 把这一帧的位移看成线段，分别在 x/y 轴求进入与离开时间，
      <code>entry</code> 取较晚者、<code>exit</code> 取较早者；最早接触发生在
      <code>max(0, entry)</code>，两轴中较晚进入的一侧决定法线。
    </p>
    <div data-code-swept></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>情况</th><th>结果</th><th>要注意</th></tr>
        </thead>
        <tbody>
          <tr><td>起点已经重叠</td><td><code>time = 0</code>、<code>startedOverlapping = true</code></td><td>法线为 (0, 0)，应先推出</td></tr>
          <tr><td>某一轴整段无交集</td><td><code>hit = false</code>、<code>time = 1</code></td><td>contact 是位移末端中心</td></tr>
          <tr><td>起点贴墙但正在远离</td><td>未命中</td><td>只在 t=0 接触，之后不会相遇</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="ref-section">
    <h2>19 · 迷宫生成与求解</h2>
    <p>
      完美迷宫是格子图上的一棵生成树：格子是节点，打通的相邻墙是边。
      递归回溯每次随机挑一个未访问邻居并向深处走，走廊长、死胡同多；
      Binary Tree 每格只向上或向左连一条父边，结构均匀但明显偏向一侧。
      两种算法都保证连通、无环，N 个格子恰好打通 N − 1 条边。
    </p>
    <div data-code-maze></div>
    <div class="callout">
      <p class="callout-title">先验结构，再验可玩</p>
      <p>
        生成后先检查 <code>carvedLinks = N − 1</code>、<code>passageTiles = 2N − 1</code>
        与 <code>connected</code>，再用 BFS 求起点到终点的最短解路径。所有通道边代价为 1，
        四邻域 BFS 已经最优，不需要 A* 的启发式；同 seed 只保证同算法同参数可复现，
        换算法会改变随机数的消耗顺序。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>20 · 事件总线</h2>
    <p>
      发布者只调用 <code>emit</code>，不持有订阅者引用；订阅者用 <code>on</code> /
      <code>once</code> 登记，用返回的取消函数或 <code>off</code> 注销。
      <code>emit</code> 返回成功送达数，方便在 HUD 或调试面板里核对扇出；
      发送前复制监听者列表，所以处理函数在本轮增删订阅不会打乱遍历。
    </p>
    <div data-code-events></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>方法</th><th>语义</th><th>关键点</th></tr>
        </thead>
        <tbody>
          <tr><td><code>on</code></td><td>登记常驻监听者</td><td>返回幂等取消函数</td></tr>
          <tr><td><code>once</code></td><td>触发前先注销自己</td><td>处理函数抛错也只执行一次</td></tr>
          <tr><td><code>off</code></td><td>按函数引用移除同一事件上的全部登记</td><td>返回是否真的移除了</td></tr>
          <tr><td><code>emit</code></td><td>同步投递，返回送达数</td><td>单个监听者抛错会被隔离</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">解耦不等于没有顺序</p>
      <p>
        “发布者不认识订阅者”不等于“事件顺序无所谓”。同一事件按登记顺序同步调用，
        需要跨帧延迟或优先级时，应在总线之上再加队列；注销由订阅者自己负责，
        页面卸载时必须调用取消函数，避免旧场景继续收到事件。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>21 · 性能诊断</h2>
    <p>
      平均 FPS 会把少数长帧摊平：60 帧里 1 帧 100ms，平均值仍可能接近预算。
      用有界环形缓冲保存最近若干帧时间，同时看平均值、P50、P95、最大值与超预算比例，
      才能区分“稳定偏慢”和“偶发尖刺”。采样要用相邻 rAF 时间戳，不要用被夹住的 dt。
    </p>
    <div data-code-stats></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>指标</th><th>回答的问题</th><th>局限</th></tr>
        </thead>
        <tbody>
          <tr><td>平均帧时间 / FPS</td><td>整体跑得有多快</td><td>被少数尖峰或长窗口摊平</td></tr>
          <tr><td>P95 / 最大值</td><td>最差的时候有多差</td><td>最近秩百分位在样本少时等于最大值</td></tr>
          <tr><td>超预算比例</td><td>多少帧错过 16.7ms</td><td>高刷屏要按实际刷新率换算预算</td></tr>
          <tr><td>环形缓冲</td><td>内存固定、只看最近窗口</td><td>旧样本会被覆盖，不能代表整局</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">先测量，再优化</p>
      <p>
        没有基线就不要动代码。先确认瓶颈在 CPU、GPU 还是内存，再用同一组输入与负载复测；
        只优化占大头的部分，并保留优化前的分布作为对照。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>22 · 射线与视线</h2>
    <p>
      射线写成 <code>origin + direction · t</code>，<code>direction</code> 归一化后 <code>t</code>
      就是世界单位的距离。矩形沿用 slab：两轴各求进入/离开区间，较晚的进入时间是命中距离，
      把进入时间推晚的那条轴给出法线。圆用投影加勾股定理求近侧交点。
      在所有形状里取最小距离即为最近命中；视线检测就是一条长度正好等于两点距离的射线。
    </p>
    <div data-code-raycast></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>情形</th><th>结果</th><th>注意</th></tr>
        </thead>
        <tbody>
          <tr><td>起点在形状内</td><td>距离 0，标记 <code>inside</code></td><td>法线无意义，响应前要先分支</td></tr>
          <tr><td>射线与轴平行</td><td>只检查起点是否在区间内</td><td>不做除法，避免除零</td></tr>
          <tr><td>形状在射线背后</td><td>不命中</td><td>圆的投影大于零即可提前返回</td></tr>
          <tr><td>视线检测</td><td><code>clear = 无遮挡</code></td><td>必须用目标距离作 <code>maxDistance</code></td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">半径不等于看得见</p>
      <p>
        视野判定 = 距离 ≤ 半径 <strong>且</strong> 视线通畅。前者一次比较，后者要扫过遮挡物；
        先用半径或包围盒筛掉远处形状再做射线检测，就是宽阶段 / 窄阶段的分工。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>23 · 瓦片地图与瓦片碰撞</h2>
    <p>
      瓦片地图是一张行优先的二维编号表，每格只存“用哪一块”而不是颜色。
      像素坐标除以瓦片尺寸后向下取整得到格子坐标；碰撞时先算出角色 AABB
      覆盖的闭区间，只查询这些格子。右/下边界要用 <code>ceil(right / tile) − 1</code>，
      否则贴着格线时会把下一格也算进来。响应仍然是先 x 后 y 的分轴解算。
    </p>
    <div data-code-tilemap></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>步骤</th><th>公式 / 做法</th><th>注意</th></tr>
        </thead>
        <tbody>
          <tr><td>像素 → 瓦片</td><td><code>floor((p − origin) / tile)</code></td><td>格线归入正方向那一格</td></tr>
          <tr><td>覆盖范围</td><td><code>min = floor(left / tile)</code>，<code>max = ceil(right / tile) − 1</code></td><td>右边界恰在格线上时不带下一格</td></tr>
          <tr><td>查询成本</td><td>角色覆盖的 2–9 格</td><td>与地图总墙数解耦；空格也要读取</td></tr>
          <tr><td>碰撞响应</td><td>先 x 解算，再 y 解算</td><td>重叠多个瓦片时取最靠外的修正</td></tr>
          <tr><td>格子移动</td><td>只检查目标格 + 偏移量补间</td><td>斜向移动要额外检查两个相邻格</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">查询范围不是连续碰撞</p>
      <p>
        瓦片查询通常只看角色当前 AABB 覆盖的格子，本身不解决高速穿透。
        单轴位移应小于一块瓦片；更大的位移要改用扫掠 AABB（第 18 章）
        或把一帧拆成多个子步。地图数据与碰撞查询分开后，地图可以很大，
        但每次查询仍然只和角色尺寸、瓦片尺寸有关。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>24 · 变换矩阵与逆变换</h2>
    <p>
      把二维点写成列向量 <code>[x, y, 1]ᵀ</code>，平移、旋转、缩放与剪切就能统一进一个
      3×3 仿射矩阵。组合顺序 <code>M = T · R · Sh · S</code> 从右往左作用：
      先缩放，再剪切、旋转，最后平移。逆矩阵把世界坐标送回局部，
      鼠标拾取只需要 <code>local = M⁻¹ · world</code>，再做一次局部矩形包含判断。
      <code>det = 0</code> 时图形被压扁，逆矩阵不存在。
    </p>
    <div data-code-matrices></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>变换</th><th>矩阵</th><th>注意</th></tr>
        </thead>
        <tbody>
          <tr><td>平移</td><td><code>[1 0 tx; 0 1 ty; 0 0 1]</code></td><td>放在组合的最左侧</td></tr>
          <tr><td>缩放</td><td><code>diag(sx, sy, 1)</code></td><td>sx ≠ sy 时是非等比缩放</td></tr>
          <tr><td>旋转</td><td><code>[cosθ −sinθ 0; sinθ cosθ 0; 0 0 1]</code></td><td>Canvas 的 y 向下，正 θ 看起来是顺时针</td></tr>
          <tr><td>剪切</td><td><code>[1 kx 0; ky 1 0; 0 0 1]</code></td><td>只保持平行关系，不保持角度</td></tr>
          <tr><td>逆矩阵</td><td><code>1/det · [d −c cf−de; −b a be−af; 0 0 1]</code></td><td>det = ad − bc；为 0 时不可逆</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">拾取要逆完整变换链</p>
      <p>
        如果绘制时叠加了相机或父节点矩阵，鼠标拾取要逆的是“局部 → 屏幕”的完整矩阵链，
        而不是只逆物体自己的模型矩阵。本章为了看清矩阵本身省略了相机；
        在真实项目里，先组合 <code>view · model</code>，再把它的逆作用到指针上。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>25 · 决策树与行为树</h2>
    <p>
      决策树从根到叶只回答一条问题链，每个问题只有 yes / no 两个出口，叶子给出动作。
      行为树用组合节点复用分支：<code>selector</code> 选第一个 success / running 的孩子，
      <code>sequence</code> 要求所有孩子 success；动作返回 <code>running</code> 表示跨帧继续。
      每帧都从根重新求值，高优先级分支可以抢占低优先级 running 分支并调用它的
      <code>reset()</code>。
    </p>
    <div data-code-ai></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>节点</th><th>返回 success</th><th>遇到 running</th></tr>
        </thead>
        <tbody>
          <tr><td><code>selector</code></td><td>第一个 success 或 running 的孩子</td><td>立即选中并返回 running</td></tr>
          <tr><td><code>sequence</code></td><td>所有孩子都 success</td><td>立即返回 running，后续孩子本帧不执行</td></tr>
          <tr><td><code>condition</code></td><td><code>test</code> 为真</td><td>不存在 running</td></tr>
          <tr><td><code>action</code></td><td>由动作自己决定</td><td>下一帧继续执行</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">两种结构不是互斥的</p>
      <p>
        决策树适合一次性选择或规则稳定的 NPC；行为树适合持续运行、行为会互相打断的 AI。
        行为树可能在多个分支重复检查同一个条件，先把感知算成一份快照，
        再让条件读快照，可以避免重复的射线检测。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>26 · 受击反馈</h2>
    <p>
      持续接触的伤害必须被无敌帧（I-Frames）切成有间隔的单次结算，否则 30–60fps 的下
      每帧伤害会在不到一秒内清空生命。击退把输入速度与冲量分开，冲量用
      <code>v · e^(−k·dt)</code> 衰减，因此结果与帧率无关。角落修正只在上升时生效：
      角色边缘与天花板边缘的水平差小于 <code>maxNudge</code> 时横向推入缺口，否则按撞头处理。
    </p>
    <div data-code-hit></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>机制</th><th>判据</th><th>失败时的退路</th></tr>
        </thead>
        <tbody>
          <tr><td>无敌帧</td><td><code>remaining &gt; 0</code> 时拒绝伤害</td><td>窗口结束后的接触重新结算一次</td></tr>
          <tr><td>击退惯性</td><td>冲量独立于输入，按指数衰减</td><td>短 hit-stun 结束，输入重新接管</td></tr>
          <tr><td>角落修正</td><td>仅上升；边缘差 &lt; <code>maxNudge</code></td><td>超出阈值则 bonk：清零竖直速度</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">参数从规则反推</p>
      <p>
        无敌时长由“同一段接触应该扣几次”和敌人的攻击间隔决定，而不是随手填一个秒数；
        <code>maxNudge</code> 应小于角色半宽，避免把明显的正面撞击也推成边缘穿越；
        阻尼系数由“击退后大约滑多远”反推，并用 1 步与 60 步的测试确认帧率无关。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>27 · 存档序列化与版本迁移</h2>
    <p>
      存档是一条数据契约：写出带 <code>version</code> 的对象，读取时先解析、再迁移、
      最后逐字段校验。迁移链单向执行，每一段只关心相邻两个版本；新增 v4 时只写
      <code>v3 → v4</code>。解析失败或校验失败都保留当前运行时状态，不要让半份存档进入游戏。
    </p>
    <div data-code-save></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>变化</th><th>做法</th><th>风险</th></tr>
        </thead>
        <tbody>
          <tr><td>新增可选字段</td><td>读取时给默认值，不必升版本</td><td>默认值选错会改变老玩家体验</td></tr>
          <tr><td>字段改名或改变类型</td><td>升版本 + 写迁移函数</td><td>忘记迁移会让旧存档整份失效</td></tr>
          <tr><td>删除字段</td><td>保留解析路径，迁移时丢弃</td><td>回滚到旧版本后字段不见了</td></tr>
          <tr><td>重命名存档键</td><td>先读旧键，再写新键</td><td>直接换键等于清空所有玩家进度</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">迁移后仍要校验</p>
      <p>
        迁移负责“结构对上”，校验负责“值可信”。<code>hp</code> 越界、<code>coreIds</code>
        重复、<code>settings</code> 缺字段，都应该在返回存档前被拦下。
      </p>
    </div>
  </section>

  <section class="ref-section">
    <h2>28 · 暂停与场景流</h2>
    <p>
      场景栈的栈顶是当前场景；<code>push</code> 暂停下层，<code>pop</code> 恢复新的栈顶，
      <code>replace</code> 只换栈顶名字。暂停不是“停止游戏”，而是压上一层不更新下层的 UI。
      加载闸门满足任意一条就要等玩家按键：目标区域可能不安全，或加载界面上有文字。
    </p>
    <div data-code-scene></div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>操作</th><th>栈（底 → 顶）</th><th>谁在更新</th></tr>
        </thead>
        <tbody>
          <tr><td>开局</td><td><code>[room-a]</code></td><td>房间 A</td></tr>
          <tr><td>进门</td><td><code>[room-a, loading]</code></td><td>加载层</td></tr>
          <tr><td>加载完成</td><td><code>[room-a, room-b]</code></td><td>房间 B</td></tr>
          <tr><td>暂停</td><td><code>[room-a, room-b, pause]</code></td><td>只有暂停菜单</td></tr>
          <tr><td>继续</td><td><code>[room-a, room-b]</code></td><td>房间 B 恢复</td></tr>
        </tbody>
      </table>
    </div>
    <div class="callout">
      <p class="callout-title">同一按键在不同层有不同含义</p>
      <p>
        <code>E</code> 在房间里是交互，在加载界面是确认；<code>Esc</code> 在房间是暂停，
        在暂停菜单是继续。输入先经过栈顶，每一层只声明自己关心的键，避免全局输入表互相覆盖。
      </p>
    </div>
  </section>

  <section class="ref-section ref-index">
    <h2>章节索引</h2>
    <div class="ref-links" data-chapter-links></div>
  </section>
`;

const saveRefCode = `const SAVE_VERSION = 3;

function saveGame(state: GameState): string {
  return JSON.stringify({
    version: SAVE_VERSION,
    player: state.player,
    checkpoint: state.checkpoint,
    hp: state.hp,
    coreIds: state.coreIds,
    playTime: state.playTime,
    deaths: state.deaths,
    settings: state.settings,
  }, null, 2);
}

function loadGame(raw: string): GameSaveV3 | null {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null; // 文本损坏：保留当前状态
  }

  while ((data.version as number) < SAVE_VERSION) {
    const migration = MIGRATIONS.find((m) => m.from === data.version);
    if (!migration) return null;
    data = migration.migrate(data);
    data.version = migration.to;
  }

  return validateSaveV3(data)
    ? (data as unknown as GameSaveV3)
    : null;
}

const MIGRATIONS = [
  {
    from: 1,
    to: 2,
    label: "cores 数量 → coreIds；补 checkpoint",
    migrate: (input: Record<string, unknown>) => ({
      ...input,
      checkpoint: input.player,
      coreIds: Array.from(
        { length: Number(input.cores) },
        (_, i) => "core-" + (i + 1),
      ),
    }),
  },
  {
    from: 2,
    to: 3,
    label: "补 deaths 与 settings 默认值",
    migrate: (input: Record<string, unknown>) => ({
      ...input,
      deaths: 0,
      settings: { reducedMotion: false, assistMode: false },
    }),
  },
];`;

const sceneRefCode = `class SceneStack {
  private layers = [{ name: "room-a", paused: false }];

  push(name: string): void {
    this.layers.at(-1)!.paused = true; // 压住下层
    this.layers.push({ name, paused: false });
  }

  pop(): string | null {
    if (this.layers.length <= 1) return null;
    const removed = this.layers.pop()!;
    this.layers.at(-1)!.paused = false; // 恢复新的栈顶
    return removed.name;
  }

  replace(name: string): void {
    this.layers.at(-1)!.name = name; // 深度与下层暂停状态都不变
  }
}

function decideLoadingGate(areaSafe: boolean, hasText: boolean) {
  const reasons: string[] = [];
  if (!areaSafe) reasons.push("目标区域可能不安全");
  if (hasText) reasons.push("加载界面上有文字");
  return { prompt: reasons.length > 0, reasons };
}

// 只更新栈顶；暂停层下面的场景保持原状
function update(dt: number): void {
  const top = stack.current;
  if (top.name === "pause") return;
  if (top.name === "loading") updateLoading(dt);
  else updateRoom(dt);
}`;

export function renderReference(root: HTMLElement): void {
  root.innerHTML = template;

  const printBtn = root.querySelector<HTMLButtonElement>("[data-print]");
  printBtn?.addEventListener("click", () => window.print());

  const loopSlot = root.querySelector<HTMLElement>("[data-code-loop]");
  loopSlot?.append(
    codeBlock(
      "main-loop.ts",
      `const MAX_DT = 0.1;
let last = performance.now();

function frame(now: number) {
  const dt = Math.min((now - last) / 1000, MAX_DT);
  last = now;

  update(dt);   // 物理、动画、AI
  draw();       // 清屏 + 按层级绘制
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);`,
    ),
    codeBlock(
      "fixed-step-accumulator.ts",
      `const STEP = 1 / 60;
let accumulator = 0;

function updateFrame(frameTime: number) {
  accumulator += Math.min(frameTime, 0.25);
  while (accumulator >= STEP) {
    update(STEP);
    accumulator -= STEP;
  }
  draw();
}`,
    ),
  );

  const vectorSlot = root.querySelector<HTMLElement>("[data-code-vector]");
  vectorSlot?.append(
    codeBlock(
      "vectors.ts",
      `const desired = sub(target, position);
const direction = normalize(desired);
const distance = length(desired);

if (distance > 4) {
  velocity = add(velocity, scale(direction, acceleration * dt));
}

velocity = clampLength(velocity, maxSpeed);
position = add(position, scale(velocity, dt));`,
    ),
  );

  const collisionSlot = root.querySelector<HTMLElement>("[data-code-collision]");
  collisionSlot?.append(
    codeBlock(
      "collision.ts",
      `// AABB
a.x < b.x + b.w &&
a.x + a.w > b.x &&
a.y < b.y + b.h &&
a.y + a.h > b.y

// 圆与圆：比较距离的平方
const dx = b.x - a.x;
const dy = b.y - a.y;
const radiusSum = a.r + b.r;
dx * dx + dy * dy < radiusSum * radiusSum

// 点是否在矩形内
px >= rect.x && px <= rect.x + rect.w &&
py >= rect.y && py <= rect.y + rect.h`,
    ),
  );

  const responseSlot = root.querySelector<HTMLElement>("[data-code-response]");
  responseSlot?.append(
    codeBlock(
      "collision-response.ts",
      `// 分轴互锁：x 移动完立刻解算，再处理 y
player.x += velocity.x * dt;
for (const solid of solids) {
  if (!aabbOverlap(player, solid)) continue;
  player.x = velocity.x > 0
    ? solid.x - player.w
    : solid.x + solid.w;
  velocity.x = 0;
  break;
}

player.y += velocity.y * dt;
for (const solid of solids) {
  if (!aabbOverlap(player, solid)) continue;
  player.y = velocity.y > 0
    ? solid.y - player.h
    : solid.y + solid.h;
  velocity.y = 0;
  break;
}

// 通用写法：减掉法线方向的速度分量
const normalSpeed = velocity.x * normal.x + velocity.y * normal.y;
if (normalSpeed < 0) {
  velocity.x -= normal.x * normalSpeed;
  velocity.y -= normal.y * normalSpeed;
}`,
    ),
  );

  const cameraSlot = root.querySelector<HTMLElement>("[data-code-camera]");
  cameraSlot?.append(
    codeBlock(
      "camera.ts",
      `// 世界 → 屏幕
const sx = worldX - camera.x;
const sy = worldY - camera.y;

// 屏幕 → 世界
const wx = screenX + camera.x;
const wy = screenY + camera.y;

// 绘制世界
ctx.save();
ctx.translate(-camera.x, -camera.y);
drawWorld();
ctx.restore();
drawUI();

// 帧率无关的平滑跟随
const t = 1 - Math.exp(-followSpeed * dt);
camera.x += (targetX - camera.x) * t;
camera.y += (targetY - camera.y) * t;`,
    ),
  );

  const canvasSlot = root.querySelector<HTMLElement>("[data-code-canvas]");
  canvasSlot?.append(
    codeBlock(
      "hi-dpi-canvas.ts",
      `const dpr = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = Math.round(cssWidth * dpr);
canvas.height = Math.round(cssHeight * dpr);
canvas.style.width = cssWidth + "px";
canvas.style.height = cssHeight + "px";

const ctx = canvas.getContext("2d")!;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
// 之后所有绘制都按 CSS 像素书写

ctx.clearRect(0, 0, cssWidth, cssHeight);
// 或者用背景色铺满
ctx.fillStyle = "#0d1117";
ctx.fillRect(0, 0, cssWidth, cssHeight);`,
    ),
  );

  const sceneTreeSlot = root.querySelector<HTMLElement>("[data-code-scene-tree]");
  sceneTreeSlot?.append(
    codeBlock(
      "scene-tree.ts",
      `// 局部点 → 世界点：缩放 → 旋转 → 平移
const cos = Math.cos(parent.rotation);
const sin = Math.sin(parent.rotation);
const worldX = parent.x + (local.x * cos - local.y * sin) * parent.scale;
const worldY = parent.y + (local.x * sin + local.y * cos) * parent.scale;

// 子节点的世界变换
const childWorld = {
  x: worldX,
  y: worldY,
  rotation: parent.rotation + local.rotation,
  scale: parent.scale * local.scale,
};

// 父节点先更新，子节点再使用它的世界变换
function update(node, parentWorld) {
  node.world = parentWorld
    ? compose(parentWorld, node.local)
    : { ...node.local };

  for (const child of node.children) {
    child.update(node.world);
  }
}`,
    ),
  );

  const pathfindingSlot = root.querySelector<HTMLElement>("[data-code-pathfinding]");
  pathfindingSlot?.append(
    codeBlock(
      "astar.ts",
      `function manhattan(a: GridPoint, b: GridPoint): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

const open = [{ point: start, g: 0, h: manhattan(start, goal) }];
const closed = new Set<string>();
const cameFrom = new Map<string, GridPoint>();

while (open.length > 0) {
  // 教学版：线性扫描最小 f；生产版用二叉堆
  open.sort((a, b) => a.g + a.h - (b.g + b.h));
  const current = open.shift()!;
  if (closed.has(key(current.point))) continue;
  closed.add(key(current.point));

  if (samePoint(current.point, goal)) break;

  for (const neighbor of neighbors(current.point)) {
    if (blocked.has(key(neighbor))) continue;
    const g = current.g + 1;
    cameFrom.set(key(neighbor), current.point);
    open.push({ point: neighbor, g, h: manhattan(neighbor, goal) });
  }
}

// 沿父指针回溯，再反转
const path: GridPoint[] = [goal];
while (!samePoint(path[0], start)) {
  const parent = cameFrom.get(key(path[0]));
  if (!parent) return null; // 不可达
  path.unshift(parent);
}`,
    ),
  );

  const prototypeSlot = root.querySelector<HTMLElement>("[data-code-prototype]");
  prototypeSlot?.append(
    codeBlock(
      "prototype-frame.ts",
      `// 一帧的胶水顺序：输入 → 移动/碰撞 → AI → 摄像机 → 绘制
function frame(dt: number): void {
  if (state === "playing") {
    movePlayer(dt);      // 读输入，归一化方向，分轴解算
    moveEnemy(dt);       // 按需重算 A*，再沿 waypoint 前进
    collectPickups();    // AABB 重叠
    checkCaught();       // 敌人碰到玩家
  }
  followCamera(dt);      // 用更新后的玩家位置
  draw();                // 最后才清屏、绘制
}`,
    ),
  );

  const fsmSlot = root.querySelector<HTMLElement>("[data-code-fsm]");
  fsmSlot?.append(
    codeBlock(
      "finite-state-machine.ts",
      `type State = "patrol" | "chase" | "search" | "return";

interface Context {
  guard: Vec2;
  player: Vec2;
  lastSeen: Vec2;
  lostTimer: number;
}

const states: Record<State, StateDefinition<State, Context>> = {
  patrol: {
    update(ctx, dt) {
      if (canSee(ctx)) return "chase";
      moveAlongPatrol(ctx, dt);
      return null;
    },
  },
  chase: {
    enter(ctx) { ctx.lostTimer = 0; },
    update(ctx, dt) {
      if (canSee(ctx)) {
        ctx.lastSeen = { ...ctx.player };
        ctx.lostTimer = 0;
        return null;
      }
      ctx.lostTimer += dt;
      return ctx.lostTimer > 0.8 ? "search" : null;
    },
  },
  search: { update(ctx, dt) { /* ... */ return null; } },
  return: { update(ctx, dt) { /* ... */ return null; } },
};

let current: State = "patrol";

function transition(next: State, ctx: Context): void {
  if (next === current) return;
  states[current].exit?.(ctx);
  current = next;
  states[next].enter?.(ctx);
}

function update(ctx: Context, dt: number): void {
  const next = states[current].update(ctx, dt);
  if (next !== null) transition(next, ctx);
}`,
    ),
  );

  const broadPhaseSlot = root.querySelector<HTMLElement>("[data-code-broad-phase]");
  broadPhaseSlot?.append(
    codeBlock(
      "broad-phase.ts",
      `const tree = buildQuadTree(items, world, {
  capacity: 4,
  maxDepth: 5,
});

// 宽阶段：四叉树分组 + AABB 相交，得到候选对
const candidates = collectPairs(tree);

// 窄阶段：圆与圆的精确判断
const contacts = candidates.filter(({ a, b }) =>
  circleOverlap(circleOf(a.value), circleOf(b.value)),
);

// 暴力法需要检查的组合数
const allPairs = (items.length * (items.length - 1)) / 2;`,
    ),
  );

  const objectPoolSlot = root.querySelector<HTMLElement>("[data-code-object-pool]");
  objectPoolSlot?.append(
    codeBlock(
      "object-pool.ts",
      `const pool = new ObjectPool<Bullet>({
  capacity: 180,
  create: (slot) => ({ slot, uses: 0, x: 0, y: 0, vx: 0, vy: 0 }),
});

function fire(): boolean {
  const bullet = pool.acquire();
  if (!bullet) return false; // 池满：丢弃、扩容或提前回收

  bullet.x = turret.x;
  bullet.y = turret.y;
  bullet.vx = Math.cos(angle) * BULLET_SPEED;
  bullet.vy = Math.sin(angle) * BULLET_SPEED;
  return true;
}

function recycle(bullet: Bullet): void {
  pool.release(bullet);
}`,
    ),
  );

  const jumpSlot = root.querySelector<HTMLElement>("[data-code-jump]");
  jumpSlot?.append(
    codeBlock(
      "jump-forgiveness.ts",
      `function updateJump(dt: number, grounded: boolean) {
  if (grounded) {
    coyoteRemaining = coyoteWindow;
    wasGrounded = true;
  } else if (wasGrounded) {
    coyoteRemaining = coyoteWindow; // 刚离开地面，开始倒计时
    wasGrounded = false;
  } else {
    coyoteRemaining = Math.max(0, coyoteRemaining - dt);
  }

  if (pressed) {
    pressed = false;
    if (grounded || coyoteRemaining > 0) {
      const source = grounded ? "ground" : "coyote";
      coyoteRemaining = 0;
      bufferRemaining = 0;
      wasGrounded = false;
      return source;
    }
  }
  if (bufferRemaining > 0 && grounded) {
    coyoteRemaining = 0;
    bufferRemaining = 0;
    wasGrounded = false;
    return "buffer";
  }

  bufferRemaining = Math.max(0, bufferRemaining - dt);
  return null;
}

// 主循环：按下沿 → 物理/碰撞 → 消费跳跃请求
const jumpDown = keyboard.isDown(" ", "w", "arrowup");
if (jumpDown && !jumpWasDown) jump.press();
jumpWasDown = jumpDown;

moveAndCollide(dt); // grounded 在这一步更新

const source = updateJump(dt, grounded);
if (source !== null) {
  velocityY = -JUMP_SPEED;
  grounded = false;
}`,
    ),
  );

  const animationSlot = root.querySelector<HTMLElement>("[data-code-animation]");
  animationSlot?.append(
    codeBlock(
      "sprite-animation.ts",
      `// 源矩形：线性帧号 → 精灵表里的格子
const col = frame % SHEET_COLS;
const row = Math.floor(frame / SHEET_COLS);

ctx.imageSmoothingEnabled = false;
ctx.drawImage(
  sheet,
  col * CELL_W, row * CELL_H, CELL_W, CELL_H,
  dx, dy, CELL_W * scale, CELL_H * scale,
);

// 时间累加器：够一帧才推进，动画 fps 与渲染 fps 解耦
elapsed += dt;
while (elapsed >= 1 / fps) {
  elapsed -= 1 / fps;

  if (frameIndex < frames.length - 1) {
    frameIndex += 1;
  } else if (loop) {
    frameIndex = 0;
  } else {
    elapsed = 0; // 非循环片段停在最后一帧
    break;
  }
}`,
    ),
  );

  const viewportSlot = root.querySelector<HTMLElement>("[data-code-viewport]");
  viewportSlot?.append(
    codeBlock(
      "virtual-resolution.ts",
      `const buffer = document.createElement("canvas");
buffer.width = VIRTUAL_W;
buffer.height = VIRTUAL_H;
const bctx = buffer.getContext("2d")!;
bctx.imageSmoothingEnabled = false;

// 游戏只按虚拟分辨率绘制
bctx.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);
drawGame(bctx, world, camera);

// 贴合：保证整张画面都放得下；整数：只取完整像素倍率
const fitScale = Math.min(windowW / VIRTUAL_W, windowH / VIRTUAL_H);
const scale = integer
  ? Math.max(1, Math.floor(fitScale))
  : fitScale;
const drawW = VIRTUAL_W * scale;
const drawH = VIRTUAL_H * scale;

ctx.imageSmoothingEnabled = smoothing;
ctx.drawImage(
  buffer,
  0, 0, VIRTUAL_W, VIRTUAL_H,
  (windowW - drawW) / 2, (windowH - drawH) / 2, drawW, drawH,
);`,
    ),
  );

  const depthSlot = root.querySelector<HTMLElement>("[data-code-depth]");
  depthSlot?.append(
    codeBlock(
      "draw-order.ts",
      `// 固定层：远 → 近
drawSky();
drawFarRidge();
drawGround();

// 同一行走平面：图层优先，其次脚点 Y
const ordered = sortForDrawing([...props, ...actors]);
for (const entity of ordered) {
  drawEntity(entity);
}

// 固定前景与屏幕空间 UI
drawForeground();
drawHud();

// 核心排序（稳定：相同键保持输入顺序）
function sortForDrawing(items) {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) =>
      a.item.layer - b.item.layer ||
      a.item.footY - b.item.footY ||
      a.index - b.index
    )
    .map(({ item }) => item);
}`,
    ),
  );

  const proceduralSlot = root.querySelector<HTMLElement>("[data-code-procedural]");
  proceduralSlot?.append(
    codeBlock(
      "procedural.ts",
      `// 同 seed + 同参数 → 同一条伪随机序列
const cave = generateCave({
  seed: 50,
  width: 56,
  height: 28,
  fill: 0.62,
  smoothSteps: 3,
});

// 生成之后验货：四邻域 Flood Fill
const regions = findCaveRegions(cave);
const main = regions[0]; // 面积最大的连通区
const reachable = main.size / countFloors(cave);

// 出口、出生点等关键对象从 main.cells 里选，
// 不要从所有地面格子里随机挑。`,
    ),
  );

  const satSlot = root.querySelector<HTMLElement>("[data-code-sat]");
  satSlot?.append(
    codeBlock(
      "sat.ts",
      `// 候选轴：两个凸多边形的边法线，平行方向去重
const axes = collectAxes(a, b);

for (const axis of axes) {
  const pa = projectPolygon(a, axis);
  const pb = projectPolygon(b, axis);
  const overlap =
    Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);

  if (overlap <= 0) {
    return { colliding: false, axis }; // 找到分离轴
  }
}

// 所有候选轴都重叠，才判定碰撞
return { colliding: true };`,
    ),
  );

  const sweptSlot = root.querySelector<HTMLElement>("[data-code-swept]");
  sweptSlot?.append(
    codeBlock(
      "swept.ts",
      `// deltaX / deltaY > 0 时；负方向把 entry/exit 对调，
// delta = 0 时只有区间已重叠才可能相交
const xEntry = (solid.x - (moving.x + moving.w)) / deltaX;
const xExit = (solid.x + solid.w - moving.x) / deltaX;
const yEntry = (solid.y - (moving.y + moving.h)) / deltaY;
const yExit = (solid.y + solid.h - moving.y) / deltaY;

const entry = Math.max(xEntry, yEntry);
const exit = Math.min(xExit, yExit);
if (entry > exit || entry > 1 || exit < 0) return miss;

const hit = sweptAABB(bullet, wall, vx * dt, vy * dt);
if (hit.hit && !hit.startedOverlapping) {
  // time 是整段位移的比例：0 = 帧首，1 = 帧末
  bullet.x += vx * dt * hit.time;
  bullet.y += vy * dt * hit.time;

  // normal 从墙面指向移动体；沿它清零朝向墙面的速度
  const into = vx * hit.normal.x + vy * hit.normal.y;
  if (into < 0) {
    vx -= hit.normal.x * into;
    vy -= hit.normal.y * into;
  }
}`,
    ),
  );

  const mazeSlot = root.querySelector<HTMLElement>("[data-code-maze]");
  mazeSlot?.append(
    codeBlock(
      "maze.ts",
      `const maze = generateMaze({
  seed: 19,
  width: 27,
  height: 15,
  algorithm: "binary-tree",
});

const stats = mazeStats(maze);
// 完美迷宫：carvedLinks = N − 1、passageTiles = 2N − 1
// deadEnds 与 solutionLength 因算法而异，connected 应为 true

const path = solveMaze(maze); // 瓦片索引数组；不可达返回 []`,
    ),
  );

  const eventsSlot = root.querySelector<HTMLElement>("[data-code-events]");
  eventsSlot?.append(
    codeBlock(
      "events.ts",
      `type GameEvents = {
  "coin:collected": { value: number };
  "enemy:defeated": { id: string };
};

const bus = createEventBus<GameEvents>();

const onCoin = ({ value }: GameEvents["coin:collected"]) => {
  hud.gold += value;
};
const offHud = bus.on("coin:collected", onCoin);

bus.once("enemy:defeated", ({ id }) => {
  achievements.unlock("first-blood", id);
});

const delivered = bus.emit("coin:collected", { value: 5 });

offHud();                            // on / once 都返回幂等取消函数
bus.off("coin:collected", onCoin);    // 或按函数引用移除
bus.listenerCount("coin:collected");  // 当前监听者数量`,
    ),
  );

  const statsSlot = root.querySelector<HTMLElement>("[data-code-stats]");
  statsSlot?.append(
    codeBlock(
      "frameStats.ts",
      `const stats = new FrameStatsBuffer({
  capacity: 150,
  budgetMs: 1000 / 60,
});

let last = performance.now();
function frame(now: number) {
  stats.push(now - last); // 相邻 rAF 时间戳；不要用被夹住的 dt
  last = now;

  const s = stats.summary();
  // s.meanMs / s.fps / s.p50Ms / s.p95Ms / s.maxMs
  // s.overBudget / s.overBudgetRatio / s.budgetMs

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

stats.reset(); // 清空当前窗口，容量与预算保持`,
    ),
  );

  const raycastSlot = root.querySelector<HTMLElement>("[data-code-raycast]");
  raycastSlot?.append(
    codeBlock(
      "raycast.ts",
      `// 射线：origin + dir * t，dir 是单位向量，t 即距离
const hit = raycastNearest(origin, dir, { rects, circles }, maxDistance);

hit.hit;       // 是否命中
hit.distance;  // 到命中点的距离；未命中为 Infinity
hit.point;     // 命中点
hit.normal;    // 表面法线，指向射线来源；inside 时为零向量
hit.inside;    // 起点已在形状内部
hit.kind;      // "rect" | "circle" | null
hit.index;     // 命中形状在对应数组里的下标

// 视线：长度正好等于两点距离的射线
const sight = lineOfSight(from, to, { rects, circles });
sight.clear;   // 中间没有遮挡
sight.hit;     // 挡住视线的形状；通畅时为 null

// 视野 = 半径 + 视线
const sees = distance <= visionRadius && sight.clear;`,
    ),
  );

  const tilemapSlot = root.querySelector<HTMLElement>("[data-code-tilemap]");
  tilemapSlot?.append(
    codeBlock(
      "tilemap.ts",
      `const map = createTileMap(rows, {
  tileWidth: 32,
  tileHeight: 32,
});

// 像素 → 瓦片：格线归入正方向那一格
const tx = Math.floor((x - map.originX) / map.tileWidth);
const ty = Math.floor((y - map.originY) / map.tileHeight);

// 只查询玩家 AABB 覆盖的格子
const query = queryTiles(map, playerRect);
const solids = query.tiles.filter(
  (tile) => tile.value === TILE_SOLID,
);

// 分轴解算：先 x 后 y
const moved = moveRectThroughTiles(map, playerRect, vx * dt, vy * dt);
player.x = moved.x;
player.y = moved.y;
moved.hitX;       // 撞到左右墙
moved.hitY;       // 撞到地面或天花板
moved.grounded;   // 向下撞到地面
moved.checks;     // 两遍查询检查的瓦片槽位

// 格子移动：只检查目标格，再用 offset 补间
if (!isSolidAt(map, next.x, next.y)) {
  player.tileX = next.x;
  player.tileY = next.y;
}`,
    ),
  );

  const matricesSlot = root.querySelector<HTMLElement>("[data-code-matrices]");
  matricesSlot?.append(
    codeBlock(
      "matrix.ts",
      `// 列向量约定：world = M · local
const model = composeMatrices(
  translationMatrix(anchor.x, anchor.y),
  rotationMatrix(angle),
  shearMatrix(shearX, 0),
  scalingMatrix(scaleX, scaleY),
);

const world = applyMatrix(model, localPoint);

// 世界点 → 局部点：鼠标拾取
const inverse = invertMatrix(model);
if (!inverse) {
  // det = 0：图形被压扁，无法唯一还原
  return;
}
const local = applyMatrix(inverse, pointerWorld);
const picked = pointInRect(local.x, local.y, localRect);

determinant(model); // 线性部分的面积倍率 ad − bc`,
    ),
  );

  const aiSlot = root.querySelector<HTMLElement>("[data-code-ai]");
  aiSlot?.append(
    codeBlock(
      "aiTree.ts",
      `// 行为树：每帧从根重新求值
const guard = createBehaviorTree(
  selector("root", "守卫 AI",
    sequence("branch-attack", "攻击",
      condition("canSee", "看见玩家", (s) => s.canSee),
      condition("inRange", "进入攻击距离", (s) => s.inRange),
      action("act-attack", "攻击", (s) => attack(s.dt)),
    ),
    sequence("branch-chase", "追击",
      condition("canSee", "看见玩家", (s) => s.canSee),
      action("act-chase", "追击", (s) => chase(s.dt)),
    ),
    sequence("branch-search", "搜索",
      condition("hasTarget", "有可疑目标", (s) => s.hasTarget),
      action("act-search", "搜索", (s) => search(s.dt)),
    ),
    action("act-patrol", "巡逻", (s) => patrol(s.dt)),
  ),
);

// 决策树：一次调用只走一条根到叶路径
const result = decide(
  question("canSee", "看见玩家？", (s) => s.canSee,
    question("inRange", "在攻击范围内？", (s) => s.inRange,
      leaf("attack", "攻击", "ATTACK"),
      leaf("chase", "追击", "CHASE"),
    ),
    question("hasTarget", "还有可疑目标？", (s) => s.hasTarget,
      leaf("search", "搜索", "SEARCH"),
      leaf("patrol", "巡逻", "PATROL"),
    ),
  ),
  senses,
);`,
    ),
  );

  const hitSlot = root.querySelector<HTMLElement>("[data-code-hit]");
  hitSlot?.append(
    codeBlock(
      "hitFeedback.ts",
      `// 无敌帧：接触伤害按窗口结算，而不是每帧结算
if (invincibility.tryHit()) {
  hp = Math.max(0, hp - 5);
} else {
  // 无敌窗口内：忽略这次接触
}

// 击退：输入速度与冲量分开，冲量按帧率无关的指数衰减
player.x += (moveVx + knockVx) * dt;
knockVx = dampVelocity(knockVx, 3.2, dt);

// 上升撞到天花板边缘：在 maxNudge 内横向推入缺口
const corner = correctCeilingCorner(player, block, velocityY, 6);
if (corner.kind === "bonk") {
  player.y = corner.y;
  velocityY = corner.velocityY;
} else {
  player.x = corner.x; // nudge-left / nudge-right
}`,
    ),
  );

  const saveSlot = root.querySelector<HTMLElement>("[data-code-save]");
  saveSlot?.append(codeBlock("save-migrate.ts", saveRefCode));

  const sceneSlot = root.querySelector<HTMLElement>("[data-code-scene]");
  sceneSlot?.append(codeBlock("scene-stack.ts", sceneRefCode));

  const links = root.querySelector<HTMLElement>("[data-chapter-links]");
  if (links) {
    for (const chapter of chapters) {
      links.append(
        el(
          "a",
          { class: "ref-link", attrs: { href: `#/ch/${chapter.slug}` } },
          el("span", { class: "ref-link-num", text: chapter.number }),
          el("span", { class: "ref-link-title", text: chapter.navTitle }),
          el("span", { class: "ref-link-arrow", text: "→" }),
        ),
      );
    }
  }
}
