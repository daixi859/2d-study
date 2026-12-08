/*
 * 2DGD Study Lab — 基于《2D Game Development: From Zero to Hero》的学习工作区
 * 原书 © 2019-2026, The "2D Game Development: From Zero to Hero contributors"
 * 本文件采用 CC BY-NC-SA 4.0 许可：https://creativecommons.org/licenses/by-nc-sa/4.0/
 * Created On: 2026-12-04
 * Author: 戴曦
 */
import { Link, NavLink } from "react-router";
import { chapters } from "../chapters";
import { docs } from "../docs/registry";

interface NavItemProps {
  to: string;
  num: string;
  label: string;
  feature?: boolean;
}

function SideNavItem({ to, num, label, feature = false }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        ["nav-item", feature ? "nav-item-feature" : "", isActive ? "is-active" : ""]
          .filter(Boolean)
          .join(" ")
      }
    >
      <span className="nav-num">{num}</span>
      <span className="nav-label">{label}</span>
    </NavLink>
  );
}

export function Sidebar() {
  return (
    <aside className="sidebar">
      <Link className="brand" to="/" aria-label="返回 2DGD Study Lab 首页">
        <span className="brand-mark" aria-hidden="true">2D</span>
        <span className="brand-text">
          <strong>Study Lab</strong>
          <small>From Zero to Hero</small>
        </span>
      </Link>

      <nav className="chapter-nav" aria-label="课程章节">
        <SideNavItem to="/" num="00" label="总览" />
        <p className="nav-heading">章节</p>
        {chapters.map((chapter) => (
          <SideNavItem
            key={chapter.slug}
            to={`/ch/${chapter.slug}`}
            num={chapter.number}
            label={chapter.navTitle}
          />
        ))}
        <p className="nav-heading">毕业作品</p>
        <SideNavItem to="/game" num="EX" label="闭馆之后" feature />
        <p className="nav-heading">文献</p>
        {docs.map((doc) => (
          <SideNavItem
            key={doc.slug}
            to={`/docs/${doc.slug}`}
            num={doc.number}
            label={doc.navTitle}
          />
        ))}
        <p className="nav-heading">工具</p>
        <SideNavItem to="/reference" num="REF" label="速查表" />
      </nav>

      <div className="sidebar-foot">
        <p>
          基于开源电子书
          <a
            href="https://github.com/2DGD-F0TH/2DGD_F0TH"
            target="_blank"
            rel="noreferrer"
          >
            2D Game Development: From Zero to Hero
          </a>
          构建。
        </p>
        <p className="sidebar-license">学习工作区 · CC BY-NC-SA 4.0</p>
      </div>
    </aside>
  );
}
