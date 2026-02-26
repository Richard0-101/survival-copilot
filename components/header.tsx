"use client";

import { cn } from "@/lib/utils";

interface HeaderProps {
  title?: string;
  subtitle?: string;
  className?: string;
  actions?: React.ReactNode;
}

export function Header({ title = "Dashboard", subtitle, className, actions }: HeaderProps) {
  return (
    <header
      className={cn(
        "flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background px-6",
        className
      )}
    >
      <div>
        <h1 className="text-lg font-semibold">{title}</h1>
        {subtitle && (
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
