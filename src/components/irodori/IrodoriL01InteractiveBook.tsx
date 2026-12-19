import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileCheck2,
  Headphones,
  Layers,
} from 'lucide-react';
import {
  IRODORI_A1_L01_PAGES,
  IRODORI_A1_L01_PDF_CANDIDATES,
  IRODORI_A1_L01_PDF_FILE_NAME,
  IRODORI_A1_L01_PDF_URL,
  IRODORI_A1_L01_SECTIONS,
  IRODORI_A1_L01_TRACKS,
  IRODORI_A1_L01_TRACK_BY_CODE,
  resolveStaticAssetUrl,
} from '../../data/irodoriA1L01';
import { PdfOriginalViewer } from '../PdfOriginalViewer';
import { IrodoriMiniAudioPlayer } from './IrodoriMiniAudioPlayer';

export interface IrodoriL01InteractiveBookProps {
  isCompleted: boolean;
  onToggleCompleted: () => void;
  customPdfUrl?: string;
}

/**
 * Buku Interaktif Bab 1 (`第１課：おはようございます`) — いろどり 入門 (A1)
 * - Merender PDF asli `Bab 1.pdf` (`L1-1` s/d `L1-18`) secara langsung tanpa diubah.
 * - Memetakan exact halaman `L1-1`–`L1-18` ke 35 trek audio asli (`01-01`–`01-35`) tanpa TTS & tanpa auto-play.
 */
export const IrodoriL01InteractiveBook: React.FC<IrodoriL01InteractiveBookProps> = ({
  isCompleted,
  onToggleCompleted,
  customPdfUrl,
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [showAllScriptTracks, setShowAllScriptTracks] = useState<boolean>(false);
  const [showAll35Index, setShowAll35Index] = useState<boolean>(false);
  const [resolvedPdfUrl, setResolvedPdfUrl] = useState<string>(
    customPdfUrl?.trim() || IRODORI_A1_L01_PDF_URL,
  );
  const [pdfVerified, setPdfVerified] = useState<'checking' | 'ok' | 'missing'>('checking');

  useEffect(() => {
    let active = true;
    const candidates = customPdfUrl?.trim()
      ? [customPdfUrl.trim(), ...IRODORI_A1_L01_PDF_CANDIDATES]
      : IRODORI_A1_L01_PDF_CANDIDATES;

    resolveStaticAssetUrl(candidates, 'pdf').then((res) => {
      if (!active) return;
      if (res.ok && res.resolvedUrl) {
        setResolvedPdfUrl(res.resolvedUrl);
        setPdfVerified('ok');
      } else {
        setPdfVerified('missing');
      }
    });

    return () => {
      active = false;
    };
  }, [customPdfUrl]);

  const currentPageMap = useMemo(
    () => IRODORI_A1_L01_PAGES.find((p) => p.page === currentPage) || IRODORI_A1_L01_PAGES[0],
    [currentPage],
  );

  const activeSection = useMemo(
    () =>
      IRODORI_A1_L01_SECTIONS.find((s) => s.id === currentPageMap.sectionId) ||
      IRODORI_A1_L01_SECTIONS[0],
    [currentPageMap],
  );

  const pageLinkedTracks = useMemo(
    () =>
      currentPageMap.tracks
        .map((link) => {
          const track = IRODORI_A1_L01_TRACK_BY_CODE[link.code];
          return track ? { track, link } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [currentPageMap],
  );

  const extraScriptRefTracks = useMemo(() => {
    if (!currentPageMap.allScriptRefCodes) return [];
    const primarySet = new Set(currentPageMap.tracks.map((t) => t.code));
    return currentPageMap.allScriptRefCodes
      .filter((code) => !primarySet.has(code))
      .map((code) => IRODORI_A1_L01_TRACK_BY_CODE[code])
      .filter(Boolean);
  }, [currentPageMap]);

  const goToPage = (pageNum: number) => {
    const clamped = Math.min(18, Math.max(1, pageNum));
    setCurrentPage(clamped);
    setShowAllScriptTracks(false);
  };

  return (
    <div className="space-y-4">
      {/* 1. Status Aset Asli & Progres Selesai Bab 1 */}
      <div className="rounded-2xl bg-[#FFF9FB] dark:bg-pink-950/15 border border-[#FBCFE8] dark:border-pink-400/25 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#FCE7F3] dark:bg-pink-500/25 text-[#BE185D] dark:text-pink-200 text-[11px] font-extrabold font-mono-tabular">
              irodori · A1 · materi · Bab 1
            </span>
            {pdfVerified === 'ok' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300 text-[11px] font-bold">
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>PDF Asli (18 Hal.) &amp; 35 MP3 Aktif</span>
              </span>
            )}
            {pdfVerified === 'missing' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] dark:bg-red-500/20 text-[#DC2626] dark:text-red-300 text-[11px] font-bold">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>File Bab 1.pdf belum ditemukan di /materials/irodori/A1/L01/</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B] dark:text-zinc-300">
            Pilih bagian atau nomor halaman (<strong className="font-mono-tabular">L1-1</strong> s/d{' '}
            <strong className="font-mono-tabular">L1-18</strong>) untuk menyimak PDF asli beserta
            audio Chōkai yang terhubung di halaman tersebut.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleCompleted}
          className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
            isCompleted
              ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981] text-[#059669] dark:text-emerald-300'
              : 'bg-white dark:bg-[#131722] border-[#E5E7EB] dark:border-white/15 text-[#1E2238] dark:text-white hover:border-[#10B981]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{isCompleted ? '第１課 Selesai Dipelajari' : 'Tandai 第１課 Selesai'}</span>
        </button>
      </div>

      {/* 2. Lompat Cepat 7 Bagian (Sections) Bab 1 */}
      <div className="rounded-2xl bg-[#F6F7F9] dark:bg-[#1A1F2E] border border-[#E5E7EB] dark:border-white/10 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-extrabold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#FF4F38]" />
            <span>Lompat Bagian Bab 1 (第１課)</span>
          </span>
          <span className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
            Aktif: {activeSection.titleJp} ({activeSection.pageRangeLabel})
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {IRODORI_A1_L01_SECTIONS.map((sec) => {
            const isActive = sec.id === activeSection.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => goToPage(sec.startPage)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-left transition-all shrink-0 flex items-center gap-2 ${
                  isActive
                    ? 'bg-[#1E2238] dark:bg-[#6366F1] border-[#1E2238] dark:border-[#6366F1] text-white shadow-2xs'
                    : 'bg-white dark:bg-[#131722] border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 hover:border-[#6366F1]'
                }`}
              >
                <span className="font-jp text-xs font-extrabold">{sec.titleJp}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F6F7F9] dark:bg-white/10 text-[#64748B] dark:text-zinc-400'
                  }`}
                >
                  {sec.pageRangeLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Navigasi Per Halaman (1 s/d 18 / L1-1 s/d L1-18) */}
      <div className="rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Hal. Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={currentPage >= 18}
              onClick={() => goToPage(currentPage + 1)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1 disabled:opacity-40"
            >
              <span>Hal. Berikutnya</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-[#FFF1F2] dark:bg-red-500/20 text-[#FF4F38] dark:text-red-300 font-extrabold font-mono-tabular">
              {currentPageMap.pageCode} (Hal. {currentPage} / 18)
            </span>
            <span className="text-[#64748B] dark:text-zinc-400 font-mono-tabular hidden sm:inline">
              {pageLinkedTracks.length > 0
                ? `${pageLinkedTracks.length} trek audio terhubung`
                : 'Tanpa audio'}
            </span>
          </div>
        </div>

        {/* 18 Page Number Chips */}
        <div className="grid grid-cols-6 sm:grid-cols-9 lg:grid-cols-18 gap-1.5">
          {IRODORI_A1_L01_PAGES.map((p) => {
            const active = p.page === currentPage;
            const hasAudio = p.tracks.length > 0;
            return (
              <button
                key={p.pageCode}
                type="button"
                onClick={() => goToPage(p.page)}
                title={`${p.pageCode} · ${p.sectionTitleJp}${hasAudio ? ` (${p.tracks.length} audio)` : ' (tanpa audio)'}`}
                className={`min-h-[38px] rounded-xl border text-xs font-mono-tabular font-bold flex flex-col items-center justify-center transition-all ${
                  active
                    ? 'bg-[#FF4F38] border-[#FF4F38] text-white shadow-xs'
                    : hasAudio
                      ? 'bg-[#F6F7F9] dark:bg-white/[0.05] border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-white hover:border-[#FF4F38]'
                      : 'bg-white dark:bg-white/[0.02] border-[#E5E7EB]/70 dark:border-white/8 text-[#94A3B8] dark:text-zinc-500 hover:text-[#1E2238]'
                }`}
              >
                <span>{p.page}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                    active
                      ? 'bg-white'
                      : hasAudio
                        ? 'bg-[#6366F1]'
                        : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Grid Utama: Viewer PDF Asli + Daftar Trek Audio Halaman Aktif */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Kiri (7 kolom di layar lebar): Viewer PDF Asli Bab 1.pdf */}
        <div className="xl:col-span-7">
          <PdfOriginalViewer
            pdfUrl={resolvedPdfUrl}
            page={currentPage}
            pageLabel={`${currentPageMap.pageCode} · Hal. ${currentPage}/18`}
            title={`第１課：おはようございます — ${currentPageMap.sectionTitleJp}`}
            fileNameLabel={`${IRODORI_A1_L01_PDF_FILE_NAME} · Aset PDF 100% Asli`}
          />
        </div>

        {/* Kanan (5 kolom di layar lebar): Audio Trek Halaman Aktif */}
        <div className="xl:col-span-5 rounded-2xl border border-[#E5E7EB] dark:border-white/12 bg-[#F6F7F9] dark:bg-[#1A1F2E] p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E5E7EB] dark:border-white/10">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Headphones className="w-4 h-4 text-[#6366F1] shrink-0" />
                <h4 className="font-jp text-sm font-extrabold text-[#1E2238] dark:text-white">
                  Audio Halaman {currentPageMap.pageCode}
                </h4>
              </div>
              <p className="text-xs text-[#64748B] dark:text-zinc-400 leading-relaxed">
                {currentPageMap.activityNoteId}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-[11px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200 shrink-0">
              {pageLinkedTracks.length} Trek
            </span>
          </div>

          {pageLinkedTracks.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/10 p-6 text-center space-y-1.5">
              <BookOpen className="w-7 h-7 mx-auto text-[#94A3B8]" />
              <div className="text-xs font-extrabold text-[#1E2238] dark:text-white">
                Halaman {currentPageMap.pageCode} Tanpa Audio
              </div>
              <p className="text-xs text-[#64748B] dark:text-zinc-400 leading-relaxed">
                Bagian <strong className="font-jp">{currentPageMap.sectionTitleJp}</strong> pada
                halaman ini merupakan materi bacaan / aktivitas visual langsung di PDF asli.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-0.5">
              {pageLinkedTracks.map(({ track, link }) => (
                <IrodoriMiniAudioPlayer
                  key={`${currentPageMap.pageCode}-${track.code}-${link.role}`}
                  track={track}
                  badgeLabel={link.badgeLabel}
                  compact
                />
              ))}
            </div>
          )}

          {/* Khusus Halaman 聴解スクリプト (L1-11..L1-13): Akses seluruh 16 trek referensi skrip */}
          {extraScriptRefTracks.length > 0 && (
            <div className="pt-2 border-t border-[#E5E7EB] dark:border-white/10 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowAllScriptTracks((v) => !v)}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-zinc-200 flex items-center justify-between gap-2"
              >
                <span>
                  Referensi Skrip Chōkai Lainnya (01-02–05, 01-10–13, 01-18–25)
                </span>
                {showAllScriptTracks ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>

              {showAllScriptTracks && (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-0.5">
                  {extraScriptRefTracks.map((tr) => (
                    <IrodoriMiniAudioPlayer
                      key={`all-script-${tr.code}`}
                      track={tr}
                      badgeLabel="Ref. Skrip"
                      compact
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 5. Laci Indeks Lengkap 35 Trek Audio Asli Bab 1 (01-01 s/d 01-35) */}
      <div className="rounded-2xl border border-[#E5E7EB] dark:border-white/12 bg-white dark:bg-[#131722] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAll35Index((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F6F7F9] dark:hover:bg-white/[0.03] transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Headphones className="w-4 h-4 text-[#FF4F38]" />
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-[#1E2238] dark:text-white">
                Daftar Lengkap 35 File Audio Asli Bab 1 (01-01 s/d 01-35)
              </div>
              <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                X_[01-01]_kiku.mp3 — X_[01-35]_hiragana_tsumaru.mp3 (Tanpa Auto-Play)
              </div>
            </div>
          </div>
          {showAll35Index ? (
            <ChevronUp className="w-4 h-4 text-[#64748B]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#64748B]" />
          )}
        </button>

        {showAll35Index && (
          <div className="p-4 border-t border-[#E5E7EB] dark:border-white/10 bg-[#F6F7F9] dark:bg-[#0B0D13]/50 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {IRODORI_A1_L01_TRACKS.map((track) => (
              <IrodoriMiniAudioPlayer key={`idx35-${track.code}`} track={track} compact />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
