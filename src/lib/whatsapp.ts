import { SECTION_LABELS, type ExamAttempt } from '../types/jft';

export const TARGET_WHATSAPP_NUMBER = '6281287386016';

export function formatDurationIndo(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins} menit ${secs} detik`;
}

export function formatDateTimeIndo(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function buildWhatsappSummaryText(attempt: ExamAttempt): string {
  const statusLabel = attempt.passed ? 'LULUS' : 'TIDAK LULUS';

  const sectionLines = attempt.sectionBreakdown
    .filter((s) => s.total > 0)
    .map(
      (s) =>
        `- ${SECTION_LABELS[s.section].short} (${SECTION_LABELS[s.section].jp}): ${s.earnedPoints}/${s.maxPoints} poin`,
    )
    .join('\n');

  return [
    '*LAPORAN HASIL UJIAN — TO UCHIHA*',
    '',
    `Nama Siswa: ${attempt.fullName}`,
    `Username: ${attempt.username}`,
    `Paket Ujian: ${attempt.stepTitle}`,
    `Skor Akhir: *${attempt.score} / ${attempt.maxScore}*`,
    `Status Kelulusan: *${statusLabel}*`,
    `Waktu Mulai Pengerjaan: ${formatDateTimeIndo(attempt.startedAt)}`,
    `Durasi Pengerjaan: ${formatDurationIndo(attempt.durationSecondsUsed)}${attempt.autoSubmitted ? ' (Auto-submit batas waktu)' : ''}`,
    '',
    '*Ringkasan Per Bagian:*',
    sectionLines,
  ].join('\n');
}

export function buildWhatsappUrl(attempt: ExamAttempt): string {
  const text = buildWhatsappSummaryText(attempt);
  return `https://wa.me/${TARGET_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function triggerWhatsappAutoSend(attempt: ExamAttempt): boolean {
  try {
    const url = buildWhatsappUrl(attempt);
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}
