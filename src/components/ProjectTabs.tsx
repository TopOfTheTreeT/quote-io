import Link from "next/link";

const TABS = [
  { href: "", label: "Overview" },
  { href: "/sections", label: "Sections" },
  { href: "/configurations", label: "Configurations" },
  { href: "/bom", label: "BOM" },
  { href: "/io", label: "IO" },
  { href: "/compare", label: "Compare" },
  { href: "/rfq", label: "RFQs" },
  { href: "/layout", label: "Layout" },
];

export function ProjectTabs({
  projectId,
  active,
  configId,
}: {
  projectId: string;
  active: string;
  configId?: string;
}) {
  return (
    <nav className="tabs">
      {TABS.map((tab) => {
        const path = `/projects/${projectId}${tab.href}`;
        const href =
          configId && (tab.href === "/bom" || tab.href === "/io" || tab.href === "/rfq")
            ? `${path}?config=${configId}`
            : path;
        return (
          <Link key={tab.label} href={href} className={active === tab.label ? "active" : ""}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
