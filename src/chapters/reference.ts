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
      把七章里真正会反复用到的公式、片段与单位约定压缩到一页。适合打印，也适合在做
      原型时快速扫一眼。代码全部是 TypeScript，可直接复制。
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

  <section class="ref-section ref-index">
    <h2>章节索引</h2>
    <div class="ref-links" data-chapter-links></div>
  </section>
`;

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
