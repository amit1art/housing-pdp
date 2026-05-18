"use client";

import { motion } from "framer-motion";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Slider } from "@/components/ui/Slider";
import { Button } from "@/components/ui/Button";
import type { ProcessingSettings, ShapeMode, LightingMode, ColorMode, DetailLevel, DepthLevel } from "@/types";

interface ControlPanelProps {
  settings: ProcessingSettings;
  onChange: (settings: ProcessingSettings) => void;
  onGenerate: () => void;
  onExportPNG: () => void;
  onExportSVG: () => void;
  generating: boolean;
  hasResult: boolean;
  hasImage: boolean;
}

const SHAPE_OPTIONS: { value: ShapeMode; label: string }[] = [
  { value: "circle", label: "Circle" },
  { value: "square", label: "Square" },
  { value: "triangle", label: "Triangle" },
  { value: "hexagon", label: "Hex" },
  { value: "adaptive", label: "AI" },
];

const LIGHTING_OPTIONS: { value: LightingMode; label: string }[] = [
  { value: "soft", label: "Soft" },
  { value: "dramatic", label: "Drama" },
  { value: "golden-hour", label: "Golden" },
  { value: "neon", label: "Neon" },
  { value: "cinematic", label: "Cinema" },
];

const COLOR_OPTIONS: { value: ColorMode; label: string }[] = [
  { value: "original", label: "Original" },
  { value: "vibrant", label: "Vibrant" },
  { value: "pastel", label: "Pastel" },
  { value: "monochrome", label: "Mono" },
];

const DEPTH_OPTIONS: { value: DepthLevel; label: string }[] = [
  { value: "flat", label: "Flat" },
  { value: "medium", label: "Medium" },
  { value: "deep", label: "Deep" },
];

const DETAIL_OPTIONS: { value: DetailLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "ultra", label: "Ultra" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-white/30 uppercase tracking-widest">{title}</p>
      {children}
    </div>
  );
}

export function ControlPanel({
  settings,
  onChange,
  onGenerate,
  onExportPNG,
  onExportSVG,
  generating,
  hasResult,
  hasImage,
}: ControlPanelProps) {
  const update = <K extends keyof ProcessingSettings>(key: K, value: ProcessingSettings[K]) =>
    onChange({ ...settings, [key]: value });

  return (
    <div className="h-full flex flex-col gap-5 overflow-y-auto pr-1">
      <Section title="Shape Mode">
        <div className="grid grid-cols-5 gap-1 p-0.5 rounded-xl bg-white/5 border border-white/8">
          {SHAPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => update("shapeMode", opt.value)}
              className={`relative py-2 rounded-lg text-xs font-medium transition-all duration-150 ${
                settings.shapeMode === opt.value
                  ? "bg-violet-600/40 text-white border border-violet-500/30"
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              {opt.label === "AI" ? (
                <span className="flex items-center justify-center gap-0.5">
                  <span className="text-[9px] bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent font-bold">AI</span>
                </span>
              ) : (
                opt.label
              )}
            </button>
          ))}
        </div>
        {settings.shapeMode === "adaptive" && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="text-xs text-white/40 leading-relaxed px-1"
          >
            AI selects shapes per region — circles for smooth areas, triangles for hair, hexagons for backgrounds.
          </motion.p>
        )}
      </Section>

      <div className="h-px bg-white/6" />

      <Section title="Density">
        <Slider
          value={settings.density}
          onChange={(v) => update("density", v)}
          min={10}
          max={100}
          leftLabel="Sparse"
          rightLabel="Dense"
          label="Point count"
        />
      </Section>

      <div className="h-px bg-white/6" />

      <Section title="Depth">
        <SegmentedControl
          options={DEPTH_OPTIONS}
          value={settings.depth}
          onChange={(v) => update("depth", v)}
        />
      </Section>

      <div className="h-px bg-white/6" />

      <Section title="Lighting">
        <div className="grid grid-cols-5 gap-1 p-0.5 rounded-xl bg-white/5 border border-white/8">
          {LIGHTING_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => update("lighting", opt.value)}
              className={`py-2 rounded-lg text-xs font-medium transition-all duration-150 ${
                settings.lighting === opt.value
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Section>

      <div className="h-px bg-white/6" />

      <Section title="Color">
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-white/5 border border-white/8">
          {COLOR_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => update("colorMode", opt.value)}
              className={`py-2 rounded-lg text-xs font-medium transition-all duration-150 ${
                settings.colorMode === opt.value
                  ? "bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30"
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </Section>

      <div className="h-px bg-white/6" />

      <Section title="Detail Level">
        <SegmentedControl
          options={DETAIL_OPTIONS}
          value={settings.detailLevel}
          onChange={(v) => update("detailLevel", v)}
        />
      </Section>

      <div className="flex-1" />

      {/* Generate button */}
      <motion.div
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
      >
        <button
          onClick={onGenerate}
          disabled={!hasImage || generating}
          className={`w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200 relative overflow-hidden ${
            !hasImage || generating
              ? "bg-white/8 text-white/30 cursor-not-allowed"
              : "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-900/40 hover:shadow-violet-700/50"
          }`}
        >
          {generating ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Generating…
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              Generate Illustration
            </span>
          )}
          {!generating && hasImage && (
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent"
              animate={{ x: ["-100%", "100%"] }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            />
          )}
        </button>
      </motion.div>

      {/* Export buttons */}
      {hasResult && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-2 gap-2"
        >
          <button
            onClick={onExportPNG}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 text-white/70 hover:text-white text-sm transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            PNG
          </button>
          <button
            onClick={onExportSVG}
            className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/8 hover:bg-white/12 border border-white/10 text-white/70 hover:text-white text-sm transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            SVG
          </button>
        </motion.div>
      )}
    </div>
  );
}
