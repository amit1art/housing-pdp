"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface Option<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div className={cn("space-y-2", className)}>
      {label && <span className="text-sm text-white/60">{label}</span>}
      <div className="flex p-0.5 rounded-xl bg-white/5 border border-white/8 gap-0.5">
        {options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-medium transition-colors duration-150",
              value === opt.value ? "text-white" : "text-white/40 hover:text-white/70"
            )}
          >
            {value === opt.value && (
              <motion.div
                layoutId={`seg-${label}`}
                className="absolute inset-0 bg-violet-600/40 border border-violet-500/30 rounded-lg"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1">
              {opt.icon}
              {opt.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
