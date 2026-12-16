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
  const primaryStroke = tone === 'dark' ? '#F7F2E8' : '#23346D';
  const textColor = tone === 'dark' ? '#F7F2E8' : '#214B38';
  const subTextColor = tone === 'dark' ? '#E9E0D0' : '#743638';
  const goldColor = '#D4A843';

  if (customLogoUrl) {
    return (
      <div className={`inline-flex items-center gap-3 ${className}`}>
        <img
          src={customLogoUrl}
          alt={businessName}
          referrerPolicy="no-referrer"
          className={
            variant === 'seal'
              ? 'h-20 w-20 rounded-full object-cover border border-[#B99A54]/60'
              : 'h-10 w-10 rounded-full object-cover border border-[#B99A54]/50'
          }
        />
        {variant !== 'monogram' && (
          <div className="leading-tight">
            <span
              className="font-display block text-lg font-bold tracking-wide"
              style={{ color: textColor }}
            >
              {businessName}
            </span>
            {variant === 'seal' && (
              <span className="block text-xs italic" style={{ color: subTextColor }}>
                {tagline}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  const MonogramSvg = ({ sizeClass = 'h-10 w-10' }: { sizeClass?: string }) => (
    <svg
      viewBox="0 0 120 110"
      className={sizeClass}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Top horizontal T bar spanning across T and A */}
      <line
        x1="14"
        y1="26"
        x2="92"
        y2="26"
        stroke={primaryStroke}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      {/* Vertical T stem */}
      <line
        x1="34"
        y1="26"
        x2="34"
        y2="92"
        stroke={primaryStroke}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      {/* Left leg of A */}
      <line
        x1="64"
        y1="26"
        x2="46"
        y2="92"
        stroke={primaryStroke}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      {/* Right leg of A */}
      <line
        x1="64"
        y1="26"
        x2="84"
        y2="92"
        stroke={primaryStroke}
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      {/* Golden S nestled inside A */}
      <path
        d="M72 56C72 51 67.5 48 63.5 48C59 48 56 51.5 56 55.5C56 60 60.5 62 64.5 64C69 66.2 72.5 68.5 72.5 73.5C72.5 78.5 68.5 82 63.5 82C58.5 82 55 78.5 54.5 74"
        stroke={goldColor}
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Golden 4-point sparkle star above right */}
      <path
        d="M101 8L103.4 14.6L110 17L103.4 19.4L101 26L98.6 19.4L92 17L98.6 14.6L101 8Z"
        fill={goldColor}
      />
    </svg>
  );

  if (variant === 'monogram') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <MonogramSvg sizeClass="h-11 w-12" />
      </div>
    );
  }

  if (variant === 'seal') {
    return (
      <div className={`inline-flex flex-col items-center text-center ${className}`}>
        <svg
          viewBox="0 0 220 220"
          className="h-32 w-32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={`${businessName} Seal`}
        >
          <defs>
            <path id="topArc" d="M 35,110 A 75,75 0 1,1 185,110" />
            <path id="bottomArc" d="M 30,118 A 82,82 0 0,0 190,118" />
          </defs>
          <circle
            cx="110"
            cy="110"
            r="105"
            fill={tone === 'dark' ? '#1A3B2C' : '#F7F2E8'}
            stroke={primaryStroke}
            strokeWidth="2.5"
          />
          <circle cx="110" cy="110" r="97" stroke={goldColor} strokeWidth="2.2" />
          <circle cx="110" cy="110" r="64" stroke={primaryStroke} strokeWidth="1.4" />
          <circle cx="29" cy="110" r="3" fill={goldColor} />
          <circle cx="191" cy="110" r="3" fill={goldColor} />

          <text
            fill={primaryStroke}
            fontSize="16"
            fontWeight="600"
            letterSpacing="2.4"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            <textPath href="#topArc" startOffset="50%" textAnchor="middle">
              Twinkle art studio
            </textPath>
          </text>

          <text
            fill={primaryStroke}
            fontSize="11"
            fontWeight="500"
            letterSpacing="1.2"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            <textPath href="#bottomArc" startOffset="50%" textAnchor="middle">
              create · decorate · treasure forever
            </textPath>
          </text>

          {/* Centered TA + S Monogram + Sparkle */}
          <g transform="translate(65, 62) scale(0.76)">
            <line x1="14" y1="26" x2="92" y2="26" stroke={primaryStroke} strokeWidth="7" strokeLinecap="round" />
            <line x1="34" y1="26" x2="34" y2="92" stroke={primaryStroke} strokeWidth="7" strokeLinecap="round" />
            <line x1="64" y1="26" x2="46" y2="92" stroke={primaryStroke} strokeWidth="7" strokeLinecap="round" />
            <line x1="64" y1="26" x2="84" y2="92" stroke={primaryStroke} strokeWidth="7" strokeLinecap="round" />
            <path
              d="M72 56C72 51 67.5 48 63.5 48C59 48 56 51.5 56 55.5C56 60 60.5 62 64.5 64C69 66.2 72.5 68.5 72.5 73.5C72.5 78.5 68.5 82 63.5 82C58.5 82 55 78.5 54.5 74"
              stroke={goldColor}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d="M101 8L103.4 14.6L110 17L103.4 19.4L101 26L98.6 19.4L92 17L98.6 14.6L101 8Z"
              fill={goldColor}
            />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-full border ${
          tone === 'dark'
            ? 'bg-[#1A3B2C] border-[#B99A54]/60'
            : 'bg-[#F7F2E8] border-[#B99A54]/70'
        }`}
      >
        <MonogramSvg sizeClass="h-8 w-8" />
      </div>
      <span
        className="font-display text-lg sm:text-xl font-bold tracking-wide whitespace-nowrap shrink-0"
        style={{ color: textColor }}
      >
        {businessName}
      </span>
    </div>
  );
};
