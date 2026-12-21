import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Lock,
  RotateCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { MenuLockButton } from '../MenuLockButton';
import {
  MANUFACTURE_KOTOBA_GROUPS,
  getManufactureKotobaFlashcards,
  getManufactureKotobaGroupFile,
  loadMasteredManufactureKotobaIds,
  toggleMasteredManufactureKotobaId,
} from '../../data/manufacture';
import type { ManufactureKotobaGroupMeta } from '../../types/manufacture';

interface ManufactureKotobaFlashcardViewProps {
  onBack: () => void;
  isHost?: boolean;
  menuLocks?: Record<string, boolean>;
  lockBusyKey?: string | null;
  onToggleMenuLock?: (key: string) => void;
}

export const ManufactureKotobaFlashcardView: React.FC<
  ManufactureKotobaFlashcardViewProps
> = ({ onBack, isHost, menuLocks = {}, lockBusyKey, onToggleMenuLock }) => {
  const [lockedAlert, setLockedAlert] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedSetNum, setSelectedSetNum] = useState<number | 'all'>('all');
  const [masteredIds, setMasteredIds] = useState<string[]>(() =>
    loadMasteredManufactureKotobaIds(),
  );

  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [unmasteredOnly, setUnmasteredOnly] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);

  const masteredSet = useMemo(() => new Set(masteredIds), [masteredIds]);

  const selectedGroup: ManufactureKotobaGroupMeta | null = useMemo(
    () =>
      MANUFACTURE_KOTOBA_GROUPS.find((g) => g.groupId === selectedGroupId) ??
      null,
    [selectedGroupId],
  );

  const rawCards = useMemo(() => {
    if (!selectedGroupId) return [];
    return getManufactureKotobaFlashcards(
      selectedGroupId,
      selectedSetNum === 'all' ? undefined : selectedSetNum,
    );
  }, [selectedGroupId, selectedSetNum]);

  const deck = useMemo(() => {
    let list = [...rawCards];
    if (shuffledOrder) {
      const orderMap = new Map(shuffledOrder.map((id, idx) => [id, idx]));
      list.sort(
        (a, b) => (orderMap.get(a.id) ?? 9999) - (orderMap.get(b.id) ?? 9999),
      );
    }
    if (unmasteredOnly) {
      list = list.filter((c) => !masteredSet.has(c.id));
    }
    return list;
  }, [rawCards, shuffledOrder, unmasteredOnly, masteredSet]);

  useEffect(() => {
    if (cardIndex >= deck.length && deck.length > 0) {
      setCardIndex(0);
      setIsFlipped(false);
    }
  }, [deck.length, cardIndex]);

  const currentCard = deck[cardIndex] ?? null;

  const openGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    setSelectedSetNum('all');
    setCardIndex(0);
    setIsFlipped(false);
    setShuffledOrder(null);
    setUnmasteredOnly(false);
  };

  const handleSelectSet = (setChoice: number | 'all') => {
    setSelectedSetNum(setChoice);
    setCardIndex(0);
    setIsFlipped(false);
    setShuffledOrder(null);
  };

  const handleShuffle = () => {
    const ids = rawCards.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCardIndex(0);
    setIsFlipped(false);
  };

  const handleToggleMastered = (id: string) => {
    setMasteredIds(toggleMasteredManufactureKotobaId(id));
  };

  // ==================== FLASHCARD RUNNER ====================
  if (selectedGroup) {
    const groupFile = getManufactureKotobaGroupFile(selectedGroup.groupId);
    const sets = groupFile?.sets || [];
    const masteredInView = rawCards.filter((c) => masteredSet.has(c.id)).length;
    const pct =
      rawCards.length > 0
        ? Math.round((masteredInView / rawCards.length) * 100)
        : 0;

    return (
      <section
        aria-label="Flashcard Kotoba Manufacture"
        className="space-y-5 animate-fade-up pb-10"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedGroupId(null);
              setIsFlipped(false);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Pilih Kelompok Kotoba</span>
          </button>

          <span className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold font-mono-tabular">
            Hafal: {masteredInView} / {rawCards.length} ({pct}%)
          </span>
        </div>

        {/* Group Header & Set Pills */}
        <div className="bento-card rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${selectedGroup.accentBg} ${selectedGroup.accentBorder} ${selectedGroup.accentText}`}
            >
              {selectedGroup.chaptersLabel}
            </span>
            <span className="text-xs font-bold text-[#64748B] dark:text-zinc-400">
              Flashcard Kotoba
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-[#1E2238] dark:text-white">
            {selectedGroup.titleId}
          </h1>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FF4F38] to-emerald-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Filter Set 1..5 atau Semua */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            <button
              type="button"
              onClick={() => handleSelectSet('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                selectedSetNum === 'all'
                  ? 'bg-[#FF4F38] border-[#FF4F38] text-white'
                  : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200'
              }`}
            >
              Semua ({selectedGroup.totalQuestions})
            </button>
            {sets.map((s) => (
              <button
                key={s.set}
                type="button"
                onClick={() => handleSelectSet(s.set)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                  selectedSetNum === s.set
                    ? 'bg-[#FF4F38] border-[#FF4F38] text-white'
                    : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200'
                }`}
              >
                Set {s.set} ({s.questions.length})
              </button>
            ))}
          </div>
        </div>

        {/* Flashcard Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bento-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFurigana((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                showFurigana
                  ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-400/35 text-indigo-700 dark:text-indigo-200'
                  : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300'
              }`}
            >
              {showFurigana ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              <span>ふりがな {showFurigana ? 'ON' : 'OFF'}</span>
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
                  ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-400/40 text-amber-800 dark:text-amber-300'
                  : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/12 text-[#64748B] dark:text-zinc-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Belum Hafal Saja</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] dark:border-white/12 bg-[#F6F7F9] dark:bg-white/10 px-3 py-1.5 text-xs font-bold text-[#1E2238] dark:text-white hover:bg-[#E5E7EB] dark:hover:bg-white/15"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Acak Kartu</span>
          </button>
        </div>

        {/* Flashcard Surface */}
        {!currentCard ? (
          <div className="rounded-3xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-8 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
            <h2 className="text-base font-extrabold text-emerald-900 dark:text-emerald-200">
              Semua Kosakata di Pilihan Ini Sudah Hafal!
            </h2>
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              Matikan filter "Belum Hafal Saja" jika ingin mengulang seluruh kartu.
            </p>
            <button
              type="button"
              onClick={() => setUnmasteredOnly(false)}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Tampilkan Semua Kartu
            </button>
          </div>
        ) : (
          <>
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
              className="group relative flex min-h-[290px] cursor-pointer flex-col items-center justify-between rounded-3xl border-2 border-teal-200/80 dark:border-teal-500/30 bg-white dark:bg-[#131722] p-6 text-center shadow-sm transition hover:border-teal-400"
            >
              <div className="flex w-full items-center justify-between text-xs">
                <span className="rounded-full bg-[#F6F7F9] dark:bg-white/10 px-2.5 py-1 font-mono-tabular font-bold text-[#1E2238] dark:text-zinc-200">
                  Kartu {cardIndex + 1} / {deck.length}
                </span>
                <span className="rounded-full bg-teal-50 dark:bg-teal-500/15 px-2.5 py-1 font-mono-tabular font-bold text-teal-700 dark:text-teal-300">
                  Set {currentCard.setNumber} · #{currentCard.number}
                </span>
              </div>

              <div className="my-6 space-y-3">
                {!isFlipped ? (
                  <>
                    <div className="font-jp text-3xl sm:text-4xl font-extrabold leading-relaxed text-[#1E2238] dark:text-white">
                      {currentCard.headword}
                    </div>
                    {showFurigana && currentCard.furigana && (
                      <div className="inline-block rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-100 dark:border-indigo-400/25 px-3 py-1 font-jp text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                        {currentCard.furigana}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Arti Bahasa Indonesia
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#1E2238] dark:text-white">
                      {currentCard.meaningId}
                    </div>
                    <div className="pt-2 font-jp text-base font-bold text-[#64748B] dark:text-zinc-400">
                      {currentCard.headword}
                      {currentCard.furigana ? ` (${currentCard.furigana})` : ''}
                    </div>
                  </>
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-zinc-400 group-hover:text-teal-600 dark:group-hover:text-teal-300">
                <RotateCw className="h-3.5 w-3.5" />
                <span>
                  Ketuk kartu untuk balik (
                  {isFlipped ? 'Lihat Jepang' : 'Lihat Arti'})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setCardIndex((idx) => (idx > 0 ? idx - 1 : deck.length - 1));
                  setIsFlipped(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E5E7EB] dark:border-white/12 bg-white dark:bg-[#131722] px-4 py-3 text-xs font-bold text-[#1E2238] dark:text-white shadow-sm"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleMastered(currentCard.id)}
                className={`inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold shadow-sm transition ${
                  masteredSet.has(currentCard.id)
                    ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                    : 'border border-emerald-300 dark:border-emerald-400/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {masteredSet.has(currentCard.id)
                    ? 'Sudah Hafal ✓'
                    : 'Tandai Sudah Hafal'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCardIndex((idx) => (idx + 1) % deck.length);
                  setIsFlipped(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FF4F38] px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#e5432e]"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </>
        )}
      </section>
    );
  }

  // ==================== GROUP SELECTOR (5 KELOMPOK KOTOBA) ====================
  const totalVocab = MANUFACTURE_KOTOBA_GROUPS.reduce(
    (sum, g) => sum + g.totalQuestions,
    0,
  );
  const totalMasteredAll = MANUFACTURE_KOTOBA_GROUPS.reduce((sum, g) => {
    const cards = getManufactureKotobaFlashcards(g.groupId);
    return sum + cards.filter((c) => masteredSet.has(c.id)).length;
  }, 0);

  return (
    <section
      aria-label="Menu Flashcard Kotoba Manufacture"
      className="space-y-5 animate-fade-up pb-10"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Menu Manufacture</span>
        </button>

        <span className="px-3 py-1.5 rounded-full bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-400/30 text-teal-700 dark:text-teal-300 text-xs font-extrabold font-mono-tabular">
          {totalMasteredAll} / {totalVocab} Kosakata Hafal
        </span>
      </div>

      <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-400/30 text-teal-700 dark:text-teal-300 text-xs font-extrabold">
          <Layers className="w-3.5 h-3.5" />
          <span>FLASHCARD KOTOBA MANUFAKTUR</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E2238] dark:text-white">
          Latihan Hafalan Kosakata SSW Manufaktur
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400">
          Materi diambil langsung dari Bank Soal Kotoba (Bab 1–10 · {totalVocab} kosakata) dalam format kartu balik interaktif.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {MANUFACTURE_KOTOBA_GROUPS.map((grp) => {
          const cards = getManufactureKotobaFlashcards(grp.groupId);
          const mastered = cards.filter((c) => masteredSet.has(c.id)).length;
          const pct =
            cards.length > 0 ? Math.round((mastered / cards.length) * 100) : 0;
          const lockKey = `manufacture:flashcard-group:${grp.groupId}`;
          const isLocked = Boolean(menuLocks[lockKey]);

          return (
            <div
              key={grp.groupId}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!isHost && isLocked) {
                  setLockedAlert(`Flashcard ${grp.chaptersLabel} sedang dikunci oleh Admin.`);
                  return;
                }
                openGroup(grp.groupId);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (!isHost && isLocked) {
                    setLockedAlert(`Flashcard ${grp.chaptersLabel} sedang dikunci oleh Admin.`);
                    return;
                  }
                  openGroup(grp.groupId);
                }
              }}
              className={`group cursor-pointer bento-card-interactive rounded-3xl p-5 text-left flex flex-col justify-between gap-4 ${
                !isHost && isLocked ? 'opacity-75' : ''
              }`}
            >
              <div className="space-y-3 w-full">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-3 py-1 rounded-full border text-xs font-extrabold font-mono-tabular ${grp.accentBg} ${grp.accentBorder} ${grp.accentText}`}
                  >
                    {grp.chaptersLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onToggleMenuLock && (
                      <MenuLockButton
                        isHost={isHost}
                        locked={isLocked}
                        busy={lockBusyKey === lockKey}
                        onToggle={() => onToggleMenuLock(lockKey)}
                      />
                    )}
                    {!isHost && isLocked ? (
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-amber-700 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        <span>Terkunci</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-[11px] font-bold font-mono-tabular">
                        {cards.length} Kartu
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-extrabold text-[#1E2238] dark:text-white leading-snug">
                    {grp.titleId}
                  </h2>
                  <p className="font-jp text-xs text-[#64748B] dark:text-zinc-400 mt-1 line-clamp-2">
                    {grp.titleJp}
                  </p>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB] dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="w-full pt-3 border-t border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between gap-2 text-xs font-bold">
                <span className="text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                  {mastered}/{cards.length} Hafal ({pct}%)
                </span>
                <span className="inline-flex items-center gap-1 text-[#FF4F38] group-hover:translate-x-0.5 transition-transform">
                  <span>Buka Flashcard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {lockedAlert && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-sm bento-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-[#1E2238] dark:text-white">{lockedAlert}</p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLockedAlert(null)}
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
