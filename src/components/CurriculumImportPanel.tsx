import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, FileUp } from 'lucide-react';
import {
  CURRICULUM_STORAGE_KEY,
  CURRICULUM_UPDATED_EVENT,
  getCurriculumSummaryStats,
  upsertCurriculumItems,
} from '../data/curriculumBuckets';
import {
  buildCurriculumImportTemplate,
  parseAndValidateCurriculumImport,
  type CurriculumParseResult,
} from '../lib/curriculumImporter';
import {
  CATEGORY_LABELS,
  LEVEL_LABELS,
  TRACK_LABELS,
  VALID_CATEGORIES_BY_TRACK,
  VALID_LEVELS_BY_TRACK,
  type CurriculumCategory,
  type CurriculumLevelId,
  type CurriculumTrack,
} from '../types/curriculum';

export interface CurriculumImportPanelProps {
  onBack: () => void;
}

export const CurriculumImportPanel: React.FC<CurriculumImportPanelProps> = ({ onBack }) => {
  const [importTrack, setImportTrack] = useState<CurriculumTrack>('irodori');
  const [importLevelId, setImportLevelId] = useState<CurriculumLevelId>('A1');
  const [importCategory, setImportCategory] = useState<CurriculumCategory>('kotoba');
  const [importChapter, setImportChapter] = useState<number>(1);
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<CurriculumParseResult | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [stats, setStats] = useState(() => getCurriculumSummaryStats());

  useEffect(() => {
    const refresh = () => setStats(getCurriculumSummaryStats());
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === CURRICULUM_STORAGE_KEY) refresh();
    };
    window.addEventListener(CURRICULUM_UPDATED_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CURRICULUM_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const handleTrackChange = (nextTrack: CurriculumTrack) => {
    setImportTrack(nextTrack);
    const levels = VALID_LEVELS_BY_TRACK[nextTrack];
    setImportLevelId(levels.includes(importLevelId) ? importLevelId : levels[0]);
    const cats = VALID_CATEGORIES_BY_TRACK[nextTrack];
    setImportCategory(cats.includes(importCategory) ? importCategory : cats[0]);
    if (nextTrack === 'irodori' && (importChapter < 1 || importChapter > 18)) {
      setImportChapter(1);
    }
    setPreview(null);
  };

  const handleValidate = () => {
    const parsed = parseAndValidateCurriculumImport(rawText, {
      track: importTrack,
      levelId: importLevelId,
      category: importCategory,
      chapter: importChapter,
    });
    setPreview(parsed);
    if (parsed.ok) {
      setStatusMsg({
        type: 'ok',
        text: `Validasi lolos: ${parsed.items.length} item siap diarahkan ke bucket.`,
      });
    } else {
      setStatusMsg({
        type: 'err',
        text: parsed.errors[0]?.message || 'Terdapat error validasi pada data.',
      });
    }
  };

  const handleImportToLocal = () => {
    const parsed = parseAndValidateCurriculumImport(rawText, {
      track: importTrack,
      levelId: importLevelId,
      category: importCategory,
      chapter: importChapter,
    });
    setPreview(parsed);
    if (!parsed.ok) {
      setStatusMsg({
        type: 'err',
        text: parsed.errors[0]?.message || 'Impor dibatalkan karena ada field tidak valid.',
      });
      return;
    }

    const res = upsertCurriculumItems(parsed.items);
    setStats(getCurriculumSummaryStats());
    setRawText('');
    setStatusMsg({
      type: 'ok',
      text: `${res.upsertedCount} item berhasil disimpan ke bucket lokal (${res.affectedBuckets.join(', ')}).`,
    });
  };

  const downloadTpl = (format: 'json' | 'csv') => {
    const tpl = buildCurriculumImportTemplate(
      {
        track: importTrack,
        levelId: importLevelId,
        category: importCategory,
        chapter: importChapter,
      },
      format,
    );
    const blob = new Blob([tpl.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = tpl.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-4 animate-fade-up">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#F6F7F9] dark:hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke TO 準備</span>
        </button>

        <span className="text-xs font-bold text-[#64748B] dark:text-zinc-400">
          Impor JSON / CSV Terpadu
        </span>
      </div>

      <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
              Impor JSON / CSV Kurikulum &amp; Latihan
            </h2>
            <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
              Validasi otomatis field wajib dan arahkan item ke bucket Irodori atau TO 準備.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadTpl('json')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Template JSON</span>
            </button>
            <button
              type="button"
              onClick={() => downloadTpl('csv')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Template CSV</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3.5 rounded-2xl border text-xs font-semibold ${
              statusMsg.type === 'ok'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] dark:bg-emerald-950/40 dark:border-emerald-500/30 dark:text-emerald-200'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] dark:bg-red-950/40 dark:border-red-500/30 dark:text-red-200'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#64748B] dark:text-zinc-400 mb-1">
              Track Default
            </label>
            <select
              value={importTrack}
              onChange={(e) => handleTrackChange(e.target.value as CurriculumTrack)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs text-[#1E2238] dark:text-white"
            >
              {(['irodori', 'to-junbi'] as CurriculumTrack[]).map((t) => (
                <option key={t} value={t}>
                  {TRACK_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#64748B] dark:text-zinc-400 mb-1">
              Level Default
            </label>
            <select
              value={importLevelId}
              onChange={(e) => setImportLevelId(e.target.value as CurriculumLevelId)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs text-[#1E2238] dark:text-white"
            >
              {VALID_LEVELS_BY_TRACK[importTrack].map((lvl) => (
                <option key={lvl} value={lvl}>
                  {LEVEL_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#64748B] dark:text-zinc-400 mb-1">
              Kategori Default
            </label>
            <select
              value={importCategory}
              onChange={(e) => setImportCategory(e.target.value as CurriculumCategory)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs text-[#1E2238] dark:text-white"
            >
              {VALID_CATEGORIES_BY_TRACK[importTrack].map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#64748B] dark:text-zinc-400 mb-1">
              Bab / Step Default
            </label>
            <input
              type="number"
              min={1}
              max={importTrack === 'irodori' ? 18 : 99}
              value={importChapter}
              onChange={(e) => setImportChapter(Math.max(1, Number(e.target.value) || 1))}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs font-mono-tabular text-[#1E2238] dark:text-white"
            />
          </div>
        </div>

        <input
          type="file"
          accept=".json,.csv,application/json,text/csv"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) {
              const txt = await f.text();
              setRawText(txt);
              setPreview(
                parseAndValidateCurriculumImport(txt, {
                  track: importTrack,
                  levelId: importLevelId,
                  category: importCategory,
                  chapter: importChapter,
                }),
              );
            }
          }}
          className="w-full text-xs text-[#64748B] dark:text-zinc-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-[#1E2238] dark:file:bg-[#6366F1] file:text-white file:font-semibold"
        />

        <textarea
          rows={7}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Tempel isi JSON atau CSV di sini..."
          className="w-full p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs font-mono text-[#1E2238] dark:text-zinc-200"
        />

        {preview && (
          <div className="p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 space-y-2 text-xs">
            <div className="font-bold text-[#1E2238] dark:text-white">
              {preview.ok
                ? `Valid (${preview.items.length} item siap masuk bucket)`
                : `${preview.errors.length} error validasi`}
            </div>
            {preview.bucketSummary.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {preview.bucketSummary.map((b) => (
                  <span
                    key={b.key}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/10 text-[11px] font-semibold"
                  >
                    {b.track} / {b.levelId} / {b.category} ({b.count})
                  </span>
                ))}
              </div>
            )}
            {preview.errors.length > 0 && (
              <div className="text-[#B91C1C] dark:text-red-300 space-y-0.5">
                {preview.errors.slice(0, 8).map((er, idx) => (
                  <div key={idx}>
                    Baris {er.row} [{er.field}]: {er.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleValidate}
            className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
            <span>Validasi Data</span>
          </button>

          <button
            type="button"
            onClick={handleImportToLocal}
            className="min-h-[42px] px-5 py-2 rounded-2xl bento-cta text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FileUp className="w-4 h-4" />
            <span>Simpan ke Bucket</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#E5E7EB] dark:border-white/10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {stats.map((st) => (
            <div
              key={st.key}
              className="px-3 py-2 rounded-xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-between text-[11px]"
            >
              <span className="text-[#64748B] dark:text-zinc-400 truncate">
                {st.levelId} · {st.category}
              </span>
              <span className="font-mono-tabular font-bold text-[#1E2238] dark:text-white">
                {st.count}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
