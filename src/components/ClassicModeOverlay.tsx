import React, { useState } from 'react';
import { ArrowLeft, Download, Check, AlertCircle } from 'lucide-react';
import { CLASSIC_HTML_URL, downloadClassicHtmlWithIcon } from '../game/classicExport';

interface ClassicModeOverlayProps {
  onClose: () => void;
}

export const ClassicModeOverlay: React.FC<ClassicModeOverlayProps> = ({ onClose }) => {
  const [downloadState, setDownloadState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const handleSaveHtml = async () => {
    if (downloadState === 'saving') return;
    setDownloadState('saving');
    try {
      await downloadClassicHtmlWithIcon();
      setDownloadState('saved');
      window.setTimeout(() => {
        setDownloadState((prev) => (prev === 'saved' ? 'idle' : prev));
      }, 2800);
    } catch {
      setDownloadState('error');
      window.setTimeout(() => {
        setDownloadState((prev) => (prev === 'error' ? 'idle' : prev));
      }, 3200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Lambo Classic v1.0"
    >
      {/* Compact 1-bit Top Bar — music keeps playing unchanged */}
      <header className="flex items-center justify-between gap-3 border-b-2 border-white bg-[#050608] px-3 py-2 sm:px-5">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 border border-white/60 bg-black px-3 py-1.5 font-mono text-xs font-bold text-white transition-colors hover:border-white hover:bg-white hover:text-black whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <div className="flex min-w-0 items-center gap-2 font-mono text-xs">
          <span className="truncate font-display text-xs tracking-wider text-[#F5D061] sm:text-sm">
            CLASSIC v1.0
          </span>
          <span aria-hidden="true" className="hidden text-white/35 sm:inline">
            ·
          </span>
          <span className="hidden text-white/60 sm:inline">LAMBO.HTML</span>
        </div>

        <button
          type="button"
          onClick={handleSaveHtml}
          disabled={downloadState === 'saving'}
          className={`flex items-center gap-1.5 border px-3 py-1.5 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
            downloadState === 'saved'
              ? 'border-[#8CE8FF] bg-[#8CE8FF] text-black'
              : downloadState === 'error'
              ? 'border-[#FF6B6B] text-[#FF6B6B]'
              : 'border-white/45 bg-black text-white hover:border-white hover:bg-white hover:text-black'
          }`}
        >
          {downloadState === 'saved' ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Saved HTML
            </>
          ) : downloadState === 'error' ? (
            <>
              <AlertCircle className="h-3.5 w-3.5" />
              Save Failed
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {downloadState === 'saving' ? 'Saving...' : 'Save HTML'}
              </span>
              <span className="sm:hidden">{downloadState === 'saving' ? '...' : 'Save'}</span>
            </>
          )}
        </button>
      </header>

      {/* Fullscreen Classic LAMBO.HTML viewport */}
      <iframe
        src={CLASSIC_HTML_URL}
        title="Lambo Classic v1.0"
        className="w-full flex-1 border-0 bg-black"
      />
    </div>
  );
};
