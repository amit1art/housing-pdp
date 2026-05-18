"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ControlPanel } from "@/components/controls/ControlPanel";
import { AIPromptBox } from "@/components/controls/AIPromptBox";
import { PointalismCanvas } from "@/components/canvas/PointalismCanvas";
import { BeforeAfterSlider } from "@/components/canvas/BeforeAfterSlider";
import { ProgressOverlay } from "./ProgressOverlay";
import { UploadZone } from "./UploadZone";
import { useImageProcessor } from "@/hooks/useImageProcessor";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { downloadCanvas, canvasToSVG } from "@/lib/utils";
import type { ProcessingSettings, SavedProject } from "@/types";

const DEFAULT_SETTINGS: ProcessingSettings = {
  shapeMode: "circle",
  density: 55,
  depth: "medium",
  lighting: "soft",
  colorMode: "original",
  detailLevel: "medium",
};

interface WorkspacePanelProps {
  onProjectSaved: (project: SavedProject) => void;
}

type PreviewMode = "result" | "compare";

export function WorkspacePanel({ onProjectSaved }: WorkspacePanelProps) {
  const [settings, setSettings] = useState<ProcessingSettings>(DEFAULT_SETTINGS);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [resultCanvas, setResultCanvas] = useState<HTMLCanvasElement | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("result");
  const { state, result, process, reset } = useImageProcessor();

  const generating = state.status === "analyzing" || state.status === "generating";

  const handleFile = useCallback((file: File) => {
    reset();
    setResultCanvas(null);
    setImageFile(file);
    const url = URL.createObjectURL(file);
    setImageSrc(url);

    const img = new Image();
    img.onload = () => setImageEl(img);
    img.src = url;
  }, [reset]);

  const handleGenerate = useCallback(() => {
    if (!imageEl) return;
    process(imageEl, settings);
  }, [imageEl, settings, process]);

  const handleExportPNG = useCallback(() => {
    if (!resultCanvas) return;
    downloadCanvas(resultCanvas, `pointalism-${Date.now()}.png`);
  }, [resultCanvas]);

  const handleExportSVG = useCallback(() => {
    if (!result) return;
    const svg = canvasToSVG(result.points, result.width, result.height);
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pointalism-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }, [result]);

  const handleSave = useCallback(() => {
    if (!resultCanvas || !imageSrc) return;
    const project: SavedProject = {
      id: Math.random().toString(36).slice(2),
      name: imageFile?.name ?? "Untitled",
      originalUrl: imageSrc,
      resultUrl: resultCanvas.toDataURL("image/jpeg", 0.85),
      settings,
      createdAt: Date.now(),
    };
    onProjectSaved(project);
  }, [resultCanvas, imageSrc, imageFile, settings, onProjectSaved]);

  const handleApplyPrompt = useCallback((partial: Partial<ProcessingSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  return (
    <div className="space-y-4">
      {!imageSrc ? (
        /* Upload zone */
        <UploadZone onFile={handleFile} className="max-w-2xl mx-auto" />
      ) : (
        /* Workspace */
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4"
        >
          {/* Controls panel */}
          <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5 flex flex-col gap-5 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white/60 uppercase tracking-widest text-xs">Controls</span>
              <button
                onClick={() => { reset(); setImageSrc(null); setImageEl(null); setResultCanvas(null); }}
                className="text-xs text-white/30 hover:text-white/60 transition-colors"
              >
                ← New image
              </button>
            </div>

            <ControlPanel
              settings={settings}
              onChange={setSettings}
              onGenerate={handleGenerate}
              onExportPNG={handleExportPNG}
              onExportSVG={handleExportSVG}
              generating={generating}
              hasResult={!!resultCanvas}
              hasImage={!!imageEl}
            />

            <div className="h-px bg-white/6" />

            <AIPromptBox onApply={handleApplyPrompt} />
          </div>

          {/* Preview panel */}
          <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5 flex flex-col gap-4">
            {/* Preview mode toggle */}
            {resultCanvas && (
              <div className="flex items-center gap-2">
                {(["result", "compare"] as PreviewMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setPreviewMode(mode)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      previewMode === mode
                        ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                        : "text-white/40 hover:text-white/60"
                    }`}
                  >
                    {mode === "result" ? "Result" : "Before / After"}
                  </button>
                ))}
                <div className="flex-1" />
                {resultCanvas && (
                  <button
                    onClick={handleSave}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/6 hover:bg-white/10 text-white/50 hover:text-white/80 border border-white/8 transition-all flex items-center gap-1.5"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                    </svg>
                    Save
                  </button>
                )}
              </div>
            )}

            {/* Canvas area */}
            <div className="relative flex-1 min-h-[300px] flex items-center justify-center rounded-xl overflow-hidden bg-[#080810]">
              <ProgressOverlay
                visible={generating}
                progress={state.progress}
                stage={state.stage}
              />

              {previewMode === "compare" && resultCanvas && imageSrc ? (
                <BeforeAfterSlider
                  originalSrc={imageSrc}
                  resultCanvas={resultCanvas}
                  width={result?.width ?? 800}
                  height={result?.height ?? 600}
                  className="w-full"
                />
              ) : result && result.points.length > 0 ? (
                <PointalismCanvas
                  points={result.points}
                  width={result.width}
                  height={result.height}
                  className="max-w-full max-h-[60vh] rounded-xl"
                  onReady={setResultCanvas}
                />
              ) : (
                /* Original image preview */
                <div className="relative w-full h-full min-h-[300px] flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageSrc}
                    alt="Uploaded"
                    className="max-w-full max-h-[60vh] rounded-xl object-contain"
                  />
                  <div className="absolute inset-0 flex items-end justify-center pb-8 pointer-events-none">
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 }}
                      className="px-4 py-2 rounded-full bg-black/50 backdrop-blur text-white/60 text-sm"
                    >
                      Adjust controls and click Generate
                    </motion.div>
                  </div>
                </div>
              )}
            </div>

            {/* Stats bar */}
            {result && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-4 text-xs text-white/30 px-1"
              >
                <span>{result.points.length.toLocaleString()} points</span>
                <span>·</span>
                <span>{result.width} × {result.height}px</span>
                <span>·</span>
                <span className="capitalize">{settings.shapeMode} · {settings.colorMode}</span>
              </motion.div>
            )}

            {/* Error state */}
            {state.status === "error" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
              >
                {state.error ?? "An error occurred. Please try again."}
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
