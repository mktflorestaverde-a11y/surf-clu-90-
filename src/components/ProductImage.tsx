import React, { useState } from 'react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  className = '',
  containerClassName = '',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFF1F5] text-slate-400 p-4 text-center ${containerClassName}`}
        role="img"
        aria-label={alt}
      >
        <svg viewBox="0 0 40 40" fill="none" className="w-8 h-8 mb-2 opacity-60" aria-hidden="true">
          <path d="M20 4L36 20L20 36L4 20L20 4Z" stroke="currentColor" strokeWidth="1.75" />
          <path
            d="M11 22C14.5 18 18 15.5 22 16C24.5 16.3 25.5 18 24.5 19.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
        <span className="text-xs font-medium text-slate-500 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#EFF1F5] ${containerClassName}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    </div>
  );
};
