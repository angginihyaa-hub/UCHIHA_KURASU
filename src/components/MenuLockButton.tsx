import React from 'react';
import { Lock, Unlock } from 'lucide-react';

interface MenuLockButtonProps {
  isHost?: boolean;
  locked: boolean;
  busy?: boolean;
  onToggle: () => void;
  lockedLabel?: string;
  unlockedLabel?: string;
}

export const MenuLockButton: React.FC<MenuLockButtonProps> = ({
  isHost,
  locked,
  busy,
  onToggle,
  lockedLabel = 'Terkunci',
  unlockedLabel = 'Terbuka',
}) => {
  if (!isHost) return null;

  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={locked ? `Buka kunci (${lockedLabel})` : `Kunci (${unlockedLabel})`}
      title={locked ? 'Klik untuk membuka akses siswa' : 'Klik untuk mengunci akses siswa'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!busy) onToggle();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (!busy) onToggle();
        }
      }}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition select-none ${
        busy ? 'opacity-60 cursor-wait' : 'cursor-pointer'
      } ${
        locked
          ? 'bg-amber-50 dark:bg-amber-500/20 border-amber-300 dark:border-amber-400/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
          : 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-400/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
      }`}
    >
      {locked ? (
        <Lock className="w-3 h-3 shrink-0" />
      ) : (
        <Unlock className="w-3 h-3 shrink-0" />
      )}
      <span>{locked ? lockedLabel : unlockedLabel}</span>
    </span>
  );
};
