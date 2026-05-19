"use client";

import { useRef, useCallback, useState } from "react";
import { HeroSection } from "@/components/layout/HeroSection";
import { WorkspacePanel } from "@/components/layout/WorkspacePanel";
import { GallerySection } from "@/components/layout/GallerySection";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import type { SavedProject } from "@/types";

export default function Home() {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [projects, setProjects] = useLocalStorage<SavedProject[]>("pointalism-projects", []);

  const scrollToUpload = useCallback(() => {
    workspaceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleProjectSaved = useCallback(
    (project: SavedProject) => {
      setProjects((prev) => [project, ...prev].slice(0, 20));
    },
    [setProjects]
  );

  const handleProjectDelete = useCallback(
    (id: string) => {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    },
    [setProjects]
  );

  return (
    <div className="min-h-screen bg-[#080810] overflow-x-hidden">
      {/* Ambient background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px]"
          style={{
            background: "radial-gradient(ellipse at center top, rgba(139,92,246,0.07) 0%, transparent 70%)",
          }}
        />
        <div
          className="absolute bottom-0 right-0 w-[600px] h-[400px]"
          style={{
            background: "radial-gradient(ellipse at bottom right, rgba(236,72,153,0.04) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          {/* Logo mark */}
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-violet-900/40">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="3" />
              <circle cx="5" cy="5" r="2" opacity="0.6" />
              <circle cx="19" cy="5" r="1.5" opacity="0.4" />
              <circle cx="5" cy="19" r="1.5" opacity="0.4" />
              <circle cx="19" cy="19" r="2" opacity="0.6" />
              <circle cx="12" cy="4" r="1" opacity="0.5" />
              <circle cx="12" cy="20" r="1" opacity="0.5" />
            </svg>
          </div>
          <span className="font-semibold text-white/90 tracking-tight">Pointalism AI</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-white/25 hidden sm:block">
            Adaptive pointillism engine
          </span>
        </div>
      </nav>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        {/* Hero */}
        <HeroSection onScrollToUpload={scrollToUpload} />

        {/* Workspace */}
        <div ref={workspaceRef} className="scroll-mt-8">
          <WorkspacePanel onProjectSaved={handleProjectSaved} />
        </div>

        {/* Gallery */}
        <GallerySection
          projects={projects}
          onLoad={() => {}}
          onDelete={handleProjectDelete}
        />
      </main>
    </div>
  );
}
