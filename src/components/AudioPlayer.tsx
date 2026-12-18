import React, { useEffect, useRef, useState } from 'react';
import { FileText, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';

interface AudioPlayerProps {
  audioUrl: string;
  audioScriptJp?: string;
  playCount: number;
  maxPlays?: number;
  onPlayIncrement: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function playJftChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.36);
    });
  } catch {
    // Ignore audio context restriction if unsupported
  }
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  audioUrl,
  audioScriptJp,
  playCount,
  maxPlays,
  onPlayIncrement,
}) => {
  const isDemoTts = audioUrl === 'tts-demo';
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const demoTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(isDemoTts ? 10 : 0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [showDemoScript, setShowDemoScript] = useState(false);
  const hasCountedCurrentPlayRef = useRef(false);

  const reachedLimit = typeof maxPlays === 'number' && maxPlays > 0 && playCount >= maxPlays;

  // Reset when question changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(isDemoTts ? 10 : 0);
    setAudioError(null);
    setShowDemoScript(false);
    hasCountedCurrentPlayRef.current = false;

    if (demoTimerRef.current) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore on mobile Safari if media not yet seekable
      }
    }

    return () => {
      if (demoTimerRef.current) {
        window.clearInterval(demoTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [audioUrl, audioScriptJp, isDemoTts]);

  const startDemoPlayback = () => {
    if (reachedLimit && !isPlaying) return;
    if (isPlaying) {
      if (demoTimerRef.current) {
        window.clearInterval(demoTimerRef.current);
        demoTimerRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      return;
    }

    if (!hasCountedCurrentPlayRef.current) {
      onPlayIncrement();
      hasCountedCurrentPlayRef.current = true;
    }

    playJftChime();
    setIsPlaying(true);
    setCurrentTime(0);

    const estSeconds = Math.max(6, Math.min(45, Math.ceil((audioScriptJp?.length || 40) / 6)));
    setDuration(estSeconds);

    if ('speechSynthesis' in window && audioScriptJp) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(audioScriptJp.replace(/[「」『』]/g, ' '));
      utterance.lang = 'ja-JP';
      utterance.rate = 0.92;
      const voices = window.speechSynthesis.getVoices();
      const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
      if (jaVoice) utterance.voice = jaVoice;
      utterance.onend = () => {
        if (demoTimerRef.current) {
          window.clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
        }
        setIsPlaying(false);
        setCurrentTime(0);
        hasCountedCurrentPlayRef.current = false;
      };
      window.speechSynthesis.speak(utterance);
    }

    const startedAt = Date.now();
    demoTimerRef.current = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      if (elapsed >= estSeconds) {
        if (demoTimerRef.current) {
          window.clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
        }
        setIsPlaying(false);
        setCurrentTime(0);
        hasCountedCurrentPlayRef.current = false;
      } else {
        setCurrentTime(elapsed);
      }
    }, 200);
  };

  const toggleRealAudio = async () => {
    const el = audioRef.current;
    if (!el) return;

    if (!el.paused && isPlaying) {
      el.pause();
      setIsPlaying(false);
      return;
    }

    if (reachedLimit && (el.currentTime === 0 || el.ended)) return;

    setAudioError(null);
    const shouldCountPlay = (el.currentTime < 0.25 || el.ended) && !hasCountedCurrentPlayRef.current;
    try {
      if (el.ended) {
        el.currentTime = 0;
      }
      await el.play();
      setIsPlaying(true);
      if (shouldCountPlay) {
        hasCountedCurrentPlayRef.current = true;
        onPlayIncrement();
      }
    } catch {
      setAudioError('Audio tidak dapat diputar otomatis. Ketuk tombol Putar sekali lagi.');
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    if (!isDemoTts && audioRef.current) {
      audioRef.current.currentTime = nextTime;
    }
  };

  const handleReplayReset = () => {
    if (reachedLimit) return;
    hasCountedCurrentPlayRef.current = false;
    if (!isDemoTts && audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
    } else {
      setCurrentTime(0);
    }
  };

  const syncDurationFromElement = (el: HTMLAudioElement) => {
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
  };

  return (
    <div className="rounded-[18px] bg-[#FAFAF9] dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/12 p-4 space-y-3 transition-colors">
      {!isDemoTts && (
        <audio
          key={audioUrl}
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          playsInline
          onLoadedMetadata={(e) => syncDurationFromElement(e.currentTarget)}
          onDurationChange={(e) => syncDurationFromElement(e.currentTarget)}
          onCanPlay={(e) => syncDurationFromElement(e.currentTarget)}
          onPlay={() => setIsPlaying(true)}
          onPause={(e) => {
            if (!e.currentTarget.ended) setIsPlaying(false);
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime);
          }}
          onEnded={() => {
            setIsPlaying(false);
            hasCountedCurrentPlayRef.current = false;
          }}
          onError={() => {
            setAudioError('Gagal memuat file audio. Pastikan koneksi stabil.');
            setIsPlaying(false);
          }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 font-bold text-[#1E2238] dark:text-white">
          <span className="w-6 h-6 rounded-lg bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300 inline-flex items-center justify-center">
            <Volume2 className="w-3.5 h-3.5" />
          </span>
          {isDemoTts ? 'Chōkai Audio · Suara Jepang' : 'Chōkai Audio · JFT-Basic A2'}
        </span>
        <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 font-mono-tabular font-semibold text-[#64748B] dark:text-zinc-300">
          {typeof maxPlays === 'number' && maxPlays > 0
            ? `Diputar ${playCount}/${maxPlays}x`
            : `Diputar ${playCount}x`}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={reachedLimit && !isPlaying}
          onClick={isDemoTts ? startDemoPlayback : toggleRealAudio}
          aria-label={isPlaying ? 'Jeda audio' : 'Putar audio'}
          className="w-11 h-11 rounded-full bg-[#1E2238] dark:bg-[#6366F1] hover:bg-[#2B3150] dark:hover:bg-indigo-500 disabled:bg-[#CBD5E1] dark:disabled:bg-zinc-700 text-white flex items-center justify-center shrink-0 shadow-xs transition-all active:scale-95"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <div className="flex-1 space-y-1.5 min-w-0">
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            disabled={isDemoTts}
            onChange={handleSeek}
            aria-label="Progres audio soal"
            className="w-full h-1.5 accent-[#6366F1] cursor-pointer disabled:cursor-default"
          />
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {!isDemoTts && !reachedLimit && (
          <button
            type="button"
            title="Ulang dari awal"
            aria-label="Ulang audio dari awal"
            onClick={handleReplayReset}
            className="w-10 h-10 rounded-xl border border-[#E5E5E2] dark:border-white/12 bg-white dark:bg-[#131722] hover:bg-[#F5F5F4] dark:hover:bg-white/10 text-[#1E2238] dark:text-zinc-200 flex items-center justify-center shrink-0 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>

      {audioError && <p className="text-xs text-[#FF4F38] dark:text-red-400 font-semibold">{audioError}</p>}

      {isDemoTts && audioScriptJp && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowDemoScript((v) => !v)}
            className="text-xs font-semibold text-[#64748B] dark:text-zinc-300 hover:text-[#1E2238] dark:hover:text-white inline-flex items-center gap-1.5 py-1"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              {showDemoScript
                ? 'Sembunyikan Teks Audio Demo'
                : 'Bantuan Perangkat Tanpa Suara Jepang (Lihat Teks Demo)'}
            </span>
          </button>
          {showDemoScript && (
            <div className="mt-2 p-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-zinc-200 font-jp whitespace-pre-line leading-relaxed">
              {audioScriptJp}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
