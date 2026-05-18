import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface BadgeProps {
  children: ReactNode;
  variant?: "default" | "purple" | "green" | "yellow";
  className?: string;
}

export function Badge({ children, variant = "default", className }: BadgeProps) {
  const variants = {
    default: "bg-white/8 text-white/60 border-white/10",
    purple: "bg-violet-500/15 text-violet-300 border-violet-500/20",
    green: "bg-emerald-500/15 text-emerald-300 border-emerald-500/20",
    yellow: "bg-amber-500/15 text-amber-300 border-amber-500/20",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border",
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
