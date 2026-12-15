import React from 'react';

export function ObjectIcon({ name }: { name: string }) {
  const common = {
    width: 48,
    height: 48,
    viewBox: '0 0 48 48',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (name) {
    case 'cube':
      return (
        <svg {...common}>
          <polygon points="24,8 38,16 38,32 24,40 10,32 10,16" />
          <polyline points="10,16 24,24 38,16" />
          <line x1="24" y1="24" x2="24" y2="40" />
        </svg>
      );
    case 'sphere':
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="14" />
          <ellipse cx="24" cy="24" rx="14" ry="5" />
        </svg>
      );
    case 'cylinder':
      return (
        <svg {...common}>
          <ellipse cx="24" cy="13" rx="11" ry="4" />
          <path d="M13 13v22c0 2.2 4.9 4 11 4s11-1.8 11-4V13" />
        </svg>
      );
    case 'cone':
      return (
        <svg {...common}>
          <ellipse cx="24" cy="36" rx="12" ry="4" />
          <line x1="24" y1="9" x2="12" y2="36" />
          <line x1="24" y1="9" x2="36" y2="36" />
        </svg>
      );
    case 'mug':
      return (
        <svg {...common}>
          <rect x="11" y="13" width="19" height="24" rx="2" />
          <path d="M30 18h5a4 4 0 0 1 0 12h-5" />
        </svg>
      );
    case 'bottle':
      return (
        <svg {...common}>
          <path d="M20 8h8v6l4 5v19a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2V19l4-5V8z" />
        </svg>
      );
    case 'box':
      return (
        <svg {...common}>
          <polygon points="8,20 24,13 40,20 40,30 24,37 8,30" />
          <polyline points="8,20 24,27 40,20" />
          <line x1="24" y1="27" x2="24" y2="37" />
        </svg>
      );
    case 'pyramid':
    default:
      return (
        <svg {...common}>
          <polygon points="24,9 10,33 24,39 38,33" />
          <line x1="24" y1="9" x2="24" y2="39" />
        </svg>
      );
  }
}
