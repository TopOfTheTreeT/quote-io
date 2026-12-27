import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import type { SessionUser } from "@/lib/auth";

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div>
          <div className="brand">QuoteIO</div>
          <div className="muted" style={{ color: "#c9c1b3", fontSize: "0.8rem" }}>
            Controls BOM / IO / RFQ
          </div>
        </div>
        <nav className="nav stack">
          <Link href="/projects">Projects</Link>
          <Link href="/library">Library</Link>
          {user.role === "ADMIN" ? <Link href="/admin">Admin</Link> : null}
        </nav>
        <div style={{ marginTop: "auto" }} className="stack">
          <div>
            <div>{user.name}</div>
            <div style={{ color: "#c9c1b3", fontSize: "0.8rem" }}>
              {user.role} · {user.email}
            </div>
          </div>
          <form action={logoutAction}>
            <button type="submit">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="main">{children}</div>
    </div>
  );
}
