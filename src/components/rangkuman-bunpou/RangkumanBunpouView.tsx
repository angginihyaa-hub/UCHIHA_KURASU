import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUp, BookOpen, RotateCcw } from 'lucide-react';
import {
  CURRICULUM_STORAGE_KEY,
  CURRICULUM_UPDATED_EVENT,
  getCurriculumItems,
} from '../../data/curriculumBuckets';
import {
  BUNPOU_GROUPS,
  BUNPOU_PATTERNS,
  type BunpouGroupId,
  type BunpouPattern,
} from '../../data/rangkumanBunpouData';
import { BunpouCard } from './BunpouCard';
import { BunpouHeader, type BunpouSubView } from './BunpouHeader';
import {
  BunpouToolbar,
  type BunpouFilterCategory,
  type BunpouSortMode,
} from './BunpouToolbar';
import { GroupSection } from './GroupSection';
import { QuickJumpNav } from './QuickJumpNav';
import { VerbConjugationTab } from './VerbConjugationTab';
import { useAppTheme } from '../../utils/theme';

const STORAGE_MASTERED_KEY = 'to_uchiha_bunpou_mastered_v1';
const STORAGE_BOOKMARKS_KEY = 'to_uchiha_bunpou_bookmarks_v1';

function readNumberSet(key: string): Set<number> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((v): v is number => typeof v === 'number' && Number.isInteger(v)));
  } catch {
    return new Set();
  }
}

function writeNumberSet(key: string, set: Set<number>): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set).sort((a, b) => a - b)));
  } catch {
    // Ignore localStorage quota errors
  }
}

export interface RangkumanBunpouViewProps {
  onBack?: () => void;
}

export const RangkumanBunpouView: React.FC<RangkumanBunpouViewProps> = ({ onBack }) => {
  const [subView, setSubView] = useState<BunpouSubView>('patterns');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<BunpouFilterCategory>('all');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<BunpouGroupId | 'ALL'>('ALL');
  const [sortMode, setSortMode] = useState<BunpouSortMode>('grouped');
  const [practiceMode, setPracticeMode] = useState(false);

  const { isLight, toggleTheme: toggleLight } = useAppTheme();

  const [masteredSet, setMasteredSet] = useState<Set<number>>(() =>
    readNumberSet(STORAGE_MASTERED_KEY),
  );
  const [bookmarkedSet, setBookmarkedSet] = useState<Set<number>>(() =>
    readNumberSet(STORAGE_BOOKMARKS_KEY),
  );

  const [expandedGroups, setExpandedGroups] = useState<Record<BunpouGroupId, boolean>>(() => {
    const init = {} as Record<BunpouGroupId, boolean>;
    for (const g of BUNPOU_GROUPS) init[g.id] = true;
    return init;
  });

  const [activeGroupId, setActiveGroupId] = useState<BunpouGroupId | null>('A');
  const [highlightedNumber, setHighlightedNumber] = useState<number | null>(null);
  const [showBackToFilter, setShowBackToFilter] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowBackToFilter(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const [storeVersion, setStoreVersion] = useState(0);

  useEffect(() => {
    const bump = () => setStoreVersion((v) => v + 1);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === CURRICULUM_STORAGE_KEY) bump();
    };
    window.addEventListener(CURRICULUM_UPDATED_EVENT, bump);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CURRICULUM_UPDATED_EVENT, bump);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const storePatterns: BunpouPattern[] = useMemo(() => {
    const bucketItems = getCurriculumItems({
      track: 'to-junbi',
      levelId: 'TO',
      category: 'bunpou-summary',
    });
    if (bucketItems.length === 0) return BUNPOU_PATTERNS;

    const legacyByNum = new Map<number, BunpouPattern>();
    for (const p of BUNPOU_PATTERNS) legacyByNum.set(p.number, p);

    return bucketItems
      .filter(
        (item) =>
          item.track === 'to-junbi' &&
          item.levelId === 'TO' &&
          item.category === 'bunpou-summary',
      )
      .map((item) => {
        const num = item.bunpouMeta?.patternNumber || item.chapter;
        const legacy = legacyByNum.get(num);
        if (legacy && item.source === 'legacy-seed') {
          return legacy;
        }
        const rawGroupId = (item.bunpouMeta?.groupId || legacy?.groupId || 'STANDALONE') as BunpouGroupId;
        return {
          number: num,
          code: item.bunpouMeta?.code || String(num).padStart(2, '0'),
          groupId: rawGroupId,
          groupLabel:
            item.bunpouMeta?.groupLabel ||
            legacy?.groupLabel ||
            (rawGroupId === 'STANDALONE' ? 'Berdiri Sendiri' : `Kelompok ${rawGroupId}`),
          titleJp: item.titleJp,
          formula: item.bunpouMeta?.formula || legacy?.formula || item.titleJp,
          meaning: item.meaningId,
          explanation: item.explanation,
          examples:
            item.examples.length > 0
              ? item.examples.map((ex) => ({ jp: ex.jp, id: ex.meaningId }))
              : legacy?.examples || [],
          nuanceCallout: item.bunpouMeta?.nuanceCallout || legacy?.nuanceCallout,
        };
      })
      .sort((a, b) => a.number - b.number);
  }, [storeVersion]);

  const patternByNumber = useMemo(() => {
    const map = new Map<number, BunpouPattern>();
    for (const p of storePatterns) map.set(p.number, p);
    return map;
  }, [storePatterns]);

  const handleToggleMastered = useCallback((num: number) => {
    setMasteredSet((prev) => {
      const next = new Set(prev);
      if (next.has(num)) next.delete(num);
      else next.add(num);
      writeNumberSet(STORAGE_MASTERED_KEY, next);
      return next;
    });
  }, []);

  const handleToggleBookmark = useCallback((num: number) => {
    setBookmarkedSet((prev) => {
      const next = new Set(prev);
      if (next.has(num)) next.delete(num);
      else next.add(num);
      writeNumberSet(STORAGE_BOOKMARKS_KEY, next);
      return next;
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setFilterCategory('all');
    setSelectedGroupFilter('ALL');
  }, []);

  const handleExpandAll = useCallback(() => {
    const next = {} as Record<BunpouGroupId, boolean>;
    for (const g of BUNPOU_GROUPS) next[g.id] = true;
    setExpandedGroups(next);
  }, []);

  const handleCollapseAll = useCallback(() => {
    const next = {} as Record<BunpouGroupId, boolean>;
    for (const g of BUNPOU_GROUPS) next[g.id] = false;
    setExpandedGroups(next);
  }, []);

  const filteredNumbers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qNumeric = q.replace(/^#/, '');

    const out = new Set<number>();
    for (const p of storePatterns) {
      if (filterCategory === 'grouped' && p.groupId === 'STANDALONE') continue;
      if (filterCategory === 'standalone' && p.groupId !== 'STANDALONE') continue;
      if (filterCategory === 'unmastered' && masteredSet.has(p.number)) continue;
      if (filterCategory === 'bookmarked' && !bookmarkedSet.has(p.number)) continue;
      if (selectedGroupFilter !== 'ALL' && p.groupId !== selectedGroupFilter) continue;

      if (q) {
        const hay = [
          p.code,
          String(p.number),
          `#${p.code}`,
          `no. ${p.code}`,
          p.groupLabel,
          p.titleJp,
          p.formula,
          p.meaning,
          p.explanation,
          p.nuanceCallout || '',
          ...p.examples.flatMap((ex) => [ex.jp, ex.id]),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q) && !(qNumeric && p.code === qNumeric.padStart(2, '0'))) {
          continue;
        }
      }
      out.add(p.number);
    }
    return out;
  }, [searchQuery, filterCategory, selectedGroupFilter, masteredSet, bookmarkedSet, storePatterns]);

  const numericSortedPatterns = useMemo(() => {
    return storePatterns.filter((p) => filteredNumbers.has(p.number)).sort(
      (a, b) => a.number - b.number,
    );
  }, [filteredNumbers, storePatterns]);

  const visibleGroups = useMemo(() => {
    return BUNPOU_GROUPS.map((g) => ({
      group: g,
      patterns: g.patternNumbers
        .filter((num) => filteredNumbers.has(num))
        .map((num) => patternByNumber.get(num)!)
        .filter(Boolean),
    })).filter((entry) => entry.patterns.length > 0);
  }, [filteredNumbers, patternByNumber]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 || filterCategory !== 'all' || selectedGroupFilter !== 'ALL';

  // Scroll-spy for Quick-Jump Navigator
  useEffect(() => {
    if (subView !== 'patterns' || sortMode !== 'grouped') return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-bunpou-group]'));
    if (sections.length === 0 || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const gid = visible[0].target.getAttribute('data-bunpou-group') as BunpouGroupId | null;
          if (gid) setActiveGroupId(gid);
        }
      },
      { rootMargin: '-90px 0px -65% 0px', threshold: 0.01 },
    );

    for (const sec of sections) observer.observe(sec);
    return () => observer.disconnect();
  }, [subView, sortMode, visibleGroups.length]);

  const handleJumpToGroup = useCallback(
    (groupId: BunpouGroupId) => {
      setSubView('patterns');
      setSortMode('grouped');
      if (filterCategory === 'grouped' && groupId === 'STANDALONE') setFilterCategory('all');
      if (filterCategory === 'standalone' && groupId !== 'STANDALONE') setFilterCategory('all');
      if (selectedGroupFilter !== 'ALL' && selectedGroupFilter !== groupId) {
        setSelectedGroupFilter('ALL');
      }
      setExpandedGroups((prev) => ({ ...prev, [groupId]: true }));
      setActiveGroupId(groupId);

      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          const el = document.getElementById(`bunpou-group-${groupId}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      });
    },
    [filterCategory, selectedGroupFilter],
  );

  const handleJumpToPattern = useCallback(
    (patternNumber: number) => {
      const target = patternByNumber.get(patternNumber);
      if (!target) return;

      setSubView('patterns');
      setSearchQuery('');
      setFilterCategory('all');
      setSelectedGroupFilter('ALL');
      setExpandedGroups((prev) => ({ ...prev, [target.groupId]: true }));
      setActiveGroupId(target.groupId);
      setHighlightedNumber(patternNumber);

      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          const el = document.getElementById(`bunpou-card-${target.code}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 90);
      });

      window.setTimeout(() => {
        setHighlightedNumber((cur) => (cur === patternNumber ? null : cur));
      }, 2800);
    },
    [patternByNumber],
  );

  return (
    <div
      className={`space-y-5 animate-fade-up rounded-[20px] transition-colors ${
        isLight ? 'text-[#1E2238]' : 'text-[#F3F4F6]'
      }`}
    >
      <BunpouHeader
        totalPatterns={BUNPOU_PATTERNS.length}
        masteredCount={masteredSet.size}
        bookmarkedCount={bookmarkedSet.size}
        activeSubView={subView}
        onChangeSubView={setSubView}
        isLight={isLight}
        onToggleLight={toggleLight}
        onBack={onBack}
        isBookmarkFilterActive={filterCategory === 'bookmarked'}
        onToggleBookmarkFilter={() => {
          setSubView('patterns');
          setFilterCategory((cur) => (cur === 'bookmarked' ? 'all' : 'bookmarked'));
        }}
      />

      {subView === 'conjugation' ? (
        <VerbConjugationTab onJumpToPattern={handleJumpToPattern} isLight={isLight} />
      ) : (
        <>
          <QuickJumpNav
            groups={BUNPOU_GROUPS}
            activeGroupId={activeGroupId}
            onJumpToGroup={handleJumpToGroup}
            isLight={isLight}
          />

          <BunpouToolbar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            filterCategory={filterCategory}
            onFilterCategoryChange={setFilterCategory}
            selectedGroupFilter={selectedGroupFilter}
            onSelectedGroupFilterChange={setSelectedGroupFilter}
            sortMode={sortMode}
            onSortModeChange={setSortMode}
            practiceMode={practiceMode}
            onTogglePracticeMode={() => setPracticeMode((v) => !v)}
            onExpandAll={handleExpandAll}
            onCollapseAll={handleCollapseAll}
            onResetFilters={handleResetFilters}
            groups={BUNPOU_GROUPS}
            visibleCount={filteredNumbers.size}
            totalCount={BUNPOU_PATTERNS.length}
            hasActiveFilter={hasActiveFilter}
            isLight={isLight}
          />

          {filteredNumbers.size === 0 ? (
            <div
              className={`rounded-[20px] border p-10 text-center space-y-3 ${
                isLight ? 'bg-white border-[#E5E5E2] text-[#64748B]' : 'dojo-card text-zinc-300'
              }`}
            >
              <BookOpen
                className={`w-10 h-10 mx-auto ${isLight ? 'text-[#94A3B8]' : 'text-zinc-500'}`}
              />
              <h3 className={`text-base font-bold ${isLight ? 'text-[#1E2238]' : 'text-white'}`}>
                Tidak ada pola bunpou yang cocok
              </h3>
              <p className={`text-xs sm:text-sm max-w-md mx-auto ${isLight ? 'text-[#64748B]' : 'text-zinc-400'}`}>
                Coba ubah kata kunci pencarian atau reset filter kategori untuk menampilkan seluruh 64 pola kalimat.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[42px] px-5 py-2 rounded-xl bento-cta text-xs font-semibold inline-flex items-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            </div>
          ) : sortMode === 'grouped' ? (
            <div className="space-y-6">
              {visibleGroups.map(({ group, patterns }) => (
                <GroupSection
                  key={group.id}
                  group={group}
                  patterns={patterns}
                  isExpanded={Boolean(expandedGroups[group.id])}
                  onToggleExpand={() =>
                    setExpandedGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                  }
                  masteredSet={masteredSet}
                  bookmarkedSet={bookmarkedSet}
                  practiceMode={practiceMode}
                  highlightedNumber={highlightedNumber}
                  isLight={isLight}
                  onToggleMastered={handleToggleMastered}
                  onToggleBookmark={handleToggleBookmark}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
              {numericSortedPatterns.map((pattern) => (
                <BunpouCard
                  key={pattern.number}
                  pattern={pattern}
                  isMastered={masteredSet.has(pattern.number)}
                  isBookmarked={bookmarkedSet.has(pattern.number)}
                  practiceMode={practiceMode}
                  isHighlighted={highlightedNumber === pattern.number}
                  isLight={isLight}
                  onToggleMastered={handleToggleMastered}
                  onToggleBookmark={handleToggleBookmark}
                />
              ))}
            </div>
          )}

          {showBackToFilter && (
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('bunpou-toolbar-anchor');
                if (el) {
                  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                } else {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              aria-label="Kembali ke pencarian dan filter"
              className={`fixed bottom-20 md:bottom-5 right-4 z-30 min-h-[40px] px-3.5 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 shadow-lg backdrop-blur-md transition-all ${
                isLight
                  ? 'bg-white/95 hover:bg-[#FAFAF9] border-[#E5E5E2] text-[#1E2238]'
                  : 'bg-[#141824]/95 hover:bg-[#1C2233] border-white/20 text-white'
              }`}
            >
              <ArrowUp className={`w-3.5 h-3.5 ${isLight ? 'text-[#FF4F38]' : 'text-red-400'}`} />
              <span>Cari / Filter</span>
            </button>
          )}
        </>
      )}
    </div>
  );
};
