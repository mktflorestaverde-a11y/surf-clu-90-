import React from 'react';

export const SantaClausIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4 17.5C4.5 11.2 8.4 6.5 13.5 6.5C16.2 6.5 18.4 7.9 19.6 10.2"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M3 17.5H16.5C17.33 17.5 18 18.17 18 19C18 19.83 17.33 20.5 16.5 20.5H3.5C2.67 20.5 2 19.83 2 19C2 18.17 2.67 17.5 3 17.5Z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <circle cx="20" cy="11.8" r="1.8" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

export const CandyCaneIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M15.5 9V7.5C15.5 5.29 13.71 3.5 11.5 3.5C9.29 3.5 7.5 5.29 7.5 7.5V19.25C7.5 20.22 8.28 21 9.25 21C10.22 21 11 20.22 11 19.25V7.75C11 7.34 11.34 7 11.75 7C12.16 7 12.5 7.34 12.5 7.75V9C12.5 9.83 13.17 10.5 14 10.5C14.83 10.5 15.5 9.83 15.5 9Z"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path
      d="M7.6 11L11 9.2M7.6 15L11 13.2M7.6 18.8L11 17"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
  </svg>
);

export const ChristmasTreeIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 2.5L13.1 5.6L16.3 5.8L13.8 7.8L14.6 10.9L12 9.1L9.4 10.9L10.2 7.8L7.7 5.8L10.9 5.6L12 2.5Z"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    <path
      d="M12 11.5L18.5 19.5H5.5L12 11.5Z"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
    />
    <path
      d="M12 19.5V22"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
  </svg>
);

export const BlackFridayTagIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4 16.2V6.5C4 5.12 5.12 4 6.5 4H16.2L28 15.8L15.8 28L4 16.2Z"
      fill="#DC2626"
      stroke="#F59E0B"
      strokeWidth="1.5"
    />
    <circle cx="9.5" cy="9.5" r="2" fill="#09090B" />
    <path
      d="M17.5 11.5L14.5 16.5H18L16 21.5L21 15.5H17.5L17.5 11.5Z"
      fill="#F59E0B"
    />
  </svg>
);

export const CandyCaneStripeBar: React.FC = () => (
  <div
    className="w-full h-[2px] bg-gradient-to-r from-[#0A231B] via-[#C5A059] to-[#0A231B]"
    aria-hidden="true"
  />
);
