"use client";

import { motion } from "framer-motion";
import type { SavedProject } from "@/types";

interface GallerySectionProps {
  projects: SavedProject[];
  onLoad: (project: SavedProject) => void;
  onDelete: (id: string) => void;
}

export function GallerySection({ projects, onLoad, onDelete }: GallerySectionProps) {
  if (projects.length === 0) return null;

  return (
    <section className="mt-16">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-white/80">Recent Creations</h2>
        <span className="text-sm text-white/30">{projects.length} saved</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {projects.map((project, i) => (
          <motion.div
            key={project.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="group relative rounded-xl overflow-hidden border border-white/8 bg-white/[0.02] cursor-pointer"
            onClick={() => onLoad(project)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.resultUrl}
              alt={project.name}
              className="w-full aspect-square object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <div className="absolute bottom-0 left-0 right-0 p-3">
                <p className="text-white text-xs font-medium truncate">{project.name}</p>
                <p className="text-white/50 text-xs capitalize">{project.settings.shapeMode}</p>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(project.id); }}
                className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/50 flex items-center justify-center text-white/60 hover:text-red-400 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
