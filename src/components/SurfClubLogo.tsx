import React from 'react';

interface SurfClubLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'responsive';
  className?: string;
}

export const SurfClubLogo: React.FC<SurfClubLogoProps> = ({
  variant = 'dark',
  size = 'md',
  className = '',
}) => {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#08182E]';
  const imgSize =
    size === 'sm' ? 'h-7' : size === 'responsive' ? 'h-6 sm:h-8' : 'h-8';
  const textSize =
    size === 'sm'
      ? 'text-xl'
      : size === 'responsive'
        ? 'text-[17px] sm:text-2xl'
        : 'text-2xl';
  const gapSize = size === 'responsive' ? 'gap-1.5 sm:gap-2.5' : 'gap-2.5';

  return (
    <span className={`inline-flex items-center ${gapSize} select-none whitespace-nowrap shrink-0 ${className}`}>
      <img
        src="/assets/aistudio/surf-club-logo-transparent.png"
        alt="Emblema oficial SURF CLUB"
        className={`${imgSize} w-auto object-contain shrink-0`}
      />
      <span
        className={`font-display font-bold uppercase tracking-tight leading-none ${textSize} ${textColor}`}
      >
        SURF CLUB
      </span>
    </span>
  );
};
