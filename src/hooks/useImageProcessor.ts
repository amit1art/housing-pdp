"use client";

import { useState, useCallback, useRef } from "react";
import type { ProcessingSettings, ProcessingState, Point, ImageAnalysis } from "@/types";
import { analyzeImage, generatePoints } from "@/lib/pointalism-engine";

export interface ProcessorResult {
  points: Point[];
  analysis: ImageAnalysis | null;
  imageData: ImageData | null;
  width: number;
  height: number;
}

export function useImageProcessor() {
  const [state, setState] = useState<ProcessingState>({
    status: "idle",
    progress: 0,
    stage: "",
  });
  const [result, setResult] = useState<ProcessorResult | null>(null);
  const abortRef = useRef(false);

  const process = useCallback(async (imageElement: HTMLImageElement, settings: ProcessingSettings) => {
    abortRef.current = false;
    setState({ status: "analyzing", progress: 0, stage: "Analyzing image…" });

    try {
      // Draw image to offscreen canvas
      const canvas = document.createElement("canvas");
      const maxDim = 800;
      const scale = Math.min(1, maxDim / Math.max(imageElement.naturalWidth, imageElement.naturalHeight));
      canvas.width = Math.round(imageElement.naturalWidth * scale);
      canvas.height = Math.round(imageElement.naturalHeight * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(imageElement, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      setState({ status: "analyzing", progress: 10, stage: "Detecting edges & depth…" });
      await new Promise((r) => setTimeout(r, 10));

      const analysis = analyzeImage(imageData);

      setState({ status: "generating", progress: 20, stage: "Generating pointillism…" });

      const points = await generatePoints({
        imageData,
        settings,
        analysis,
        onProgress: (progress, stage) => {
          setState({ status: "generating", progress: 20 + progress * 0.7, stage });
        },
      });

      if (abortRef.current) return;

      setState({ status: "done", progress: 100, stage: "Complete!" });
      setResult({ points, analysis, imageData, width: canvas.width, height: canvas.height });
    } catch (err) {
      setState({
        status: "error",
        progress: 0,
        stage: "Failed",
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current = true;
    setState({ status: "idle", progress: 0, stage: "" });
  }, []);

  const reset = useCallback(() => {
    setState({ status: "idle", progress: 0, stage: "" });
    setResult(null);
  }, []);

  return { state, result, process, cancel, reset };
}
