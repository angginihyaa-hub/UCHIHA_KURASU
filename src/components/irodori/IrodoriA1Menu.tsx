import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  FolderArchive,
  Headphones,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquareText,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  Presentation,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  getChapterCompleteness,
  IRODORI_A1_COVER,
  IRODORI_A1_SUBTITLE,
  IRODORI_A1_TITLE,
  loadIrodoriA1Chapters,
  resetIrodoriA1Chapter,
  updateChapterLesson,
  updateChapterMeta,
  updateChapterPresentation,
  type IrodoriChapter,
  type LessonAudioTrack,
  type LessonChokaiScript,
  type LessonIllustration,
} from '../../data/irodoriA1Curriculum';
import {
  CURRICULUM_UPDATED_EVENT,
  IRODORI_PROGRESS_STORAGE_KEY,
  loadCompletedCurriculumIds,
  toggleCurriculumItemCompleted,
} from '../../data/curriculumBuckets';
import { api, ApiError } from '../../lib/api';
import type { AppRole } from '../../types/curriculum';
import { PdfOriginalViewer } from '../PdfOriginalViewer';
import { IrodoriL01InteractiveBook } from './IrodoriL01InteractiveBook';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

function resolvePdfViewerUrl(primaryUrl?: string, fallbackUrl?: string): string {
  const p = primaryUrl?.trim() || '';
  if (p) return p;
  const f = fallbackUrl?.trim() || '';
  if (
    (f.startsWith('/') || f.startsWith('http://') || f.startsWith('https://')) &&
    f.toLowerCase().includes('.pdf')
  ) {
    return f;
  }
  return '';
}

export interface IrodoriA1ClassCardProps {
  chapters: IrodoriChapter[];
  onOpenCurriculum: () => void;
}

/**
 * Menu Utama / Kartu Kelas card for "いろどり入門の授業" using IRODORI_A1_COVER ("/images/irodori-a1-cover.jpg").
 */
export const IrodoriA1ClassCard: React.FC<IrodoriA1ClassCardProps> = ({
  chapters,
  onOpenCurriculum,
}) => {
  const readyCount = useMemo(
    () => chapters.filter((c) => getChapterCompleteness(c).status === 'ready').length,
    [chapters],
  );
  const filledCount = useMemo(
    () => chapters.filter((c) => getChapterCompleteness(c).status !== 'empty').length,
    [chapters],
  );

  return (
    <button
      type="button"
      onClick={onOpenCurriculum}
      className="group w-full bento-card-interactive overflow-hidden text-left flex flex-col sm:flex-row items-stretch"
    >
      {/* Cover Artwork */}
      <div className="relative w-full sm:w-64 md:w-72 aspect-[16/9] sm:aspect-auto sm:min-h-[156px] bg-[#FCE7F3] dark:bg-[#1F1624] shrink-0 overflow-hidden flex items-center justify-center">
        <img
          src={IRODORI_A1_COVER}
          alt={IRODORI_A1_TITLE}
          className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform duration-300"
        />
      </div>

      {/* Course Meta & Entry CTA */}
      <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF1F2] dark:bg-red-500/15 border border-[#FECDD3] dark:border-red-400/25 text-[#FF4F38] dark:text-red-300 text-[11px] font-bold font-mono-tabular">
              A1 STARTER · 18 BAB
            </span>
            <span className="text-[11px] font-mono-tabular font-semibold text-[#64748B] dark:text-zinc-400">
              {readyCount} Siap · {filledCount}/18 Terisi
            </span>
          </div>

          <h3 className="font-jp text-lg sm:text-xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
            {IRODORI_A1_TITLE}
          </h3>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400 font-medium">
            {IRODORI_A1_SUBTITLE}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B] dark:text-zinc-400">
            <span className="px-2 py-0.5 rounded-md bg-[#FAFAF9] dark:bg-white/5 border border-[#E5E5E2] dark:border-white/10">
              第1課〜第18課
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#FAFAF9] dark:bg-white/5 border border-[#E5E5E2] dark:border-white/10">
              Presentasi &amp; Pelajaran
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FF4F38] group-hover:translate-x-0.5 transition-transform shrink-0">
            <span>Buka 18 Bab</span>
            <ChevronRight className="w-4 h-4" />
          </span>
        </div>
      </div>
    </button>
  );
};

export interface IrodoriA1MenuProps {
  onBack?: () => void;
  defaultSenseiMode?: boolean;
  role?: AppRole;
}

type ChapterSubMenu = 'presentation' | 'lesson';

export const IrodoriA1Menu: React.FC<IrodoriA1MenuProps> = ({
  onBack,
  defaultSenseiMode = false,
  role = 'member',
}) => {
  const canEdit = role === 'host' || defaultSenseiMode;
  const [chapters, setChapters] = useState<IrodoriChapter[]>(() => loadIrodoriA1Chapters());
  const [selectedKai, setSelectedKai] = useState<number | null>(null);
  const [chapterSubMenu, setChapterSubMenu] = useState<ChapterSubMenu>('presentation');
  const [senseiEditMode, setSenseiEditMode] = useState<boolean>(defaultSenseiMode);
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(() =>
    loadCompletedCurriculumIds(),
  );

  useEffect(() => {
    const syncCompleted = () => setCompletedIds(loadCompletedCurriculumIds());
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === IRODORI_PROGRESS_STORAGE_KEY) syncCompleted();
    };
    window.addEventListener(CURRICULUM_UPDATED_EVENT, syncCompleted);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CURRICULUM_UPDATED_EVENT, syncCompleted);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const getA1MateriId = (kai: number) =>
    `irodori-a1-materi-${String(kai).padStart(2, '0')}`;

  // Audio playback state
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);

  // Chapter Meta Editor (for filling titleJp / titleId of 第2課–第18課 gradually)
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaTitleJp, setMetaTitleJp] = useState('');
  const [metaTitleId, setMetaTitleId] = useState('');

  // Presentation Editor
  const [showPresEditor, setShowPresEditor] = useState(false);
  const [presTitle, setPresTitle] = useState('');
  const [presSlideUrl, setPresSlideUrl] = useState('');
  const [presPdfUrl, setPresPdfUrl] = useState('');
  const [presEmbedUrl, setPresEmbedUrl] = useState('');
  const [presFileName, setPresFileName] = useState('');
  const [presNotes, setPresNotes] = useState('');
  const [presImageUrlInput, setPresImageUrlInput] = useState('');
  const [presImages, setPresImages] = useState<string[]>([]);

  // Lesson Material Editor
  const [showLessonEditor, setShowLessonEditor] = useState(false);
  const [lessonSummary, setLessonSummary] = useState('');
  const [lessonNotes, setLessonNotes] = useState('');
  const [lessonPdfUrl, setLessonPdfUrl] = useState('');
  const [lessonPdfSource, setLessonPdfSource] = useState('');
  const [lessonAudioZip, setLessonAudioZip] = useState('');
  const [lessonAudioCount, setLessonAudioCount] = useState(0);
  const [lessonImageCount, setLessonImageCount] = useState(0);
  const [newIllustTitle, setNewIllustTitle] = useState('');
  const [newIllustUrl, setNewIllustUrl] = useState('');
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackFile, setNewTrackFile] = useState('');
  const [newTrackUrl, setNewTrackUrl] = useState('');
  const [newScriptTitle, setNewScriptTitle] = useState('');
  const [newScriptJp, setNewScriptJp] = useState('');
  const [newScriptId, setNewScriptId] = useState('');

  const selectedChapter = useMemo(
    () => chapters.find((c) => c.kai === selectedKai) || null,
    [chapters, selectedKai],
  );

  const stats = useMemo(() => {
    let ready = 0;
    let partial = 0;
    let empty = 0;
    for (const c of chapters) {
      const comp = getChapterCompleteness(c);
      if (comp.status === 'ready') ready += 1;
      else if (comp.status === 'partial') partial += 1;
      else empty += 1;
    }
    return { ready, partial, empty };
  }, [chapters]);

  const stopAnyAudio = () => {
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    setPlayingTrackId(null);
  };

  const openChapter = (kai: number, initialSubMenu?: ChapterSubMenu) => {
    stopAnyAudio();
    const targetCh = chapters.find((c) => c.kai === kai);
    const comp = targetCh ? getChapterCompleteness(targetCh) : null;
    const defaultSub: ChapterSubMenu =
      initialSubMenu ??
      (kai === 1 || (comp && comp.hasLesson && !comp.hasPresentation)
        ? 'lesson'
        : 'presentation');
    setSelectedKai(kai);
    setChapterSubMenu(defaultSub);
    setEditingMeta(false);
    setShowPresEditor(false);
    setShowLessonEditor(false);
  };

  const openMetaEditor = (ch: IrodoriChapter) => {
    setMetaTitleJp(ch.titleJp || '');
    setMetaTitleId(ch.titleId || '');
    setEditingMeta(true);
  };

  const saveMetaEditor = () => {
    if (!selectedChapter) return;
    setChapters((prev) =>
      updateChapterMeta(prev, selectedChapter.kai, {
        titleJp: metaTitleJp.trim() || undefined,
        titleId: metaTitleId.trim() || undefined,
      }),
    );
    setEditingMeta(false);
  };

  const openPresentationEditor = (ch: IrodoriChapter) => {
    setPresTitle(ch.presentation.title || `Materi Presentasi — ${ch.labelJp}`);
    setPresSlideUrl(ch.presentation.slideUrl || '');
    setPresPdfUrl(ch.presentation.pdfUrl || '');
    setPresEmbedUrl(ch.presentation.embedUrl || '');
    setPresFileName(ch.presentation.fileName || '');
    setPresNotes(ch.presentation.notes || '');
    setPresImages([...(ch.presentation.imageUrls || [])]);
    setPresImageUrlInput('');
    setShowPresEditor(true);
  };

  const savePresentationEditor = () => {
    if (!selectedChapter) return;
    setChapters((prev) =>
      updateChapterPresentation(prev, selectedChapter.kai, {
        title: presTitle.trim() || `Materi Presentasi — ${selectedChapter.labelJp}`,
        slideUrl: presSlideUrl.trim() || undefined,
        pdfUrl: presPdfUrl.trim() || undefined,
        embedUrl: presEmbedUrl.trim() || undefined,
        fileName: presFileName.trim() || undefined,
        notes: presNotes.trim() || undefined,
        imageUrls: presImages,
      }),
    );
    setShowPresEditor(false);
  };

  const handlePresentationFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPresFileName(file.name);
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      setUploadingAsset(true);
      setUploadNotice(null);
      try {
        const dataBase64 = await readFileAsDataUrl(file);
        const uploaded = await api.uploadMedia(file.name, dataBase64);
        setPresPdfUrl(uploaded.url);
        setUploadNotice({ type: 'ok', text: `PDF asli '${file.name}' berhasil diunggah.` });
      } catch (err) {
        setUploadNotice({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Gagal mengunggah file PDF asli.',
        });
      } finally {
        setUploadingAsset(false);
      }
      return;
    }
    if (file.type.startsWith('image/')) {
      const dataUrl = await readFileAsDataUrl(file);
      if (dataUrl) {
        setPresImages((prev) => [...prev, dataUrl]);
      }
    }
  };

  const openLessonEditor = (ch: IrodoriChapter) => {
    setLessonSummary(ch.lesson.summary || '');
    setLessonNotes(ch.lesson.notes || '');
    setLessonPdfUrl(ch.lesson.pdfUrl || '');
    setLessonPdfSource(ch.lesson.pdfSource || '');
    setLessonAudioZip(ch.lesson.audioZipSource || '');
    setLessonAudioCount(ch.lesson.audioCount ?? 0);
    setLessonImageCount(ch.lesson.imageCount ?? 0);
    setNewIllustTitle('');
    setNewIllustUrl('');
    setNewTrackTitle('');
    setNewTrackFile('');
    setNewTrackUrl('');
    setNewScriptTitle('');
    setNewScriptJp('');
    setNewScriptId('');
    setShowLessonEditor(true);
  };

  const saveLessonMeta = () => {
    if (!selectedChapter) return;
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        summary: lessonSummary.trim() || undefined,
        notes: lessonNotes.trim() || undefined,
        pdfUrl: lessonPdfUrl.trim() || undefined,
        pdfSource: lessonPdfSource.trim() || undefined,
        audioZipSource: lessonAudioZip.trim() || undefined,
        audioCount: Number.isFinite(lessonAudioCount) ? Math.max(0, lessonAudioCount) : 0,
        imageCount: Number.isFinite(lessonImageCount) ? Math.max(0, lessonImageCount) : 0,
      }),
    );
  };

  const handleLessonPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedChapter) return;
    setUploadingAsset(true);
    setUploadNotice(null);
    try {
      const dataBase64 = await readFileAsDataUrl(file);
      const uploaded = await api.uploadMedia(file.name, dataBase64);
      setLessonPdfUrl(uploaded.url);
      setLessonPdfSource(file.name);
      setChapters((prev) =>
        updateChapterLesson(prev, selectedChapter.kai, {
          pdfUrl: uploaded.url,
          pdfSource: file.name,
        }),
      );
      setUploadNotice({
        type: 'ok',
        text: `PDF asli '${file.name}' berhasil diunggah & langsung aktif di viewer.`,
      });
    } catch (err) {
      setUploadNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengunggah PDF asli.',
      });
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleTrackFileUpload = async (trackId: string, file: File) => {
    if (!selectedChapter) return;
    setUploadingAsset(true);
    setUploadNotice(null);
    try {
      const dataBase64 = await readFileAsDataUrl(file);
      const uploaded = await api.uploadMedia(file.name, dataBase64);
      updateTrackUrlInline(trackId, uploaded.url);
      setUploadNotice({
        type: 'ok',
        text: `Audio asli '${file.name}' berhasil diunggah.`,
      });
    } catch (err) {
      setUploadNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengunggah file audio asli.',
      });
    } finally {
      setUploadingAsset(false);
    }
  };

  const addIllustration = () => {
    if (!selectedChapter || !newIllustUrl.trim()) return;
    const current = selectedChapter.lesson.illustrations || [];
    const nextItem: LessonIllustration = {
      id: `illust-${Date.now()}`,
      title: newIllustTitle.trim() || `Ilustrasi ${selectedChapter.labelJp}`,
      imageUrl: newIllustUrl.trim(),
    };
    const nextList = [...current, nextItem];
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        illustrations: nextList,
        imageCount: Math.max(selectedChapter.lesson.imageCount ?? 0, nextList.length),
      }),
    );
    setNewIllustTitle('');
    setNewIllustUrl('');
  };

  const removeIllustration = (id: string) => {
    if (!selectedChapter) return;
    const nextList = (selectedChapter.lesson.illustrations || []).filter((it) => it.id !== id);
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        illustrations: nextList,
      }),
    );
  };

  const addAudioTrack = () => {
    if (!selectedChapter || !newTrackTitle.trim()) return;
    const current = selectedChapter.lesson.audioTracks || [];
    const nextNum = current.length + 1;
    const padded = String(nextNum).padStart(2, '0');
    const kaiPad = String(selectedChapter.kai).padStart(2, '0');
    const nextTrack: LessonAudioTrack = {
      id: `track-${selectedChapter.slug}-${Date.now()}`,
      trackNumber: nextNum,
      title: newTrackTitle.trim(),
      fileName: newTrackFile.trim() || `X_L${kaiPad}_${padded}.mp3`,
      audioUrl: newTrackUrl.trim(),
      durationLabel: newTrackUrl.trim() ? 'Audio Aktif' : 'Placeholder',
      isPlaceholder: !newTrackUrl.trim(),
    };
    const nextList = [...current, nextTrack];
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        audioTracks: nextList,
        audioCount: Math.max(selectedChapter.lesson.audioCount ?? 0, nextList.length),
      }),
    );
    setNewTrackTitle('');
    setNewTrackFile('');
    setNewTrackUrl('');
  };

  const updateTrackUrlInline = (trackId: string, audioUrl: string) => {
    if (!selectedChapter) return;
    const nextList = (selectedChapter.lesson.audioTracks || []).map((t) =>
      t.id === trackId
        ? {
            ...t,
            audioUrl,
            isPlaceholder: !audioUrl.trim(),
            durationLabel: audioUrl.trim() ? 'Audio Aktif' : t.durationLabel,
          }
        : t,
    );
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        audioTracks: nextList,
      }),
    );
  };

  const removeAudioTrack = (trackId: string) => {
    if (!selectedChapter) return;
    const nextList = (selectedChapter.lesson.audioTracks || []).filter((t) => t.id !== trackId);
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        audioTracks: nextList,
        audioCount: nextList.length,
      }),
    );
  };

  const addChokaiScript = () => {
    if (!selectedChapter || !newScriptJp.trim()) return;
    const current = selectedChapter.lesson.chokaiScripts || [];
    const nextScript: LessonChokaiScript = {
      id: `script-${Date.now()}`,
      title: newScriptTitle.trim() || `Skrip Chōkai ${selectedChapter.labelJp}`,
      jp: newScriptJp.trim(),
      idText: newScriptId.trim() || undefined,
    };
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        chokaiScripts: [...current, nextScript],
      }),
    );
    setNewScriptTitle('');
    setNewScriptJp('');
    setNewScriptId('');
  };

  const removeChokaiScript = (scriptId: string) => {
    if (!selectedChapter) return;
    setChapters((prev) =>
      updateChapterLesson(prev, selectedChapter.kai, {
        chokaiScripts: (selectedChapter.lesson.chokaiScripts || []).filter((s) => s.id !== scriptId),
      }),
    );
  };

  const handleToggleTrackPlay = (track: LessonAudioTrack) => {
    const cleanUrl = track.audioUrl?.trim() || '';
    if (!cleanUrl || cleanUrl === 'tts-demo' || cleanUrl === 'tts-ja') {
      return;
    }
    if (playingTrackId === track.id) {
      stopAnyAudio();
      return;
    }
    stopAnyAudio();

    const nextAudio = new Audio(cleanUrl);
    nextAudio.onended = () => setPlayingTrackId(null);
    nextAudio.onerror = () => setPlayingTrackId(null);
    setAudioEl(nextAudio);
    setPlayingTrackId(track.id);
    nextAudio.play().catch(() => setPlayingTrackId(null));
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Top Course Header & Cover Hero */}
      <section className="bento-card overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#E5E5E2] dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 bg-[#FAFAF9] dark:bg-[#1A1F2E]">
          <div className="flex items-center gap-2">
            {(selectedChapter || onBack) && (
              <button
                type="button"
                onClick={() => {
                  if (selectedChapter) {
                    stopAnyAudio();
                    setSelectedKai(null);
                  } else {
                    onBack?.();
                  }
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#F5F5F4] dark:hover:bg-white/10 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{selectedChapter ? 'Daftar 18 Bab' : 'Kembali'}</span>
              </button>
            )}

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF1F2] dark:bg-red-500/15 border border-[#FECDD3] dark:border-red-400/25 text-[#FF4F38] dark:text-red-300 text-[11px] font-bold font-mono-tabular">
              A1 · STARTER (第1課〜第18課)
            </span>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => setSenseiEditMode((v) => !v)}
              aria-pressed={senseiEditMode}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                senseiEditMode
                  ? 'bg-[#1E2238] dark:bg-[#FF4F38] border-[#1E2238] dark:border-[#FF4F38] text-white'
                  : 'bg-white dark:bg-[#131722] border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-300 hover:text-[#1E2238] dark:hover:text-white'
              }`}
            >
              {senseiEditMode ? <Pencil className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{senseiEditMode ? 'Mode Sensei: Aktif' : 'Tambah / Atur Materi'}</span>
            </button>
          )}
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-jp text-2xl sm:text-3xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                {IRODORI_A1_TITLE}
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400 mt-1 font-medium">
                {IRODORI_A1_SUBTITLE}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular">
              <span className="px-2.5 py-1 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-400/30 text-[#059669] dark:text-emerald-300 font-bold">
                {stats.ready} Siap
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/15 border border-[#FDE68A] dark:border-amber-400/30 text-[#B45309] dark:text-amber-300 font-bold">
                {stats.partial} Sebagian
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#F5F5F4] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-300 font-bold">
                {stats.empty} Belum diisi
              </span>
            </div>
          </div>

          {/* Safe Framed Cover Thumbnail (Utuh Tanpa Terpotong) */}
          <div className="rounded-2xl overflow-hidden border border-[#E5E5E2] dark:border-white/12 bg-[#FCE7F3] dark:bg-[#1A1320]">
            <div className="relative w-full max-w-3xl mx-auto overflow-hidden flex items-center justify-center">
              <img
                src={IRODORI_A1_COVER}
                alt={IRODORI_A1_TITLE}
                className="w-full h-auto max-h-[380px] object-contain"
              />
            </div>
            <div className="px-4 py-2.5 bg-white dark:bg-[#131722] border-t border-[#E5E5E2] dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] dark:text-zinc-400">
              <span>
                <strong className="text-[#1E2238] dark:text-white">A1 Starter</strong> · 18 Bab (第1課〜第18課)
              </span>
              <span>Pengajar: Anggi Sensei</span>
            </div>
          </div>
        </div>
      </section>

      {/* Selected Chapter Panel */}
      {selectedChapter ? (
        <section className="space-y-4">
          {/* Quick Horizontal Chapter Switcher */}
          <div className="bento-card p-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {chapters.map((ch) => {
              const active = ch.kai === selectedChapter.kai;
              const comp = getChapterCompleteness(ch);
              return (
                <button
                  key={ch.kai}
                  type="button"
                  onClick={() => openChapter(ch.kai, chapterSubMenu)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold font-jp inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-[#1E2238] dark:bg-[#6366F1] border-[#1E2238] dark:border-[#6366F1] text-white'
                      : 'bg-[#FAFAF9] dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 hover:border-[#6366F1]'
                  }`}
                >
                  <span>{ch.labelJp}</span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      comp.status === 'ready'
                        ? 'bg-[#10B981]'
                        : comp.status === 'partial'
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#CBD5E1] dark:bg-zinc-600'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="bento-card p-5 sm:p-6 space-y-5">
            {/* Chapter Title & Storage Prefix Meta */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E5E5E2] dark:border-white/10">
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300 font-bold font-mono-tabular">
                    {selectedChapter.labelJp} · {selectedChapter.lesson.lessonRefId}
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                    /{selectedChapter.lesson.storagePrefix}
                  </span>
                </div>

                {editingMeta ? (
                  <div className="pt-2 flex flex-col sm:flex-row gap-2 max-w-2xl">
                    <input
                      type="text"
                      value={metaTitleJp}
                      onChange={(e) => setMetaTitleJp(e.target.value)}
                      placeholder="Judul Jepang (mis. おはようございます)"
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs font-jp text-[#1E2238] dark:text-white"
                    />
                    <input
                      type="text"
                      value={metaTitleId}
                      onChange={(e) => setMetaTitleId(e.target.value)}
                      placeholder="Judul Indonesia (mis. Salam di sekitar kita)"
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={saveMetaEditor}
                        className="min-h-[38px] px-3 rounded-xl bg-[#10B981] text-white text-xs font-bold"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMeta(false)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#FAFAF9] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/12 text-xs font-semibold text-[#64748B] dark:text-zinc-200"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <h2 className="font-jp text-xl sm:text-2xl font-extrabold text-[#1E2238] dark:text-white">
                    {selectedChapter.labelJp}
                    {selectedChapter.titleJp ? `: ${selectedChapter.titleJp}` : ''}{' '}
                    {selectedChapter.titleId ? (
                      <span className="font-sans text-base sm:text-lg font-semibold text-[#64748B] dark:text-zinc-400">
                        ({selectedChapter.titleId})
                      </span>
                    ) : (
                      <span className="font-sans text-sm font-medium text-[#94A3B8]">
                        (Judul belum diisi)
                      </span>
                    )}
                  </h2>
                )}
              </div>

              {!editingMeta && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setCompletedIds(
                        toggleCurriculumItemCompleted(getA1MateriId(selectedChapter.kai)),
                      )
                    }
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                      completedIds.has(getA1MateriId(selectedChapter.kai))
                        ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 border-[#10B981] text-[#059669] dark:text-emerald-300'
                        : 'bg-[#FAFAF9] dark:bg-white/5 border-[#E5E5E2] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 hover:border-[#10B981]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {completedIds.has(getA1MateriId(selectedChapter.kai))
                        ? 'Bab Selesai Dipelajari'
                        : 'Tandai Bab Selesai'}
                    </span>
                  </button>
                  {canEdit && senseiEditMode && (
                    <>
                      <button
                        type="button"
                        onClick={() => openMetaEditor(selectedChapter)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAFAF9] dark:bg-white/5 border border-[#E5E5E2] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Judul</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setChapters((prev) => resetIrodoriA1Chapter(prev, selectedChapter.kai))
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAFAF9] dark:bg-white/5 border border-[#E5E5E2] dark:border-white/12 text-xs font-semibold text-[#64748B] dark:text-zinc-300 hover:text-[#FF4F38] inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Bab</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* 2 Primary Chapter Menus */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setChapterSubMenu('presentation')}
                className={`p-4 sm:p-5 rounded-2xl border text-left flex items-start justify-between gap-3 transition-all ${
                  chapterSubMenu === 'presentation'
                    ? 'bg-[#EEF2FF]/80 dark:bg-[#6366F1]/20 border-[#6366F1] ring-2 ring-[#6366F1]/20'
                    : 'bg-[#FAFAF9] dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 hover:border-[#6366F1]/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-[#6366F1] flex items-center justify-center shrink-0">
                    <Presentation className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#1E2238] dark:text-white tracking-wide">
                      MATERI PRESENTASI
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                      Link Canva / PDF / Google Slides / R2 &amp; catatan mengajar
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    getChapterCompleteness(selectedChapter).hasPresentation
                      ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300'
                      : 'bg-white dark:bg-white/10 text-[#64748B] dark:text-zinc-400 border border-[#E5E5E2] dark:border-white/10'
                  }`}
                >
                  {getChapterCompleteness(selectedChapter).hasPresentation ? 'Terisi' : 'Kosong'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setChapterSubMenu('lesson')}
                className={`p-4 sm:p-5 rounded-2xl border text-left flex items-start justify-between gap-3 transition-all ${
                  chapterSubMenu === 'lesson'
                    ? 'bg-[#FFF7ED] dark:bg-amber-500/15 border-[#F59E0B] ring-2 ring-[#F59E0B]/20'
                    : 'bg-[#FAFAF9] dark:bg-[#1A1F2E] border-[#E5E5E2] dark:border-white/12 hover:border-[#F59E0B]/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-[#F59E0B] flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-[#1E2238] dark:text-white tracking-wide">
                      MATERI PELAJARAN
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5 font-mono-tabular">
                      {selectedChapter.lesson.audioCount ?? 0} Audio ·{' '}
                      {selectedChapter.kai === 1
                        ? '18 Hal. PDF (L1-1〜L1-18)'
                        : `${selectedChapter.lesson.imageCount ?? 0} Gambar`}
                      {selectedChapter.lesson.pdfSource ? ` · ${selectedChapter.lesson.pdfSource}` : ''}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    getChapterCompleteness(selectedChapter).hasLesson
                      ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300'
                      : 'bg-white dark:bg-white/10 text-[#64748B] dark:text-zinc-400 border border-[#E5E5E2] dark:border-white/10'
                  }`}
                >
                  {getChapterCompleteness(selectedChapter).hasLesson ? 'Terisi' : 'Kosong'}
                </span>
              </button>
            </div>

            {/* SUB-PANEL A: MATERI PRESENTASI */}
            {chapterSubMenu === 'presentation' && (
              <div className="pt-2 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                      {selectedChapter.presentation.title}
                    </h3>
                    <p className="text-xs text-[#64748B] dark:text-zinc-400">
                      {selectedChapter.presentation.updatedAt
                        ? `Diperbarui ${new Date(selectedChapter.presentation.updatedAt).toLocaleString('id-ID')}`
                        : 'Slot slide presentasi & catatan mengajar アンギ先生.'}
                    </p>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openPresentationEditor(selectedChapter)}
                      className="bento-cta min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah / Atur Materi</span>
                    </button>
                  )}
                </div>

                {uploadNotice && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-semibold ${
                      uploadNotice.type === 'ok'
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] dark:bg-emerald-950/40 dark:border-emerald-500/30 dark:text-emerald-200'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] dark:bg-red-950/40 dark:border-red-500/30 dark:text-red-200'
                    }`}
                  >
                    {uploadNotice.text}
                  </div>
                )}

                {showPresEditor && (
                  <div className="rounded-2xl border border-[#6366F1]/40 bg-[#FAFAF9] dark:bg-[#1A1F2E] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#6366F1] dark:text-indigo-300">
                        Editor PresentationSlot ({selectedChapter.labelJp})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPresEditor(false)}
                        className="text-[#64748B] hover:text-[#1E2238] dark:hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Judul Presentasi</span>
                        <input
                          type="text"
                          value={presTitle}
                          onChange={(e) => setPresTitle(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">
                          Slide URL (Canva / PDF / Google Slides / R2)
                        </span>
                        <input
                          type="url"
                          value={presSlideUrl}
                          onChange={(e) => setPresSlideUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">PDF Asli URL (`pdfUrl`)</span>
                        <input
                          type="text"
                          value={presPdfUrl}
                          onChange={(e) => setPresPdfUrl(e.target.value)}
                          placeholder="/irodori/a1/kai-01/Slide_Bab_1.pdf"
                          className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Embed URL (Opsional)</span>
                        <input
                          type="url"
                          value={presEmbedUrl}
                          onChange={(e) => setPresEmbedUrl(e.target.value)}
                          placeholder="https://docs.google.com/.../embed"
                          className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      <label className="space-y-1 text-xs">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Unggah File PDF Asli / Gambar Slide</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={presFileName}
                            onChange={(e) => setPresFileName(e.target.value)}
                            placeholder="Bab1_Slide.pdf"
                            className="flex-1 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                          />
                          <label className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingAsset ? 'Mengunggah...' : 'Unggah PDF / Gambar'}</span>
                            <input
                              type="file"
                              accept="image/*,.pdf,application/pdf"
                              onChange={handlePresentationFilePick}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={presImageUrlInput}
                        onChange={(e) => setPresImageUrlInput(e.target.value)}
                        placeholder="Tambah URL gambar slide (opsional)..."
                        className="flex-1 min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!presImageUrlInput.trim()) return;
                          setPresImages((prev) => [...prev, presImageUrlInput.trim()]);
                          setPresImageUrlInput('');
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#6366F1] text-white text-xs font-bold shrink-0"
                      >
                        + Gambar
                      </button>
                    </div>

                    {presImages.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {presImages.map((img, i) => (
                          <div key={i} className="relative w-24 h-16 rounded-lg overflow-hidden border border-[#E5E5E2]">
                            <img src={img} alt={`Slide ${i + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setPresImages((prev) => prev.filter((_, idx) => idx !== i))}
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <label className="block space-y-1 text-xs">
                      <span className="font-bold text-[#1E2238] dark:text-zinc-200">
                        Catatan Mengajar アンギ先生 (notes / CT)
                      </span>
                      <textarea
                        rows={3}
                        value={presNotes}
                        onChange={(e) => setPresNotes(e.target.value)}
                        placeholder="Catatan mengajar / pembicara CT..."
                        className="w-full p-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                      />
                    </label>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPresEditor(false)}
                        className="min-h-[38px] px-4 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-zinc-200"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={savePresentationEditor}
                        className="min-h-[38px] px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Simpan Presentasi</span>
                      </button>
                    </div>
                  </div>
                )}

                {!getChapterCompleteness(selectedChapter).hasPresentation ? (
                  <div className="rounded-2xl border border-dashed border-[#E5E5E2] dark:border-white/15 bg-[#FAFAF9] dark:bg-[#1A1F2E]/50 p-8 text-center space-y-2">
                    <Presentation className="w-9 h-9 mx-auto text-[#94A3B8]" />
                    <div className="text-sm font-bold text-[#1E2238] dark:text-white">
                      Slot Materi Presentasi Belum Diisi
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-zinc-400 max-w-md mx-auto">
                      Klik <strong>Tambah / Atur Materi</strong> untuk menambahkan `slideUrl` (Canva/PDF/Google Slides/R2) atau catatan mengajar アンギ先生.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(selectedChapter.presentation.slideUrl || selectedChapter.presentation.fileName) && (
                      <div className="flex flex-wrap items-center gap-2.5">
                        {selectedChapter.presentation.slideUrl && (
                          <a
                            href={selectedChapter.presentation.slideUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Buka Slide Presentasi</span>
                          </a>
                        )}
                        {selectedChapter.presentation.fileName && (
                          <span className="px-3 py-2 rounded-xl bg-[#FAFAF9] dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-xs font-mono-tabular text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-[#6366F1]" />
                            <span>{selectedChapter.presentation.fileName}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {resolvePdfViewerUrl(
                      selectedChapter.presentation.pdfUrl,
                      selectedChapter.presentation.slideUrl,
                    ) && (
                      <PdfOriginalViewer
                        pdfUrl={resolvePdfViewerUrl(
                          selectedChapter.presentation.pdfUrl,
                          selectedChapter.presentation.slideUrl,
                        )}
                        title={selectedChapter.presentation.title}
                        fileNameLabel={selectedChapter.presentation.fileName}
                      />
                    )}

                    {selectedChapter.presentation.embedUrl && (
                      <div className="rounded-2xl overflow-hidden border border-[#E5E5E2] dark:border-white/12 aspect-video bg-black/5">
                        <iframe
                          src={selectedChapter.presentation.embedUrl}
                          title={selectedChapter.presentation.title}
                          className="w-full h-full"
                          allowFullScreen
                        />
                      </div>
                    )}

                    {(selectedChapter.presentation.imageUrls || []).length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(selectedChapter.presentation.imageUrls || []).map((url, idx) => (
                          <div key={idx} className="rounded-2xl overflow-hidden border border-[#E5E5E2] dark:border-white/12 bg-[#FAFAF9] dark:bg-[#0B0D13]">
                            <img src={url} alt={`Slide ${idx + 1}`} className="w-full h-56 object-contain" />
                          </div>
                        ))}
                      </div>
                    )}

                    {selectedChapter.presentation.notes && (
                      <div className="rounded-2xl border border-l-4 border-[#E5E5E2] dark:border-white/12 border-l-[#F59E0B] bg-[#FFFBEB] dark:bg-amber-500/10 p-4 space-y-1">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-amber-300">
                          Catatan Mengajar アンギ先生 (CT)
                        </div>
                        <p className="text-xs sm:text-sm text-[#1E2238] dark:text-zinc-200 whitespace-pre-line leading-relaxed">
                          {selectedChapter.presentation.notes}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* SUB-PANEL B: MATERI PELAJARAN */}
            {chapterSubMenu === 'lesson' && (
              <div className="pt-2 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                      Materi Pelajaran — {selectedChapter.labelJp}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FAFAF9] dark:bg-white/5 border border-[#E5E5E2] dark:border-white/10">
                        ref: {selectedChapter.lesson.lessonRefId}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FAFAF9] dark:bg-white/5 border border-[#E5E5E2] dark:border-white/10">
                        prefix: {selectedChapter.lesson.storagePrefix}
                      </span>
                      {selectedChapter.lesson.pdfSource && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFF1F2] dark:bg-red-500/15 text-[#FF4F38] dark:text-red-300">
                          <FileText className="w-3 h-3" />
                          {selectedChapter.lesson.pdfSource} ({selectedChapter.lesson.imageCount ?? 0} img)
                        </span>
                      )}
                      {selectedChapter.lesson.audioZipSource && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300">
                          <FolderArchive className="w-3 h-3" />
                          {selectedChapter.lesson.audioZipSource} ({selectedChapter.lesson.audioCount ?? 0} audio)
                        </span>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        showLessonEditor ? setShowLessonEditor(false) : openLessonEditor(selectedChapter)
                      }
                      className="bento-cta min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{showLessonEditor ? 'Tutup Editor' : 'Tambah / Atur Materi'}</span>
                    </button>
                  )}
                </div>

                {uploadNotice && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-semibold ${
                      uploadNotice.type === 'ok'
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] dark:bg-emerald-950/40 dark:border-emerald-500/30 dark:text-emerald-200'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] dark:bg-red-950/40 dark:border-red-500/30 dark:text-red-200'
                    }`}
                  >
                    {uploadNotice.text}
                  </div>
                )}

                {showLessonEditor && (
                  <div className="rounded-2xl border border-[#F59E0B]/50 bg-[#FAFAF9] dark:bg-[#1A1F2E] p-4 sm:p-5 space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#B45309] dark:text-amber-300">
                        Editor LessonSlot ({selectedChapter.labelJp})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowLessonEditor(false)}
                        className="text-[#64748B] hover:text-[#1E2238] dark:hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">
                          PDF Asli URL (`pdfUrl` — di-render langsung tanpa diubah)
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={lessonPdfUrl}
                            onChange={(e) => setLessonPdfUrl(e.target.value)}
                            placeholder={`/${selectedChapter.lesson.storagePrefix}/Bab_${selectedChapter.kai}.pdf`}
                            className="flex-1 min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                          />
                          <label className="min-h-[38px] px-3 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingAsset ? 'Upload...' : 'Unggah PDF'}</span>
                            <input
                              type="file"
                              accept=".pdf,application/pdf"
                              onChange={handleLessonPdfUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Nama File PDF (`pdfSource`)</span>
                        <input
                          type="text"
                          value={lessonPdfSource}
                          onChange={(e) => setLessonPdfSource(e.target.value)}
                          placeholder="Bab 1.pdf"
                          className="w-full min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Audio ZIP Source</span>
                        <input
                          type="text"
                          value={lessonAudioZip}
                          onChange={(e) => setLessonAudioZip(e.target.value)}
                          placeholder="X_audio_L01.zip"
                          className="w-full min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Audio Count</span>
                        <input
                          type="number"
                          min={0}
                          value={lessonAudioCount}
                          onChange={(e) => setLessonAudioCount(Number(e.target.value))}
                          className="w-full min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs font-mono-tabular text-[#1E2238] dark:text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Image Count</span>
                        <input
                          type="number"
                          min={0}
                          value={lessonImageCount}
                          onChange={(e) => setLessonImageCount(Number(e.target.value))}
                          className="w-full min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs font-mono-tabular text-[#1E2238] dark:text-white"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Ringkasan Materi (summary)</span>
                        <textarea
                          rows={3}
                          value={lessonSummary}
                          onChange={(e) => setLessonSummary(e.target.value)}
                          placeholder="Penjelasan ringkas materi bab..."
                          className="w-full p-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-bold text-[#1E2238] dark:text-zinc-200">Catatan Tambahan (notes)</span>
                        <textarea
                          rows={3}
                          value={lessonNotes}
                          onChange={(e) => setLessonNotes(e.target.value)}
                          placeholder="Catatan guru / referensi..."
                          className="w-full p-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={saveLessonMeta}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Metadata LessonSlot</span>
                    </button>

                    {/* Add Illustration */}
                    <div className="pt-3 border-t border-[#E5E5E2] dark:border-white/10 space-y-2">
                      <div className="text-xs font-bold text-[#1E2238] dark:text-zinc-200">Tambah Gambar / Ilustrasi</div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={newIllustTitle}
                          onChange={(e) => setNewIllustTitle(e.target.value)}
                          placeholder="Judul gambar"
                          className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                        <input
                          type="url"
                          value={newIllustUrl}
                          onChange={(e) => setNewIllustUrl(e.target.value)}
                          placeholder={`/${selectedChapter.lesson.storagePrefix}/img_01.jpg`}
                          className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={addIllustration}
                          className="min-h-[38px] px-3 rounded-xl bg-[#6366F1] text-white text-xs font-bold"
                        >
                          + Tambah Ilustrasi
                        </button>
                      </div>
                    </div>

                    {/* Add Audio Track */}
                    <div className="pt-3 border-t border-[#E5E5E2] dark:border-white/10 space-y-2">
                      <div className="text-xs font-bold text-[#1E2238] dark:text-zinc-200">Tambah Audio Track</div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={newTrackTitle}
                          onChange={(e) => setNewTrackTitle(e.target.value)}
                          placeholder="Judul track"
                          className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                        <input
                          type="text"
                          value={newTrackFile}
                          onChange={(e) => setNewTrackFile(e.target.value)}
                          placeholder="X_L01_01.mp3"
                          className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                        <input
                          type="url"
                          value={newTrackUrl}
                          onChange={(e) => setNewTrackUrl(e.target.value)}
                          placeholder="URL MP3"
                          className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={addAudioTrack}
                          className="min-h-[38px] px-3 rounded-xl bg-[#1E2238] dark:bg-[#FF4F38] text-white text-xs font-bold"
                        >
                          + Tambah Audio
                        </button>
                      </div>
                    </div>

                    {/* Add Chokai Script */}
                    <div className="pt-3 border-t border-[#E5E5E2] dark:border-white/10 space-y-2">
                      <div className="text-xs font-bold text-[#1E2238] dark:text-zinc-200">Tambah Skrip Chōkai</div>
                      <input
                        type="text"
                        value={newScriptTitle}
                        onChange={(e) => setNewScriptTitle(e.target.value)}
                        placeholder="Judul dialog chōkai"
                        className="w-full min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                      />
                      <textarea
                        rows={2}
                        value={newScriptJp}
                        onChange={(e) => setNewScriptJp(e.target.value)}
                        placeholder="Teks percakapan Jepang..."
                        className="w-full p-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs font-jp text-[#1E2238] dark:text-white"
                      />
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={newScriptId}
                          onChange={(e) => setNewScriptId(e.target.value)}
                          placeholder="Terjemahan Indonesia (opsional)"
                          className="flex-1 min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={addChokaiScript}
                          className="min-h-[38px] px-4 rounded-xl bg-[#10B981] text-white text-xs font-bold shrink-0"
                        >
                          + Tambah Skrip
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {selectedChapter.kai === 1 ? (
                  <IrodoriL01InteractiveBook
                    isCompleted={completedIds.has(getA1MateriId(1))}
                    onToggleCompleted={() =>
                      setCompletedIds(toggleCurriculumItemCompleted(getA1MateriId(1)))
                    }
                    customPdfUrl={selectedChapter.lesson.pdfUrl}
                  />
                ) : (
                  <>
                {/* Original PDF Viewer (Direct Native Embed — Never Rewritten) */}
                {resolvePdfViewerUrl(
                  selectedChapter.lesson.pdfUrl,
                  selectedChapter.lesson.pdfSource,
                ) && (
                  <PdfOriginalViewer
                    pdfUrl={resolvePdfViewerUrl(
                      selectedChapter.lesson.pdfUrl,
                      selectedChapter.lesson.pdfSource,
                    )}
                    title={`PDF Materi Asli — ${selectedChapter.labelJp}${selectedChapter.titleJp ? ` (${selectedChapter.titleJp})` : ''}`}
                    fileNameLabel={selectedChapter.lesson.pdfSource}
                  />
                )}

                {/* Summary & Notes */}
                {selectedChapter.lesson.summary ? (
                  <div className="rounded-2xl bg-[#FAFAF9] dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 p-4 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                      Ringkasan Materi
                    </div>
                    <p className="text-xs sm:text-sm text-[#1E2238] dark:text-zinc-200 whitespace-pre-line leading-relaxed">
                      {selectedChapter.lesson.summary}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-[#E5E5E2] dark:border-white/15 bg-[#FAFAF9] dark:bg-[#1A1F2E]/40 p-5 text-xs text-[#64748B] dark:text-zinc-400">
                    Belum ada ringkasan materi untuk {selectedChapter.labelJp}.
                  </div>
                )}

                {selectedChapter.lesson.notes && (
                  <div className="rounded-2xl border border-[#E5E5E2] dark:border-white/12 bg-white dark:bg-[#131722] p-4 text-xs text-[#64748B] dark:text-zinc-300">
                    <strong className="text-[#1E2238] dark:text-white">Catatan:</strong>{' '}
                    {selectedChapter.lesson.notes}
                  </div>
                )}

                {/* Illustrations */}
                {(selectedChapter.lesson.illustrations || []).length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>
                        Gambar &amp; Ilustrasi ({(selectedChapter.lesson.illustrations || []).length} /{' '}
                        {selectedChapter.lesson.imageCount ?? 0})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(selectedChapter.lesson.illustrations || []).map((ill) => (
                        <div key={ill.id} className="rounded-2xl border border-[#E5E5E2] dark:border-white/12 overflow-hidden bg-white dark:bg-[#131722]">
                          <img src={ill.imageUrl} alt={ill.title} className="w-full h-48 object-contain bg-[#FAFAF9] dark:bg-[#0B0D13]" />
                          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#1E2238] dark:text-white truncate">{ill.title}</span>
                            {canEdit && senseiEditMode && (
                              <button type="button" onClick={() => removeIllustration(ill.id)} className="text-[#FF4F38] hover:underline shrink-0">
                                Hapus
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Audio Tracks */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                      <Headphones className="w-3.5 h-3.5 text-[#6366F1]" />
                      <span>
                        Audio Tracks ({(selectedChapter.lesson.audioTracks || []).length} /{' '}
                        {selectedChapter.lesson.audioCount ?? 0})
                      </span>
                    </div>
                    {selectedChapter.lesson.audioZipSource && (
                      <span className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                        Sumber: {selectedChapter.lesson.audioZipSource}
                      </span>
                    )}
                  </div>

                  {(selectedChapter.lesson.audioTracks || []).length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#E5E5E2] dark:border-white/15 bg-[#FAFAF9] dark:bg-[#1A1F2E]/40 p-6 text-center text-xs text-[#64748B] dark:text-zinc-400">
                      Belum ada daftar audio track untuk {selectedChapter.labelJp}.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E5E5E2] dark:divide-white/10 rounded-2xl border border-[#E5E5E2] dark:border-white/12 overflow-hidden bg-white dark:bg-[#131722]">
                      {(selectedChapter.lesson.audioTracks || []).map((track) => {
                        const isPlaying = playingTrackId === track.id;
                        const hasRealAudio = Boolean(
                          track.audioUrl &&
                            track.audioUrl.trim() &&
                            track.audioUrl.trim() !== 'tts-demo' &&
                            track.audioUrl.trim() !== 'tts-ja',
                        );
                        return (
                          <div
                            key={track.id}
                            className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFAF9] dark:hover:bg-white/[0.03] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <button
                                type="button"
                                disabled={!hasRealAudio}
                                onClick={() => handleToggleTrackPlay(track)}
                                title={
                                  hasRealAudio
                                    ? `Putar audio asli ${track.fileName}`
                                    : 'Audio asli belum diunggah (tanpa TTS)'
                                }
                                aria-label={isPlaying ? `Jeda ${track.title}` : `Putar ${track.title}`}
                                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                  !hasRealAudio
                                    ? 'bg-[#F5F5F4] dark:bg-white/5 text-[#94A3B8] dark:text-zinc-500 cursor-not-allowed'
                                    : isPlaying
                                      ? 'bg-[#FF4F38] text-white'
                                      : 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300 hover:bg-[#6366F1] hover:text-white'
                                }`}
                              >
                                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                              </button>
                              <div className="min-w-0">
                                <div className="font-jp text-xs sm:text-sm font-bold text-[#1E2238] dark:text-white truncate">
                                  {track.title}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                                  <span className="inline-flex items-center gap-1">
                                    <Music className="w-3 h-3" />
                                    {track.fileName}
                                  </span>
                                  <span>·</span>
                                  <span className={hasRealAudio ? 'text-[#10B981] font-semibold' : 'text-[#94A3B8]'}>
                                    {hasRealAudio ? 'Audio Chōkai Asli Aktif' : 'Audio asli belum diunggah'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {canEdit && senseiEditMode && (
                              <div className="flex items-center gap-2 sm:w-80 shrink-0">
                                <input
                                  type="url"
                                  value={track.audioUrl || ''}
                                  onChange={(e) => updateTrackUrlInline(track.id, e.target.value)}
                                  placeholder="URL MP3/WAV/OGG asli..."
                                  className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#FAFAF9] dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 text-[11px] text-[#1E2238] dark:text-white"
                                />
                                <label
                                  title="Unggah file audio asli (MP3/WAV/OGG)"
                                  className="w-8 h-8 rounded-lg border border-[#E5E5E2] dark:border-white/12 text-[#6366F1] flex items-center justify-center hover:bg-[#EEF2FF] cursor-pointer shrink-0"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <input
                                    type="file"
                                    accept=".mp3,.wav,.ogg,.m4a,audio/*"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void handleTrackFileUpload(track.id, f);
                                    }}
                                    className="hidden"
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => removeAudioTrack(track.id)}
                                  title="Hapus track"
                                  className="w-8 h-8 rounded-lg border border-[#E5E5E2] dark:border-white/12 text-[#FF4F38] flex items-center justify-center hover:bg-[#FEF2F2] shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Chokai Scripts */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                    <MessageSquareText className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>Skrip Chōkai ({(selectedChapter.lesson.chokaiScripts || []).length})</span>
                  </div>

                  {(selectedChapter.lesson.chokaiScripts || []).length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#E5E5E2] dark:border-white/15 bg-[#FAFAF9] dark:bg-[#1A1F2E]/40 p-6 text-center text-xs text-[#64748B] dark:text-zinc-400">
                      Belum ada skrip chōkai untuk {selectedChapter.labelJp}.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(selectedChapter.lesson.chokaiScripts || []).map((sc) => {
                        const linkedTrack = (selectedChapter.lesson.audioTracks || []).find(
                          (t) =>
                            t.trackNumber === sc.trackNumber &&
                            t.audioUrl &&
                            t.audioUrl.trim() &&
                            t.audioUrl.trim() !== 'tts-demo' &&
                            t.audioUrl.trim() !== 'tts-ja',
                        );
                        const isLinkedPlaying = Boolean(
                          linkedTrack && playingTrackId === linkedTrack.id,
                        );
                        return (
                          <div key={sc.id} className="rounded-2xl border border-[#E5E5E2] dark:border-white/12 bg-[#FAFAF9] dark:bg-[#1A1F2E] p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#1E2238] dark:text-white">{sc.title}</span>
                              <div className="flex items-center gap-1.5">
                                {linkedTrack && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleTrackPlay(linkedTrack)}
                                    title="Putar audio Chōkai asli"
                                    className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
                                      isLinkedPlaying
                                        ? 'bg-[#FF4F38] border-[#FF4F38] text-white'
                                        : 'bg-white dark:bg-[#131722] border-[#E5E5E2] dark:border-white/12 text-[#6366F1]'
                                    }`}
                                  >
                                    {isLinkedPlaying ? (
                                      <Pause className="w-3.5 h-3.5" />
                                    ) : (
                                      <Volume2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                                {canEdit && senseiEditMode && (
                                  <button
                                    type="button"
                                    onClick={() => removeChokaiScript(sc.id)}
                                    className="w-7 h-7 rounded-lg bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-[#FF4F38] flex items-center justify-center"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="font-jp text-xs sm:text-sm text-[#1E2238] dark:text-zinc-100 whitespace-pre-line leading-relaxed">
                              {sc.jp}
                            </p>
                            {sc.idText && (
                              <p className="text-xs text-[#64748B] dark:text-zinc-400 leading-relaxed pt-1 border-t border-[#E5E5E2] dark:border-white/10">
                                {sc.idText}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      ) : (
        /* 18-Chapter Grid (第1課 – 第18課) */
        <section aria-label="Daftar Bab Irodori Nyumon A1" className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#FF4F38]" />
              <span>Daftar Bab Irodori Nyumon (第1課 〜 第18課)</span>
            </h2>
            <span className="text-xs text-[#64748B] dark:text-zinc-400">
              Pilih bab untuk membuka <strong>Materi Presentasi</strong> &amp; <strong>Materi Pelajaran</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {chapters.map((ch) => {
              const comp = getChapterCompleteness(ch);
              const badgeCls =
                comp.status === 'ready'
                  ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-400/35 text-[#059669] dark:text-emerald-300'
                  : comp.status === 'partial'
                    ? 'bg-[#FEF3C7] dark:bg-amber-500/15 border-[#FDE68A] dark:border-amber-400/35 text-[#B45309] dark:text-amber-300'
                    : 'bg-[#F5F5F4] dark:bg-white/10 border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-400';

              return (
                <button
                  key={ch.kai}
                  type="button"
                  onClick={() => openChapter(ch.kai)}
                  className="bento-card-interactive p-4 sm:p-5 text-left flex flex-col justify-between gap-3.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-extrabold font-jp">
                        {ch.labelJp}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {completedIds.has(getA1MateriId(ch.kai)) && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/20 border border-[#10B981]/40 text-[#059669] dark:text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Selesai
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 ${badgeCls}`}
                        >
                          {comp.status === 'ready' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : comp.status === 'partial' ? (
                            <Sparkles className="w-3 h-3" />
                          ) : null}
                          <span>{comp.label}</span>
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="font-jp text-base font-extrabold text-[#1E2238] dark:text-white leading-snug">
                        {ch.titleJp || `Slot ${ch.labelJp}`}
                      </div>
                      <div className="text-xs font-semibold text-[#64748B] dark:text-zinc-400 mt-0.5">
                        {ch.titleId || 'Judul diisi bertahap'}
                      </div>
                    </div>

                    <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                      {ch.lesson.lessonRefId}
                      {(ch.lesson.audioCount ?? 0) > 0 && ` · ${ch.lesson.audioCount} audio`}
                      {ch.kai === 1
                        ? ' · 18 hal. PDF'
                        : (ch.lesson.imageCount ?? 0) > 0 && ` · ${ch.lesson.imageCount} img`}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#E5E5E2] dark:border-white/10 flex items-center justify-between text-[11px] font-semibold">
                    <div className="flex items-center gap-2 text-[#64748B] dark:text-zinc-400">
                      <span className={comp.hasPresentation ? 'text-[#6366F1] dark:text-indigo-300' : ''}>
                        Presentasi
                      </span>
                      <span>·</span>
                      <span className={comp.hasLesson ? 'text-[#F59E0B] dark:text-amber-300' : ''}>
                        Pelajaran
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#64748B] dark:text-zinc-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
