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
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    <div className="rounded-xl bg-[#F4F5F7] border border-zinc-200 p-4 space-y-3">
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

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
        <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800">
          <Volume2 className="w-4 h-4 text-[#B91C1C]" />
          {isDemoTts ? 'Audio Chōkai (Suara Jepang Otomatis)' : 'Audio Chōkai (File Audio Asli)'}
        </span>
        <span className="font-mono-tabular font-medium text-zinc-600">
          {typeof maxPlays === 'number' && maxPlays > 0
            ? `Diputar ${playCount} / ${maxPlays} kali`
            : `Diputar ${playCount} kali`}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={reachedLimit && !isPlaying}
          onClick={isDemoTts ? startDemoPlayback : toggleRealAudio}
          className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:bg-zinc-400 text-white font-semibold text-xs flex items-center justify-center gap-2 shrink-0 transition-colors"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{isPlaying ? 'Jeda' : reachedLimit ? 'Batas Putar' : 'Putar'}</span>
        </button>

        <div className="flex-1 space-y-1">
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            disabled={isDemoTts}
            onChange={handleSeek}
            aria-label="Progres audio soal"
            className="w-full accent-[#B91C1C] cursor-pointer disabled:cursor-default"
          />
          <div className="flex justify-between text-[11px] font-mono-tabular text-zinc-500">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {!isDemoTts && !reachedLimit && (
          <button
            type="button"
            title="Ulang dari awal"
            onClick={handleReplayReset}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
      </div>

      {audioError && <p className="text-xs text-red-700 font-medium">{audioError}</p>}

      {isDemoTts && audioScriptJp && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowDemoScript((v) => !v)}
            className="text-xs font-semibold text-zinc-600 hover:text-zinc-900 inline-flex items-center gap-1.5 py-1"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              {showDemoScript
                ? 'Sembunyikan Teks Audio Demo'
                : 'Bantuan Perangkat Tanpa Suara Jepang (Lihat Teks Demo)'}
            </span>
          </button>
          {showDemoScript && (
            <div className="mt-2 p-3 rounded-lg bg-white border border-zinc-200 text-xs text-zinc-800 font-jp whitespace-pre-line leading-relaxed">
              {audioScriptJp}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
