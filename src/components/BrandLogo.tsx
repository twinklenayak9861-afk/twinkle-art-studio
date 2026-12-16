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

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <img
        src={resolvedLogoUrl}
        alt={businessName}
        referrerPolicy="no-referrer"
        className={
          variant === 'seal'
            ? 'h-24 w-24 sm:h-28 sm:w-28 rounded-full object-contain shrink-0 drop-shadow-sm'
            : variant === 'monogram'
              ? 'h-16 w-16 rounded-full object-contain shrink-0'
              : 'h-10 w-10 sm:h-11 sm:w-11 rounded-full object-contain shrink-0'
        }
      />
      {variant !== 'monogram' && (
        <div className="leading-tight">
          <span
            className={`font-display block font-bold tracking-wide whitespace-nowrap ${
              variant === 'seal' ? 'text-xl' : 'text-lg sm:text-xl'
            }`}
            style={{ color: textColor }}
          >
            {businessName}
          </span>
          {variant === 'seal' && (
            <span className="block text-xs italic mt-0.5" style={{ color: subTextColor }}>
              {tagline}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
