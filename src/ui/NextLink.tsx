/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { Link } from "react-router";

export interface NextTarget {
  slug: string;
  number: string;
  navTitle: string;
}

/** 章节末尾的“下一章”导航；传入 null 时指向速查表。 */
export function NextLink({ target }: { target: NextTarget | null }) {
  if (!target) {
    return (
      <Link className="next-link" to="/reference">
        <span className="next-link-kicker">继续查阅</span>
        <span className="next-link-title">速查表：把公式带走 →</span>
      </Link>
    );
  }

  return (
    <Link className="next-link" to={`/ch/${target.slug}`}>
      <span className="next-link-kicker">下一章 · {target.number}</span>
      <span className="next-link-title">{target.navTitle} →</span>
    </Link>
  );
}
