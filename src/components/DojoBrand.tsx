import React from 'react';

interface DojoLogoMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  subtitle?: string;
}

/**
 * Custom geometric crimson crest for TO UCHIHA (Uchiha fan + Torii balance).
 */
export const DojoLogoCrest: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="uchiha-crest-bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#EF4444" />
        <stop offset="55%" stopColor="#B91C1C" />
        <stop offset="100%" stopColor="#7F1D1D" />
      </linearGradient>
      <linearGradient id="uchiha-crest-ring" x1="8" y1="6" x2="32" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCA5A5" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="36" height="36" rx="11" fill="url(#uchiha-crest-bg)" />
    <rect x="2.75" y="2.75" width="34.5" height="34.5" rx="10.25" stroke="url(#uchiha-crest-ring)" strokeWidth="1.2" />
    {/* Minimal Uchiha Uchiwa fan + Torii bar motif */}
    <circle cx="20" cy="16.5" r="8.5" fill="#FFF1F2" fillOpacity="0.96" />
    <path d="M11.6 17.5C14.2 19.6 25.8 19.6 28.4 17.5V19.6C25.8 23 14.2 23 11.6 19.6V17.5Z" fill="#991B1B" />
    <rect x="18.2" y="22.5" width="3.6" height="9.2" rx="1.6" fill="#FFF1F2" fillOpacity="0.95" />
    <circle cx="20" cy="14.2" r="2.1" fill="#B91C1C" />
  </svg>
);

export const DojoBrandLockup: React.FC<DojoLogoMarkProps> = ({
  size = 'md',
  showTagline = true,
  subtitle = 'JFT-Basic CBT Dojo',
}) => {
  const crestCls =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const titleCls =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-3 shrink-0">
      <DojoLogoCrest className={`${crestCls} shadow-[0_6px_20px_-4px_rgba(220,38,38,0.55)]`} />
      <div className="leading-none">
        <div className="flex items-center gap-2">
          <span className={`${titleCls} font-extrabold tracking-tight text-white whitespace-nowrap`}>
            TO UCHIHA
          </span>
          <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-red-500/15 border border-red-400/25 text-[10px] font-bold tracking-wider uppercase text-red-300">
            道場
          </span>
        </div>
        {showTagline && (
          <p className="text-[11px] font-medium text-zinc-400 mt-0.5 whitespace-nowrap">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
