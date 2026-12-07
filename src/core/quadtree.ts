/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 10 章的宽阶段（broad phase）空间索引：用四叉树把 AABB 分组，
 * 只把同一节点或父子节点里的对象配成候选对，再交给窄阶段精检。
 */
export interface Aabb {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** id 必须在同一棵树里唯一，pair 去重依赖它。 */
export interface QuadItem<T> {
  id: number;
  bounds: Aabb;
  value: T;
}

export interface QuadTreeOptions {
  /** 一个节点在分裂前最多直接保存多少个对象。 */
  capacity?: number;
  /** 最大递归深度，防止极小对象无限细分。 */
  maxDepth?: number;
}

export interface QuadNode<T> {
  readonly bounds: Aabb;
  readonly depth: number;
  /** 直接保存在这个节点、没有继续下放到子节点的对象。 */
  readonly items: readonly QuadItem<T>[];
  readonly children: readonly QuadNode<T>[] | null;
}

export interface QuadPair<T> {
  a: QuadItem<T>;
  b: QuadItem<T>;
}

interface MutableNode<T> {
  bounds: Aabb;
  depth: number;
  items: QuadItem<T>[];
  children: MutableNode<T>[] | null;
}

function contains(outer: Aabb, inner: Aabb): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

function overlaps(a: Aabb, b: Aabb): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function makeChild<T>(bounds: Aabb, depth: number): MutableNode<T> {
  return { bounds, depth, items: [], children: null };
}

function subdivide<T>(node: MutableNode<T>): void {
  const { x, y, w, h } = node.bounds;
  const halfW = w / 2;
  const halfH = h / 2;
  const depth = node.depth + 1;
  node.children = [
    makeChild<T>({ x, y, w: halfW, h: halfH }, depth),
    makeChild<T>({ x: x + halfW, y, w: halfW, h: halfH }, depth),
    makeChild<T>({ x, y: y + halfH, w: halfW, h: halfH }, depth),
    makeChild<T>({ x: x + halfW, y: y + halfH, w: halfW, h: halfH }, depth),
  ];
}

/** 找到能完整容纳 bounds 的子节点；跨过分界线的对象没有这样的子节点。 */
function childContaining<T>(
  node: MutableNode<T>,
  bounds: Aabb,
): MutableNode<T> | null {
  if (!node.children) return null;
  for (const child of node.children) {
    if (contains(child.bounds, bounds)) return child;
  }
  return null;
}

function insert<T>(
  node: MutableNode<T>,
  item: QuadItem<T>,
  capacity: number,
  maxDepth: number,
): void {
  const child = childContaining(node, item.bounds);
  if (child) {
    insert(child, item, capacity, maxDepth);
    return;
  }

  if (node.children) {
    // 对象跨过了子节点的分界线，留在父节点，避免在两个子树里重复保存。
    node.items.push(item);
    return;
  }

  if (node.items.length < capacity || node.depth >= maxDepth) {
    node.items.push(item);
    return;
  }

  subdivide(node);
  const existing = node.items;
  node.items = [];
  for (const old of existing) {
    const target = childContaining(node, old.bounds);
    if (target) insert(target, old, capacity, maxDepth);
    else node.items.push(old);
  }
  insert(node, item, capacity, maxDepth);
}

/**
 * 用给定对象和世界边界构建一棵四叉树。
 * 这里是“每帧重建”的教学版：对象移动后，上一帧的分区不再可靠。
 */
export function buildQuadTree<T>(
  items: readonly QuadItem<T>[],
  bounds: Aabb,
  options: QuadTreeOptions = {},
): QuadNode<T> {
  const capacity = Math.max(1, Math.floor(options.capacity ?? 4));
  const maxDepth = Math.max(0, Math.floor(options.maxDepth ?? 5));
  const root: MutableNode<T> = {
    bounds: { ...bounds },
    depth: 0,
    items: [],
    children: null,
  };

  for (const item of items) insert(root, item, capacity, maxDepth);
  return root;
}

function gatherItems<T>(node: QuadNode<T>, out: QuadItem<T>[]): void {
  out.push(...node.items);
  if (node.children) {
    for (const child of node.children) gatherItems(child, out);
  }
}

/**
 * 收集宽阶段候选对：先按四叉树分组，再只保留 AABB 相交的对。
 *
 * 关键不变量：两个 AABB 如果真的重叠，二者中至少有一个被保存在它们
 * 最低公共祖先节点上；否则它们会被完整地分进两个互不相交的子象限，
 * 因而不可能重叠。所以“父节点对象 × 整个子树”就足以覆盖所有真实碰撞；
 * 最后再用 AABB 相交过滤掉同组但离得很远的假阳性。
 */
export function collectPairs<T>(root: QuadNode<T>): QuadPair<T>[] {
  const pairs: QuadPair<T>[] = [];
  const seen = new Set<string>();

  const addPair = (a: QuadItem<T>, b: QuadItem<T>): void => {
    if (a.id === b.id) return;
    if (!overlaps(a.bounds, b.bounds)) return;
    const low = Math.min(a.id, b.id);
    const high = Math.max(a.id, b.id);
    const key = `${low}:${high}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push(a.id <= b.id ? { a, b } : { a: b, b: a });
  };

  const walk = (node: QuadNode<T>): void => {
    if (node.items.length > 0) {
      const subtree: QuadItem<T>[] = [];
      gatherItems(node, subtree);
      for (const a of node.items) {
        for (const b of subtree) addPair(a, b);
      }
    }
    if (node.children) {
      for (const child of node.children) walk(child);
    }
  };

  walk(root);
  return pairs;
}

/** 统计树中节点总数，用于调试和读数。 */
export function countNodes(node: QuadNode<unknown>): number {
  let count = 1;
  if (node.children) {
    for (const child of node.children) count += countNodes(child);
  }
  return count;
}

/** 统计树的最大深度；根节点深度为 0。 */
export function treeDepth(node: QuadNode<unknown>): number {
  if (!node.children || node.children.length === 0) return node.depth;
  let deepest = node.depth;
  for (const child of node.children) {
    deepest = Math.max(deepest, treeDepth(child));
  }
  return deepest;
}
