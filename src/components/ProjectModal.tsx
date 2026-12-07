import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PORTFOLIO_DATA, Project } from '../data';
import MagneticButton from './MagneticButton';
import { soundManager } from '../utils/sound';
import { 
  X, ExternalLink, Github, CheckCircle2, 
  Globe, Image as ImageIcon, Sparkles 
} from 'lucide-react';

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
}

export default function ProjectModal({ project, onClose }: ProjectModalProps) {
  const hasLiveDemo = Boolean(project?.liveUrl && !project.liveUrl.includes('github.com'));
  const [viewMode, setViewMode] = useState<'live' | 'image'>(hasLiveDemo ? 'live' : 'image');

  useEffect(() => {
    setViewMode(project?.liveUrl && !project.liveUrl.includes('github.com') ? 'live' : 'image');
  }, [project]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (project) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [project, onClose]);

  if (!project) return null;

  const fallbackImage = "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80";
  const githubHref = project.githubUrl || PORTFOLIO_DATA.personal.socialLinks[1].url;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 md:p-10 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            soundManager.playClick();
            onClose();
          }}
          className="fixed inset-0 bg-[#050510]/85 backdrop-blur-xl"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative z-10 max-w-4xl w-full bg-[#09091E] border border-white/15 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl my-auto max-h-[92vh] flex flex-col"
        >
          {/* Top Header Bar */}
          <div className="p-3.5 sm:p-5 border-b border-white/10 flex items-center justify-between gap-2 bg-black/40 backdrop-blur-md sticky top-0 z-20">
            <div className="flex items-center gap-2 sm:gap-3 overflow-hidden">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping shrink-0" />
              <span className="font-mono text-[11px] sm:text-xs text-purple-400 uppercase tracking-widest truncate">
                // PROJECT ARCHITECTURE BLUEPRINT
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => soundManager.playClick()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-mono text-[11px] font-semibold shadow-glow-cyan hover:opacity-90 transition-opacity"
                >
                  <ExternalLink size={13} />
                  <span className="hidden xs:inline">Open Live Site</span>
                  <span className="xs:hidden">Live</span>
                </a>
              )}
              <button
                onClick={() => {
                  soundManager.playClick();
                  onClose();
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 text-slate-300 hover:text-white hover:bg-white/20 transition-colors flex items-center justify-center border border-white/10 shrink-0"
                aria-label="Close modal"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Scrollable Modal Content */}
          <div className="overflow-y-auto p-4 sm:p-8 space-y-6 sm:space-y-8 no-scrollbar">
            
            {/* View Switcher (Live Interactive Site vs Preview Image) */}
            {hasLiveDemo && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-xl bg-white/[0.04] border border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setViewMode('live');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs transition-all ${
                      viewMode === 'live'
                        ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-glow-cyan'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Globe size={13} />
                    <span>Live Interactive Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setViewMode('image');
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs transition-all ${
                      viewMode === 'image'
                        ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-glow-purple'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <ImageIcon size={13} />
                    <span>Overview Cover</span>
                  </button>
                </div>

                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1 underline underline-offset-4"
                >
                  <span>Open in full screen</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}

            {/* Main Preview: Live Iframe or Featured Image */}
            {viewMode === 'live' && hasLiveDemo ? (
              <div className="rounded-2xl overflow-hidden border border-cyan-500/30 bg-[#050510] shadow-glow-cyan">
                {/* Browser Frame Header */}
                <div className="px-3 py-2 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  </div>
                  <div className="px-3 py-0.5 rounded-md bg-black/50 border border-white/10 font-mono text-[10px] text-slate-400 truncate max-w-[240px] sm:max-w-md">
                    {project.liveUrl}
                  </div>
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-mono text-cyan-400 hover:text-white flex items-center gap-1 shrink-0"
                  >
                    <span>Launch</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
                <div className="relative w-full h-[320px] sm:h-[420px] bg-slate-950">
                  <iframe
                    src={project.liveUrl}
                    title={`${project.title} Live Preview`}
                    className="w-full h-full border-0"
                    loading="lazy"
                    allow="clipboard-read; clipboard-write"
                  />
                </div>
              </div>
            ) : (
              <div className="relative rounded-2xl overflow-hidden border border-white/10 aspect-video max-h-[380px] w-full">
                <img
                  src={project.image || fallbackImage}
                  alt={project.title}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#09091E] via-transparent to-transparent opacity-80" />
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-purple-600/60 backdrop-blur-md text-white font-mono text-xs border border-white/20">
                    {project.category}
                  </span>
                  <span className="font-mono text-xs text-cyan-300 bg-black/60 px-3 py-1 rounded-full backdrop-blur-md border border-white/10">
                    PRODUCTION SYSTEM
                  </span>
                </div>
              </div>
            )}

            {/* Title & Tagline */}
            <div>
              <h2 className="font-display font-extrabold text-2xl sm:text-4xl text-white mb-2">
                {project.title}
              </h2>
              <p className="font-mono text-sm text-cyan-400">
                {project.tagline}
              </p>
            </div>

            {/* Detailed Description */}
            <div className="space-y-4 text-slate-300 text-sm sm:text-base leading-relaxed">
              <p>{project.longDescription}</p>
            </div>

            {/* Key Engineering Metrics / Highlights */}
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <span className="font-mono text-xs text-purple-300 uppercase tracking-wider block mb-3 flex items-center gap-2">
                <Sparkles size={14} className="text-cyan-400" />
                VERIFIED PERFORMANCE METRICS:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {project.metrics.map((metric, idx) => (
                  <div key={idx} className="flex items-center gap-2.5 text-xs text-slate-200">
                    <CheckCircle2 size={16} className="text-cyan-400 shrink-0" />
                    <span>{metric}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tech Stack Tags */}
            <div>
              <span className="font-mono text-xs text-slate-400 uppercase tracking-wider block mb-3">
                TECHNOLOGY ARSENAL:
              </span>
              <div className="flex flex-wrap gap-2">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1.5 rounded-xl bg-purple-950/40 text-purple-200 border border-purple-500/30 text-xs font-mono font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Additional Gallery Screens */}
            {project.gallery && project.gallery.length > 1 && (
              <div>
                <span className="font-mono text-xs text-slate-400 uppercase tracking-wider block mb-3">
                  SYSTEM INTERFACES & PREVIEWS:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {project.gallery.map((img, idx) => (
                    <div key={idx} className="rounded-xl overflow-hidden border border-white/10 aspect-video">
                      <img src={img} alt={`Gallery ${idx}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <MagneticButton
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="primary"
                  className="py-2.5 px-5 sm:py-3 sm:px-6 text-xs sm:text-sm font-semibold w-full sm:w-auto"
                >
                  <ExternalLink size={15} />
                  <span>Open Live Project</span>
                </MagneticButton>

                <MagneticButton
                  href={githubHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="secondary"
                  className="py-2.5 px-5 sm:py-3 sm:px-6 text-xs sm:text-sm font-semibold w-full sm:w-auto"
                >
                  <Github size={15} />
                  <span>View Repository</span>
                </MagneticButton>
              </div>

              <span className="text-xs font-mono text-slate-500 hidden sm:inline">
                Crafted by Abu Sayeed
              </span>
            </div>

          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
