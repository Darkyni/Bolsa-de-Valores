'use client';

import type { SVGProps } from 'react';

type KryptonDataIconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

export function KryptonDataIcon({ size = 20, ...props }: KryptonDataIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      focusable="false"
      aria-hidden="true"
      {...props}
    >
      <path
        d="M12 2.8 20.1 7.2V16.8L12 21.2 3.9 16.8V7.2L12 2.8Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinejoin="round"
        opacity=".58"
      />
      <path
        d="M7.2 8.1 12 10.7 16.8 8.1M7.2 12 12 14.6 16.8 12M7.2 15.8 12 18.4 16.8 15.8"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 10.7V14.6M12 14.6V18.4"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity=".72"
      />
      <circle cx="18.3" cy="5.7" r="1.25" fill="currentColor" />
    </svg>
  );
}
