import { cn } from "@/lib/utils";
import type { ReactNode, HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  glow?: boolean;
}

export function Card({ children, glow, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/8 bg-white/[0.03] backdrop-blur-xl",
        glow && "shadow-[0_0_40px_rgba(139,92,246,0.08)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
