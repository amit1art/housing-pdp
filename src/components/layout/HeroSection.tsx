"use client";

import { motion, type Variants } from "framer-motion";
import { Badge } from "@/components/ui/Badge";

interface HeroSectionProps {
  onScrollToUpload: () => void;
}

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 280, damping: 24 } },
};

export function HeroSection({ onScrollToUpload }: HeroSectionProps) {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="text-center flex flex-col items-center gap-6 pt-20 pb-16 px-4"
    >
      <motion.div variants={item}>
        <Badge variant="purple" className="gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
          AI-Powered Pointillism Engine
        </Badge>
      </motion.div>

      <motion.h1
        variants={item}
        className="text-4xl sm:text-5xl lg:text-7xl font-bold leading-tight tracking-tight max-w-4xl"
      >
        Turn Images Into{" "}
        <span className="relative inline-block">
          <span
            className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent"
          >
            Living Illustrations
          </span>
          <motion.span
            className="absolute -bottom-1 left-0 right-0 h-0.5 bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-full"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.6, duration: 0.6, ease: "easeOut" }}
          />
        </span>
      </motion.h1>

      <motion.p
        variants={item}
        className="text-white/50 text-lg sm:text-xl max-w-xl leading-relaxed"
      >
        Convert photos, text, and objects into beautiful pointillism and geometric artwork with adaptive AI rendering.
      </motion.p>

      <motion.div variants={item} className="flex items-center gap-4">
        <button
          onClick={onScrollToUpload}
          className="group relative px-7 py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm shadow-lg shadow-violet-900/40 overflow-hidden"
        >
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent"
            animate={{ x: ["-100%", "100%"] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}
          />
          <span className="relative flex items-center gap-2">
            Start Creating
            <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </span>
        </button>
      </motion.div>

      {/* Feature pills */}
      <motion.div variants={item} className="flex flex-wrap items-center justify-center gap-2 mt-2">
        {[
          "Adaptive AI Shapes",
          "5 Lighting Modes",
          "Real-time Preview",
          "SVG Export",
          "Before/After Compare",
        ].map((feat) => (
          <span
            key={feat}
            className="px-3 py-1 rounded-full text-xs text-white/40 bg-white/4 border border-white/6"
          >
            {feat}
          </span>
        ))}
      </motion.div>

      {/* Background ambient glow */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] pointer-events-none"
        style={{
          background: "radial-gradient(ellipse at center, rgba(139,92,246,0.12) 0%, transparent 70%)",
        }}
      />
    </motion.div>
  );
}
