import { SECTION_LABELS, type ExamAttempt } from '../types/jft';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Render high-resolution digital graduation card / certificate onto an offscreen canvas.
 */
export async function renderCertificateBlob(attempt: ExamAttempt): Promise<Blob> {
  const width = 1200;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak didukung pada perangkat ini.');
  }

  const isGold = attempt.score >= 235;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#111216');
  bg.addColorStop(0.55, '#19161B');
  bg.addColorStop(1, '#121318');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative glow
  const glow = ctx.createRadialGradient(600, 180, 40, 600, 180, 540);
  glow.addColorStop(0, isGold ? 'rgba(245, 158, 11, 0.18)' : 'rgba(185, 28, 28, 0.20)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer & inner frames
  ctx.strokeStyle = isGold ? '#F59E0B' : '#DC2626';
  ctx.lineWidth = 4;
  drawRoundRect(ctx, 28, 28, width - 56, height - 56, 24);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  drawRoundRect(ctx, 42, 42, width - 84, height - 84, 18);
  ctx.stroke();

  // Header Badge
  ctx.fillStyle = isGold ? 'rgba(245, 158, 11, 0.18)' : 'rgba(185, 28, 28, 0.25)';
  drawRoundRect(ctx, 410, 72, 380, 44, 22);
  ctx.fill();
  ctx.strokeStyle = isGold ? 'rgba(251, 191, 36, 0.55)' : 'rgba(248, 113, 113, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = isGold ? '#FCD34D' : '#FCA5A5';
  ctx.font = 'bold 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    isGold ? 'PREDIKAT EMAS · SIAP JFT-BASIC' : 'KARTU KELULUSAN SIMULASI JFT-BASIC',
    width / 2,
    100,
  );

  // Brand + Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SERTIFIKAT KELULUSAN', width / 2, 175);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('TO UCHIHA KURASU · Simulasi Berbasis CBT Standar JFT-Basic', width / 2, 212);

  // Student Name
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Diberikan kepada peserta:', width / 2, 275);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 46px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(attempt.fullName.toUpperCase(), width / 2, 332);

  ctx.fillStyle = isGold ? '#FBBF24' : '#F87171';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`@${attempt.username} · ${attempt.stepTitle}`, width / 2, 372);

  // Score Box
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  drawRoundRect(ctx, 210, 405, 780, 110, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = isGold ? '#FBBF24' : '#34D399';
  ctx.font = '800 50px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${attempt.score} / ${attempt.maxScore}`, 260, 474);

  ctx.fillStyle = '#D4D4D8';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `Jawaban Benar: ${attempt.correctCount} dari ${attempt.totalQuestions} Soal`,
    550,
    452,
  );
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
  const mins = Math.max(1, Math.round(attempt.durationSecondsUsed / 60));
  ctx.fillText(`Waktu Pengerjaan: ${mins} Menit · Syarat Lulus ≥ ${attempt.passingScore}`, 550, 486);

  // 4 Section breakdown chips
  const cardWidth = 185;
  const gap = 14;
  const startX = (width - (cardWidth * 4 + gap * 3)) / 2;
  const breakdown = attempt.sectionBreakdown || [];
  breakdown.slice(0, 4).forEach((sec, idx) => {
    const cx = startX + idx * (cardWidth + gap);
    const cy = 540;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    drawRoundRect(ctx, cx, cy, cardWidth, 82, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const meta = SECTION_LABELS[sec.section];
    const pct = sec.total > 0 ? Math.round((sec.correct / sec.total) * 100) : 0;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(meta ? meta.short : sec.section, cx + cardWidth / 2, cy + 28);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`${sec.correct}/${sec.total} (${pct}%)`, cx + cardWidth / 2, cy + 60);
  });

  // Footer + Hanko Seal (Anggi Sensei)
  const dateStr = new Date(attempt.submittedAt).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#D4D4D8';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Tanggal Lulus: ${dateStr}`, 84, 688);
  ctx.fillStyle = '#71717A';
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.fillText(`ID Sertifikat: UCH-${attempt.id.slice(0, 8).toUpperCase()}`, 84, 718);

  // Red Hanko / Seal Stamp
  ctx.save();
  ctx.translate(970, 690);
  ctx.rotate(-0.08);
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(220, 38, 38, 0.14)';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#EF4444';
  ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ANGGI', 0, -10);
  ctx.fillText('SENSEI', 0, 8);
  ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('UCHIHA DOJO', 0, 26);
  ctx.restore();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Anggi Sensei', 1105, 692);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Pengajar & Pembimbing JFT-Basic', 1105, 718);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal membuat gambar sertifikat.'));
    }, 'image/png');
  });
}

export async function downloadCertificatePng(attempt: ExamAttempt): Promise<void> {
  const blob = await renderCertificateBlob(attempt);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = attempt.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.href = url;
  link.download = `sertifikat-step${attempt.stepNumber}-${safeName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareCertificateCard(attempt: ExamAttempt): Promise<'shared' | 'downloaded'> {
  const blob = await renderCertificateBlob(attempt);
  const safeName = attempt.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const fileName = `sertifikat-step${attempt.stepNumber}-${safeName}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      title: `Sertifikat Kelulusan Step ${attempt.stepNumber} — TO UCHIHA`,
      text: `Alhamdulillah ${attempt.fullName} lulus ${attempt.stepTitle} dengan skor ${attempt.score}/${attempt.maxScore}!`,
      files: [file],
    });
    return 'shared';
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
