"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  FileText,
  ListChecks,
  AlertTriangle,
  Download,
  Home,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard#snapshot", label: "Snapshot", icon: BarChart3 },
  { href: "/dashboard#scenario", label: "Scenario Lab", icon: BarChart3 },
  { href: "/dashboard#brief", label: "Decision Brief", icon: FileText },
  { href: "/dashboard#action", label: "Action Plan", icon: ListChecks },
  { href: "/dashboard#risk", label: "Risk Radar", icon: AlertTriangle },
  { href: "/dashboard#export", label: "Export", icon: Download },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-56 flex-col border-r bg-card">
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <span className="text-lg font-bold text-primary">DC</span>
        </div>
        <span className="font-semibold">Survival Copilot</span>
      </div>
      <nav className="flex-1 space-y-1 p-2">
        <Link
          href="/dashboard"
          className={cn(
            "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
            pathname === "/dashboard"
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Home className="h-4 w-4" />
          Home
        </Link>
      </nav>
    </aside>
  );
}
