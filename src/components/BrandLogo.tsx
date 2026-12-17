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
  const textColor = tone === 'dark' ? '#F7F2E8' : '#214B38';
  const subTextColor = tone === 'dark' ? '#E9E0D0' : '#743638';
  const resolvedLogoUrl = customLogoUrl || '/assets/twinkle-logo.png';

  if (variant === 'seal') {
    return (
      <div className={`flex flex-col items-start gap-2.5 ${className}`}>
        <img
          src={resolvedLogoUrl}
          alt={businessName}
          referrerPolicy="no-referrer"
          className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-contain shrink-0 drop-shadow-sm"
        />
        <div className="leading-snug min-w-0">
          <span
            className="font-display block font-bold tracking-wide text-lg sm:text-xl"
            style={{ color: textColor }}
          >
            {businessName}
          </span>
          <span className="block text-xs italic mt-0.5" style={{ color: subTextColor }}>
            {tagline}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 sm:gap-2.5 min-w-0 ${className}`}>
      <img
        src={resolvedLogoUrl}
        alt={businessName}
        referrerPolicy="no-referrer"
        className={
          variant === 'monogram'
            ? 'h-16 w-16 rounded-full object-contain shrink-0'
            : 'h-8 w-8 sm:h-9 sm:w-9 xl:h-10 xl:w-10 rounded-full object-contain shrink-0'
        }
      />
      {variant !== 'monogram' && (
        <div className="leading-tight min-w-0">
          <span
            className="font-display block font-bold tracking-wide text-sm sm:text-base xl:text-lg whitespace-nowrap"
            style={{ color: textColor }}
          >
            {businessName}
          </span>
        </div>
      )}
    </div>
  );
};
