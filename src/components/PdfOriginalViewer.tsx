import React from 'react';
import { Download, ExternalLink, FileText } from 'lucide-react';

export interface PdfOriginalViewerProps {
  pdfUrl: string;
  title?: string;
  fileNameLabel?: string;
}

/**
 * Merender file PDF asli secara langsung melalui viewer/embed bawaan browser
 * tanpa ekstraksi teks, tanpa rewrite, dan tanpa re-render ulang isi dokumen.
 */
export const PdfOriginalViewer: React.FC<PdfOriginalViewerProps> = ({
  pdfUrl,
  title = 'Dokumen PDF Materi Asli',
  fileNameLabel,
}) => {
  const cleanUrl = pdfUrl.trim();
  if (!cleanUrl) return null;

  return (
    <div className="rounded-2xl border border-[#E5E7EB] dark:border-white/12 bg-white dark:bg-[#131722] overflow-hidden shadow-2xs">
      <div className="px-4 py-3 bg-[#F6F7F9] dark:bg-[#1A1F2E] border-b border-[#E5E7EB] dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#FFF1F2] dark:bg-red-500/15 border border-[#FECDD3] dark:border-red-400/25 text-[#FF4F38] dark:text-red-300 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-[#1E2238] dark:text-white truncate">
              {title}
            </div>
            <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400 truncate">
              {fileNameLabel || 'PDF Asli · Ditampilkan Langsung (Tanpa Diubah)'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={cleanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#6366F1]" />
            <span>Buka Tab Baru</span>
          </a>
          <a
            href={cleanUrl}
            download
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh PDF</span>
          </a>
        </div>
      </div>

      <div className="w-full bg-[#F6F7F9] dark:bg-[#0B0D13]">
        <object
          data={cleanUrl}
          type="application/pdf"
          aria-label={title}
          className="w-full h-[500px] sm:h-[640px] block"
        >
          <iframe
            src={cleanUrl}
            title={title}
            className="w-full h-[500px] sm:h-[640px] border-0"
          />
        </object>
      </div>
    </div>
  );
};
