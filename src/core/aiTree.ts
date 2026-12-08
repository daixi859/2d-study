/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 第 25 章的“可执行教材”：决策树与行为树。
 *
 * 决策树从根到叶只走一条路径，每个问题回答 yes / no。
 * 行为树按优先级重新求值：selector 选第一个成功的孩子，sequence 要求所有孩子成功；
 * 返回 running 的行为会继续执行，但更高优先级的兄弟节点可以在下一 tick 抢占它。
 * 两种结构都不依赖 DOM，方便单独测试。
 */

/** 行为树节点一次 tick 的返回值。 */
export type NodeStatus = "success" | "failure" | "running";

export interface TreeNodeTrace {
  id: string;
  status: NodeStatus;
}

export interface TreeTickResult {
  status: NodeStatus;
  /**
   * 从根到“决定本次结果”的节点 id 路径。
   * selector 记录被选中的分支；sequence 记录最后一个执行的孩子。
   */
  path: string[];
  /** 本次 tick 访问过的所有节点，供树状图显示成功/失败/未访问。 */
  entries: TreeNodeTrace[];
  /** 实际求值的条件节点数量；动作节点不计入。 */
  checks: number;
}

export interface BehaviorNode<T> {
  readonly id: string;
  readonly label: string;
  tick(context: T): TreeTickResult;
  /** 被更高优先级分支抢占或整棵树重置时调用。 */
  reset?: () => void;
}

/** 条件节点：测试为真返回 success，否则 failure。 */
export function condition<T>(
  id: string,
  label: string,
  test: (context: T) => boolean,
): BehaviorNode<T> {
  return {
    id,
    label,
    tick(context) {
      const status: NodeStatus = test(context) ? "success" : "failure";
      return {
        status,
        path: [id],
        entries: [{ id, status }],
        checks: 1,
      };
    },
  };
}

/** 动作节点：由调用方决定返回 success / failure / running。 */
export function action<T>(
  id: string,
  label: string,
  run: (context: T) => NodeStatus,
  reset?: () => void,
): BehaviorNode<T> {
  return {
    id,
    label,
    tick(context) {
      const status = run(context);
      return {
        status,
        path: [id],
        entries: [{ id, status }],
        checks: 0,
      };
    },
    reset,
  };
}

/**
 * 顺序节点：从左到右执行孩子，全部 success 才成功。
 * 遇到 failure 立即失败；遇到 running 立即返回 running。
 */
export function sequence<T>(
  id: string,
  label: string,
  ...children: BehaviorNode<T>[]
): BehaviorNode<T> {
  return {
    id,
    label,
    tick(context) {
      const entries: TreeNodeTrace[] = [];
      let checks = 0;
      let lastPath: string[] = [];

      for (const child of children) {
        const result = child.tick(context);
        entries.push(...result.entries);
        checks += result.checks;
        lastPath = result.path;

        if (result.status !== "success") {
          entries.push({ id, status: result.status });
          return {
            status: result.status,
            path: [id, ...result.path],
            entries,
            checks,
          };
        }
      }

      entries.push({ id, status: "success" });
      return {
        status: "success",
        path: children.length > 0 ? [id, ...lastPath] : [id],
        entries,
        checks,
      };
    },
    reset() {
      for (const child of children) child.reset?.();
    },
  };
}

/**
 * 选择节点：从左到右尝试孩子，返回第一个 success 或 running。
 * 每 tick 都从第一个孩子重新求值，因此高优先级分支可以抢占正在 running 的低优先级分支；
 * 被抢占的分支会收到 reset()。
 */
export function selector<T>(
  id: string,
  label: string,
  ...children: BehaviorNode<T>[]
): BehaviorNode<T> {
  let runningChild: BehaviorNode<T> | null = null;

  return {
    id,
    label,
    tick(context) {
      const entries: TreeNodeTrace[] = [];
      let checks = 0;

      for (const child of children) {
        const result = child.tick(context);
        entries.push(...result.entries);
        checks += result.checks;

        if (result.status === "success" || result.status === "running") {
          if (runningChild && runningChild !== child) {
            runningChild.reset?.();
          }
          runningChild = result.status === "running" ? child : null;
          entries.push({ id, status: result.status });
          return {
            status: result.status,
            path: [id, ...result.path],
            entries,
            checks,
          };
        }
      }

      if (runningChild) {
        runningChild.reset?.();
        runningChild = null;
      }
      entries.push({ id, status: "failure" });
      return {
        status: "failure",
        path: [id],
        entries,
        checks,
      };
    },
    reset() {
      runningChild = null;
      for (const child of children) child.reset?.();
    },
  };
}

export interface BehaviorTree<T> {
  readonly root: BehaviorNode<T>;
  tick(context: T): TreeTickResult;
  reset(): void;
}

export function createBehaviorTree<T>(root: BehaviorNode<T>): BehaviorTree<T> {
  return {
    root,
    tick: (context) => root.tick(context),
    reset: () => root.reset?.(),
  };
}

// ---------------------------------------------------------------------------
// 决策树
// ---------------------------------------------------------------------------

export interface DecisionQuestion<T> {
  kind: "question";
  id: string;
  label: string;
  test: (context: T) => boolean;
  yes: DecisionNode<T>;
  no: DecisionNode<T>;
}

export interface DecisionLeaf {
  kind: "leaf";
  id: string;
  label: string;
  action: string;
}

export type DecisionNode<T> = DecisionQuestion<T> | DecisionLeaf;

export function question<T>(
  id: string,
  label: string,
  test: (context: T) => boolean,
  yes: DecisionNode<T>,
  no: DecisionNode<T>,
): DecisionQuestion<T> {
  return { kind: "question", id, label, test, yes, no };
}

export function leaf(id: string, label: string, action: string): DecisionLeaf {
  return { kind: "leaf", id, label, action };
}

export interface DecisionTrace {
  id: string;
  /** 问题节点的回答；叶节点为 null。 */
  answer: boolean | null;
}

export interface DecisionResult {
  action: string;
  leafId: string;
  /** 从根问题到叶子节点的 id 路径。 */
  path: string[];
  /** 实际访问的问题与最终叶子，供流程图高亮。 */
  entries: DecisionTrace[];
  /** 求值的问题数量。 */
  checks: number;
}

/** 从根到叶求值一次决策树。 */
export function decide<T>(
  root: DecisionNode<T>,
  context: T,
): DecisionResult {
  let node: DecisionNode<T> = root;
  const path: string[] = [];
  const entries: DecisionTrace[] = [];
  let checks = 0;

  while (node.kind === "question") {
    const answer = node.test(context);
    checks += 1;
    path.push(node.id);
    entries.push({ id: node.id, answer });
    node = answer ? node.yes : node.no;
  }

  path.push(node.id);
  entries.push({ id: node.id, answer: null });
  return {
    action: node.action,
    leafId: node.id,
    path,
    entries,
    checks,
  };
}
