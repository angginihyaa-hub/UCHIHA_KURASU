import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  MessageCircle,
  RotateCcw,
  Share2,
  Unlock,
  XCircle,
} from 'lucide-react';
import { downloadCertificatePng, shareCertificateCard } from '../lib/certificate';
import {
  buildWhatsappSummaryText,
  buildWhatsappUrl,
  formatDurationIndo,
  triggerWhatsappAutoSend,
} from '../lib/whatsapp';
import { SECTION_LABELS, type ExamAttempt } from '../types/jft';
import { DojoBrandLockup } from './DojoBrand';
import { HighlightedJapaneseText } from './HighlightedJapaneseText';

interface EvaluationViewProps {
  attempt: ExamAttempt;
  autoSendWhatsapp?: boolean;
  nextStepNumber?: number | null;
  onBackToDashboard: () => void;
  onRetakeStep: (stepNumber: number) => void;
  onStartNextStep?: (stepNumber: number) => void;
}

export const EvaluationView: React.FC<EvaluationViewProps> = ({
  attempt,
  autoSendWhatsapp = false,
  nextStepNumber = null,
  onBackToDashboard,
  onRetakeStep,
  onStartNextStep,
}) => {
  const evaluations = Array.isArray(attempt.evaluations) ? attempt.evaluations : [];
  const wrongItems = evaluations.filter((e) => !e.isCorrect);
  const [filter, setFilter] = useState<'wrong' | 'all'>(wrongItems.length > 0 ? 'wrong' : 'all');
  const [copied, setCopied] = useState(false);
  const [certBusy, setCertBusy] = useState(false);
  const [autoSentNotice, setAutoSentNotice] = useState(false);
  const dispatchedAttemptRef = useRef<string | null>(null);

  const whatsappUrl = buildWhatsappUrl(attempt);
  const whatsappText = buildWhatsappSummaryText(attempt);

  useEffect(() => {
    if (!autoSendWhatsapp) {
      setAutoSentNotice(false);
      return;
    }
    if (dispatchedAttemptRef.current === attempt.id) return;
    dispatchedAttemptRef.current = attempt.id;
    const ok = triggerWhatsappAutoSend(attempt);
    if (ok) {
      setAutoSentNotice(true);
    }
  }, [attempt, autoSendWhatsapp]);

  const visibleEvaluations = filter === 'wrong' ? wrongItems : evaluations;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard fallback
      setCopied(false);
    }
  };

  const scorePct =
    attempt.maxScore > 0
      ? Math.max(0, Math.min(100, Math.round((attempt.score / attempt.maxScore) * 100)))
      : 0;
  const ringRadius = 54;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - scorePct / 100);

  return (
    <div className="dojo-shell dojo-grid-bg text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract */}
      <header className="sticky top-0 z-30 dojo-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <DojoBrandLockup size="md" subtitle={`Evaluasi · ${attempt.stepTitle}`} />
          <button
            type="button"
            onClick={onBackToDashboard}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold text-zinc-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 animate-fade-up">
        {/* Score & Pass/Fail Result Card */}
        <section
          className={`relative overflow-hidden rounded-3xl border p-6 sm:p-8 space-y-6 ${
            attempt.passed
              ? 'bg-gradient-to-br from-[#122620] via-[#131922] to-[#10131C] border-emerald-500/40 shadow-[0_18px_46px_-22px_rgba(16,185,129,0.45)]'
              : 'bg-gradient-to-br from-[#281318] via-[#181620] to-[#10131C] border-red-500/40 shadow-[0_18px_46px_-22px_rgba(220,38,38,0.45)]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                {attempt.passed ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                    <Award className="w-4 h-4" />
                    STATUS: LULUS STANDAR JFT-BASIC
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/15 border border-red-400/30 text-red-300">
                    <AlertTriangle className="w-4 h-4" />
                    STATUS: TIDAK LULUS — WAJIB MENGULANG
                  </span>
                )}
                {attempt.autoSubmitted && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-300">
                    Auto-Submit 60 Menit
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight [text-wrap:balance]">
                {attempt.passed
                  ? `Selamat ${attempt.fullName}, Anda Lulus Step ${attempt.stepNumber}!`
                  : `${attempt.fullName}, Skor Anda Belum Mencapai Standar 220`}
              </h1>

              <p className="text-sm text-zinc-200 leading-relaxed">
                {attempt.passed ? (
                  <span className="inline-flex items-center gap-2">
                    <Unlock className="w-4 h-4 text-emerald-400 shrink-0" />
                    Akses ke Step {attempt.stepNumber + 1} kini telah terbuka otomatis.
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <Lock className="w-4 h-4 text-red-400 shrink-0" />
                    Akses ke Step {attempt.stepNumber + 1} masih dikunci. Pelajari evaluasi kesalahan
                    di bawah, lalu ulangi Step {attempt.stepNumber} hingga mencapai minimal 220/250.
                  </span>
                )}
              </p>
            </div>

            {/* Radial Score Gauge Box */}
            <div className="p-5 rounded-3xl dojo-subcard text-center min-w-[215px] shrink-0 flex flex-col items-center">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={ringRadius}
                    fill="none"
                    stroke={attempt.passed ? '#10B981' : '#EF4444'}
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center font-mono-tabular">
                  <span
                    className={`text-3xl font-extrabold ${
                      attempt.passed ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {attempt.score}
                  </span>
                  <span className="text-[11px] text-zinc-400">/ {attempt.maxScore}</span>
                </div>
              </div>
              <div className="mt-2 text-xs text-zinc-300 font-mono-tabular">
                Benar <strong>{attempt.correctCount}</strong> / {attempt.totalQuestions} ·{' '}
                {formatDurationIndo(attempt.durationSecondsUsed)}
              </div>
            </div>
          </div>

          {/* Auto-Send Status + Action Buttons: WhatsApp Send + Copy + Retake */}
          {autoSentNotice && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3 text-xs sm:text-sm text-emerald-100 flex items-start gap-2.5">
              <MessageCircle className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>
                Pengiriman otomatis ke WhatsApp <strong>+6281287386016</strong> telah dipicu. Jika
                tab WhatsApp diblokir oleh browser Anda, ketuk tombol hijau di bawah ini.
              </span>
            </div>
          )}

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim Hasil ke WhatsApp (+6281287386016)</span>
            </a>

            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[48px] px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Rekap Tersalin!' : 'Salin Rekap Hasil'}</span>
            </button>

            {attempt.passed && (
              <>
                <button
                  type="button"
                  disabled={certBusy}
                  onClick={async () => {
                    setCertBusy(true);
                    try {
                      await downloadCertificatePng(attempt);
                    } finally {
                      setCertBusy(false);
                    }
                  }}
                  className={`min-h-[48px] px-4 py-3 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${
                    attempt.score >= 235
                      ? 'bg-amber-500 hover:bg-amber-600 text-black'
                      : 'bg-white/10 hover:bg-white/15 text-white'
                  }`}
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {attempt.score >= 235 ? 'Unduh Sertifikat Emas (PNG)' : 'Unduh Kartu Kelulusan'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={certBusy}
                  onClick={async () => {
                    setCertBusy(true);
                    try {
                      await shareCertificateCard(attempt);
                    } finally {
                      setCertBusy(false);
                    }
                  }}
                  className="min-h-[48px] px-4 py-3 rounded-xl border border-amber-400/40 text-amber-200 hover:bg-amber-500/10 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Bagikan Sertifikat</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onRetakeStep(attempt.stepNumber)}
              className={`min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                attempt.passed
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {attempt.passed
                  ? `Ulangi Step ${attempt.stepNumber} Lagi`
                  : `Ulangi Step ${attempt.stepNumber} Sekarang`}
              </span>
            </button>

            {attempt.passed && nextStepNumber && onStartNextStep && (
              <button
                type="button"
                onClick={() => onStartNextStep(nextStepNumber)}
                className="min-h-[48px] px-5 py-3 rounded-xl dojo-btn-primary text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <span>Lanjut Step {nextStepNumber}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {/* Section Breakdown */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-white">Ringkasan Per Bagian JFT-Basic</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {attempt.sectionBreakdown.map((sec) => {
              const label = SECTION_LABELS[sec.section];
              const pct = sec.total > 0 ? Math.round((sec.correct / sec.total) * 100) : 0;
              return (
                <div
                  key={sec.section}
                  className="rounded-2xl dojo-card p-4 space-y-2.5"
                >
                  <div className="text-xs text-zinc-400">{label.id}</div>
                  <div className="text-base font-bold font-jp text-white">{label.jp}</div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 85 ? 'bg-emerald-400' : pct >= 70 ? 'bg-amber-400' : 'bg-red-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-baseline justify-between pt-0.5">
                    <span className="text-sm font-bold font-mono-tabular text-white">
                      {sec.correct} / {sec.total} benar
                    </span>
                    <span className="text-xs font-mono-tabular text-zinc-300 font-semibold">{pct}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Concrete Per-Question Evaluation */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Evaluasi Pembahasan &amp; Alasan Konkret Jawaban
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Pelajari penyebab spesifik pada setiap jawaban yang salah agar tidak terulang saat mengulang.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl dojo-subcard self-start">
              <button
                type="button"
                onClick={() => setFilter('wrong')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  filter === 'wrong' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Jawaban Salah ({wrongItems.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  filter === 'all' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Semua Soal ({attempt.totalQuestions})
              </button>
            </div>
          </div>

          {visibleEvaluations.length === 0 ? (
            <div className="rounded-2xl bg-[#1C1E24] border border-emerald-500/30 p-6 text-sm text-emerald-200 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Tidak ada jawaban salah! Semua soal dijawab dengan benar.</span>
            </div>
          ) : (
            <div className="space-y-5">
              {visibleEvaluations.map((ev) => {
                const secLabel = SECTION_LABELS[ev.section];
                const studentLetter =
                  ev.selectedIndex !== null ? ['A', 'B', 'C', 'D'][ev.selectedIndex] : '-';
                const correctLetter = ['A', 'B', 'C', 'D'][ev.correctIndex];

                return (
                  <article
                    key={ev.questionId}
                    className="rounded-2xl bg-white text-zinc-900 border border-zinc-200 overflow-hidden shadow-sm"
                  >
                    <div
                      className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                        ev.isCorrect
                          ? 'bg-emerald-50 border-emerald-200'
                          : 'bg-red-50 border-red-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-800">
                        <span className="font-mono-tabular">Soal #{ev.questionNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-jp">{secLabel.jp}</span>
                        <span className="text-zinc-500">({secLabel.short})</span>
                      </div>
                      {ev.isCorrect ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          BENAR
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                          <XCircle className="w-4 h-4" />
                          {ev.selectedIndex === null ? 'TIDAK DIJAWAB' : 'JAWABAN SALAH'}
                        </span>
                      )}
                    </div>

                    <div className="p-5 sm:p-6 space-y-5">
                      {ev.imageUrl && (
                        <img
                          src={ev.imageUrl}
                          alt={`Referensi gambar soal ${ev.questionNumber}`}
                          referrerPolicy="no-referrer"
                          className="max-h-64 rounded-xl border border-zinc-200 object-contain bg-zinc-50"
                        />
                      )}

                      <div className="space-y-1.5">
                        <p className="font-jp text-base sm:text-lg font-medium text-zinc-900 whitespace-pre-line leading-relaxed">
                          <HighlightedJapaneseText
                            text={ev.promptJp}
                            highlightTargets={ev.highlightTargets}
                          />
                        </p>
                      </div>

                      {ev.audioScriptJp && (
                        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs space-y-1">
                          <div className="font-semibold text-zinc-700">Transkrip Audio Chōkai:</div>
                          <p className="font-jp text-zinc-800 whitespace-pre-line leading-relaxed">
                            {ev.audioScriptJp}
                          </p>
                        </div>
                      )}

                      {/* Comparison: Student Answer vs Correct Answer */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div
                          className={`p-4 rounded-xl border space-y-2 ${
                            ev.isCorrect
                              ? 'bg-emerald-50/70 border-emerald-300'
                              : 'bg-red-50/70 border-red-300'
                          }`}
                        >
                          <div className="text-xs font-semibold text-zinc-600">
                            Jawaban Anda
                          </div>
                          {ev.selectedIndex !== null ? (
                            <>
                              {ev.optionImages?.[ev.selectedIndex] && (
                                <img
                                  src={ev.optionImages[ev.selectedIndex] || ''}
                                  alt={`Gambar pilihan ${studentLetter}`}
                                  referrerPolicy="no-referrer"
                                  className="h-28 rounded-lg border border-zinc-200 bg-white object-contain p-1"
                                />
                              )}
                              <div className="font-jp text-sm font-bold text-zinc-900">
                                {studentLetter}. {ev.options[ev.selectedIndex] || '(Pilihan Gambar)'}
                              </div>
                            </>
                          ) : (
                            <div className="font-jp text-sm font-bold text-zinc-900">
                              Tidak ada jawaban yang dipilih
                            </div>
                          )}
                        </div>

                        <div className="p-4 rounded-xl border bg-emerald-50/70 border-emerald-300 space-y-2">
                          <div className="text-xs font-semibold text-emerald-800">
                            Kunci Jawaban Benar
                          </div>
                          {ev.optionImages?.[ev.correctIndex] && (
                            <img
                              src={ev.optionImages[ev.correctIndex] || ''}
                              alt={`Gambar kunci ${correctLetter}`}
                              referrerPolicy="no-referrer"
                              className="h-28 rounded-lg border border-emerald-200 bg-white object-contain p-1"
                            />
                          )}
                          <div className="font-jp text-sm font-bold text-emerald-950">
                            {correctLetter}. {ev.options[ev.correctIndex] || '(Pilihan Gambar)'}
                          </div>
                        </div>
                      </div>

                      {/* Concrete Explanation */}
                      <div className="p-4 rounded-xl bg-[#FAF9F7] border border-zinc-200 space-y-2.5">
                        {!ev.isCorrect && (
                          <div className="text-sm text-red-800 leading-relaxed">
                            <span className="font-bold">
                              {ev.selectedIndex !== null
                                ? `Alasan Pilihan ${studentLetter} Anda Salah: `
                                : 'Keterangan: '}
                            </span>
                            <span className="font-jp">
                              {ev.selectedKey && ev.wrongReasons?.[ev.selectedKey]
                                ? ev.wrongReasons[ev.selectedKey]
                                : ev.specificWrongReason ||
                                  `Pilihan ${studentLetter} tidak sesuai dengan konteks soal ini.`}
                            </span>
                          </div>
                        )}
                        <div className="text-sm text-zinc-800 leading-relaxed">
                          <span className="font-bold text-zinc-950">
                            Penjelasan Kunci Jawaban Benar ({correctLetter}):{' '}
                          </span>
                          <span className="font-jp">{ev.explanation}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
