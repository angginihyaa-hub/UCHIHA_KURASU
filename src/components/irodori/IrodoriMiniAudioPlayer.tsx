import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, Music, Pause, Play } from 'lucide-react';
import type { IrodoriL01Track } from '../../data/irodoriA1L01';

const MINI_AUDIO_ACTIVE_EVENT = 'irodori-mini-audio-active';

function formatAudioClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface IrodoriMiniAudioPlayerProps {
  track: IrodoriL01Track;
  badgeLabel?: string;
  compact?: boolean;
}

/**
 * Mini Audio Player untuk file `.mp3` asli Irodori (tanpa auto-play, tanpa TTS,
 * dengan fallback auto-detect kandidat path anti-404).
 */
export const IrodoriMiniAudioPlayer: React.FC<IrodoriMiniAudioPlayerProps> = ({
  track,
  badgeLabel,
  compact = false,
}) => {
  const instanceId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wantPlayAfterFallbackRef = useRef(false);

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [missingError, setMissingError] = useState(false);

  const activeUrl = track.candidateUrls[candidateIdx] || track.audioUrl;

  useEffect(() => {
    setCandidateIdx(0);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setMissingError(false);
    wantPlayAfterFallbackRef.current = false;
  }, [track.code]);

  // Pause this player automatically when another mini player starts
  useEffect(() => {
    const handleOtherPlay = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string }>).detail;
      if (detail && detail.id !== instanceId && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };
    window.addEventListener(MINI_AUDIO_ACTIVE_EVENT, handleOtherPlay);
    return () => {
      window.removeEventListener(MINI_AUDIO_ACTIVE_EVENT, handleOtherPlay);
    };
  }, [instanceId]);

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el || missingError) return;

    if (!el.paused) {
      el.pause();
      setIsPlaying(false);
      return;
    }

    window.dispatchEvent(
      new CustomEvent(MINI_AUDIO_ACTIVE_EVENT, { detail: { id: instanceId } }),
    );
    wantPlayAfterFallbackRef.current = true;
    el.play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        setIsPlaying(false);
      });
  };

  const handleAudioError = () => {
    if (candidateIdx + 1 < track.candidateUrls.length) {
      const nextIdx = candidateIdx + 1;
      setCandidateIdx(nextIdx);
      if (wantPlayAfterFallbackRef.current) {
        window.setTimeout(() => {
          const el = audioRef.current;
          if (!el) return;
          el.load();
          el.play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        }, 30);
      }
      return;
    }
    wantPlayAfterFallbackRef.current = false;
    setIsPlaying(false);
    setMissingError(true);
  };

  const kindBadgeStyle =
    track.kind === 'kiku'
      ? 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#4F46E5] dark:text-indigo-200 border-[#C7D2FE] dark:border-[#6366F1]/30'
      : track.kind === 'hanasu'
        ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#047857] dark:text-emerald-200 border-[#A7F3D0] dark:border-emerald-400/30'
        : 'bg-[#FFF1F5] dark:bg-pink-500/20 text-[#BE185D] dark:text-pink-200 border-[#FBCFE8] dark:border-pink-400/30';

  const kindText =
    track.kind === 'kiku' ? 'きく' : track.kind === 'hanasu' ? 'はなす' : 'ひらがな';

  return (
    <div
      className={`rounded-2xl border transition-colors ${
        isPlaying
          ? 'bg-[#FFF8F6] dark:bg-[#FF4F38]/10 border-[#FF4F38]/55'
          : 'bg-white dark:bg-[#131722] border-[#E5E7EB] dark:border-white/12'
      } ${compact ? 'p-3' : 'p-3.5 sm:p-4'}`}
    >
      {/* Hidden native audio element — preload="none" & NEVER autoPlay */}
      <audio
        ref={audioRef}
        src={activeUrl}
        preload="none"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
          wantPlayAfterFallbackRef.current = false;
        }}
        onError={handleAudioError}
      />

      <div className="flex items-start gap-3">
        <button
          type="button"
          disabled={missingError}
          onClick={handleTogglePlay}
          aria-label={isPlaying ? `Jeda audio ${track.code}` : `Putar audio ${track.code}`}
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
            missingError
              ? 'bg-[#F6F7F9] dark:bg-white/5 text-[#94A3B8] cursor-not-allowed'
              : isPlaying
                ? 'bg-[#FF4F38] text-white shadow-sm'
                : 'bg-[#1E2238] dark:bg-[#6366F1] text-white hover:opacity-90'
          }`}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-[#1E2238] dark:bg-white/15 text-white text-[11px] font-extrabold font-mono-tabular">
                {track.code}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-bold font-jp ${kindBadgeStyle}`}
              >
                {kindText}
              </span>
              {badgeLabel && (
                <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FDE68A] dark:border-amber-400/30 text-[#B45309] dark:text-amber-200 text-[10px] font-bold">
                  {badgeLabel}
                </span>
              )}
            </div>

            <span className="text-[11px] font-mono-tabular font-semibold text-[#64748B] dark:text-zinc-400">
              {formatAudioClock(currentTime)} / {duration > 0 ? formatAudioClock(duration) : '--:--'}
            </span>
          </div>

          <div className="font-jp text-xs sm:text-sm font-bold text-[#1E2238] dark:text-white leading-snug">
            {track.label}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.1}
              value={duration > 0 ? Math.min(currentTime, duration) : 0}
              disabled={duration <= 0 || missingError}
              aria-label={`Posisi waktu audio ${track.code}`}
              onChange={(e) => {
                const val = Number(e.target.value);
                setCurrentTime(val);
                if (audioRef.current && duration > 0) {
                  audioRef.current.currentTime = val;
                }
              }}
              className="w-full h-1.5 accent-[#FF4F38] cursor-pointer disabled:opacity-40"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
            <span className="text-[#64748B] dark:text-zinc-400 inline-flex items-center gap-1 truncate">
              <Music className="w-3 h-3 shrink-0" />
              <span className="truncate">{track.fileName}</span>
            </span>
            {missingError && (
              <span className="text-[#DC2626] dark:text-red-300 font-semibold inline-flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                <span>File audio tidak ditemukan (404)</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
