"use client";

import { cn } from "@/lib/utils";

interface SliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  leftLabel?: string;
  rightLabel?: string;
  className?: string;
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  leftLabel,
  rightLabel,
  className,
}: SliderProps) {
  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn("space-y-2", className)}>
      {label && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-white/60">{label}</span>
          <span className="text-sm font-medium text-white/80 tabular-nums">{value}</span>
        </div>
      )}
      <div className="relative">
        <div className="h-1 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-600 to-fuchsia-500 rounded-full transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 w-full opacity-0 cursor-pointer h-1"
          style={{ top: "-7px", height: "18px" }}
        />
      </div>
      {(leftLabel || rightLabel) && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/30">{leftLabel}</span>
          <span className="text-xs text-white/30">{rightLabel}</span>
        </div>
      )}
    </div>
  );
}
