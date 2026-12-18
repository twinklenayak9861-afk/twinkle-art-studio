import React from 'react';

interface BrandLogoProps {
  variant?: 'header' | 'seal' | 'monogram';
  tone?: 'light' | 'dark';
  customLogoUrl?: string;
  businessName?: string;
  tagline?: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'header',
  tone = 'light',
  customLogoUrl,
  businessName = 'TWINKLE ART STUDIO',
  tagline = 'Create • Decorate • Treasure Forever',
  className = '',
}) => {
  const textColor = tone === 'dark' ? '#F7F2E8' : '#14532D';
  const subTextColor = tone === 'dark' ? '#E6C67C' : '#166534';
  const resolvedLogoUrl = customLogoUrl || '/assets/twinkle-logo.png';
  const logoBadgeClass =
    tone === 'dark'
      ? 'bg-[#F7F2E8] p-0.5 ring-2 ring-[#B99A54]/80 shadow-sm'
      : '';

  if (variant === 'seal') {
    return (
      <div className={`flex flex-col items-start gap-2.5 ${className}`}>
        <img
          src={resolvedLogoUrl}
          alt={businessName}
          referrerPolicy="no-referrer"
          className={`h-20 w-20 sm:h-24 sm:w-24 rounded-full object-contain shrink-0 drop-shadow-sm ${logoBadgeClass}`}
        />
        <div className="leading-snug min-w-0">
          <span
            className="font-display block font-bold tracking-wide text-xl sm:text-2xl"
            style={{ color: textColor }}
          >
            {businessName}
          </span>
          <span className="block text-xs italic font-medium mt-0.5" style={{ color: subTextColor }}>
            {tagline}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 sm:gap-3 min-w-0 ${className}`}>
      <img
        src={resolvedLogoUrl}
        alt={businessName}
        referrerPolicy="no-referrer"
        className={`${
          variant === 'monogram'
            ? 'h-16 w-16 rounded-full object-contain shrink-0'
            : 'h-10 w-10 sm:h-11 sm:w-11 xl:h-12 xl:w-12 rounded-full object-contain shrink-0'
        } ${logoBadgeClass}`}
      />
      {variant !== 'monogram' && (
        <div className="leading-tight min-w-0">
          <span
            className="font-display block font-bold tracking-wide text-lg sm:text-xl xl:text-2xl leading-none whitespace-nowrap"
            style={{ color: textColor }}
          >
            {businessName}
          </span>
          <span
            className="block text-[10px] sm:text-[11px] italic font-semibold tracking-wide mt-0.5 truncate"
            style={{ color: subTextColor }}
          >
            {tagline}
          </span>
        </div>
      )}
    </div>
  );
};
