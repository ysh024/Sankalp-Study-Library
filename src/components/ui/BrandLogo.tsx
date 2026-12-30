import React from "react";

/**
 * Sankalp Study Library custom brand mark:
 * Stylized open book with rising focus spark inside an indigo squircle.
 * Supports `mono` mode for crisp black-and-white printed receipts.
 */
export function BrandLogo({
  size = 36,
  mono = false,
  className = "",
}: {
  size?: number;
  mono?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label="Sankalp Study Library logo"
      role="img"
    >
      {mono ? (
        <>
          <rect x="2" y="2" width="60" height="60" rx="16" fill="#ffffff" stroke="#0f172a" strokeWidth="3.5" />
          {/* Open book pages */}
          <path
            d="M15 24C21.5 24 27.5 26 32 30C36.5 26 42.5 24 49 24V44C42.5 44 36.5 46 32 50C27.5 46 21.5 44 15 44V24Z"
            stroke="#0f172a"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <line x1="32" y1="30" x2="32" y2="50" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          {/* Rising focus flame / spark */}
          <path d="M32 13L35 19.5L41 21L35 22.5L32 28L29 22.5L23 21L29 19.5L32 13Z" fill="#0f172a" />
        </>
      ) : (
        <>
          <defs>
            <linearGradient id="sslLogoBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="55%" stopColor="#047857" />
              <stop offset="100%" stopColor="#022c22" />
            </linearGradient>
            <linearGradient id="sslSpark" x1="32" y1="12" x2="32" y2="29" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="64" height="64" rx="18" fill="url(#sslLogoBg)" />
          <rect x="1" y="1" width="62" height="62" rx="17" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
          {/* Left & Right open book pages */}
          <path
            d="M15 26C21.5 26 27.5 28 32 32V49C27.5 45.2 21.5 43.2 15 43.2V26Z"
            fill="#ffffff"
            fillOpacity="0.96"
          />
          <path
            d="M49 26C42.5 26 36.5 28 32 32V49C36.5 45.2 42.5 43.2 49 43.2V26Z"
            fill="#d1fae5"
          />
          {/* Subtle page lines */}
          <path d="M20 32.5C23.5 32.8 26.8 33.8 29 35.4" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.45" />
          <path d="M20 37.8C23.5 38.1 26.8 39.1 29 40.7" stroke="#059669" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.45" />
          <path d="M44 32.5C40.5 32.8 37.2 33.8 35 35.4" stroke="#047857" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.45" />
          <path d="M44 37.8C40.5 38.1 37.2 39.1 35 40.7" stroke="#047857" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.45" />
          {/* Rising focus star/spark */}
          <path
            d="M32 11.5L35 19.2L42 21.2L35 23.2L32 30L29 23.2L22 21.2L29 19.2L32 11.5Z"
            fill="url(#sslSpark)"
          />
        </>
      )}
    </svg>
  );
}
