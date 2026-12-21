import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookText,
  CheckCircle2,
  ChevronRight,
  FileText,
  Headphones,
  Languages,
  Pause,
  PencilRuler,
  Search,
  Upload,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  CURRICULUM_STORAGE_KEY,
  CURRICULUM_UPDATED_EVENT,
  IRODORI_PROGRESS_STORAGE_KEY,
  computeAllIrodoriLevelsProgress,
  getCurriculumItems,
  loadCompletedCurriculumIds,
  toggleCurriculumItemCompleted,
  upsertCurriculumItems,
} from '../../data/curriculumBuckets';
import {
  getChapterCompleteness,
  loadIrodoriA1Chapters,
} from '../../data/irodoriA1Curriculum';
import { api, ApiError } from '../../lib/api';
import {
  IRODORI_LEVEL_COVERS,
  type AppRole,
  type CurriculumItem,
} from '../../types/curriculum';
import { PdfOriginalViewer } from '../PdfOriginalViewer';
import { MenuLockButton } from '../MenuLockButton';
import { IrodoriA1Menu } from './IrodoriA1Menu';
import { IrodoriRenshuuCbtView } from './IrodoriRenshuuCbtView';
import { IrodoriA1KotobaView } from './IrodoriA1KotobaView';

export interface IrodoriHubMenuProps {
  onBack: () => void;
  initialLevel?: 'A1' | 'A2-1' | 'A2-2' | null;
  role?: AppRole;
  menuLocks?: Record<string, boolean>;
  lockBusyKey?: string | null;
  onToggleMenuLock?: (key: string) => void;
}

type IrodoriLevelView = 'A1' | 'A2-1' | 'A2-2';
type IrodoriLevelCategory = 'kotoba' | 'bunpou' | 'materi' | 'renshuu';

const LEVEL_META: Record<
  IrodoriLevelView,
  {
    titleJp: string;
    coverTitle: string;
    levelTag: string;
    badge: string;
    subtitle: string;
    coverUrl: string;
    materiRangeNote: string;
    accentPill: string;
    accentBorder: string;
    cardGradient: string;
    coverFrameBg: string;
  }
> = {
  A1: {
    titleJp: 'いろどり 入門 (A1)',
    coverTitle: 'いろどり入門 (IRODORI A1)',
    levelTag: 'Starter • Pemula',
    badge: 'A1 · 入門',
    subtitle: 'Starter • Pemula · 第1課–第18課 · アンギ先生',
    coverUrl: IRODORI_LEVEL_COVERS.A1,
    materiRangeNote: '第１課–第１８課 (Bacaan & Audio)',
    accentPill:
      'bg-[#FCE7F3] dark:bg-pink-500/25 text-[#BE185D] dark:text-pink-200 border border-[#FBCFE8] dark:border-pink-400/30',
    accentBorder: 'border-[#FBCFE8] dark:border-pink-400/25',
    cardGradient:
      'from-[#FFF1F5] via-[#FFF7FA] to-[#FFFFFF] dark:from-[#261420] dark:via-[#1E1420] dark:to-[#131722]',
    coverFrameBg: 'bg-[#FCE7F3] dark:bg-[#1F1624]',
  },
  'A2-1': {
    titleJp: 'いろどり 初級１ (A2-1)',
    coverTitle: 'いろどり初級１',
    levelTag: 'Elementary 1',
    badge: 'A2-1 · 初級１',
    subtitle: 'Elementary 1 · 第1課–第18課 · アンギ先生',
    coverUrl: IRODORI_LEVEL_COVERS['A2-1'],
    materiRangeNote: '第１課–第１８課 初級１ (Bacaan & Audio)',
    accentPill:
      'bg-[#D1FAE5] dark:bg-emerald-500/25 text-[#047857] dark:text-emerald-200 border border-[#A7F3D0] dark:border-emerald-400/30',
    accentBorder: 'border-[#A7F3D0] dark:border-emerald-400/25',
    cardGradient:
      'from-[#ECFDF5] via-[#F4FDF9] to-[#FFFFFF] dark:from-[#10241D] dark:via-[#12201C] dark:to-[#131722]',
    coverFrameBg: 'bg-[#D1FAE5] dark:bg-[#10221C]',
  },
  'A2-2': {
    titleJp: 'いろどり 初級２ (A2-2)',
    coverTitle: 'いろどり初級２',
    levelTag: 'Elementary 2',
    badge: 'A2-2 · 初級２',
    subtitle: 'Elementary 2 · 第1課–第18課 · アンギ先生',
    coverUrl: IRODORI_LEVEL_COVERS['A2-2'],
    materiRangeNote: '第１課–第１８課 初級２ (Bacaan & Audio)',
    accentPill:
      'bg-[#DBEAFE] dark:bg-sky-500/25 text-[#1D4ED8] dark:text-sky-200 border border-[#BFDBFE] dark:border-sky-400/30',
    accentBorder: 'border-[#BFDBFE] dark:border-sky-400/25',
    cardGradient:
      'from-[#EFF6FF] via-[#F6FAFF] to-[#FFFFFF] dark:from-[#121D2D] dark:via-[#121B28] dark:to-[#131722]',
    coverFrameBg: 'bg-[#DBEAFE] dark:bg-[#121B2B]',
  },
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

function isRealOriginalAudioUrl(url?: string): boolean {
  const clean = url?.trim() || '';
  return Boolean(clean && clean !== 'tts-demo' && clean !== 'tts-ja');
}

/** Helper strict filter: menjamin tidak ada item dari levelId atau category lain */
export function getStrictIrodoriBucketItems(
  levelId: IrodoriLevelView,
  category: IrodoriLevelCategory,
): CurriculumItem[] {
  return getCurriculumItems({
    track: 'irodori',
    levelId,
    category,
  }).filter(
    (item) =>
      item.track === 'irodori' && item.levelId === levelId && item.category === category,
  );
}

/** Pastel Pink Motif: Gunung Fuji & Kelopak Sakura (A1) */
const FujiSakuraArtwork: React.FC = () => (
  <svg viewBox="0 0 96 64" className="w-16 h-11 shrink-0" aria-hidden="true">
    <circle cx="72" cy="18" r="10" fill="#FBCFE8" opacity="0.85" />
    <path d="M14 54 L42 18 L54 18 L82 54 Z" fill="#F472B6" opacity="0.28" />
    <path d="M35 27 L42 18 L54 18 L61 27 L54 24 L48 28 L42 24 Z" fill="#FFFFFF" opacity="0.95" />
    <circle cx="20" cy="20" r="3" fill="#F472B6" opacity="0.65" />
    <circle cx="28" cy="13" r="2.2" fill="#EC4899" opacity="0.5" />
    <circle cx="80" cy="34" r="2.5" fill="#F472B6" opacity="0.6" />
  </svg>
);

/** Pastel Hijau Motif: Gerbang Torii & Shinkansen (A2-1) */
const ToriiShinkansenArtwork: React.FC = () => (
  <svg viewBox="0 0 96 64" className="w-16 h-11 shrink-0" aria-hidden="true">
    <rect x="20" y="16" width="40" height="5" rx="2.5" fill="#10B981" opacity="0.55" />
    <rect x="24" y="25" width="32" height="3.5" rx="1.5" fill="#10B981" opacity="0.45" />
    <rect x="28" y="20" width="4.5" height="28" rx="1.5" fill="#059669" opacity="0.55" />
    <rect x="47.5" y="20" width="4.5" height="28" rx="1.5" fill="#059669" opacity="0.55" />
    <path d="M44 48 L78 48 C84 48 88 51 88 54 L44 54 Z" fill="#34D399" opacity="0.7" />
    <rect x="48" y="50" width="18" height="2" rx="1" fill="#FFFFFF" opacity="0.9" />
  </svg>
);

/** Pastel Biru Motif: Tokyo Tower & Lentera (A2-2) */
const TokyoTowerLanternArtwork: React.FC = () => (
  <svg viewBox="0 0 96 64" className="w-16 h-11 shrink-0" aria-hidden="true">
    <path d="M48 10 L54 54 L42 54 Z" fill="#3B82F6" opacity="0.32" />
    <rect x="43" y="28" width="10" height="4" rx="1" fill="#2563EB" opacity="0.55" />
    <rect x="40" y="40" width="16" height="4" rx="1" fill="#2563EB" opacity="0.45" />
    <line x1="48" y1="6" x2="48" y2="12" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" />
    <ellipse cx="75" cy="28" rx="7" ry="10" fill="#60A5FA" opacity="0.55" />
    <line x1="69" y1="24" x2="81" y2="24" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.85" />
    <line x1="69" y1="32" x2="81" y2="32" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.85" />
    <rect x="72" y="16" width="6" height="2.5" rx="1" fill="#1D4ED8" opacity="0.6" />
  </svg>
);

export const IrodoriHubMenu: React.FC<IrodoriHubMenuProps> = ({
  onBack,
  initialLevel = null,
  role = 'member',
  menuLocks = {},
  lockBusyKey,
  onToggleMenuLock,
}) => {
  const isHost = role === 'host';
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<IrodoriLevelView | null>(initialLevel);
  const [selectedCategory, setSelectedCategory] = useState<IrodoriLevelCategory | null>(null);
  const [selectedA2Kai, setSelectedA2Kai] = useState<number | null>(null);
  const [chapterFilter, setChapterFilter] = useState<number | 'all'>('all');
  const [searchText, setSearchText] = useState('');
  const [storeVersion, setStoreVersion] = useState(0);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    loadCompletedCurriculumIds(),
  );
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [assetFeedback, setAssetFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  useEffect(() => {
    setSelectedLevel(initialLevel);
    setSelectedCategory(null);
    setSelectedA2Kai(null);
  }, [initialLevel]);

  // Original Audio playback (strictly MP3/WAV/OGG via audioUrl — NO TTS) & quiz state
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    const refresh = () => {
      setStoreVersion((v) => v + 1);
      setCompletedIds(loadCompletedCurriculumIds());
    };
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === CURRICULUM_STORAGE_KEY ||
        e.key === IRODORI_PROGRESS_STORAGE_KEY
      ) {
        refresh();
      }
    };
    window.addEventListener(CURRICULUM_UPDATED_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CURRICULUM_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const stopAudio = () => {
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
      setAudioEl(null);
    }
    setPlayingId(null);
  };

  const togglePlayOriginalAudio = (id: string, audioUrl: string) => {
    if (!isRealOriginalAudioUrl(audioUrl)) return;
    if (playingId === id) {
      stopAudio();
      return;
    }
    stopAudio();
    const next = new Audio(audioUrl.trim());
    next.onended = () => setPlayingId(null);
    next.onerror = () => setPlayingId(null);
    setAudioEl(next);
    setPlayingId(id);
    next.play().catch(() => setPlayingId(null));
  };

  const handleHostUploadChapterAsset = async (
    chapterItem: CurriculumItem,
    kind: 'pdf' | 'audio',
    file: File,
  ) => {
    if (!isHost) return;
    setUploadingAsset(true);
    setAssetFeedback(null);
    try {
      const dataBase64 = await readFileAsDataUrl(file);
      const uploaded = await api.uploadMedia(file.name, dataBase64);
      const updatedItem: CurriculumItem =
        kind === 'pdf'
          ? {
              ...chapterItem,
              pdfUrl: uploaded.url,
              meaningId: chapterItem.meaningId.includes('Belum diisi')
                ? `Materi ${chapterItem.chapterLabel || `第${chapterItem.chapter}課`} (${chapterItem.levelId})`
                : chapterItem.meaningId,
              materiMeta: {
                ...(chapterItem.materiMeta || {}),
                pdfUrl: uploaded.url,
                pdfSource: file.name,
              },
              updatedAt: new Date().toISOString(),
            }
          : {
              ...chapterItem,
              audioUrl: uploaded.url,
              meaningId: chapterItem.meaningId.includes('Belum diisi')
                ? `Materi ${chapterItem.chapterLabel || `第${chapterItem.chapter}課`} (${chapterItem.levelId})`
                : chapterItem.meaningId,
              updatedAt: new Date().toISOString(),
            };
      upsertCurriculumItems([updatedItem]);
      setStoreVersion((v) => v + 1);
      setAssetFeedback({
        type: 'ok',
        text:
          kind === 'pdf'
            ? `PDF asli '${file.name}' berhasil diunggah ke ${chapterItem.levelId} ${chapterItem.chapterLabel || `第${chapterItem.chapter}課`}.`
            : `Audio Chōkai asli '${file.name}' berhasil diunggah ke ${chapterItem.levelId} ${chapterItem.chapterLabel || `第${chapterItem.chapter}課`}.`,
      });
    } catch (err) {
      setAssetFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengunggah aset asli.',
      });
    } finally {
      setUploadingAsset(false);
    }
  };

  const a1Chapters = useMemo(() => loadIrodoriA1Chapters(), [storeVersion]);
  const a1FilledCount = useMemo(
    () => a1Chapters.filter((ch) => getChapterCompleteness(ch).status !== 'empty').length,
    [a1Chapters],
  );

  const levelProgress = useMemo(
    () => computeAllIrodoriLevelsProgress(),
    [storeVersion, completedIds],
  );

  // Strict per-level bucket counts
  const levelStats = useMemo(() => {
    const compute = (lvl: IrodoriLevelView) => ({
      kotoba: getStrictIrodoriBucketItems(lvl, 'kotoba').length,
      bunpou: getStrictIrodoriBucketItems(lvl, 'bunpou').length,
      materi: getStrictIrodoriBucketItems(lvl, 'materi').length,
      renshuu: getStrictIrodoriBucketItems(lvl, 'renshuu').length,
    });
    return {
      A1: compute('A1'),
      'A2-1': compute('A2-1'),
      'A2-2': compute('A2-2'),
    };
  }, [storeVersion]);

  const activeCategoryItems = useMemo(() => {
    if (!selectedLevel || !selectedCategory) return [];
    const strictItems = getStrictIrodoriBucketItems(selectedLevel, selectedCategory);
    const q = searchText.trim().toLowerCase();
    return strictItems.filter((item) => {
      if (chapterFilter !== 'all' && item.chapter !== chapterFilter) return false;
      if (q) {
        const hay = `${item.titleJp} ${item.furigana} ${item.romaji} ${item.meaningId} ${item.explanation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedLevel, selectedCategory, chapterFilter, searchText, storeVersion]);

  // 1. Inside Level -> Category View
  if (selectedLevel && selectedCategory) {
    const meta = LEVEL_META[selectedLevel];

    // MATERI for A1 reuses full IrodoriA1Menu (18 bab Presentation + Lesson + PDF/Audio Asli)
    if (selectedLevel === 'A1' && selectedCategory === 'materi') {
      return (
        <IrodoriA1Menu
          role={role}
          onBack={() => {
            stopAudio();
            setSelectedCategory(null);
          }}
        />
      );
    }

    // RENSHUU for A1 uses full CBT practice selector & runner synced with official answer keys
    if (selectedLevel === 'A1' && selectedCategory === 'renshuu') {
      return (
        <IrodoriRenshuuCbtView
          onBack={() => {
            stopAudio();
            setSelectedCategory(null);
          }}
          onChapterCompleted={(ch) => {
            setCompletedIds(
              toggleCurriculumItemCompleted(
                `irodori-a1-renshuu-ch-${String(ch).padStart(2, '0')}`,
                true,
              ),
            );
          }}
        />
      );
    }

    // KOTOBA for A1 uses full 18-chapter vocabulary list & flashcard mode
    if (selectedLevel === 'A1' && selectedCategory === 'kotoba') {
      return (
        <IrodoriA1KotobaView
          onBack={() => {
            stopAudio();
            setSelectedCategory(null);
          }}
          onChapterCompleted={(ch) => {
            setCompletedIds(
              toggleCurriculumItemCompleted(
                `irodori-a1-kotoba-ch-${String(ch).padStart(2, '0')}`,
                true,
              ),
            );
          }}
        />
      );
    }

    // MATERI for A2-1 / A2-2: 18 chapters strictly from `irodori:<levelId>:materi`
    if (selectedCategory === 'materi') {
      const materiItems = getStrictIrodoriBucketItems(selectedLevel, 'materi');
      const selectedChapterItem = selectedA2Kai
        ? materiItems.find((m) => m.chapter === selectedA2Kai) || null
        : null;

      return (
        <section className="space-y-4 animate-fade-up">
          <div className="bento-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setAssetFeedback(null);
                  if (selectedA2Kai !== null) {
                    setSelectedA2Kai(null);
                  } else {
                    setSelectedCategory(null);
                  }
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{selectedA2Kai !== null ? 'Daftar 18 Bab' : `Menu ${selectedLevel}`}</span>
              </button>
              <span className={`px-3 py-1 rounded-full text-xs font-bold font-jp ${meta.accentPill}`}>
                {meta.titleJp} · MATERI
              </span>
            </div>

            <span className="text-xs font-mono-tabular text-[#64748B] dark:text-zinc-400">
              {materiItems.length} Bab (第1課–第18課)
            </span>
          </div>

          {selectedA2Kai === null ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {materiItems.map((m) => {
                const hasOriginalPdf = Boolean(m.pdfUrl?.trim());
                const hasOriginalAudio = isRealOriginalAudioUrl(m.audioUrl);
                const isSeedOnly =
                  m.meaningId.includes('Belum diisi') && !hasOriginalPdf && !hasOriginalAudio;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setAssetFeedback(null);
                      setSelectedA2Kai(m.chapter);
                    }}
                    className="bento-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-2.5 min-h-[118px]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-jp text-base font-extrabold text-[#1E2238] dark:text-white">
                        第{m.chapter}課
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#64748B]" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-[11px] font-medium text-[#64748B] dark:text-zinc-400 line-clamp-2">
                        {isSeedOnly ? 'Slot siap unggah PDF/Audio' : m.meaningId}
                      </div>
                      {(hasOriginalPdf || hasOriginalAudio) && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {hasOriginalPdf && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FFF1F2] dark:bg-red-500/20 text-[#FF4F38] dark:text-red-300 text-[10px] font-bold">
                              PDF
                            </span>
                          )}
                          {hasOriginalAudio && (
                            <span className="px-1.5 py-0.5 rounded bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#4F46E5] dark:text-indigo-300 text-[10px] font-bold">
                              Audio
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : selectedChapterItem ? (
            <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-mono-tabular font-bold text-[#64748B] dark:text-zinc-400">
                    {selectedChapterItem.levelId} · {selectedChapterItem.chapterLabel}
                  </span>
                  <h3 className="font-jp text-xl font-extrabold text-[#1E2238] dark:text-white mt-0.5">
                    {selectedChapterItem.titleJp}
                  </h3>
                  <p className="text-sm font-medium text-[#64748B] dark:text-zinc-300">
                    {selectedChapterItem.meaningId}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setCompletedIds(toggleCurriculumItemCompleted(selectedChapterItem.id))
                    }
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      completedIds.has(selectedChapterItem.id)
                        ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981] text-[#059669] dark:text-emerald-300'
                        : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{completedIds.has(selectedChapterItem.id) ? 'Selesai' : 'Tandai Selesai'}</span>
                  </button>

                  {isRealOriginalAudioUrl(selectedChapterItem.audioUrl) ? (
                    <button
                      type="button"
                      onClick={() =>
                        togglePlayOriginalAudio(
                          selectedChapterItem.id,
                          selectedChapterItem.audioUrl,
                        )
                      }
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 shrink-0 ${
                        playingId === selectedChapterItem.id
                          ? 'bg-[#FF4F38] border-[#FF4F38] text-white'
                          : 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 border-[#C7D2FE] dark:border-[#6366F1]/35 text-[#4F46E5] dark:text-indigo-200'
                      }`}
                    >
                      {playingId === selectedChapterItem.id ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>Audio Chōkai Asli</span>
                    </button>
                  ) : (
                    <span className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/5 border border-[#E5E7EB] dark:border-white/10 text-[11px] font-semibold text-[#94A3B8] inline-flex items-center gap-1.5">
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>Audio asli belum diunggah</span>
                    </span>
                  )}
                </div>
              </div>

              {assetFeedback && (
                <div
                  className={`p-3 rounded-2xl border text-xs font-semibold ${
                    assetFeedback.type === 'ok'
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] dark:bg-emerald-950/40 dark:border-emerald-500/30 dark:text-emerald-200'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] dark:bg-red-950/40 dark:border-red-500/30 dark:text-red-200'
                  }`}
                >
                  {assetFeedback.text}
                </div>
              )}

              {/* Host Direct Upload Controls for Original PDF & Original Chōkai Audio */}
              {isHost && (
                <div className="p-4 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/12 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-extrabold text-[#1E2238] dark:text-white">
                      Kontrol Host · Unggah PDF Asli &amp; Audio Chōkai Asli
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-zinc-400">
                      File PDF ditampilkan apa adanya di viewer, dan audio MP3/WAV/OGG diputar langsung tanpa TTS.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#EEF0F4]">
                      <FileText className="w-3.5 h-3.5 text-[#FF4F38]" />
                      <span>{uploadingAsset ? 'Mengunggah...' : 'Unggah PDF Asli'}</span>
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleHostUploadChapterAsset(selectedChapterItem, 'pdf', f);
                        }}
                        className="hidden"
                      />
                    </label>
                    <label className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingAsset ? 'Mengunggah...' : 'Unggah Audio Asli'}</span>
                      <input
                        type="file"
                        accept=".mp3,.wav,.ogg,.m4a,audio/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleHostUploadChapterAsset(selectedChapterItem, 'audio', f);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Native Original Audio Player Bar when audioUrl is present */}
              {isRealOriginalAudioUrl(selectedChapterItem.audioUrl) && (
                <div className="p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 space-y-2">
                  <div className="text-xs font-bold text-[#1E2238] dark:text-white flex items-center gap-1.5">
                    <Headphones className="w-3.5 h-3.5 text-[#6366F1]" />
                    <span>Pemutar Audio Chōkai Asli</span>
                  </div>
                  <audio
                    controls
                    preload="metadata"
                    src={selectedChapterItem.audioUrl}
                    className="w-full h-10"
                  />
                </div>
              )}

              {/* Original PDF Embed Viewer (Never Extracted / Rewritten) */}
              {selectedChapterItem.pdfUrl?.trim() && (
                <PdfOriginalViewer
                  pdfUrl={selectedChapterItem.pdfUrl}
                  title={`PDF Materi Asli — ${selectedChapterItem.levelId} ${selectedChapterItem.chapterLabel || `第${selectedChapterItem.chapter}課`}`}
                  fileNameLabel={selectedChapterItem.materiMeta?.pdfSource}
                />
              )}

              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                {selectedChapterItem.explanation}
              </p>

              {selectedChapterItem.examples.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#E5E7EB] dark:border-white/10">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                    Bacaan / Dialog Contoh
                  </div>
                  {selectedChapterItem.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 space-y-1"
                    >
                      <div className="font-jp text-sm font-bold text-[#1E2238] dark:text-white">
                        {ex.jp}
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-zinc-400">
                        {ex.meaningId}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </section>
      );
    }

    // KOTOBA, BUNPOU, or RENSHUU view (strictly filtered by `levelId` & `category`)
    const categoryHeading: Record<Exclude<IrodoriLevelCategory, 'materi'>, { jp: string; id: string }> = {
      kotoba: { jp: '言葉 (ことば)', id: 'Kosakata' },
      bunpou: { jp: '文法 (ぶんぽう)', id: 'Pola Kalimat' },
      renshuu: { jp: '練習 (れんしゅう)', id: 'Latihan Soal' },
    };
    const catLabel = categoryHeading[selectedCategory];

    return (
      <section className="space-y-4 animate-fade-up">
        <div className="bento-card rounded-3xl p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  setSelectedCategory(null);
                  setSearchText('');
                  setChapterFilter('all');
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Menu {selectedLevel}</span>
              </button>
              <span className={`px-3 py-1 rounded-full text-xs font-bold font-jp ${meta.accentPill}`}>
                {selectedLevel} · {catLabel.jp}
              </span>
            </div>

            <span className="text-xs font-mono-tabular font-semibold text-[#64748B] dark:text-zinc-400">
              {activeCategoryItems.length} item ({catLabel.id})
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={`Cari ${catLabel.id.toLowerCase()} ${selectedLevel}...`}
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs text-[#1E2238] dark:text-white focus:outline-none focus:border-[#6366F1]"
              />
            </div>

            <select
              value={chapterFilter === 'all' ? 'all' : String(chapterFilter)}
              onChange={(e) =>
                setChapterFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              aria-label="Filter bab"
              className="min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs font-semibold text-[#1E2238] dark:text-white"
            >
              <option value="all">Semua Bab (第1課–第18課)</option>
              {Array.from({ length: 18 }, (_, i) => i + 1).map((kai) => (
                <option key={kai} value={kai}>
                  第{kai}課 (Bab {kai})
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeCategoryItems.length === 0 ? (
          <div className="bento-card rounded-3xl p-8 text-center space-y-2">
            <p className="text-sm font-bold text-[#1E2238] dark:text-white">
              Belum ada item {catLabel.id} pada {meta.titleJp}
              {chapterFilter !== 'all' ? ` (第${chapterFilter}課)` : ''}.
            </p>
            <p className="text-xs text-[#64748B] dark:text-zinc-400 max-w-md mx-auto">
              {isHost ? (
                <>
                  Unggah data melalui <strong>TO 準備 → Impor JSON / CSV</strong> dengan{' '}
                  <code className="font-mono-tabular">track: "irodori"</code>,{' '}
                  <code className="font-mono-tabular">levelId: "{selectedLevel}"</code>, dan{' '}
                  <code className="font-mono-tabular">category: "{selectedCategory}"</code>.
                </>
              ) : (
                <>Materi pada bagian ini sedang disiapkan oleh Anggi Sensei.</>
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeCategoryItems.map((item) => {
              const isPlaying = playingId === item.id;
              const hasRealAudio = isRealOriginalAudioUrl(item.audioUrl);
              const quiz = item.quizMeta;
              const selectedAns = quizAnswers[item.id];
              const hasAnswered = typeof selectedAns === 'number';

              return (
                <article key={item.id} className="bento-card rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/10 text-[10px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                          {item.levelId} · {item.chapterLabel || `第${item.chapter}課`}
                        </span>
                        {item.bunpouMeta?.formula && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#4F46E5] dark:text-indigo-300 text-[10px] font-bold font-mono-tabular">
                            {item.bunpouMeta.formula}
                          </span>
                        )}
                      </div>

                      <h3 className="font-jp text-lg font-extrabold text-[#1E2238] dark:text-white">
                        {item.titleJp}
                      </h3>
                      <div className="text-xs text-[#64748B] dark:text-zinc-400">
                        <span className="font-jp">{item.furigana}</span> ·{' '}
                        <span className="font-mono-tabular">{item.romaji}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCompletedIds(toggleCurriculumItemCompleted(item.id))}
                        aria-label={`Tandai selesai ${item.titleJp}`}
                        className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                          completedIds.has(item.id)
                            ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981] text-[#059669] dark:text-emerald-300'
                            : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300 hover:text-[#1E2238]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{completedIds.has(item.id) ? 'Paham' : 'Tandai'}</span>
                      </button>

                      {hasRealAudio ? (
                        <button
                          type="button"
                          onClick={() => togglePlayOriginalAudio(item.id, item.audioUrl)}
                          aria-label={`Putar audio asli ${item.titleJp}`}
                          title="Putar file audio asli"
                          className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            isPlaying
                              ? 'bg-[#FF4F38] border-[#FF4F38] text-white'
                              : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-white hover:bg-[#EEF0F4]'
                          }`}
                        >
                          {isPlaying ? <Pause className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        </button>
                      ) : (
                        <span
                          title="Audio asli belum diunggah (tanpa TTS)"
                          className="w-10 h-10 rounded-full border border-[#E5E7EB] dark:border-white/10 bg-[#F6F7F9]/70 dark:bg-white/[0.03] text-[#CBD5E1] dark:text-zinc-600 flex items-center justify-center shrink-0 cursor-not-allowed"
                        >
                          <VolumeX className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-sm font-bold text-[#1E2238] dark:text-zinc-100">
                    {item.meaningId}
                  </div>

                  {item.pdfUrl?.trim() && (
                    <PdfOriginalViewer
                      pdfUrl={item.pdfUrl}
                      title={`${item.levelId} · ${item.titleJp}`}
                    />
                  )}

                  {quiz && quiz.options.length >= 2 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {quiz.options.map((opt, optIdx) => {
                        const isPicked = selectedAns === optIdx;
                        const isRight = optIdx === quiz.correctIndex;
                        let style =
                          'bg-[#F6F7F9] dark:bg-white/[0.04] border-[#E5E7EB] dark:border-white/10 text-[#1E2238] dark:text-zinc-200 hover:border-[#6366F1]';
                        if (hasAnswered) {
                          if (isRight) {
                            style =
                              'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981] text-[#065F46] dark:text-emerald-200';
                          } else if (isPicked) {
                            style =
                              'bg-[#FEF2F2] dark:bg-red-500/20 border-[#EF4444] text-[#991B1B] dark:text-red-200';
                          }
                        }
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => {
                              setQuizAnswers((prev) => ({ ...prev, [item.id]: optIdx }));
                              if (optIdx === quiz.correctIndex) {
                                setCompletedIds(toggleCurriculumItemCompleted(item.id, true));
                              }
                            }}
                            className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${style}`}
                          >
                            <span className="font-jp">
                              {String.fromCharCode(65 + optIdx)}. {opt}
                            </span>
                            {hasAnswered && isRight && (
                              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                            )}
                            {hasAnswered && isPicked && !isRight && (
                              <XCircle className="w-4 h-4 text-[#EF4444] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {item.explanation && (!quiz || hasAnswered) && (
                    <p className="text-xs text-[#64748B] dark:text-zinc-400 leading-relaxed">
                      {item.explanation}
                    </p>
                  )}

                  {item.examples.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#E5E7EB] dark:border-white/10">
                      {item.examples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB]/80 dark:border-white/10 space-y-0.5"
                        >
                          <div className="font-jp text-xs sm:text-sm font-semibold text-[#1E2238] dark:text-white">
                            {ex.jp}
                          </div>
                          {ex.romaji && (
                            <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                              {ex.romaji}
                            </div>
                          )}
                          <div className="text-xs text-[#64748B] dark:text-zinc-300">
                            {ex.meaningId}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // 2. Uniform 2x2 Menu Grid for Selected Level (A1 / A2-1 / A2-2) + Dedicated Cover
  if (selectedLevel) {
    const meta = LEVEL_META[selectedLevel];
    const counts = levelStats[selectedLevel];

    return (
      <section aria-label={`Menu Level ${selectedLevel}`} className="space-y-4 animate-fade-up">
        {/* Header Pastel Level + Tombol Kembali + Cover Buku Masing-masing (Tanpa Footer Lembaga) */}
        <div
          className={`bento-card rounded-3xl p-4 sm:p-5 border ${meta.accentBorder} bg-gradient-to-br ${meta.cardGradient} space-y-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                setSelectedCategory(null);
                setSelectedA2Kai(null);
                setSelectedLevel(null);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#F6F7F9] dark:hover:bg-white/15 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Pilih Level</span>
            </button>

            <span className={`px-3 py-1 rounded-full text-xs font-extrabold font-mono-tabular ${meta.accentPill}`}>
              {meta.badge}
            </span>
          </div>

          <div className={`relative w-full max-w-3xl mx-auto rounded-2xl overflow-hidden border border-[#E5E7EB] dark:border-white/10 shadow-2xs flex items-center justify-center ${meta.coverFrameBg}`}>
            <img
              src={meta.coverUrl}
              alt={`${meta.coverTitle} — アンギ先生`}
              className="w-full h-auto max-h-[380px] object-contain"
            />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-2 pt-0.5">
            <div>
              <h2 className="font-jp text-xl sm:text-2xl font-extrabold text-[#1E2238] dark:text-white">
                {meta.titleJp}
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400 font-jp">
                {meta.subtitle}
              </p>
            </div>
            <span className="text-xs font-mono-tabular font-bold text-[#1E2238] dark:text-white">
              {levelProgress[selectedLevel].totalCompleted}/{levelProgress[selectedLevel].totalItems} ({levelProgress[selectedLevel].overallPercent}%)
            </span>
          </div>
        </div>

        {/* Grid 2x2 Seragam untuk semua level (A1, A2-1, A2-2) */}
        <div className="bento-card rounded-3xl p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            {/* 1. 言葉 (ことば) — Kosakata */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                const catKey = `irodori:cat:${selectedLevel}:kotoba`;
                if (!isHost && menuLocks[catKey]) {
                  setLockedNotice(`Menu Kosakata (${selectedLevel}) sedang dikunci oleh Admin.`);
                  return;
                }
                setChapterFilter('all');
                setSearchText('');
                setSelectedCategory('kotoba');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const catKey = `irodori:cat:${selectedLevel}:kotoba`;
                  if (!isHost && menuLocks[catKey]) {
                    setLockedNotice(`Menu Kosakata (${selectedLevel}) sedang dikunci oleh Admin.`);
                    return;
                  }
                  setChapterFilter('all');
                  setSearchText('');
                  setSelectedCategory('kotoba');
                }
              }}
              className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[156px] ${
                !isHost && menuLocks[`irodori:cat:${selectedLevel}:kotoba`] ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/20 border border-[#A7F3D0] dark:border-emerald-400/30 text-[#059669] dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Languages className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {onToggleMenuLock && (
                    <MenuLockButton
                      isHost={isHost}
                      locked={Boolean(menuLocks[`irodori:cat:${selectedLevel}:kotoba`])}
                      busy={lockBusyKey === `irodori:cat:${selectedLevel}:kotoba`}
                      onToggle={() => onToggleMenuLock(`irodori:cat:${selectedLevel}:kotoba`)}
                    />
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                    {!isHost && menuLocks[`irodori:cat:${selectedLevel}:kotoba`] ? 'Terkunci' : counts.kotoba}
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="font-jp text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                  言葉 (ことば)
                </div>
                <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400">
                  Kosakata
                </p>
              </div>
            </div>

            {/* 2. 文法 (ぶんぽう) — Pola Kalimat */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                const catKey = `irodori:cat:${selectedLevel}:bunpou`;
                if (!isHost && menuLocks[catKey]) {
                  setLockedNotice(`Menu Pola Kalimat (${selectedLevel}) sedang dikunci oleh Admin.`);
                  return;
                }
                setChapterFilter('all');
                setSearchText('');
                setSelectedCategory('bunpou');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const catKey = `irodori:cat:${selectedLevel}:bunpou`;
                  if (!isHost && menuLocks[catKey]) {
                    setLockedNotice(`Menu Pola Kalimat (${selectedLevel}) sedang dikunci oleh Admin.`);
                    return;
                  }
                  setChapterFilter('all');
                  setSearchText('');
                  setSelectedCategory('bunpou');
                }
              }}
              className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[156px] ${
                !isHost && menuLocks[`irodori:cat:${selectedLevel}:bunpou`] ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] dark:bg-[#6366F1]/20 border border-[#C7D2FE] dark:border-[#6366F1]/30 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <BookText className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {onToggleMenuLock && (
                    <MenuLockButton
                      isHost={isHost}
                      locked={Boolean(menuLocks[`irodori:cat:${selectedLevel}:bunpou`])}
                      busy={lockBusyKey === `irodori:cat:${selectedLevel}:bunpou`}
                      onToggle={() => onToggleMenuLock(`irodori:cat:${selectedLevel}:bunpou`)}
                    />
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                    {!isHost && menuLocks[`irodori:cat:${selectedLevel}:bunpou`] ? 'Terkunci' : counts.bunpou}
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="font-jp text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                  文法 (ぶんぽう)
                </div>
                <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400">
                  Pola Kalimat
                </p>
              </div>
            </div>

            {/* 3. MATERI — Bacaan & Audio */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                const catKey = `irodori:cat:${selectedLevel}:materi`;
                if (!isHost && menuLocks[catKey]) {
                  setLockedNotice(`Menu MATERI (${selectedLevel}) sedang dikunci oleh Admin.`);
                  return;
                }
                setSelectedA2Kai(null);
                setSelectedCategory('materi');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const catKey = `irodori:cat:${selectedLevel}:materi`;
                  if (!isHost && menuLocks[catKey]) {
                    setLockedNotice(`Menu MATERI (${selectedLevel}) sedang dikunci oleh Admin.`);
                    return;
                  }
                  setSelectedA2Kai(null);
                  setSelectedCategory('materi');
                }
              }}
              className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[156px] ${
                !isHost && menuLocks[`irodori:cat:${selectedLevel}:materi`] ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] dark:bg-red-500/20 border border-[#FECDD3] dark:border-red-400/30 text-[#FF4F38] dark:text-red-300 flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {onToggleMenuLock && (
                    <MenuLockButton
                      isHost={isHost}
                      locked={Boolean(menuLocks[`irodori:cat:${selectedLevel}:materi`])}
                      busy={lockBusyKey === `irodori:cat:${selectedLevel}:materi`}
                      onToggle={() => onToggleMenuLock(`irodori:cat:${selectedLevel}:materi`)}
                    />
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                    {!isHost && menuLocks[`irodori:cat:${selectedLevel}:materi`] ? 'Terkunci' : `${counts.materi} Bab`}
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                  MATERI
                </div>
                <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400 font-jp">
                  {meta.materiRangeNote}
                </p>
              </div>
            </div>

            {/* 4. 練習 (れんしゅう) — Latihan Soal */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                const catKey = `irodori:cat:${selectedLevel}:renshuu`;
                if (!isHost && menuLocks[catKey]) {
                  setLockedNotice(`Menu Latihan Soal (${selectedLevel}) sedang dikunci oleh Admin.`);
                  return;
                }
                setChapterFilter('all');
                setSearchText('');
                setSelectedCategory('renshuu');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const catKey = `irodori:cat:${selectedLevel}:renshuu`;
                  if (!isHost && menuLocks[catKey]) {
                    setLockedNotice(`Menu Latihan Soal (${selectedLevel}) sedang dikunci oleh Admin.`);
                    return;
                  }
                  setChapterFilter('all');
                  setSearchText('');
                  setSelectedCategory('renshuu');
                }
              }}
              className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[156px] ${
                !isHost && menuLocks[`irodori:cat:${selectedLevel}:renshuu`] ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] dark:bg-amber-500/20 border border-[#FED7AA] dark:border-amber-400/30 text-[#D97706] dark:text-amber-300 flex items-center justify-center shrink-0">
                  <PencilRuler className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  {onToggleMenuLock && (
                    <MenuLockButton
                      isHost={isHost}
                      locked={Boolean(menuLocks[`irodori:cat:${selectedLevel}:renshuu`])}
                      busy={lockBusyKey === `irodori:cat:${selectedLevel}:renshuu`}
                      onToggle={() => onToggleMenuLock(`irodori:cat:${selectedLevel}:renshuu`)}
                    />
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                    {!isHost && menuLocks[`irodori:cat:${selectedLevel}:renshuu`] ? 'Terkunci' : counts.renshuu}
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <div className="font-jp text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                  練習 (れんしゅう)
                </div>
                <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400">
                  Latihan Soal
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 3. Submenu いろどり: Tombol Kembali + Grid 3 Level Beraksen Pastel Beserta Cover Masing-masing (Tanpa Badge/Logo Lembaga)
  return (
    <section aria-label="Submenu Irodori" className="space-y-5 animate-fade-up">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#F6F7F9] dark:hover:bg-white/10 transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Beranda</span>
        </button>

        <div className="text-right">
          <h2 className="font-jp text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
            いろどり · Japanese for Life in Japan
          </h2>
          <p className="text-[11px] text-[#64748B] dark:text-zinc-400 font-jp">
            Pilih level pembelajaran (A1 · A2-1 · A2-2) · アンギ先生
          </p>
        </div>
      </div>

      {/* Grid 3 Level Irodori Beserta Cover Buku Masing-masing */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {(
          [
            {
              id: 'A1' as const,
              artwork: <FujiSakuraArtwork />,
              metaSummary: `${a1FilledCount}/18 Bab · ${levelStats.A1.kotoba} Kotoba`,
              chevronCls:
                'border-[#FBCFE8] text-[#BE185D] dark:text-pink-200',
            },
            {
              id: 'A2-1' as const,
              artwork: <ToriiShinkansenArtwork />,
              metaSummary: `18 Bab · ${levelStats['A2-1'].kotoba + levelStats['A2-1'].bunpou + levelStats['A2-1'].renshuu} Item`,
              chevronCls:
                'border-[#A7F3D0] text-[#047857] dark:text-emerald-200',
            },
            {
              id: 'A2-2' as const,
              artwork: <TokyoTowerLanternArtwork />,
              metaSummary: `18 Bab · ${levelStats['A2-2'].kotoba + levelStats['A2-2'].bunpou + levelStats['A2-2'].renshuu} Item`,
              chevronCls:
                'border-[#BFDBFE] text-[#1D4ED8] dark:text-sky-200',
            },
          ] as const
        ).map((card) => {
          const cfg = LEVEL_META[card.id];
          const levelLockKey = `irodori:level:${card.id}`;
          const isLevelLocked = Boolean(menuLocks[levelLockKey]);
          return (
            <div
              key={card.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!isHost && isLevelLocked) {
                  setLockedNotice(`Level ${cfg.titleJp} sedang dikunci oleh Admin.`);
                  return;
                }
                setSelectedCategory(null);
                setSelectedA2Kai(null);
                setSelectedLevel(card.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (!isHost && isLevelLocked) {
                    setLockedNotice(`Level ${cfg.titleJp} sedang dikunci oleh Admin.`);
                    return;
                  }
                  setSelectedCategory(null);
                  setSelectedA2Kai(null);
                  setSelectedLevel(card.id);
                }
              }}
              className={`group cursor-pointer w-full rounded-3xl overflow-hidden text-left border ${cfg.accentBorder} bg-gradient-to-b ${cfg.cardGradient} shadow-2xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between ${
                !isHost && isLevelLocked ? 'opacity-75' : ''
              }`}
            >
              {/* Cover Buku Asli Level (Utuh Tanpa Terpotong, Tanpa Footer Badge/Logo Lembaga) */}
              <div className={`relative w-full aspect-[16/9] overflow-hidden border-b ${cfg.accentBorder} ${cfg.coverFrameBg} flex items-center justify-center`}>
                <img
                  src={cfg.coverUrl}
                  alt={`${cfg.coverTitle} — アンギ先生`}
                  className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
                />
                {isHost && onToggleMenuLock && (
                  <div className="absolute top-3 right-3 z-10">
                    <MenuLockButton
                      isHost={isHost}
                      locked={isLevelLocked}
                      busy={lockBusyKey === levelLockKey}
                      onToggle={() => onToggleMenuLock(levelLockKey)}
                    />
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 flex items-center justify-between gap-3 w-full">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold font-mono-tabular ${cfg.accentPill}`}>
                      {cfg.levelTag}
                    </span>
                    <span className="text-[11px] font-semibold text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                      {card.metaSummary}
                    </span>
                  </div>
                  <h3 className="font-jp text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                    {cfg.titleJp}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 font-jp">
                    言葉・文法・MATERI・練習 · アンギ先生
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {card.artwork}
                  <span
                    className={`w-8 h-8 rounded-full bg-white/85 dark:bg-white/10 border dark:border-white/15 flex items-center justify-center ${card.chevronCls} group-hover:translate-x-0.5 transition-transform`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {lockedNotice && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-sm bento-card rounded-3xl p-5 space-y-4">
            <p className="text-sm font-semibold text-[#1E2238] dark:text-white">{lockedNotice}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLockedNotice(null)}
                className="px-4 py-2 rounded-xl bento-cta text-xs font-bold"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
