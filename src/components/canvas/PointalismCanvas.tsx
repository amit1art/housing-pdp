"use client";

import { useEffect, useRef, useCallback } from "react";
import { drawPoints } from "@/lib/pointalism-engine";
import type { Point } from "@/types";

interface PointalismCanvasProps {
  points: Point[];
  width: number;
  height: number;
  className?: string;
  onReady?: (canvas: HTMLCanvasElement) => void;
}

export function PointalismCanvas({ points, width, height, className, onReady }: PointalismCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const ANIM_DURATION = 2000; // ms

  const animate = useCallback(
    (timestamp: number) => {
      if (!canvasRef.current) return;
      if (startTimeRef.current === 0) startTimeRef.current = timestamp;
      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / ANIM_DURATION, 1);

      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);

      const ctx = canvasRef.current.getContext("2d")!;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#080810";
      ctx.fillRect(0, 0, width, height);

      drawPoints(ctx, points, eased);

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        onReady?.(canvasRef.current);
      }
    },
    [points, width, height, onReady]
  );

  useEffect(() => {
    if (!canvasRef.current || points.length === 0) return;
    cancelAnimationFrame(animRef.current);
    startTimeRef.current = 0;
    animRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animRef.current);
  }, [points, animate]);

  // Draw static background when no points
  useEffect(() => {
    if (!canvasRef.current || points.length > 0) return;
    const ctx = canvasRef.current.getContext("2d")!;
    ctx.fillStyle = "#080810";
    ctx.fillRect(0, 0, width, height);
  }, [width, height, points.length]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
      style={{ imageRendering: "crisp-edges" }}
    />
  );
}
