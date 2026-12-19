import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  Download,
  FileUp,
  Layers,
  Lock,
  RotateCcw,
} from 'lucide-react';
import {
  CURRICULUM_STORAGE_KEY,
  CURRICULUM_UPDATED_EVENT,
  clearImportedCurriculumBucket,
  getCurriculumSummaryStats,
  upsertCurriculumItems,
} from '../data/curriculumBuckets';
import { api, ApiError } from '../lib/api';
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
  type AppRole,
  type CurriculumCategory,
  type CurriculumLevelId,
  type CurriculumTrack,
} from '../types/curriculum';

export interface CurriculumImportPanelProps {
  onBack: () => void;
  role?: AppRole;
  onSyncedCloud?: () => Promise<void> | void;
  onOpenManageSteps?: () => void;
}

export const CurriculumImportPanel: React.FC<CurriculumImportPanelProps> = ({
  onBack,
  role = 'member',
  onSyncedCloud,
  onOpenManageSteps,
}) => {
  const isHost = role === 'host';
  const [importTrack, setImportTrack] = useState<CurriculumTrack>('irodori');
  const [importLevelId, setImportLevelId] = useState<CurriculumLevelId>('A1');
  const [importCategory, setImportCategory] = useState<CurriculumCategory>('kotoba');
  const [importChapter, setImportChapter] = useState<number>(1);
  const [rawText, setRawText] = useState('');
  const [preview, setPreview] = useState<CurriculumParseResult | null>(null);
  const [publishing, setPublishing] = useState(false);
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
    if (!isHost) return;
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
        text: `Validasi lolos: ${parsed.items.length} item siap dipublikasikan ke bucket.`,
      });
    } else {
      setStatusMsg({
        type: 'err',
        text: parsed.errors[0]?.message || 'Terdapat error validasi pada data.',
      });
    }
  };

  const handlePublishDataset = async () => {
    if (!isHost) return;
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

    setPublishing(true);
    try {
      const res = upsertCurriculumItems(parsed.items);
      let cloudCount = 0;

      for (const step of parsed.supabaseSync.stepsToUpsert) {
        await api.upsertStep(step);
      }
      for (const batch of parsed.supabaseSync.questionBatches) {
        const imp = await api.importQuestions({
          stepNumber: batch.stepNumber,
          examMetadata: batch.examMetadata,
          questions: batch.questions,
        });
        cloudCount += imp.importedCount;
      }

      if (parsed.supabaseSync.stepsToUpsert.length > 0 || cloudCount > 0) {
        await onSyncedCloud?.();
      }

      setStats(getCurriculumSummaryStats());
      setRawText('');
      setPreview(null);
      setStatusMsg({
        type: 'ok',
        text:
          cloudCount > 0
            ? `${res.upsertedCount} item berhasil dipublikasikan ke bucket & ${cloudCount} soal tersinkron ke Cloud Supabase.`
            : `${res.upsertedCount} item berhasil dipublikasikan ke bucket (${res.affectedBuckets.join(', ')}).`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text:
          err instanceof ApiError
            ? err.message
            : 'Dataset tersimpan ke bucket lokal, namun gagal sinkron ke server Cloud.',
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleClearCustomImports = () => {
    if (!isHost) return;
    clearImportedCurriculumBucket();
    setStats(getCurriculumSummaryStats());
    setPreview(null);
    setStatusMsg({
      type: 'ok',
      text: 'Data tambahan hasil impor lokal telah direset ke seed standar (bank soal Cloud tetap aman).',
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

        <span
          className={`px-3 py-1 rounded-full text-xs font-bold border ${
            isHost
              ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-400/30 text-[#059669] dark:text-emerald-300'
              : 'bg-[#FEF3C7] dark:bg-amber-500/15 border-[#FDE68A] dark:border-amber-400/30 text-[#B45309] dark:text-amber-300 inline-flex items-center gap-1.5'
          }`}
        >
          {!isHost && <Lock className="w-3.5 h-3.5" />}
          <span>{isHost ? 'Akses Penuh Host' : 'Mode Baca Saja (Member)'}</span>
        </span>
      </div>

      {/* READ-ONLY / LOCKED VIEW FOR MEMBER */}
      {!isHost ? (
        <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FDE68A] dark:border-amber-400/35 text-[#D97706] dark:text-amber-300 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                Impor JSON / CSV Dikunci (Mode Baca Saja)
              </h2>
              <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-400 leading-relaxed">
                Fitur unggah, edit, dan hapus dataset hanya dapat diakses oleh{' '}
                <strong className="text-[#1E2238] dark:text-white">Host (Anggi Sensei)</strong>{' '}
                agar bank soal CBT dan materi kelas tetap terjaga. Anda tetap dapat melihat
                ringkasan ketersediaan materi di bawah ini.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-white/10 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
              Ringkasan Bank Materi Aktif
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {stats.map((st) => (
                <div
                  key={st.key}
                  className="px-3 py-2.5 rounded-xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-between text-[11px]"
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
        </div>
      ) : (
        /* FULL ACCESS VIEW FOR HOST */
        <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                Impor JSON / CSV Kurikulum &amp; Bank Soal (Host)
              </h2>
              <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                Validasi schema otomatis (`pdfUrl`, `audioUrl`, `furigana`, `romaji`, `meaningId`), publish dataset ke bucket, dan kelola Paket Step.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {onOpenManageSteps && (
                <button
                  type="button"
                  onClick={onOpenManageSteps}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EEF2FF] dark:bg-[#6366F1]/20 border border-[#C7D2FE] dark:border-[#6366F1]/35 text-xs font-bold text-[#4F46E5] dark:text-indigo-200 inline-flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Kelola Paket Step</span>
                </button>
              )}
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
            placeholder="Tempel isi JSON atau CSV di sini untuk divalidasi atau diedit..."
            className="w-full p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs font-mono text-[#1E2238] dark:text-zinc-200"
          />

          {preview && (
            <div className="p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 space-y-2 text-xs">
              <div className="font-bold text-[#1E2238] dark:text-white">
                {preview.ok
                  ? `Valid (${preview.items.length} item siap dipublikasikan)`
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

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleValidate}
                className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                <span>Validasi Schema</span>
              </button>

              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublishDataset()}
                className="min-h-[42px] px-5 py-2 rounded-2xl bento-cta text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {importCategory === 'to-bank' || importCategory === 'step-pack' ? (
                  <CloudUpload className="w-4 h-4" />
                ) : (
                  <FileUp className="w-4 h-4" />
                )}
                <span>
                  {publishing
                    ? 'Mempublikasikan...'
                    : 'Publish Dataset ke Bucket & Cloud'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleClearCustomImports}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-[#E5E7EB] dark:border-white/12 text-[11px] font-bold text-[#64748B] dark:text-zinc-300 hover:text-[#FF4F38] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Impor Lokal</span>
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
      )}
    </section>
  );
};
