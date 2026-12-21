import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  RotateCw,
  Search,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import {
  IRODORI_A1_KOTOBA_CHAPTERS,
  loadMasteredKotobaIds,
  toggleMasteredKotobaId,
  type IrodoriKotobaChapter,
  type IrodoriKotobaEntry,
} from '../../data/irodoriA1Kotoba';

interface IrodoriA1KotobaViewProps {
  onBack: () => void;
  onChapterCompleted?: (chapter: number) => void;
}

type ChapterTab = 'list' | 'flashcard';

export const IrodoriA1KotobaView: React.FC<IrodoriA1KotobaViewProps> = ({
  onBack,
  onChapterCompleted,
}) => {
  const [selectedChapterNum, setSelectedChapterNum] = useState<number | null>(
    null,
  );
  const [activeTab, setActiveTab] = useState<ChapterTab>('list');
  const [globalQuery, setGlobalQuery] = useState('');
  const [chapterQuery, setChapterQuery] = useState('');
  const [masteredIds, setMasteredIds] = useState<string[]>(() =>
    loadMasteredKotobaIds(),
  );

  // Flashcard state
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showRomaji, setShowRomaji] = useState(true);
  const [showAccent, setShowAccent] = useState(true);
  const [unmasteredOnly, setUnmasteredOnly] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);

  const masteredSet = useMemo(() => new Set(masteredIds), [masteredIds]);

  const totalWordsCount = useMemo(
    () =>
      IRODORI_A1_KOTOBA_CHAPTERS.reduce(
        (sum, ch) => sum + ch.items.length,
        0,
      ),
    [],
  );

  const selectedChapter: IrodoriKotobaChapter | null = useMemo(() => {
    if (selectedChapterNum === null) return null;
    return (
      IRODORI_A1_KOTOBA_CHAPTERS.find(
        (c) => c.chapter === selectedChapterNum,
      ) ?? null
    );
  }, [selectedChapterNum]);

  const handleToggleMastered = (
    itemId: string,
    chapter?: IrodoriKotobaChapter,
  ) => {
    const next = toggleMasteredKotobaId(itemId);
    setMasteredIds(next);
    if (chapter && onChapterCompleted) {
      const nextSet = new Set(next);
      const allDone =
        chapter.items.length > 0 &&
        chapter.items.every((it) => nextSet.has(it.id));
      if (allDone) {
        onChapterCompleted(chapter.chapter);
      }
    }
  };

  const openChapter = (chapterNum: number, tab: ChapterTab) => {
    setSelectedChapterNum(chapterNum);
    setActiveTab(tab);
    setChapterQuery('');
    setCardIndex(0);
    setIsFlipped(false);
    setShuffledOrder(null);
    setUnmasteredOnly(false);
  };

  // Global search results across all 18 chapters
  const globalMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      chapter: IrodoriKotobaChapter;
      item: IrodoriKotobaEntry;
    }> = [];
    for (const ch of IRODORI_A1_KOTOBA_CHAPTERS) {
      for (const item of ch.items) {
        if (
          item.jp.toLowerCase().includes(q) ||
          item.romaji.toLowerCase().includes(q) ||
          item.meaningId.toLowerCase().includes(q) ||
          item.section.toLowerCase().includes(q)
        ) {
          results.push({ chapter: ch, item });
        }
      }
    }
    return results.slice(0, 60);
  }, [globalQuery]);

  // Filtered items inside selected chapter
  const filteredChapterItems = useMemo(() => {
    if (!selectedChapter) return [];
    const q = chapterQuery.trim().toLowerCase();
    if (!q) return selectedChapter.items;
    return selectedChapter.items.filter(
      (item) =>
        item.jp.toLowerCase().includes(q) ||
        item.romaji.toLowerCase().includes(q) ||
        item.meaningId.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q),
    );
  }, [selectedChapter, chapterQuery]);

  const groupedSections = useMemo(() => {
    const groups: Array<{ section: string; items: IrodoriKotobaEntry[] }> = [];
    const map = new Map<string, IrodoriKotobaEntry[]>();
    for (const item of filteredChapterItems) {
      const existing = map.get(item.section);
      if (existing) {
        existing.push(item);
      } else {
        const arr = [item];
        map.set(item.section, arr);
        groups.push({ section: item.section, items: arr });
      }
    }
    return groups;
  }, [filteredChapterItems]);

  // Flashcard deck
  const flashcardDeck = useMemo(() => {
    if (!selectedChapter) return [];
    let items = [...selectedChapter.items];
    if (shuffledOrder) {
      const orderMap = new Map(shuffledOrder.map((id, idx) => [id, idx]));
      items.sort(
        (a, b) => (orderMap.get(a.id) ?? 9999) - (orderMap.get(b.id) ?? 9999),
      );
    }
    if (unmasteredOnly) {
      items = items.filter((it) => !masteredSet.has(it.id));
    }
    return items;
  }, [selectedChapter, shuffledOrder, unmasteredOnly, masteredSet]);

  useEffect(() => {
    if (cardIndex >= flashcardDeck.length && flashcardDeck.length > 0) {
      setCardIndex(0);
      setIsFlipped(false);
    }
  }, [flashcardDeck.length, cardIndex]);

  const currentCard = flashcardDeck[cardIndex] ?? null;

  const handleShuffle = () => {
    if (!selectedChapter) return;
    const ids = selectedChapter.items.map((it) => it.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCardIndex(0);
    setIsFlipped(false);
  };

  // ==================== CHAPTER DETAIL VIEW ====================
  if (selectedChapter) {
    const chMasteredCount = selectedChapter.items.filter((it) =>
      masteredSet.has(it.id),
    ).length;
    const chPct =
      selectedChapter.items.length > 0
        ? Math.round((chMasteredCount / selectedChapter.items.length) * 100)
        : 0;

    return (
      <div className="space-y-5 pb-10">
        {/* Top Bar */}
        <div className="rounded-3xl border border-rose-200/80 bg-white p-5 shadow-sm dark:border-rose-500/20 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedChapterNum(null);
                setIsFlipped(false);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Semua Bab (第1課–第18課)
            </button>

            <div className="flex items-center gap-2">
              <span className="rounded-full bg-rose-100 px-3 py-1 font-mono text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                {chMasteredCount} / {selectedChapter.items.length} Hafal ({chPct}%)
              </span>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="rounded-lg bg-rose-500 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
                {selectedChapter.labelJp}
              </span>
              <h2 className="font-['Noto_Sans_JP',sans-serif] text-xl font-extrabold text-zinc-900 dark:text-zinc-100">
                {selectedChapter.titleJp}
              </h2>
            </div>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {selectedChapter.titleId} · {selectedChapter.items.length} kosakata
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${chPct}%` }}
              />
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-zinc-100 p-1.5 dark:bg-zinc-800/80">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
                activeTab === 'list'
                  ? 'bg-white text-rose-600 shadow-sm dark:bg-zinc-900 dark:text-rose-400'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              Daftar Kosakata
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('flashcard');
                setIsFlipped(false);
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-sm ${
                activeTab === 'flashcard'
                  ? 'bg-white text-rose-600 shadow-sm dark:bg-zinc-900 dark:text-rose-400'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              <Layers className="h-4 w-4" />
              Flashcard Bab {selectedChapter.chapter}
            </button>
          </div>
        </div>

        {/* TAB 1: DAFTAR KOSAKATA */}
        {activeTab === 'list' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                placeholder="Cari kosakata Jepang, romaji, atau arti Indonesia di bab ini..."
                className="w-full rounded-2xl border border-zinc-200 bg-white py-3 pl-10 pr-10 text-sm text-zinc-900 shadow-sm outline-none transition focus:border-rose-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
              {chapterQuery && (
                <button
                  type="button"
                  onClick={() => setChapterQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {groupedSections.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                Tidak ada kosakata yang cocok dengan pencarian "{chapterQuery}".
              </div>
            ) : (
              groupedSections.map((group) => (
                <div
                  key={group.section}
                  className="overflow-hidden rounded-3xl border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-center justify-between border-b border-zinc-100 bg-rose-50/70 px-4 py-3 dark:border-zinc-800 dark:bg-rose-500/10">
                    <span className="font-['Noto_Sans_JP',sans-serif] text-xs font-extrabold text-rose-700 dark:text-rose-300 sm:text-sm">
                      {group.section}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-rose-600/80 dark:text-rose-300/80">
                      {group.items.length} kata
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {group.items.map((item) => {
                      const isMastered = masteredSet.has(item.id);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-start justify-between gap-3 px-4 py-3.5 transition ${
                            isMastered
                              ? 'bg-emerald-50/40 dark:bg-emerald-500/5'
                              : 'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-['Noto_Sans_JP',sans-serif] text-base font-bold text-zinc-900 dark:text-zinc-100 sm:text-lg">
                                {item.jp}
                              </span>
                              {item.accent && (
                                <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                  {item.accent}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 font-mono text-xs text-rose-600 dark:text-rose-400">
                              {item.romaji}
                            </div>
                            <div className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                              {item.meaningId}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleToggleMastered(item.id, selectedChapter)
                            }
                            aria-label={
                              isMastered
                                ? 'Tandai belum hafal'
                                : 'Tandai sudah hafal'
                            }
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                              isMastered
                                ? 'border-emerald-300 bg-emerald-500 text-white shadow-sm dark:border-emerald-500/50'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:border-emerald-300 hover:text-emerald-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="hidden sm:inline">
                              {isMastered ? 'Sudah Hafal' : 'Hafal'}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: FLASHCARD PER BAB */}
        {activeTab === 'flashcard' && (
          <div className="space-y-4">
            {/* Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRomaji((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    showRomaji
                      ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {showRomaji ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  Romaji
                </button>
                <button
                  type="button"
                  onClick={() => setShowAccent((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    showAccent
                      ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  {showAccent ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  Aksen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUnmasteredOnly((v) => !v);
                    setCardIndex(0);
                    setIsFlipped(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    unmasteredOnly
                      ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Belum Hafal Saja
                </button>
              </div>

              <button
                type="button"
                onClick={handleShuffle}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Acak Kartu
              </button>
            </div>

            {!currentCard ? (
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-8 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <h3 className="mt-3 text-base font-extrabold text-emerald-900 dark:text-emerald-200">
                  Semua Kosakata Bab {selectedChapter.chapter} Sudah Hafal!
                </h3>
                <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                  Matikan filter "Belum Hafal Saja" jika ingin mengulang seluruh kartu.
                </p>
                <button
                  type="button"
                  onClick={() => setUnmasteredOnly(false)}
                  className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
                >
                  Tampilkan Semua Kartu
                </button>
              </div>
            ) : (
              <>
                {/* Flashcard Surface */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setIsFlipped((f) => !f);
                    }
                  }}
                  className="group relative flex min-h-[290px] cursor-pointer flex-col items-center justify-between rounded-3xl border-2 border-rose-200/80 bg-white p-6 text-center shadow-sm transition hover:border-rose-300 dark:border-rose-500/30 dark:bg-zinc-900"
                >
                  <div className="flex w-full items-center justify-between text-xs">
                    <span className="rounded-full bg-zinc-100 px-2.5 py-1 font-mono font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      Kartu {cardIndex + 1} / {flashcardDeck.length}
                    </span>
                    <span className="max-w-[60%] truncate rounded-full bg-rose-50 px-2.5 py-1 font-['Noto_Sans_JP',sans-serif] font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                      {currentCard.section}
                    </span>
                  </div>

                  <div className="my-6 space-y-3">
                    {!isFlipped ? (
                      <>
                        <div className="font-['Noto_Sans_JP',sans-serif] text-3xl font-extrabold leading-relaxed text-zinc-900 dark:text-zinc-100 sm:text-4xl">
                          {currentCard.jp}
                        </div>
                        {showRomaji && (
                          <div className="font-mono text-sm font-semibold text-rose-600 dark:text-rose-400">
                            {currentCard.romaji}
                          </div>
                        )}
                        {showAccent && currentCard.accent && (
                          <div className="inline-block rounded-lg bg-zinc-100 px-2.5 py-1 font-mono text-xs font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                            Aksen: {currentCard.accent}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                          Arti Bahasa Indonesia
                        </div>
                        <div className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 sm:text-3xl">
                          {currentCard.meaningId}
                        </div>
                        <div className="pt-2 font-['Noto_Sans_JP',sans-serif] text-base font-bold text-zinc-600 dark:text-zinc-400">
                          {currentCard.jp}{' '}
                          <span className="font-mono text-xs font-normal text-rose-500">
                            ({currentCard.romaji})
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 group-hover:text-rose-500">
                    <RotateCw className="h-3.5 w-3.5" />
                    Ketuk kartu untuk balik ({isFlipped ? 'Lihat Jepang' : 'Lihat Arti'})
                  </div>
                </div>

                {/* Bottom Navigation & Mastered */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCardIndex((idx) =>
                        idx > 0 ? idx - 1 : flashcardDeck.length - 1,
                      );
                      setIsFlipped(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs font-bold text-zinc-700 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Sebelumnya
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleMastered(currentCard.id, selectedChapter)
                    }
                    className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold shadow-sm transition ${
                      masteredSet.has(currentCard.id)
                        ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                        : 'border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {masteredSet.has(currentCard.id)
                      ? 'Sudah Hafal ✓'
                      : 'Tandai Sudah Hafal'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCardIndex((idx) => (idx + 1) % flashcardDeck.length);
                      setIsFlipped(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-rose-500 px-4 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-rose-600"
                  >
                    Berikutnya
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==================== 18 CHAPTERS OVERVIEW ====================
  const totalMastered = IRODORI_A1_KOTOBA_CHAPTERS.reduce(
    (sum, ch) =>
      sum + ch.items.filter((it) => masteredSet.has(it.id)).length,
    0,
  );
  const overallPct =
    totalWordsCount > 0
      ? Math.round((totalMastered / totalWordsCount) * 100)
      : 0;

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="rounded-3xl border border-rose-200/80 bg-white p-5 shadow-sm dark:border-rose-500/20 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Menu A1
          </button>

          <span className="rounded-full bg-rose-100 px-3 py-1 font-mono text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
            {totalMastered} / {totalWordsCount} Hafal ({overallPct}%)
          </span>
        </div>

        <div className="mt-4">
          <h2 className="font-['Noto_Sans_JP',sans-serif] text-xl font-extrabold text-zinc-900 dark:text-zinc-100">
            言葉（ことば）· Daftar Kosakata & Flashcard
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            いろどり 入門 (A1) · 第1課 sampai 第18課 · Total {totalWordsCount} kosakata resmi
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Global Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={globalQuery}
          onChange={(e) => setGlobalQuery(e.target.value)}
          placeholder="Cari kosakata di seluruh bab (第1課–第18課)..."
          className="w-full rounded-2xl border border-zinc-200 bg-white py-3 pl-10 pr-10 text-sm text-zinc-900 shadow-sm outline-none transition focus:border-rose-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
        />
        {globalQuery && (
          <button
            type="button"
            onClick={() => setGlobalQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {globalQuery.trim() ? (
        <div className="space-y-2.5">
          <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
            Ditemukan {globalMatches.length} hasil untuk "{globalQuery}"
          </p>
          {globalMatches.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
              Tidak ada kosakata yang cocok.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 overflow-hidden rounded-3xl border border-zinc-200/80 bg-white shadow-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
              {globalMatches.map(({ chapter, item }) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                        {chapter.labelJp}
                      </span>
                      <span className="font-['Noto_Sans_JP',sans-serif] text-base font-bold text-zinc-900 dark:text-zinc-100">
                        {item.jp}
                      </span>
                      <span className="font-mono text-xs text-rose-600 dark:text-rose-400">
                        {item.romaji}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-zinc-700 dark:text-zinc-300">
                      {item.meaningId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openChapter(chapter.chapter, 'list')}
                    className="shrink-0 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-bold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    Buka Bab
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {IRODORI_A1_KOTOBA_CHAPTERS.map((ch) => {
            const count = ch.items.length;
            const mastered = ch.items.filter((it) =>
              masteredSet.has(it.id),
            ).length;
            const pct = count > 0 ? Math.round((mastered / count) * 100) : 0;

            return (
              <div
                key={ch.chapter}
                className="flex flex-col justify-between rounded-3xl border border-zinc-200/90 bg-white p-4 shadow-sm transition hover:border-rose-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-rose-500/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-rose-500/10 px-2.5 py-1 font-mono text-xs font-extrabold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                      {ch.labelJp}
                    </span>
                    <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400">
                      {mastered}/{count} kata
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-['Noto_Sans_JP',sans-serif] text-base font-extrabold text-zinc-900 dark:text-zinc-100">
                    {ch.titleJp}
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {ch.titleId}
                  </p>

                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 to-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openChapter(ch.chapter, 'list')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Daftar
                  </button>
                  <button
                    type="button"
                    onClick={() => openChapter(ch.chapter, 'flashcard')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-rose-600"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Flashcard
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
