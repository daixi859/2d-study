/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-07
 * Author: 戴曦
 *
 * 2D 绘制顺序：先按图层分组，再在同一图层内按脚点 Y 排序。
 * 返回新数组，不修改调用方传入的实体列表。
 */

export interface DepthItem {
  /** 图层编号；数值越小越先画。 */
  layer: number;
  /** 实体脚点在屏幕/世界中的 y 坐标。 */
  footY: number;
}

/**
 * 画家算法排序：图层优先，其次脚点 Y，最后保持输入顺序。
 * 脚点越小表示越靠画面远处，应先画；近处的实体后画才能盖住远处。
 */
export function sortForDrawing<T extends DepthItem>(items: readonly T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const layer = a.item.layer - b.item.layer;
      if (layer !== 0) return layer;

      const foot = a.item.footY - b.item.footY;
      if (foot !== 0) return foot;

      return a.index - b.index;
    })
    .map(({ item }) => item);
}
