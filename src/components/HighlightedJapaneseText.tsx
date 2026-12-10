import React from 'react';

interface HighlightedJapaneseTextProps {
  text: string;
  highlightTargets?: string[];
  darkSurface?: boolean;
  className?: string;
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderInlineRedMarkers(
  segment: string,
  highlightClass: string,
  keyPrefix: string,
): React.ReactNode[] {
  const parts = segment.split(/(\[\[[^\]]+\]\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('[[') && part.endsWith(']]') && part.length > 4) {
      return (
        <span key={`${keyPrefix}-inline-${idx}`} className={highlightClass}>
          {part.slice(2, -2)}
        </span>
      );
    }
    return <React.Fragment key={`${keyPrefix}-txt-${idx}`}>{part}</React.Fragment>;
  });
}

export const HighlightedJapaneseText: React.FC<HighlightedJapaneseTextProps> = ({
  text,
  highlightTargets,
  darkSurface = false,
  className = '',
}) => {
  const highlightClass = darkSurface
    ? 'text-red-400 font-bold underline decoration-red-400/70 underline-offset-4'
    : 'text-[#DC2626] font-bold underline decoration-[#DC2626]/65 underline-offset-4';

  const cleanTargets = (highlightTargets || [])
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .sort((a, b) => b.length - a.length);

  if (cleanTargets.length === 0) {
    return <span className={className}>{renderInlineRedMarkers(text, highlightClass, 'root')}</span>;
  }

  const pattern = new RegExp(`(${cleanTargets.map(escapeRegex).join('|')})`, 'g');
  const pieces = text.split(pattern);

  return (
    <span className={className}>
      {pieces.map((piece, idx) => {
        if (cleanTargets.includes(piece)) {
          return (
            <span key={`hl-${idx}`} className={highlightClass}>
              {piece}
            </span>
          );
        }
        return (
          <React.Fragment key={`seg-${idx}`}>
            {renderInlineRedMarkers(piece, highlightClass, `seg-${idx}`)}
          </React.Fragment>
        );
      })}
    </span>
  );
};
