import React from 'react';

export function NightPulseLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="npShieldGrad" x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="65%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {/* Protective Shield / Location Pin silhouette */}
      <path
        d="M20 3.5L32.5 8.2V18.4C32.5 26.2 27.1 32.8 20 36.2C12.9 32.8 7.5 26.2 7.5 18.4V8.2L20 3.5Z"
        fill="#110E24"
        stroke="url(#npShieldGrad)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Illuminated Pathway */}
      <path
        d="M15 28.5C15.8 24.5 18 22.8 20 22.8C22 22.8 24.2 24.5 25 28.5"
        stroke="#F59E0B"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Pulse Waveform */}
      <path
        d="M11.5 17.5H15.2L17.4 13L20.3 21.8L22.6 15.8L24.5 17.5H28.5"
        stroke="#2DD4BF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Pin Beacon */}
      <circle cx="20" cy="10.2" r="1.8" fill="#FBBF24" />
    </svg>
  );
}
