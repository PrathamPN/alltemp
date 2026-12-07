import React, { useState } from 'react';

interface HeritageImageProps {
  src: string | null | undefined;
  alt: string;
  title?: string;
  subtitle?: string;
  className?: string;
  aspectClassName?: string;
}

export function HeritageImage({
  src,
  alt,
  title,
  subtitle,
  className = '',
  aspectClassName = 'aspect-[4/3]',
}: HeritageImageProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  if (!showImage) {
    return (
      <div
        className={`relative overflow-hidden bg-[#EFE7DA] border border-[#E2D9CB] flex flex-col items-center justify-center p-6 text-center ${aspectClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          className="w-10 h-10 text-[#9A6B2F]/70 mb-3 shrink-0"
          viewBox="0 0 48 48"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M24 6L8 18H40L24 6Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 18V36M20 18V36M28 18V36M36 18V36"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path d="M6 36H42M10 41H38" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
        <p className="font-serif text-lg font-semibold text-[#1E1815] leading-snug max-w-[22ch]">
          {title || alt}
        </p>
        {subtitle && (
          <p className="text-xs text-[#5C514A] mt-1">{subtitle}</p>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EFE7DA] ${aspectClassName} ${className}`}>
      <img
        src={src || ''}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
