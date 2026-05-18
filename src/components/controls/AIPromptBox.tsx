"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ProcessingSettings } from "@/types";

const SUGGESTIONS = [
  "Make this more dreamy",
  "Convert to abstract",
  "Increase geometry",
  "More dramatic light",
  "Soft pastel tones",
  "Ultra dense points",
];

interface AIPromptBoxProps {
  onApply: (settings: Partial<ProcessingSettings>) => void;
  className?: string;
}

function parsePrompt(prompt: string): Partial<ProcessingSettings> {
  const lower = prompt.toLowerCase();
  const result: Partial<ProcessingSettings> = {};

  if (lower.includes("dreamy") || lower.includes("soft")) {
    result.lighting = "soft";
    result.colorMode = "pastel";
    result.density = 70;
  }
  if (lower.includes("abstract") || lower.includes("geometry") || lower.includes("geometric")) {
    result.shapeMode = "hexagon";
    result.density = 60;
    result.depth = "deep";
  }
  if (lower.includes("dramatic") || lower.includes("cinema")) {
    result.lighting = "cinematic";
    result.depth = "deep";
    result.detailLevel = "ultra";
  }
  if (lower.includes("neon") || lower.includes("glow")) {
    result.lighting = "neon";
    result.colorMode = "vibrant";
  }
  if (lower.includes("mono") || lower.includes("black and white") || lower.includes("grayscale")) {
    result.colorMode = "monochrome";
  }
  if (lower.includes("dense") || lower.includes("detailed")) {
    result.density = 90;
    result.detailLevel = "ultra";
  }
  if (lower.includes("sparse") || lower.includes("minimal")) {
    result.density = 25;
  }
  if (lower.includes("pastel")) {
    result.colorMode = "pastel";
    result.lighting = "soft";
  }
  if (lower.includes("vibrant") || lower.includes("colorful")) {
    result.colorMode = "vibrant";
  }
  if (lower.includes("triangle")) result.shapeMode = "triangle";
  if (lower.includes("circle") || lower.includes("dot")) result.shapeMode = "circle";
  if (lower.includes("square")) result.shapeMode = "square";
  if (lower.includes("hexagon") || lower.includes("hex")) result.shapeMode = "hexagon";
  if (lower.includes("ai") || lower.includes("adaptive")) result.shapeMode = "adaptive";

  return result;
}

export function AIPromptBox({ onApply, className }: AIPromptBoxProps) {
  const [value, setValue] = useState("");
  const [applied, setApplied] = useState(false);

  const handleApply = () => {
    if (!value.trim()) return;
    onApply(parsePrompt(value));
    setApplied(true);
    setTimeout(() => setApplied(false), 2000);
  };

  return (
    <div className={className}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-5 h-5 rounded bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <span className="text-sm font-medium text-white/70">AI Style Prompt</span>
      </div>

      <div className="relative">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleApply()}
          placeholder="e.g. Make this more dreamy…"
          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-white/25 outline-none focus:border-violet-500/50 focus:bg-white/8 transition-all pr-20"
        />
        <button
          onClick={handleApply}
          disabled={!value.trim()}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-violet-600/40 hover:bg-violet-600/60 text-violet-200 text-xs font-medium transition-all disabled:opacity-30"
        >
          <AnimatePresence mode="wait">
            {applied ? (
              <motion.span
                key="applied"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
              >
                ✓ Applied
              </motion.span>
            ) : (
              <motion.span key="apply" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                Apply
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 mt-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => { setValue(s); onApply(parsePrompt(s)); }}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white/70 text-xs transition-all border border-white/6 hover:border-white/15"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
