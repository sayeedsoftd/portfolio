import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PORTFOLIO_DATA, AnalyticsScreenshot } from '../data';
import { soundManager } from '../utils/sound';
import {
  BarChart3,
  Upload,
  Plus,
  X,
  Trash2,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
  Sparkles,
} from 'lucide-react';

const LOCAL_STORAGE_KEY = 'abu-sayeed-analytics-screenshots-preview';
const INITIAL_VISIBLE_COUNT = 6;

interface ExtendedScreenshot extends AnalyticsScreenshot {
  source: 'manifest' | 'data' | 'local';
}

export default function AnalyticsShowcase() {
  const [manifestItems, setManifestItems] = useState<AnalyticsScreenshot[]>([]);
  const [localItems, setLocalItems] = useState<AnalyticsScreenshot[]>([]);
  const [showUploader, setShowUploader] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // Only show upload/delete controls in local development or explicit ?admin=1 mode
  const isOwnerEnv =
    typeof window !== 'undefined' &&
    (['localhost', '127.0.0.1', '::1'].includes(window.location.hostname) ||
      window.location.hostname.startsWith('192.168.') ||
      window.location.search.includes('admin=1'));

  // Uploader state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [titleInput, setTitleInput] = useState('');
  const [tagInput, setTagInput] = useState('Analytics Dashboard');
  const [captionInput, setCaptionInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  // Lightbox state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load static manifest (/analytics/manifest.json) + localStorage fallback previews
  const loadScreenshots = async () => {
    try {
      const res = await fetch(`/analytics/manifest.json?t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setManifestItems(data);
        }
      }
    } catch {
      // Manifest not reachable
    }

    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setLocalItems(parsed);
        }
      }
    } catch {
      // Ignore invalid local storage
    }
  };

  useEffect(() => {
    loadScreenshots();
  }, []);

  // Build object URLs for selected pending files
  useEffect(() => {
    const urls = selectedFiles.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  // Combined ordered screenshots list
  const allScreenshots: ExtendedScreenshot[] = [
    ...localItems.map((it) => ({ ...it, source: 'local' as const })),
    ...manifestItems.map((it) => ({ ...it, source: 'manifest' as const })),
    ...PORTFOLIO_DATA.analyticsScreenshots.map((it) => ({ ...it, source: 'data' as const })),
  ];

  const hasMore = allScreenshots.length > INITIAL_VISIBLE_COUNT;
  const remainingCount = Math.max(0, allScreenshots.length - INITIAL_VISIBLE_COUNT);
  const visibleScreenshots = showAll
    ? allScreenshots
    : allScreenshots.slice(0, INITIAL_VISIBLE_COUNT);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight' && allScreenshots.length > 0) {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % allScreenshots.length));
      }
      if (e.key === 'ArrowLeft' && allScreenshots.length > 0) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + allScreenshots.length) % allScreenshots.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, allScreenshots.length]);

  const handleFileSelection = (files: FileList | null) => {
    if (!files) return;
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Please choose valid image files (PNG, JPG, WEBP, or GIF).',
      });
      return;
    }
    setSelectedFiles((prev) => [...prev, ...valid]);
    setStatusMessage(null);
  };

  const fileToDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setStatusMessage({ type: 'error', text: 'Select at least one screenshot image first.' });
      return;
    }

    soundManager.playClick();
    setIsUploading(true);
    setStatusMessage(null);

    try {
      const formData = new FormData();
      selectedFiles.forEach((file) => formData.append('files', file));
      if (titleInput.trim()) formData.append('title', titleInput.trim());
      if (captionInput.trim()) formData.append('caption', captionInput.trim());
      if (tagInput.trim()) formData.append('tag', tagInput.trim());

      const response = await fetch('/api/analytics/upload', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        await loadScreenshots();
        setSelectedFiles([]);
        setTitleInput('');
        setCaptionInput('');
        soundManager.playSuccess();
        setStatusMessage({
          type: 'success',
          text: `${result.uploaded?.length || 1} screenshot(s) saved to public/analytics/! Push to GitHub to publish live on Vercel.`,
        });
        setIsUploading(false);
        return;
      }
      throw new Error('Backend unavailable');
    } catch {
      // Fallback: Save directly to browser localStorage preview when static host is used without FastAPI
      try {
        const newLocalEntries: AnalyticsScreenshot[] = [];
        for (const file of selectedFiles) {
          const dataUrl = await fileToDataUrl(file);
          const fallbackTitle =
            titleInput.trim() ||
            file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() ||
            'Analytics Screenshot';
          newLocalEntries.push({
            id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: fallbackTitle,
            caption: captionInput.trim() || 'Analytics project preview (browser local storage)',
            tag: tagInput.trim() || 'Analytics',
            imageUrl: dataUrl,
            createdAt: new Date().toISOString(),
          });
        }
        const merged = [...newLocalEntries, ...localItems];
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
        setLocalItems(merged);
        setSelectedFiles([]);
        setTitleInput('');
        setCaptionInput('');
        soundManager.playSuccess();
        setStatusMessage({
          type: 'info',
          text: 'Preview added in your browser! Note: To make screenshots visible to all public visitors on your live Vercel site, upload while running locally with the backend and push public/analytics/ to GitHub.',
        });
      } catch {
        setStatusMessage({
          type: 'error',
          text: 'Could not save preview (file may be too large for browser storage).',
        });
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (item: ExtendedScreenshot, e: React.MouseEvent) => {
    e.stopPropagation();
    soundManager.playClick();

    if (item.source === 'local') {
      const updated = localItems.filter((it) => it.id !== item.id);
      setLocalItems(updated);
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
      return;
    }

    if (item.source === 'manifest') {
      try {
        const res = await fetch(`/api/analytics/${item.id}`, { method: 'DELETE' });
        if (res.ok) {
          await loadScreenshots();
        }
      } catch {
        setStatusMessage({
          type: 'error',
          text: 'Start the local FastAPI backend (`npm run server`) to delete saved repository files.',
        });
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.4 }}
      className="mt-4 p-6 sm:p-8 rounded-3xl glass-panel border border-cyan-500/25 bg-gradient-to-br from-purple-950/20 via-[#07071A]/90 to-cyan-950/20 relative overflow-hidden"
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-5 border-b border-white/10">
        <div>
          <div className="inline-flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-widest mb-1.5">
            <BarChart3 size={15} className="text-purple-400" />
            <span>// AI WORKFLOWS & ANALYTICS GALLERY</span>
          </div>
          <h3 className="font-display font-bold text-2xl sm:text-3xl text-white">
            AI Automation & Analytics <span className="gradient-text">Showcase</span>
          </h3>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Live n8n AI Agent pipelines, automated chatbots, and data workflows. Click any screenshot to inspect full screen.
          </p>
        </div>

        {isOwnerEnv && (
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              setShowUploader((prev) => !prev);
              setStatusMessage(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-mono font-semibold transition-all cursor-pointer shrink-0 border ${
              showUploader
                ? 'bg-white/10 text-white border-white/20'
                : 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white border-white/20 shadow-glow-multi hover:opacity-95'
            }`}
          >
            {showUploader ? <X size={15} /> : <Plus size={15} />}
            <span>{showUploader ? 'Close Uploader' : 'Upload Screenshots'}</span>
          </button>
        )}
      </div>

      {/* Expandable Upload Studio Drawer (Owner/Local only) */}
      <AnimatePresence>
        {isOwnerEnv && showUploader && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleUpload}
            className="overflow-hidden mb-8"
          >
            <div className="p-5 sm:p-6 rounded-2xl bg-[#050510]/85 border border-purple-500/30 space-y-5">
              {/* Drag & Drop Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFileSelection(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-cyan-400 bg-cyan-950/30 scale-[1.01]'
                    : 'border-white/15 hover:border-purple-400/60 bg-white/[0.02]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFileSelection(e.target.files)}
                />
                <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-cyan-400 mx-auto mb-3">
                  <Upload size={22} />
                </div>
                <p className="font-display font-bold text-white text-sm sm:text-base">
                  Drag & drop your analytics screenshots here, or click to browse
                </p>
                <p className="font-mono text-xs text-slate-400 mt-1">
                  Supports PNG, JPG, WEBP, GIF • Multiple files allowed (max 10 MB each)
                </p>
              </div>

              {/* Selected Files Preview Strip */}
              {selectedFiles.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="relative rounded-xl overflow-hidden border border-white/15 aspect-video bg-black group"
                    >
                      <img
                        src={previewUrls[idx]}
                        alt={file.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-rose-600 transition-colors"
                        title="Remove file"
                      >
                        <X size={12} />
                      </button>
                      <div className="absolute bottom-0 inset-x-0 bg-black/70 px-2 py-0.5 text-[10px] font-mono text-slate-300 truncate">
                        {file.name}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Metadata Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-mono text-[11px] text-slate-400 uppercase mb-1.5">
                    Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="e.g. Sales KPI Forecast"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus:border-cyan-400 text-white text-xs sm:text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] text-slate-400 uppercase mb-1.5">
                    Category Tag
                  </label>
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="e.g. Power BI / Python"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus:border-purple-400 text-white text-xs sm:text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] text-slate-400 uppercase mb-1.5">
                    Short Insight / Caption
                  </label>
                  <input
                    type="text"
                    value={captionInput}
                    onChange={(e) => setCaptionInput(e.target.value)}
                    placeholder="e.g. 42% faster reporting"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 focus:border-cyan-400 text-white text-xs sm:text-sm outline-none"
                  />
                </div>
              </div>

              {/* Status Feedback */}
              {statusMessage && (
                <div
                  className={`p-3.5 rounded-xl text-xs font-mono flex items-start gap-2 border ${
                    statusMessage.type === 'success'
                      ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
                      : statusMessage.type === 'info'
                      ? 'bg-cyan-950/50 text-cyan-200 border-cyan-500/40'
                      : 'bg-rose-950/50 text-rose-300 border-rose-500/40'
                  }`}
                >
                  {statusMessage.type === 'error' ? (
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                  )}
                  <span>{statusMessage.text}</span>
                </div>
              )}

              {/* Submit Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] font-mono text-slate-400">
                  Local uploads save directly to <code className="text-cyan-300">public/analytics/</code>
                </span>
                <button
                  type="submit"
                  disabled={isUploading || selectedFiles.length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-display font-bold text-xs sm:text-sm shadow-glow-multi disabled:opacity-40 cursor-pointer"
                >
                  {isUploading ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={15} />
                      <span>Save to Gallery ({selectedFiles.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Gallery Grid (Shows up to 6 initially, with Read More button for 7+) */}
      {allScreenshots.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleScreenshots.map((item, idx) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={() => {
                  soundManager.playClick();
                  setLightboxIndex(idx);
                }}
                className="group relative rounded-2xl overflow-hidden border border-white/10 hover:border-cyan-400/50 bg-[#09091E] cursor-pointer transition-all hover:shadow-glow-cyan"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-950">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09091E] via-transparent to-transparent opacity-80" />

                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md text-[10px] font-mono text-cyan-300 border border-cyan-500/30">
                    {item.tag}
                  </span>

                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    {isOwnerEnv && showUploader && (item.source === 'manifest' || item.source === 'local') && (
                      <button
                        type="button"
                        onClick={(e) => handleDelete(item, e)}
                        className="w-8 h-8 rounded-full bg-rose-950/80 hover:bg-rose-600 text-rose-200 hover:text-white flex items-center justify-center border border-rose-500/40 transition-colors"
                        title="Delete screenshot"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                    <span className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center border border-white/15 group-hover:bg-cyan-400 group-hover:text-black transition-colors">
                      <Maximize2 size={13} />
                    </span>
                  </div>
                </div>

                <div className="p-4">
                  <h4 className="font-display font-bold text-white text-sm sm:text-base group-hover:text-cyan-300 transition-colors line-clamp-1">
                    {item.title}
                  </h4>
                  <p className="text-slate-400 text-xs mt-1 line-clamp-2">{item.caption}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Read More / Show Less Button when more than 6 screenshots are uploaded */}
          {hasMore && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  soundManager.playClick();
                  setShowAll((prev) => !prev);
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-purple-600/90 to-cyan-500/90 hover:from-purple-600 hover:to-cyan-500 text-white font-mono text-xs sm:text-sm font-semibold shadow-glow-multi border border-white/20 transition-all cursor-pointer"
              >
                {showAll ? (
                  <>
                    <ChevronUp size={16} />
                    <span>Show Less</span>
                  </>
                ) : (
                  <>
                    <ChevronDown size={16} />
                    <span>Read More (+{remainingCount} More Screenshots)</span>
                  </>
                )}
              </button>
            </div>
          )}
        </>
      ) : (
        <div
          onClick={() => isOwnerEnv && setShowUploader(true)}
          className={`py-12 px-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] text-center transition-colors ${
            isOwnerEnv ? 'hover:border-cyan-500/40 cursor-pointer' : ''
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-cyan-950/50 border border-cyan-500/30 flex items-center justify-center text-cyan-400 mx-auto mb-3">
            <ImageIcon size={22} />
          </div>
          <p className="font-display font-semibold text-white text-base">
            No analytics screenshots uploaded yet
          </p>
          {isOwnerEnv && (
            <p className="text-xs font-mono text-slate-400 mt-1">
              Click here or press <span className="text-cyan-400">+ Upload Screenshots</span> above to add your analytics project visuals.
            </p>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxIndex !== null && allScreenshots[lightboxIndex] && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/90 backdrop-blur-xl"
            onClick={() => setLightboxIndex(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full bg-[#09091E] border border-white/15 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-600/40 text-purple-200 font-mono text-[11px] border border-purple-500/30 shrink-0">
                    {allScreenshots[lightboxIndex].tag}
                  </span>
                  <h4 className="font-display font-bold text-white text-sm sm:text-base truncate">
                    {allScreenshots[lightboxIndex].title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="relative bg-black flex items-center justify-center max-h-[72vh]">
                <img
                  src={allScreenshots[lightboxIndex].imageUrl}
                  alt={allScreenshots[lightboxIndex].title}
                  className="max-h-[72vh] w-auto max-w-full object-contain"
                />

                {allScreenshots.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex(
                          (lightboxIndex - 1 + allScreenshots.length) % allScreenshots.length
                        )
                      }
                      className="absolute left-3 w-10 h-10 rounded-full bg-black/70 hover:bg-purple-600 text-white flex items-center justify-center border border-white/15 transition-colors"
                    >
                      <ChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex((lightboxIndex + 1) % allScreenshots.length)
                      }
                      className="absolute right-3 w-10 h-10 rounded-full bg-black/70 hover:bg-cyan-500 text-white flex items-center justify-center border border-white/15 transition-colors"
                    >
                      <ChevronRight size={20} />
                    </button>
                  </>
                )}
              </div>

              <div className="p-4 border-t border-white/10 flex items-center justify-between gap-4 text-xs">
                <p className="text-slate-300">{allScreenshots[lightboxIndex].caption}</p>
                <span className="font-mono text-slate-500 shrink-0">
                  {lightboxIndex + 1} / {allScreenshots.length}
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
