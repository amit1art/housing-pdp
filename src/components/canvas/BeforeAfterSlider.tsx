"use client";

import { useState, useRef, useCallback, useEffect, type MouseEvent, type TouchEvent } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface BeforeAfterSliderProps {
  originalSrc: string;
  resultCanvas: HTMLCanvasElement | null;
  width: number;
  height: number;
  className?: string;
}

export function BeforeAfterSlider({
  originalSrc,
  resultCanvas,
  width,
  height,
  className,
}: BeforeAfterSliderProps) {
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLCanvasElement>(null);

  // Copy result canvas content
  useEffect(() => {
    if (!resultCanvas || !resultRef.current) return;
    const ctx = resultRef.current.getContext("2d")!;
    resultRef.current.width = resultCanvas.width;
    resultRef.current.height = resultCanvas.height;
    ctx.drawImage(resultCanvas, 0, 0);
  }, [resultCanvas]);

  const getPosition = useCallback((clientX: number): number => {
    if (!containerRef.current) return 50;
    const rect = containerRef.current.getBoundingClientRect();
    return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
  }, []);

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (dragging) setPosition(getPosition(e.clientX));
    },
    [dragging, getPosition]
  );

  const onTouchMove = useCallback(
    (e: TouchEvent) => {
      setPosition(getPosition(e.touches[0].clientX));
    },
    [getPosition]
  );

  const aspectRatio = height / width;

  return (
    <div
      ref={containerRef}
      className={cn("relative select-none overflow-hidden rounded-2xl cursor-col-resize", className)}
      style={{ paddingBottom: `${aspectRatio * 100}%` }}
      onMouseMove={onMouseMove}
      onMouseDown={() => setDragging(true)}
      onMouseUp={() => setDragging(false)}
      onMouseLeave={() => setDragging(false)}
      onTouchMove={onTouchMove}
      onTouchStart={() => setDragging(true)}
      onTouchEnd={() => setDragging(false)}
    >
      {/* Original image (full) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={originalSrc}
        alt="Original"
        className="absolute inset-0 w-full h-full object-contain"
        style={{ background: "#080810" }}
      />

      {/* Generated result (clipped) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        {resultCanvas ? (
          <canvas
            ref={resultRef}
            className="w-full h-full object-contain"
            style={{ background: "#080810" }}
          />
        ) : (
          <div className="w-full h-full bg-[#080810]" />
        )}
      </div>

      {/* Divider line */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-white/60 pointer-events-none"
        style={{ left: `${position}%`, transform: "translateX(-50%)" }}
      >
        {/* Handle */}
        <motion.div
          animate={{ scale: dragging ? 1.15 : 1 }}
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white shadow-xl flex items-center justify-center"
        >
          <svg className="w-5 h-5 text-gray-800" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l-3 3 3 3M16 9l3 3-3 3" />
          </svg>
        </motion.div>
      </div>

      {/* Labels */}
      <div className="absolute top-3 left-3 px-2 py-1 rounded-md bg-black/50 backdrop-blur text-xs text-white/70 font-medium">
        Original
      </div>
      <div className="absolute top-3 right-3 px-2 py-1 rounded-md bg-violet-500/30 backdrop-blur text-xs text-violet-200 font-medium border border-violet-500/30">
        Pointalism
      </div>
    </div>
  );
}
