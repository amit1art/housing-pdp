"use client";

import { motion, AnimatePresence } from "framer-motion";

interface ProgressOverlayProps {
  visible: boolean;
  progress: number;
  stage: string;
}

export function ProgressOverlay({ visible, progress, stage }: ProgressOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 flex flex-col items-center justify-center z-20 rounded-2xl overflow-hidden"
          style={{ background: "rgba(8,8,16,0.85)", backdropFilter: "blur(8px)" }}
        >
          {/* Particle animation */}
          <div className="relative w-24 h-24 mb-6">
            {[...Array(12)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-2 h-2 rounded-full bg-violet-500"
                style={{
                  top: "50%",
                  left: "50%",
                  marginTop: -4,
                  marginLeft: -4,
                }}
                animate={{
                  x: Math.cos((i * Math.PI * 2) / 12) * 36,
                  y: Math.sin((i * Math.PI * 2) / 12) * 36,
                  opacity: [0.2, 1, 0.2],
                  scale: [0.5, 1.2, 0.5],
                }}
                transition={{
                  duration: 1.5,
                  delay: (i / 12) * 1.5,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            ))}
            {[...Array(8)].map((_, i) => (
              <motion.div
                key={`inner-${i}`}
                className="absolute w-1.5 h-1.5 rounded-full bg-fuchsia-400"
                style={{ top: "50%", left: "50%", marginTop: -3, marginLeft: -3 }}
                animate={{
                  x: Math.cos((i * Math.PI * 2) / 8) * 18,
                  y: Math.sin((i * Math.PI * 2) / 8) * 18,
                  opacity: [0.4, 1, 0.4],
                  scale: [0.6, 1, 0.6],
                }}
                transition={{
                  duration: 1.2,
                  delay: (i / 8) * 1.2 + 0.3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            ))}
          </div>

          <div className="text-white/80 font-medium mb-1">{stage}</div>
          <div className="text-white/40 text-sm mb-4">{Math.round(progress)}%</div>

          {/* Progress bar */}
          <div className="w-48 h-1 rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-full"
              animate={{ width: `${progress}%` }}
              transition={{ type: "tween", ease: "easeOut" }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
